const { withProjectBuildGradle } = require('expo/config-plugins');

const MARKER = '// inkpager:ai-gradle';
// KSP 2.3+ is versioned independently of Kotlin. Override with -Pinkpager.kspVersion=… if the app's Kotlin needs another.
const KSP = '2.3.14';
// Unversioned: the Kotlin Gradle plugin's BOM aligns kotlin-serialization with the app's Kotlin compiler.
const LINES = `
    ${MARKER}
    classpath('org.jetbrains.kotlin:kotlin-serialization')
    classpath("com.google.devtools.ksp:com.google.devtools.ksp.gradle.plugin:\${findProperty('inkpager.kspVersion') ?: '${KSP}'}")`;
const ANCHOR = /classpath\([^\n]*kotlin-gradle-plugin[^\n]*\)/;

/** Add the classpath lines after the Kotlin Gradle plugin (idempotent). */
function addClasspath(src) {
  if (src.includes(MARKER)) return src;
  const match = src.match(ANCHOR);
  if (!match) throw new Error('@inkpager/ai: kotlin-gradle-plugin classpath not found in the root build.gradle');
  const end = match.index + match[0].length;
  return `${src.slice(0, end)}${LINES}${src.slice(end)}`;
}

/** Put the Kotlin serialization and KSP Gradle plugins on the root buildscript classpath. */
module.exports = function withAiGradle(config) {
  return withProjectBuildGradle(config, (cfg) => {
    if (cfg.modResults.language !== 'groovy') throw new Error('@inkpager/ai: expected a Groovy root build.gradle');
    cfg.modResults.contents = addClasspath(cfg.modResults.contents);
    return cfg;
  });
};
module.exports.addClasspath = addClasspath;
