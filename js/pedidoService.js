// Pedidos no Firestore (coleção "solicitacoes"). Recebe o `db` para servir
// tanto à loja quanto ao painel, que usam sessões separadas.
import {
  collection, doc, getDoc, getDocs, setDoc, updateDoc, addDoc,
  query, where, orderBy, runTransaction, writeBatch, serverTimestamp,
} from "https://www.gstatic.com/firebasejs/11.5.0/firebase-firestore.js";

export const STATUS = {
  "RASCUNHO": "Pedido recebido",
  "AGUARDANDO DOCUMENTOS": "Aguardando seus documentos",
  "DOCUMENTACAO RECEBIDA": "Documentação recebida",
  "EM ANALISE": "Em análise",
  "PENDENCIA": "Há uma pendência",
  "PROTOCOLADO NA VISA": "Protocolado na VISA",
  "AGUARDANDO AUTORIZACAO": "Aguardando autorização",
  "AUTORIZACAO LIBERADA": "Autorização liberada",
  "EM IMPRESSAO": "Em impressão",
  "PRONTO PARA ENTREGA": "Pronto para entrega",
  "FINALIZADO": "Finalizado",
  "CANCELADO": "Cancelado",
};

export const NOMES_ARQUIVOS = {
  procuracao: "Procuração (B, B2 e C2)",
  procuracao_a: "Procuração (Receita Amarela)",
  autorizacao: "Autorização de impressão (PDF oficial)",
};

function paraBase64(bytes) {
  let binario = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binario += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  }
  return btoa(binario);
}

const deBase64 = (texto) => Uint8Array.from(atob(texto), (c) => c.charCodeAt(0));

export function servicoPedidos(db) {
  const refPedido = (protocolo) => doc(db, "solicitacoes", protocolo);

  /** Cria o pedido com protocolo GGS-ano-número, sem repetição (transação). */
  async function criar(uid, dados) {
    const ano = new Date().getFullYear();
    const contador = doc(db, "contadores", String(ano));
    return runTransaction(db, async (tx) => {
      const atual = await tx.get(contador);
      const numero = (atual.exists() ? atual.data().value : 0) + 1;
      const protocolo = `GGS-${ano}-${String(numero).padStart(6, "0")}`;
      tx.set(contador, { value: numero });
      tx.set(refPedido(protocolo), {
        ...dados,
        protocolo, ano, numero,
        ownerUid: uid,
        status: "RASCUNHO",
        arquivos: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return protocolo;
    });
  }

  /** Salva os documentos gerados e marca o pedido como aguardando os anexos. */
  async function salvarDocumentos(protocolo, arquivos, uid) {
    for (const { chave, bytes, mimeType, fileName } of arquivos) {
      await setDoc(doc(db, "solicitacoes", protocolo, "arquivos", chave), {
        base64: paraBase64(bytes),
        mimeType,
        fileName,
        generatedAt: new Date().toISOString(),
      });
    }
    await updateDoc(refPedido(protocolo), {
      arquivos: arquivos.map((a) => a.chave),
      status: "AGUARDANDO DOCUMENTOS",
      updatedAt: serverTimestamp(),
    });
    await registrar(protocolo, { usuarioUid: uid, acao: "Documentos gerados" });
  }

  async function buscarArquivo(protocolo, chave) {
    const snap = await getDoc(doc(db, "solicitacoes", protocolo, "arquivos", chave));
    if (!snap.exists()) return null;
    const { base64, mimeType, fileName } = snap.data();
    return { chave, bytes: deBase64(base64), mimeType, fileName };
  }

  const registrar = (protocolo, evento) =>
    addDoc(collection(db, "solicitacoes", protocolo, "historico"), { ...evento, data: serverTimestamp() });

  async function buscar(protocolo) {
    const snap = await getDoc(refPedido(protocolo));
    return snap.exists() ? snap.data() : null;
  }

  async function historico(protocolo) {
    const snap = await getDocs(query(collection(db, "solicitacoes", protocolo, "historico"), orderBy("data", "asc")));
    return snap.docs.map((d) => d.data());
  }

  const quando = (p) => p.createdAt?.toMillis?.() ?? 0;

  async function doCliente(uid) {
    const snap = await getDocs(query(collection(db, "solicitacoes"), where("ownerUid", "==", uid)));
    return snap.docs.map((d) => d.data()).sort((a, b) => quando(b) - quando(a));
  }

  async function todos() {
    const snap = await getDocs(query(collection(db, "solicitacoes"), orderBy("createdAt", "desc")));
    return snap.docs.map((d) => d.data());
  }

  /** Painel: muda o status e registra no histórico numa escrita só. */
  async function mudarStatus(protocolo, anterior, novo, observacao, uid) {
    const lote = writeBatch(db);
    lote.update(refPedido(protocolo), { status: novo, updatedAt: serverTimestamp() });
    lote.set(doc(collection(db, "solicitacoes", protocolo, "historico")), {
      data: serverTimestamp(),
      usuarioUid: uid,
      acao: "Status atualizado",
      statusAnterior: anterior,
      statusNovo: novo,
      observacao: observacao || null,
    });
    await lote.commit();
  }

  return { criar, salvarDocumentos, buscarArquivo, buscar, historico, doCliente, todos, mudarStatus };
}
