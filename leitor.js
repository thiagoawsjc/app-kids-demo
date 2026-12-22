// Lê o QR Code pela câmera e chama found(código).
export async function scan(found) {
  const start = document.getElementById('abrir');
  const video = document.getElementById('camera');
  const info = document.getElementById('aviso');
  start.hidden = true;
  let stream;
  try {
    [stream] = await Promise.all([
      navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }),
      window.jsQR || import('./jsqr.js'),
    ]);
  } catch {
    info.textContent = 'Não foi possível abrir a câmera. Libere a câmera no navegador ou leia o QR Code com a câmera normal do celular.';
    start.hidden = false;
    return;
  }
  const stop = () => stream.getTracks().forEach((t) => t.stop());
  if (!video.isConnected) { stop(); return; }
  video.hidden = false;
  video.srcObject = stream;
  try { await video.play(); } catch { if (!video.isConnected) { stop(); return; } }
  info.textContent = 'Aponte para o QR Code do responsável.';
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const look = () => {
    if (!video.isConnected) { stop(); return; }
    if (video.videoWidth) {
      const scale = Math.min(1, 640 / video.videoWidth);
      canvas.width = video.videoWidth * scale;
      canvas.height = video.videoHeight * scale;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const text = window.jsQR(data, width, height)?.data;
      const token = text?.startsWith(location.origin) && text.match(/#\/equipe\/ler\/([\w-]{20,})$/);
      if (token) { stop(); found(token[1]); return; }
      if (text) info.textContent = 'Este QR Code não é do app.';
    }
    setTimeout(look, 150);
  };
  look();
}
