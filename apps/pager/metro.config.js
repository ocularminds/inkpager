// Metro config (tool-mandated name). packages/core uses Node-ESM style './x.js' specifiers for .ts
// sources; try the extension-less specifier first so Metro resolves the TypeScript file.
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
const upstream = config.resolver.resolveRequest;

config.resolver.resolveRequest = (context, moduleName, platform) => {
  const resolve = upstream ?? context.resolveRequest;
  if (moduleName.startsWith('.') && moduleName.endsWith('.js')) {
    try {
      return resolve(context, moduleName.slice(0, -3), platform);
    } catch {
      // fall through to the literal specifier
    }
  }
  return resolve(context, moduleName, platform);
};

module.exports = config;
