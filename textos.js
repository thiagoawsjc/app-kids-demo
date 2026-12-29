// Frases do app que o administrador muda em Gerenciar > Frases. Aqui ficam os textos originais.
// O que for mudado vai para config/church, no campo `texts`. Um texto vazio volta ao original.
// Cada frase: [onde aparece, texto original, { ideas: outras sugestões, extra: outras palavras entre chaves que ela aceita }]
export const PHRASES = [
  ['chamar', 'Chamar os pais', {
    whatsapp: ['Mensagem do WhatsApp', 'Olá, {responsavel}! Aqui é do Kids ({igreja}). Precisamos de você por causa de {crianca} ({sala}). Motivo: {motivo}. Por favor, venha até o Kids.', { extra: ['equipe'], ideas: [
      'Oi, {responsavel}! Aqui é {equipe}, do Kids. {crianca} está precisando de você. Motivo: {motivo}. Pode vir até a {sala}? Obrigado!',
      '{responsavel}, por favor venha ao Kids. Criança: {crianca}. Local: {sala}. Motivo: {motivo}.',
      'A paz, {responsavel}! Aqui é {equipe}, do Kids da {igreja}. Está tudo sob cuidado, mas {crianca} precisa de você. Motivo: {motivo}. Esperamos você na {sala}.',
    ] }],
    cobrar_aviso: ['Mensagem para ativar os avisos', 'Olá, {responsavel}! Aqui é do Kids ({igreja}). Falta ativar os avisos no seu celular, para chamarmos você se seu filho precisar. Abra o app e toque no sininho amarelo: {link}', { ideas: [
      'Oi, {responsavel}! Para avisarmos você durante o culto, ative os avisos do Kids: abra o app e toque no sininho amarelo. {link}',
    ] }],
    chamado_alerta: ['Alerta que pisca no aviso do app', 'Atenção', { ideas: ['Venha ao Kids', 'Chamado do Kids'] }],
    chamado_titulo: ['Título do aviso no app', '{crianca} está precisando de você', { ideas: ['{crianca} está chamando você', 'O Kids está chamando você', 'Precisamos de você no Kids', 'Seu filho precisa de você', 'Por favor, venha ao Kids'] }],
    chamado_por: ['Quem chamou, no aviso do app', 'Chamado por {equipe} às {hora}.'],
    chamado_botao: ['Botão de resposta dos pais', 'Estou indo', { ideas: ['Já vou', 'Recebi, estou a caminho'] }],
    push_titulo: ['Título da notificação no celular', 'O Kids está chamando você', { ideas: ['Precisamos de você no Kids', 'Aviso do Kids'] }],
    push_texto: ['Texto da notificação no celular', 'Toque para ver o motivo e responder.', { ideas: ['Abra o app para ver o que aconteceu.', 'Venha até a sala do seu filho. Toque para ver o motivo.'] }],
  }],
  ['entrada', 'Entrar e criar conta', {
    entrar_titulo: ['Boas-vindas', 'Que bom ter sua família aqui', { ideas: ['Bem-vindos ao Kids', 'Seu filho em boas mãos', 'Aqui sua família é da casa'] }],
    entrar_botao: ['Botão de entrar', 'Entrar'],
    entrar_criar: ['Botão de criar conta', 'Criar minha conta'],
    entrar_esqueci: ['Link da senha', 'Esqueci minha senha'],
    bio_botao: ['Botão de entrar com biometria', 'Entrar com biometria'],
    bio_outro: ['Outras formas de entrar', 'Entrar de outro jeito'],
    bio_convite: ['Convite para a biometria: título', 'Entrar com biometria?'],
    bio_convite_texto: ['Convite para a biometria: texto', 'Da próxima vez, use sua digital ou seu rosto. A biometria fica só no seu celular.'],
    bio_ativar: ['Botão de ativar a biometria', 'Ativar biometria'],
    bio_depois: ['Botão de recusar a biometria', 'Agora não'],
    bio_titulo: ['Chave da biometria', 'Entrar com biometria'],
    bio_texto: ['Explicação da chave da biometria', 'Digital ou rosto, neste celular.'],
    criar_titulo: ['Título de criar conta', 'Criar conta'],
    criar_texto: ['Texto de criar conta', 'Vamos enviar um link para confirmar que o e-mail é seu.'],
    senha_titulo: ['Título de trocar a senha', 'Trocar a senha'],
    senha_texto: ['Texto de trocar a senha', 'Enviamos um link para você criar outra senha.'],
    confirmar_titulo: ['Título de confirmar o e-mail', 'Confirme seu e-mail'],
    confirmar_texto: ['Texto de confirmar o e-mail', 'Enviamos um link para {email}. Abra o e-mail, toque no link e volte aqui.'],
    confirmar_spam: ['Aviso do Spam', 'Não chegou? Olhe no Spam ou Lixo Eletrônico.'],
    confirmar_dica: ['Dica do Spam', 'Se estiver lá, toque em "Não é spam". O e-mail vem de App Kids.'],
    confirmar_google: ['Convite para entrar com Google', 'Seu e-mail é Gmail? Entre sem esperar'],
  }],
  ['familia', 'Tela da família', {
    inicio_filhos: ['Título dos filhos', 'Seus filhos'],
    inicio_dentro: ['Criança que está no Kids', 'No Kids desde {hora}'],
    inicio_quem: ['Pergunta da retirada', 'Quem vai retirar hoje?'],
    inicio_qr_entrada: ['Botão do QR Code de entrada', 'Gerar QR Code de entrada'],
    inicio_qr_retirada: ['Botão do QR Code de retirada', 'Gerar QR Code de retirada'],
    inicio_sem_foto: ['Criança sem foto', 'Falta a foto. Toque no lápis para colocar e liberar o QR Code.'],
    inicio_cadastrar: ['Botão da primeira criança', 'Cadastrar criança'],
    inicio_responsaveis: ['Título dos responsáveis', 'Mãe e responsáveis'],
    inicio_falta_mae: ['Falta a mãe', 'Falta cadastrar a mãe. Toque aqui para cadastrar.'],
    inicio_equipe: ['Botão da área da equipe', 'Abrir área da equipe'],
    avisos_titulo: ['Convite para ativar avisos', 'Receba um aviso se o Kids precisar de você', { ideas: ['Quer ser avisado se seu filho precisar?', 'Ative os avisos e fique tranquilo no culto'] }],
    avisos_texto: ['Explicação dos avisos', 'Chega neste celular mesmo com o app fechado.'],
    avisos_neste: ['Avisos ligados: título', 'Avisos ligados neste celular'],
    avisos_desligar: ['Avisos ligados: explicação', 'Toque para desligar.'],
    avisos_botao: ['Botão de ativar avisos', 'Ativar avisos'],
    avisos_ligado: ['Avisos ativados', 'Avisos do Kids ativados neste celular.'],
    avisos_bloqueado: ['Avisos bloqueados', 'Os avisos do Kids estão bloqueados neste celular. Para receber, libere as notificações deste site nas configurações do navegador.'],
    avisos_iphone: ['Avisos no iPhone', 'Para receber avisos do Kids no iPhone, instale o app: abra no Safari, toque em Compartilhar e em "Adicionar à Tela de Início". Depois abra pelo ícone.'],
  }],
  ['qr', 'QR Code da família', {
    passe_entrada: ['Título na entrada', 'QR Code de entrada'],
    passe_entrada_texto: ['Texto na entrada', 'Mostre para a equipe na chegada.'],
    passe_retirada: ['Título na retirada', 'QR Code de retirada'],
    passe_retirada_texto: ['Texto na retirada', 'Quem retira: {pessoa}, {parentesco}'],
    passe_validade: ['Validade', 'Vale só hoje e uma única vez.'],
    passe_enviar_entrada: ['Botão de enviar na entrada', 'Enviar para quem vai levar'],
    passe_enviar_retirada: ['Botão de enviar na retirada', 'Enviar para quem vai retirar'],
    passe_mensagem: ['Mensagem que vai com o QR Code', 'QR Code de {tipo}: {crianca}. Vale só hoje.'],
    passe_entrou: ['Entrada feita', 'Entrada confirmada às {hora}. Para buscar, gere o QR Code de retirada no início.'],
    passe_saiu: ['Retirada feita', 'Retirada confirmada às {hora}.'],
    passe_vencido: ['QR Code vencido', 'Este QR Code não vale mais. Gere outro.'],
  }],
  ['cadastro', 'Cadastro', {
    pessoa_eu: ['Título dos seus dados', 'Seus dados'],
    pessoa_eu_texto: ['Texto dos seus dados', 'Você também poderá retirar seus filhos.'],
    pessoa_novo: ['Título de novo responsável', 'Novo responsável'],
    pessoa_texto: ['Texto do responsável', 'Mãe, pai, avós ou outra pessoa de confiança.'],
    pessoa_parentesco: ['Campo do parentesco', 'Parentesco com a criança'],
    pessoa_whatsapp: ['Campo do WhatsApp', 'WhatsApp com DDD'],
    pessoa_retira: ['Permissão de retirar', 'Pode retirar meus filhos'],
    crianca_titulo: ['Título da criança', 'Cadastrar criança'],
    campo_nome: ['Campo do nome', 'Nome completo'],
    crianca_nascimento: ['Campo do nascimento', 'Data de nascimento'],
    crianca_restricao: ['Campo da restrição', 'Restrição alimentar'],
    crianca_restricao_dica: ['Dica da restrição', 'Exemplo: alergia a leite. Deixe em branco se não tiver.'],
    foto_pessoa: ['Foto do responsável', 'Foto do rosto'],
    foto_crianca: ['Foto da criança', 'Foto da criança'],
    foto_dica: ['Dica da foto', 'Obrigatória. Rosto de frente e bem visível.'],
    autorizacao: ['Autorização dos pais (vale para os próximos cadastros)', 'Sou responsável por esta criança e autorizo a igreja a usar os dados dela, inclusive a foto e a restrição alimentar, somente para identificação, cuidado e retirada. Posso excluir o cadastro quando quiser. Fotos trocadas ficam em um histórico: a equipe vê as últimas na hora da retirada e só a administração da igreja apaga.'],
  }],
  ['leitura', 'Leitura do QR Code pela equipe', {
    ler_entrada: ['Faixa da entrada', 'Entrada no Kids'],
    ler_retirada: ['Faixa da retirada', 'Retirada autorizada'],
    ler_nao: ['Faixa de recusa', 'Não confirmar'],
    ler_botao_entrada: ['Botão da entrada', 'Confirmar entrada'],
    ler_botao_retirada: ['Botão da retirada', 'Confirmar retirada'],
    ler_ok_entrada: ['Depois da entrada', 'Entrada confirmada: {crianca} está no Kids.'],
    ler_ok_retirada: ['Depois da retirada', 'Retirada confirmada: {crianca} com {pessoa}.'],
    erro_gerar: ['O que fazer com QR Code recusado', 'Peça ao responsável para abrir o app e gerar um novo QR Code.'],
    erro_invalido: ['QR Code inválido', 'QR Code inválido ou cancelado'],
    erro_usado: ['QR Code já usado', 'QR Code já usado'],
    erro_vencido: ['QR Code vencido', 'QR Code vencido'],
    erro_ja_entrou: ['Criança que já entrou', '{crianca} já está no Kids'],
    erro_ja_entrou_texto: ['Criança que já entrou: o que fazer', 'A entrada já foi registrada. Para retirar, o responsável precisa gerar o QR Code de retirada.'],
    erro_sem_autorizacao: ['Pessoa sem autorização', 'Pessoa sem autorização para retirar'],
    erro_sem_autorizacao_texto: ['Pessoa sem autorização: o que fazer', 'Fale com o responsável pelo cadastro da criança.'],
    erro_ja_saiu: ['Criança que já saiu', '{crianca} já foi retirada'],
    erro_ja_saiu_texto: ['Criança que já saiu: detalhe', 'Hoje às {hora}, por {pessoa}.'],
    erro_sem_culto: ['Entrada sem culto no horário', 'Não há culto neste horário'],
    erro_sem_culto_texto: ['Entrada sem culto: o que fazer', 'A entrada só é feita de 1 hora antes do começo até o fim de um culto.'],
    erro_sem_culto_chamar: ['Chamado sem culto: o que fazer', 'Só dá para chamar os pais durante um culto, ou depois dele se a criança ainda não saiu.'],
    erro_nao_entrou: ['Criança sem entrada', 'Entrada não registrada'],
    erro_nao_entrou_texto: ['Criança sem entrada: o que fazer', '{crianca} não consta no Kids. Leia primeiro o QR Code de entrada.'],
  }],
  ['nomes', 'Menu e nomes', {
    menu_qr: ['Menu', 'Ler QR Code'],
    menu_resumo: ['Menu', 'Gestão Kids'],
    menu_gerenciar: ['Menu do administrador', 'Gerenciar'],
    menu_eu: ['Menu', 'Meu cadastro'],
    papel_admin: ['Quem administra', 'Administrador'],
    papel_staff: ['Quem cuida das crianças', 'Professor', { ideas: ['Voluntário', 'Tio ou tia', 'Líder'] }],
    papel_familia: ['Pais e responsáveis', 'Família'],
    resumo_titulo: ['Título da gestão', 'Gestão do dia'],
    resumo_entraram: ['Contador do resumo', 'Entraram'],
    resumo_sairam: ['Contador do resumo', 'Já saíram'],
    resumo_faltam: ['Contador do resumo', 'Faltam sair'],
    resumo_salas: ['Lista por sala', 'No Kids agora, por sala'],
  }],
];
const ALL = Object.assign({}, ...PHRASES.map(([, , items]) => items));
export const MAX = 700;
const words = (s) => [...s.matchAll(/\{([^{}]*)\}/g)].map((m) => m[1]);
export const wordsOf = (key) => [...new Set([...words(ALL[key][1]), ...(ALL[key][2]?.extra || [])])];

let changed = {};
export const setTexts = (texts) => { changed = texts || {}; };
const own = (key) => (Object.hasOwn(changed, key) && typeof changed[key] === 'string' ? changed[key] : '');
export const phrase = (key) => own(key) || ALL[key][1];
export const isChanged = (key) => Boolean(own(key));
// A frase pronta, com as palavras entre chaves trocadas pelos dados.
export const t = (key, data = {}) => phrase(key).replace(/\{([^{}]*)\}/g, (all, word) => (Object.hasOwn(data, word) ? String(data[word] ?? '') : all));

// Lê o formulário de um grupo. Devolve { problem } ou as frases prontas para gravar.
export function readTexts(f, group) {
  const items = PHRASES.find(([id]) => id === group)?.[2];
  if (!items) return { problem: 'Grupo de frases não encontrado.' };
  const data = {};
  for (const [key, [label, original]] of Object.entries(items)) {
    const text = String(f[key] ?? '').trim().replace(/\s+/g, ' ');
    if (text.length > MAX) return { problem: `"${label}" ficou longo demais. Use até ${MAX} letras.` };
    const allowed = wordsOf(key);
    const wrong = words(text).find((w) => !allowed.includes(w));
    if (wrong !== undefined) return { problem: `Em "${label}", {${wrong}} não existe. ${allowed.length ? `Use ${allowed.map((w) => `{${w}}`).join(', ')}.` : 'Esta frase não usa palavras entre chaves.'}` };
    data[key] = text === original ? '' : text;
  }
  return { data };
}
