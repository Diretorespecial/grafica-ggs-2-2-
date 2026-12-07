// O cliente não faz login: uma sessão anônima é criada só quando ele vai pedir
// ou ver pedidos, para as regras do Firestore saberem de quem é cada pedido.
import { signInAnonymously } from "https://www.gstatic.com/firebasejs/11.5.0/firebase-auth.js";
import { auth } from "./firebaseApp.js";

export async function usuarioDoCliente() {
  await auth.authStateReady();
  return auth.currentUser ?? (await signInAnonymously(auth)).user;
}
