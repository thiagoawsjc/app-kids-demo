import config from './config.js';

document.getElementById('demo').hidden = Boolean(config);
if (config) await import('./nuvem.js'); else await import('./demo.js');
