// Política de privacidade. Só diz o que o app faz de verdade: se o app mudar o que guarda, quem vê ou por quanto tempo, este texto muda junto,
// com uma VERSION nova, e todos aceitam de novo ao abrir o app. As versões antigas ficam no histórico do repositório.
import { html } from './html.js';
import { options } from './opcoes.js';

// Desligada até Thiago aprovar o texto e a regra da coleção `consents` ser publicada.
export const POLICY = false;
export const VERSION = '2026-12-24';

// Nome oficial, CNPJ e contato são preenchidos em Gerenciar > Ajustes. O que faltar simplesmente não aparece.
const sections = ({ owner, cnpj, contact }) => {
  const ask = contact ? `escreva para ${contact}` : 'fale com a equipe do Kids na igreja';
  return [
    ['Quem cuida dos dados', [`${owner ? `${owner}${cnpj ? `, CNPJ ${cnpj}` : ''}` : 'A igreja'}, no ministério infantil (Kids), é responsável pelos dados guardados neste app.${contact ? ` Contato: ${contact}.` : ''}`]],
    ['O que guardamos', [
      'De você e das pessoas que você autoriza a retirar a criança: nome, parentesco, WhatsApp, CPF e foto do rosto. De você, também o e-mail da conta.',
      'Da criança: nome, data de nascimento, foto e restrição alimentar. CPF e RG, se forem informados.',
      'Do uso no Kids: dia e hora de cada entrada e retirada, quem trouxe, quem levou, quem da equipe atendeu e os chamados feitos aos pais.',
      'Se você ligar os avisos: o endereço de notificação do seu celular.',
    ]],
    ['Para que usamos', [
      'Para identificar a criança e quem pode levá-la, cuidar dela durante o culto, chamar você quando for preciso e organizar as salas e os relatórios do Kids.',
      'A restrição alimentar pode revelar algo sobre a saúde da criança. Ela serve só para o cuidado no Kids.',
      'O app não tem propaganda e não vende os dados.',
    ]],
    ['Quem vê', [
      'Você vê os dados da sua família. Outras famílias não veem.',
      'A equipe do Kids (professores e administradores da igreja) vê nome, foto, idade, sala, restrição alimentar, parentesco e WhatsApp, conforme a função de cada um.',
      'No app, a equipe vê só uma parte do CPF dos responsáveis. O CPF completo, o CPF da criança e o RG aparecem só para você.',
      'Quem faz a manutenção do sistema para a igreja consegue acessar o banco de dados, e só deve fazer isso para manter o app funcionando.',
    ]],
    ['Onde ficam', [
      'Os cadastros, as fotos e os registros ficam no Google Firebase, em São Paulo. O login e os e-mails de confirmação também usam serviços do Google, que podem funcionar fora do Brasil.',
      'Os avisos no celular passam pela Cloudflare e pelo serviço de notificações do seu aparelho, sem nome nem dados da criança.',
      'Se a equipe chamar você pelo WhatsApp, a mensagem passa pelo WhatsApp.',
    ]],
    ['Por quanto tempo', [
      'Enquanto o cadastro existir. O app não apaga cadastros sozinho.',
      'Ao excluir a criança ou a sua conta, saem os dados dela e o histórico de entradas, retiradas e chamados. Por segurança, isso só é possível 24 horas depois da última entrada ou retirada.',
      `Fotos que foram trocadas por outras ficam em um histórico, que só a administração da igreja apaga. Para apagar essas fotos também, ${ask}.`,
    ]],
    ['Seus direitos', [
      'Você pode ver e corrigir os dados no próprio app, excluir uma criança ou excluir sua conta em "Seus dados".',
      `Para pedir uma cópia dos dados, tirar dúvidas, retirar a autorização ou fazer outro pedido da Lei Geral de Proteção de Dados (LGPD), ${ask}. Você também pode procurar a Autoridade Nacional de Proteção de Dados (ANPD).`,
      'Sem estes dados o app não consegue identificar a criança nem quem pode levá-la. Se preferir não usar o app, fale com a equipe do Kids.',
    ]],
  ];
};
export const policyText = () => html`<h2>Política de privacidade</h2><p class="soft">Versão de ${VERSION.split('-').reverse().join('/')}</p>${sections(options()).map(([title, items]) => html`<section class="policy"><h3>${title}</h3>${items.map((x) => html`<p>${x}</p>`)}</section>`)}`;

export const readPolicy = html`<button type="button" class="link read-policy" data-politica>Ler a política de privacidade</button>`;
export const acceptPolicy = html`<div class="accept"><label class="check"><input type="checkbox" name="policy" value="${VERSION}" required><span>Li e aceito a política de privacidade.</span></label>${readPolicy}</div>`;
export const policyPage = ({ message }) => html`<main><h1>Seus dados protegidos</h1><p>Para continuar usando o app, leia como a igreja cuida dos dados da sua família e aceite.</p>${message && html`<p class="msg err" role="alert">${message}</p>`}
<form method="post" action="/aceite">${acceptPolicy}<button>Aceitar e continuar</button></form><form method="post" action="/sair"><button class="link">Sair</button></form></main>`;
