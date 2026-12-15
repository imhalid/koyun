// Regenerates the app icons into ./assets:  npm i --no-save @resvg/resvg-js && node scripts/generate-icon.mjs assets
// Needs the Cantarell font installed (used for the tag number).
// Ear-tag app icon: yellow livestock tag with a metal stud, soft depth, on a green gradient.
import { Resvg } from '@resvg/resvg-js';
import { writeFileSync } from 'node:fs';

const OUT = process.argv[2] ?? '.';

// Tag outline centred on (0,0): round stud housing, flared shoulders, rounded panel.
const TAG = `M -95,-245 A 95 95 0 0 1 95,-245
  C 95,-195 120,-175 175,-165 C 230,-155 250,-120 250,-70
  L 250,205 Q 250,300 155,300 L -155,300 Q -250,300 -250,205
  L -250,-70 C -250,-120 -230,-155 -175,-165 C -120,-175 -95,-195 -95,-245 Z`;

const FONT = `font-family="Cantarell" font-weight="800"`;

function tag({ mono = false } = {}) {
  if (mono) {
    // silhouette with the stud hole and number knocked out (white on transparent)
    return `
    <mask id="cut"><rect x="-400" y="-400" width="800" height="800" fill="#fff"/>
      <circle cx="0" cy="-245" r="46" fill="#000"/>
      <text x="0" y="160" text-anchor="middle" font-size="225" letter-spacing="-6" ${FONT} fill="#000">042</text>
    </mask>
    <path d="${TAG}" fill="#fff" mask="url(#cut)"/>`;
  }
  return `
    <g filter="url(#shadow)">
      <path d="${TAG}" fill="url(#tagFill)"/>
    </g>
    <!-- rim: darker edge, then a soft top sheen -->
    <path d="${TAG}" fill="none" stroke="#C98A00" stroke-opacity="0.55" stroke-width="6"/>
    <path d="${TAG}" fill="url(#sheen)" transform="translate(0,-6) scale(0.955)"/>
    <!-- recessed number plate -->
    <rect x="-200" y="-60" width="400" height="290" rx="60" fill="#E9A800" fill-opacity="0.22"/>
    <text x="0" y="160" text-anchor="middle" font-size="225" letter-spacing="-6" ${FONT} fill="#3B2A00" fill-opacity="0.88">042</text>
    <!-- metal stud -->
    <circle cx="0" cy="-245" r="58" fill="url(#metal)"/>
    <circle cx="0" cy="-245" r="58" fill="none" stroke="#7A8590" stroke-width="3"/>
    <circle cx="0" cy="-245" r="26" fill="url(#metalIn)"/>
    <ellipse cx="-16" cy="-266" rx="20" ry="11" fill="#fff" fill-opacity="0.7" transform="rotate(-30 -16 -266)"/>`;
}

const DEFS = `
  <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#56BE85"/><stop offset="0.55" stop-color="#2F8A57"/><stop offset="1" stop-color="#1A5C38"/>
  </linearGradient>
  <radialGradient id="glow" cx="0.28" cy="0.18" r="0.75">
    <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.32"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="tagFill" x1="0" y1="-300" x2="0" y2="300" gradientUnits="userSpaceOnUse">
    <stop offset="0" stop-color="#FFE77A"/><stop offset="0.5" stop-color="#FFCF2E"/><stop offset="1" stop-color="#F2AE0B"/>
  </linearGradient>
  <linearGradient id="sheen" x1="0" y1="-300" x2="0" y2="120" gradientUnits="userSpaceOnUse">
    <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.55"/><stop offset="0.45" stop-color="#FFFFFF" stop-opacity="0.12"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
  </linearGradient>
  <radialGradient id="metal" cx="0.35" cy="0.3" r="0.8">
    <stop offset="0" stop-color="#FFFFFF"/><stop offset="0.45" stop-color="#D5DCE3"/><stop offset="1" stop-color="#8E9AA6"/>
  </radialGradient>
  <radialGradient id="metalIn" cx="0.6" cy="0.65" r="0.8">
    <stop offset="0" stop-color="#C3CBD3"/><stop offset="1" stop-color="#5E6A76"/>
  </radialGradient>
  <filter id="shadow" x="-40%" y="-40%" width="180%" height="180%">
    <feDropShadow dx="0" dy="26" stdDeviation="26" flood-color="#06301A" flood-opacity="0.45"/>
  </filter>`;

const svg = (size, body, bg = true) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024">
  <defs>${DEFS}</defs>
  ${bg ? `<rect width="1024" height="1024" fill="url(#bg)"/><rect width="1024" height="1024" fill="url(#glow)"/>` : ''}
  ${body}
</svg>`;

// scale/translate of the tag inside the 1024 canvas
const place = (s, extra = '') => (inner) => `<g transform="translate(512 522) rotate(-12) scale(${s}) ${extra}">${inner}</g>`;

function render(file, svgText, size) {
  const png = new Resvg(svgText, {
    fitTo: { mode: 'width', value: size },
    font: { loadSystemFonts: true, defaultFontFamily: 'Cantarell' },
  }).render().asPng();
  writeFileSync(`${OUT}/${file}`, png);
  console.log(file, size);
}

// iOS / generic icon: full-bleed, no transparency
render('icon.png', svg(1024, place(1.12)(tag())), 1024);
// Android adaptive: foreground must sit in the central 66% safe zone
render('android-icon-foreground.png', svg(1024, place(0.86)(tag()), false), 512);
render('android-icon-background.png', svg(1024, ''), 512);
render('android-icon-monochrome.png', svg(1024, place(0.86)(tag({ mono: true })), false), 432);
render('favicon.png', svg(1024, place(1.12)(tag())), 48);
render('splash-icon.png', svg(1024, place(1.0)(tag()), false), 1024);
