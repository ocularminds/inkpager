// Firebase sync, capture, notification delivery and page actions are account-linked.
const collectedData = [
  'EmailAddress',
  'UserID',
  'DeviceID',
  'Contacts',
  'EmailsOrTextMessages',
  'OtherUserContent',
  'ProductInteraction',
];

module.exports = ({ config }) => ({
  ...config,
  ios: {
    ...config.ios,
    googleServicesFile: process.env.GOOGLE_SERVICES_PLIST || config.ios.googleServicesFile,
    privacyManifests: {
      NSPrivacyTracking: false,
      NSPrivacyCollectedDataTypes: collectedData.map((type) => ({
        NSPrivacyCollectedDataType: `NSPrivacyCollectedDataType${type}`,
        NSPrivacyCollectedDataTypeLinked: true,
        NSPrivacyCollectedDataTypeTracking: false,
        NSPrivacyCollectedDataTypePurposes: ['NSPrivacyCollectedDataTypePurposeAppFunctionality'],
      })),
    },
  },
});
