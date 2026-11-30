import { generateSW } from 'workbox-build';

// Precache the exported shell, including Metro's lazy chunks, for offline launches.
const { count, warnings } = await generateSW({
  globDirectory: 'dist',
  globPatterns: [
    'index.html', 'manifest.webmanifest', 'favicon.ico', 'icons/*.png',
    // Metro preserves pnpm's hidden directory in exported asset URLs.
    '{_expo/static,assets,assets/**/.pnpm}/**/*',
  ],
  globIgnores: ['**/*.map'],
  maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
  swDest: 'dist/sw.js',
  inlineWorkboxRuntime: true,
  sourcemap: false,
  clientsClaim: true,
  navigateFallback: '/index.html',
  // Firebase Hosting serves its own Auth helpers under /__/.
  navigateFallbackDenylist: [/^\/__\//],
});

if (warnings.length) throw new Error(warnings.join('\n'));
console.log(`Prepared ${count} files for offline launch.`);
