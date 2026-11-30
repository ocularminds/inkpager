// iOS WidgetKit extension (tool-mandated file name; @bacons/apple-targets). Reads the snapshot that
// modules/widget writes into the shared App Group.
/** @type {import('@bacons/apple-targets/app.plugin').Config} */
module.exports = {
  type: 'widget',
  name: 'PagerWidget',
  displayName: 'InkPager',
  bundleIdentifier: '.widget',
  deploymentTarget: '26.0',
  frameworks: ['SwiftUI', 'WidgetKit'],
  entitlements: { 'com.apple.security.application-groups': ['group.com.decionis.inkpager'] },
};
