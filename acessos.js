// O que o professor e o administrador podem ver e fazer. Fica em config/types, nos campos `professor` e `admin`.
// O firestore.rules confere as chaves do professor (report, people, qr, call); as do administrador só escondem telas e botões no app.
// Os tipos antigos (Tio ou tia, Professor 1, 2 e 3) continuam gravados em config/types, sem uso.
export const ACCESS = {
  professor: ['Professor', [
    ['Pode ver', [
      ['report', 'Cultos, relatório, calendário e histórico', 'Quem entrou, saiu e quando os pais foram chamados.'],
      ['people', 'Dados dos pais', 'Nome e telefone, e a busca por eles. Quem lê QR Code ou chama os pais ainda vê o responsável daquela criança.'],
    ]],
    ['Pode fazer', [
      ['qr', 'Ler QR Code', 'Dá entrada e saída com o código da família.'],
      ['call', 'Chamar os pais', 'Pelo aviso do app e pelo WhatsApp.'],
    ]],
  ]],
  admin: ['Administrador', [
    ['No culto', [
      ['qr', 'Ler QR Code'],
      ['call', 'Chamar os pais'],
      ['manual', 'Dar entrada e saída sem QR Code'],
      ['events', 'Cadastrar, editar e remover cultos'],
    ]],
    ['Em Gerenciar', [
      ['criancas', 'Crianças'],
      ['pais', 'Pais'],
      ['salas', 'Salas'],
      ['cadastro', 'Cadastro'],
      ['report', 'Calendário e relatório'],
      ['chamados', 'Chamados, e excluir chamado'],
      ['fotos', 'Fotos'],
      ['frases', 'Frases'],
      ['aparencia', 'Aparência'],
      ['ajustes', 'Ajustes'],
      [null, 'Equipe e liberações', 'Sempre ligado, para ninguém ficar trancado para fora.'],
    ]],
  ]],
};
const keysOf = (who) => ACCESS[who][1].flatMap(([, list]) => list.map(([key]) => key)).filter(Boolean);

// `saved` é o documento config/types. Enquanto ninguém mexeu nas liberações, tudo fica ligado.
// `type` só importa para quem ainda tem um tipo antigo e as liberações do professor nunca foram salvas.
export function accessOfRole(role, type, saved) {
  if (role === 'admin') return (key) => saved?.admin?.[key] !== false;
  if (role !== 'staff') return () => false;
  const own = saved?.professor || (type && saved ? saved[type] || {} : null);
  return (key) => !own || own[key] === true;
}
export const readAccess = (who, f) => ({ [who]: { name: ACCESS[who][0], ...Object.fromEntries(keysOf(who).map((key) => [key, f[key] === '1'])) } });
