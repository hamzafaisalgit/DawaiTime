// Renders the DawaiTime mark (white capsule on patient green) into the app's icon and splash PNGs.
// Run from the repo root: node scripts/generate-icons.mjs
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'app', 'assets', 'images');
const GREEN = '#1E6B50';
const MINT = '#CFE8DC';

// A capsule tilted 45 degrees, centred in a size x size canvas.
function capsule(size, length, thickness, { fill = '#FFFFFF', half = MINT, divider = GREEN } = {}) {
  const c = size / 2;
  const x = c - length / 2;
  const y = c - thickness / 2;
  const r = thickness / 2;
  return `
    <g transform="rotate(-45 ${c} ${c})">
      <clipPath id="right"><rect x="${c}" y="${y}" width="${length / 2}" height="${thickness}" /></clipPath>
      <rect x="${x}" y="${y}" width="${length}" height="${thickness}" rx="${r}" fill="${fill}" />
      <rect x="${x}" y="${y}" width="${length}" height="${thickness}" rx="${r}" fill="${half}" clip-path="url(#right)" />
      <line x1="${c}" y1="${y}" x2="${c}" y2="${y + thickness}" stroke="${divider}" stroke-width="${thickness * 0.06}" />
    </g>`;
}

function svg(size, body) {
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${body}</svg>`,
  );
}

const S = 1024;

const files = {
  // Legacy/full icon: rounded green square with the capsule.
  'icon.png': svg(S, `<rect width="${S}" height="${S}" rx="224" fill="${GREEN}" />${capsule(S, 600, 250)}`),
  // Adaptive icon layers: the launcher crops to a circle/squircle, so keep the mark in the safe zone.
  'android-icon-background.png': svg(S, `<rect width="${S}" height="${S}" fill="${GREEN}" />`),
  'android-icon-foreground.png': svg(S, capsule(S, 470, 196)),
  'android-icon-monochrome.png': svg(S, capsule(S, 470, 196, { fill: '#FFFFFF', half: '#FFFFFF', divider: '#000000' })),
  // Splash: the full mark on the light splash background (background colour set in app.config.ts).
  'splash-icon.png': svg(S, `<rect x="112" y="112" width="800" height="800" rx="184" fill="${GREEN}" />${capsule(S, 470, 196)}`),
};

mkdirSync(out, { recursive: true });
for (const [name, source] of Object.entries(files)) {
  await sharp(source).png().toFile(join(out, name));
  console.log(`Wrote app/assets/images/${name}`);
}
