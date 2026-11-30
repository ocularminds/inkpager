import { build } from 'esbuild';
import { copyFileSync, existsSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';

// Bundle workspace code (@inkpager/core) into a self-contained deploy folder; keep Firebase SDKs external.
// Cloud Build runs `npm install` on deploy/package.json, which must not contain pnpm `workspace:` specs.
await build({
  entryPoints: ['src/index.ts'], outfile: 'deploy/lib/index.js', bundle: true, platform: 'node', target: 'node22',
  format: 'esm', sourcemap: true, external: ['firebase-admin', 'firebase-admin/*', 'firebase-functions', 'firebase-functions/*'],
  banner: { js: "import { createRequire } from 'module'; const require = createRequire(import.meta.url);" },
});
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
mkdirSync('deploy', { recursive: true });
writeFileSync('deploy/package.json', JSON.stringify({
  name: 'inkpager-functions', private: true, type: 'module', main: 'lib/index.js', engines: pkg.engines, dependencies: pkg.dependencies,
}, null, 2) + '\n');
if (existsSync('.env')) copyFileSync('.env', 'deploy/.env'); // Functions params
// Local emulator loads from deploy/; reuse this package's node_modules (deploy ignores node_modules).
if (!existsSync('deploy/node_modules')) symlinkSync('../node_modules', 'deploy/node_modules', 'dir');
console.log('built deploy/ (lib/index.js + package.json)');
