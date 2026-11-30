// Writes a placeholder Android Firebase config (demo project, no real keys) so CI can prebuild and compile
// without access to the real project. Never overwrites a real config fetched by scripts/config.mjs.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';

const file = 'config/google-services.json';
if (existsSync(file)) {
  console.log(`${file} exists; leaving it alone`);
} else {
  mkdirSync('config', { recursive: true });
  writeFileSync(file, JSON.stringify({
    project_info: { project_number: '000000000000', project_id: 'demo-inkpager', storage_bucket: 'demo-inkpager.appspot.com' },
    client: [{
      client_info: {
        mobilesdk_app_id: '1:000000000000:android:0000000000000000',
        android_client_info: { package_name: 'com.decionis.inkpager' },
      },
      oauth_client: [],
      api_key: [{ current_key: 'demo-key' }],
      services: { appinvite_service: { other_platform_oauth_client: [] } },
    }],
    configuration_version: '1',
  }, null, 2));
  console.log(`wrote placeholder ${file}`);
}
