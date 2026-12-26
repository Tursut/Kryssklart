import { build } from 'esbuild';
import { copyFile } from 'node:fs/promises';

// GitHub Pages serves the prebuilt SDK. The core build omits the replay bundle.
await build({
  entryPoints: ['node_modules/mixpanel-browser/dist/mixpanel-core.cjs.js'],
  outfile: 'web/public/vendor/mixpanel.js',
  bundle: true,
  format: 'esm',
  minify: true,
  legalComments: 'inline',
  banner: { js: '/* Mixpanel Browser (core), bundled and minified. See mixpanel-LICENSE.txt. */' }
});
await copyFile('node_modules/mixpanel-browser/LICENSE', 'web/public/vendor/mixpanel-LICENSE.txt');
