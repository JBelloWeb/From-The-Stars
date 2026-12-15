// Genera favicon.svg y los íconos PWA (PNG) a partir del monograma (Correcciones §10).
// Uso: node scripts/generar-iconos.mjs  (requiere Chromium de Playwright).
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const CUERPO =
  'M66 21.5 C58 16.5 48.5 15.5 40 18.5 C24 24 15 38.5 15 54 C15 72 29 86 47 86 C51 86 54.5 85.3 57.5 84 C47 84.5 38.5 80 34 72 C29.5 64.5 29 53.5 31.5 44 C34.5 32 42.5 23 54.5 21 C58.5 20.3 62.5 20.6 66 21.5 Z';
const COLA = 'M47 86 C61 86.4 71.5 78.5 77.2 67 C71.6 77 61.5 83.6 50 84.4 Z';
const ESTRELLA =
  'M80 50.5 C80.9 56.6 82.4 58.1 88.5 59 C82.4 59.9 80.9 61.4 80 67.5 C79.1 61.4 77.6 59.9 71.5 59 C77.6 58.1 79.1 56.6 80 50.5 Z';

/** escala: tamaño del monograma respecto del lienzo (maskable necesita zona segura). */
function svg({ rx = 22, escala = 0.82 } = {}) {
  const t = (100 - 100 * escala) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <defs>
    <radialGradient id="n" cx="0.5" cy="0.35" r="0.8"><stop offset="0" stop-color="#2a2160"/><stop offset="1" stop-color="#0a0919"/></radialGradient>
  </defs>
  <rect width="100" height="100" rx="${rx}" fill="url(#n)"/>
  <g fill="#ede6d6" transform="translate(${t} ${t}) scale(${escala})">
    <path d="${CUERPO}"/><circle cx="64.5" cy="30.5" r="9"/><path d="${COLA}"/><path d="${ESTRELLA}"/>
  </g>
</svg>
`;
}

writeFileSync('public/favicon.svg', svg());

const b = await chromium.launch();
async function png(out, size, opts) {
  const p = await b.newPage({ viewport: { width: size, height: size } });
  const s = svg(opts).replace('<svg ', `<svg width="${size}" height="${size}" `);
  await p.setContent(`<body style="margin:0;background:transparent">${s}</body>`);
  await p.screenshot({ path: out, omitBackground: true });
  await p.close();
}
await png('public/icons/icon-192.png', 192);
await png('public/icons/icon-512.png', 512);
await png('public/icons/icon-maskable-512.png', 512, { rx: 0, escala: 0.62 });
await png('public/apple-touch-icon.png', 180, { rx: 0 });
await b.close();
console.log('Íconos generados.');
