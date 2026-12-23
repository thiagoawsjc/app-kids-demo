// Dados públicos do projeto no Firebase (não são senha: quem protege os dados é o firestore.rules).
// Com null, o site abre a demonstração. `google` mostra o botão do Google, que precisa estar ativo no Firebase.
export default {
  apiKey: 'AIzaSyAqxZeuzYTNsxHryL4HsSenV6SPJ4S_8O8',
  authDomain: 'app-kids-df433.firebaseapp.com',
  projectId: 'app-kids-df433',
  appId: '1:995357236994:web:7a0a093416b5785ac6ec1b',
  google: true,
  aviso: 'https://app-kids-aviso.thiagoawsjc.workers.dev', // endereço do Worker que envia as notificações (aviso/worker.js)
};
