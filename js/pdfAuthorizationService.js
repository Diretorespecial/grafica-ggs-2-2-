// Preenche o PDF OFICIAL da autorização. O template nunca é alterado: ele é
// carregado em memória, os campos do próprio formulário são preenchidos pelo
// nome (pdfFieldMap.js) e a cópia preenchida é devolvida em bytes. Nada é
// redesenhado. Os tipos de receita pedidos NÃO são marcados no PDF: os quadros
// ficam na área exclusiva da Vigilância Sanitária.
import { PDFDocument, PDFName } from "https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/+esm";
import {
  PROFISSIONAL_FIELDS,
  ESTABELECIMENTO_FIELDS,
  TITULAR_FIELD,
  SIGNATURE_FIELDS,
} from "./pdfFieldMap.js";

export const TEMPLATE_PATH = "templates/autorizacao-2026.pdf";

/**
 * @param {object} params
 * @param {object} params.profissional - dados do requisitante
 * @param {object|null} params.estabelecimento - só para Pessoa Jurídica
 * @param {Date} [params.hoje]
 * @returns {Promise<Uint8Array>}
 */
export async function fillAuthorizationPdf({ profissional, estabelecimento, hoje = new Date() }) {
  const response = await fetch(TEMPLATE_PATH);
  if (!response.ok) {
    throw new Error(`Não foi possível carregar o template oficial (HTTP ${response.status})`);
  }
  const pdfDoc = await PDFDocument.load(await response.arrayBuffer());
  const form = pdfDoc.getForm();

  fillTextFields(form, PROFISSIONAL_FIELDS, profissional);
  if (estabelecimento) fillTextFields(form, ESTABELECIMENTO_FIELDS, estabelecimento);
  marcarTitular(form, Boolean(estabelecimento));
  fillTextFields(form, SIGNATURE_FIELDS, {
    data: hoje.toLocaleDateString("pt-BR"),
    crm: profissional.crm,
  });

  // Sem form.flatten(): a VISA ainda precisa preencher a parte dela.
  return pdfDoc.save();
}

// O campo do topo são dois quadrinhos num mesmo campo; marca exatamente um.
function marcarTitular(form, emNomeDoEstabelecimento) {
  const campo = form.getField(TITULAR_FIELD).acroField;
  const widgets = campo.getWidgets();
  const indice = emNomeDoEstabelecimento ? 1 : 0;
  const valor = widgets[indice].getOnValue();
  campo.dict.set(PDFName.of("V"), valor);
  widgets.forEach((w, i) => w.setAppearanceState(i === indice ? valor : PDFName.of("Off")));
}

function fillTextFields(form, fieldMap, data) {
  Object.entries(fieldMap).forEach(([chave, nomeCampo]) => {
    const valor = data?.[chave];
    if (valor === undefined || valor === null || valor === "") return;
    form.getTextField(nomeCampo).setText(String(valor));
  });
}
