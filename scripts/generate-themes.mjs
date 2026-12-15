// Regenerates src/lib/themes.ts colours:  npm i --no-save @material/material-color-utilities@0.4.0 && bun scripts/generate-themes.mjs
// (prints JSON; paste into SCHEMES in src/lib/themes.ts).
import { argbFromHex, hexFromArgb, Hct, SchemeTonalSpot, SchemeMonochrome, MaterialDynamicColors as M } from '@material/material-color-utilities';
const SEEDS = { green: '#2F7D4F', blue: '#2B6CB0', purple: '#6750A4', orange: '#C8642A', teal: '#00838F', rose: '#B4466E', brown: '#8D6E3F', gray: '#5F6368' };
const h = (role, s) => hexFromArgb(M[role].getArgb(s)).toUpperCase();
const t = (pal, tone) => hexFromArgb(pal.tone(tone)).toUpperCase();
function scheme(seed, dark) {
  const Scheme = seed === SEEDS.gray ? SchemeMonochrome : SchemeTonalSpot; // gray: true greys/blacks, no tint
  const s = new Scheme(Hct.fromInt(argbFromHex(seed)), dark, 0);
  const P = s.primaryPalette, NV = s.neutralVariantPalette, N = s.neutralPalette;
  const base = {
    text: h('onSurface', s), sub: h('onSurfaceVariant', s), outline: h('outline', s),
    primary: h('primary', s), onPrimary: h('onPrimary', s), primaryContainer: h('primaryContainer', s), onPrimaryContainer: h('onPrimaryContainer', s),
    secondaryContainer: h('secondaryContainer', s), onSecondaryContainer: h('onSecondaryContainer', s),
    inverseSurface: h('inverseSurface', s), inverseOnSurface: h('inverseOnSurface', s), inversePrimary: h('inversePrimary', s),
  };
  return dark ? {
    bg: h('surface', s), card: h('surfaceContainerHigh', s), cardAlt: h('surfaceContainerHighest', s), cardBorder: t(N, 22),
    line: t(NV, 26), disabled: t(NV, 40), ...base,
    toolbar: h('surfaceContainerHighest', s), toolbarIcon: h('onSurfaceVariant', s), toolbarPill: h('primary', s), toolbarPillOn: h('onPrimary', s), shadow: '#000000',
  } : {
    bg: h('surfaceContainer', s), card: h('surfaceBright', s), cardAlt: h('surfaceContainerHighest', s), cardBorder: 'transparent',
    line: t(NV, 85), disabled: t(NV, 68), ...base,
    toolbar: h('primary', s), toolbarIcon: t(s.secondaryPalette, 92), toolbarPill: h('surfaceContainer', s),
    // monochrome's onPrimaryContainer is white: use primary (black) on the light pill instead
    toolbarPillOn: seed === SEEDS.gray ? h('primary', s) : h('onPrimaryContainer', s), shadow: t(P, 10),
  };
}
if (process.argv[2] === 'check') { console.log(scheme(SEEDS.green, false), scheme(SEEDS.green, true)); process.exit(0); }
const out = {};
for (const [k, v] of Object.entries(SEEDS)) out[k] = { seed: v.toUpperCase(), light: scheme(v, false), dark: scheme(v, true) };
console.log(JSON.stringify(out, null, 2));
