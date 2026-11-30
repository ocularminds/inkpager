const { withMainActivity } = require('@expo/config-plugins');

const MARKER = '// inkpager:eink-keys';
const METHOD = `
  ${MARKER}
  override fun dispatchKeyEvent(event: android.view.KeyEvent): Boolean {
    if (com.decionis.inkpager.eink.EinkKeys.handle(event)) return true
    return super.dispatchKeyEvent(event)
  }
`;

/** Insert a dispatchKeyEvent override into the generated Kotlin MainActivity (idempotent). */
module.exports = function withEinkKeys(config) {
  return withMainActivity(config, (cfg) => {
    const src = cfg.modResults.contents;
    if (cfg.modResults.language !== 'kt') throw new Error('@inkpager/eink: expected a Kotlin MainActivity');
    if (!src.includes(MARKER)) {
      const at = src.lastIndexOf('}');
      cfg.modResults.contents = `${src.slice(0, at)}${METHOD}${src.slice(at)}`;
    }
    return cfg;
  });
};
