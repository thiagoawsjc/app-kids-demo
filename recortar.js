// Ajuste da foto do rosto: arrastar para centralizar e aproximar com dois dedos ou pela barra.
const SIZE = 500;
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

export function encode(canvas, max) {
  for (const quality of [0.82, 0.6, 0.4]) {
    const data = canvas.toDataURL('image/jpeg', quality);
    if (data.length <= max) return data;
  }
  return null;
}

// Reduz fotos muito grandes para o movimento ficar leve no celular.
async function open(source) {
  const image = new Image();
  const url = typeof source === 'string' ? source : URL.createObjectURL(source);
  try {
    image.src = url;
    await image.decode();
    const scale = Math.min(1, 2000 / Math.max(image.naturalWidth, image.naturalHeight));
    const copy = document.createElement('canvas');
    copy.width = Math.max(1, image.naturalWidth * scale);
    copy.height = Math.max(1, image.naturalHeight * scale);
    const ctx = copy.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, copy.width, copy.height);
    ctx.drawImage(image, 0, 0, copy.width, copy.height);
    return copy;
  } finally { if (url !== source) URL.revokeObjectURL(url); }
}

export function setupCrop(box) {
  const [file, stage, canvas, tools, zoom, start, draft] = ['[type=file]', '.stage', 'canvas', '.tools', '[type=range]', '.adjust', '[name=photo_draft]'].map((s) => box.querySelector(s));
  const original = { photo: box.dataset.photo, draft: draft.value };
  const fingers = new Map();
  let image; let x; let y; let active = false; let turn = 0;

  const scale = () => (SIZE / Math.min(image.width, image.height)) * zoom.value;
  function draw() {
    const s = scale();
    const half = SIZE / 2 / s; // a foto sempre cobre o quadro inteiro
    x = clamp(x, half, image.width - half);
    y = clamp(y, half, image.height - half);
    canvas.getContext('2d').drawImage(image, SIZE / 2 - x * s, SIZE / 2 - y * s, image.width * s, image.height * s);
  }
  const keep = () => { draft.value = encode(canvas, 300000) || ''; };
  function edit(on) {
    active = on;
    stage.classList.toggle('on', on);
    tools.hidden = !on;
    start.hidden = on || !image;
    canvas.tabIndex = on ? 0 : -1;
  }
  async function load(source, isNew) {
    const mark = ++turn;
    draft.value = isNew ? '' : original.draft;
    let opened = null;
    try { opened = source && await open(source); } catch { /* ao salvar, o app avisa que a imagem não abriu */ }
    if (mark !== turn) return;
    image = opened;
    stage.hidden = !image;
    fingers.clear();
    zoom.value = 1;
    if (image) { x = image.width / 2; y = image.height / 2; draw(); if (isNew) keep(); }
    edit(Boolean(image && isNew));
  }

  file.addEventListener('change', () => (file.files[0] ? load(file.files[0], true) : load(original.photo, false)));
  // Os dois botões usam o mesmo campo de arquivo. `capture` abre a câmera do celular; o computador não tem isso, então lá fica só o de escolher.
  const [camera, gallery] = [box.querySelector('[data-camera]'), box.querySelector('[data-galeria]')];
  const types = file.accept;
  camera.hidden = !matchMedia('(any-pointer: coarse)').matches;
  camera.addEventListener('click', () => { file.accept = 'image/*'; file.setAttribute('capture', camera.dataset.camera); file.click(); });
  gallery.addEventListener('click', () => { file.accept = types; file.removeAttribute('capture'); file.click(); });
  start.addEventListener('click', () => { edit(true); canvas.focus({ preventScroll: true }); });
  zoom.addEventListener('input', () => { draw(); keep(); });

  const spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  canvas.addEventListener('pointerdown', (e) => {
    if (!active || fingers.size === 2) return;
    canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  });
  canvas.addEventListener('pointermove', (e) => {
    const from = fingers.get(e.pointerId);
    if (!from) return;
    const before = fingers.size === 2 && spread();
    const k = (SIZE / canvas.clientWidth / scale()) / fingers.size;
    x -= (e.clientX - from.x) * k;
    y -= (e.clientY - from.y) * k;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (before) zoom.value = zoom.value * (spread() / before);
    draw();
  });
  for (const end of ['pointerup', 'pointercancel']) canvas.addEventListener(end, (e) => { if (fingers.delete(e.pointerId)) keep(); });
  canvas.addEventListener('keydown', (e) => {
    const move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!active || !move) return;
    e.preventDefault();
    x += (move[0] * 15) / scale(); y += (move[1] * 15) / scale();
    draw(); keep();
  });
  load(original.photo, false);
}
