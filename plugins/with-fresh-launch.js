const { withMainActivity } = require('expo/config-plugins');

const ANCHOR = 'super.onCreate(null)';
const CODE = `// Android brings a closed app back with whatever first opened it. A records file
    // was dealt with back then, so the app starts plainly instead of showing it again.
    if (savedInstanceState != null) intent = android.content.Intent(android.content.Intent.ACTION_MAIN)
    `;

/** Keeps a file opened once with the app from coming back on every later start (Android). */
module.exports = (config) =>
  withMainActivity(config, (mod) => {
    const source = mod.modResults.contents;
    if (source.includes(CODE)) return mod;
    if (mod.modResults.language !== 'kt' || source.split(ANCHOR).length !== 2) {
      throw new Error(`with-fresh-launch: expected one "${ANCHOR}" in a Kotlin MainActivity`);
    }
    mod.modResults.contents = source.replace(ANCHOR, CODE + ANCHOR);
    return mod;
  });
