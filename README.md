# App Kids

Cadastro das crianças do ministério infantil, com entrada e retirada por QR Code. Cada leitura usa um código próprio, de uso único: a entrada passa a criança para a equipe, e a retirada só é aceita depois dela. Site estático (GitHub Pages) com login e banco de dados do Firebase, no plano grátis.

- `config.js`: dados do projeto no Firebase. Com `null`, o site abre a demonstração, que guarda tudo só no aparelho.
- `firestore.rules`: quem pode ver e mudar cada dado. Ao alterar, publique também em Firestore > Regras.
- `nuvem.js`: app com login. `demo.js`: demonstração. `views.js` e `views-nuvem.js`: telas.
- `aviso/worker.js`: envia a notificação com o app fechado (Cloudflare Workers, com um KV chamado `CHAVES`). O endereço dele vai em `aviso`, no `config.js`. `avisos.js` e `sw.js`: lado do celular.
- `biometria.js`: entrada com a digital ou o rosto, conferida pelo próprio celular (WebAuthn). O login do Firebase continua no aparelho e o app fica trancado até a confirmação; nada da biometria sai do celular. É uma tranca de tela, não substitui o `firestore.rules`.
- `textos.js` e `opcoes.js`: frases, cores, listas e horários que o administrador muda em Gerenciar. O que foi mudado fica em `config/church` (`texts` e `options`), que é público: não coloque dados pessoais nas frases.
- `firebase.js`: gerado por `npm run firebase`. `jsqr.js` (jsQR 1.4.0) e `qrcode.js` (qrcode-generator 1.4.4) são bibliotecas prontas.

Primeiro administrador: em Firestore > Dados, crie na coleção `staff` um documento com o e-mail da pessoa (minúsculas) como ID e o campo `role` igual a `admin`. Os outros membros são adicionados em Ajustes da igreja.

Testes das regras: `npm install` e `npm test` (precisa de Java 25).
