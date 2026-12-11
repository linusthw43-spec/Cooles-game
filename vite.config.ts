import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { defineConfig } from 'vite';
import type { Plugin } from 'vite';
import { pwaIcons } from './scripts/icon.mjs';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

function filesUnder(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...filesUnder(p));
    else out.push(p);
  }
  return out;
}

/** PWA (ARCHITECTURE 20): writes the procedural PNG icons and fills the service worker's precache list after the build. */
function pwa(): Plugin {
  let outDir = 'dist';
  let publicDir = 'public';
  return {
    name: 'afterlight-pwa',
    apply: 'build',
    configResolved(cfg) { outDir = resolve(cfg.root, cfg.build.outDir); publicDir = cfg.publicDir; },
    closeBundle() {
      for (const [name, bytes] of Object.entries(pwaIcons())) {
        const file = join(outDir, name);
        mkdirSync(dirname(file), { recursive: true });
        writeFileSync(file, bytes);
      }
      const files = filesUnder(outDir).map((f) => relative(outDir, f).split('\\').join('/')).filter((f) => f !== 'sw.js' && !f.endsWith('.map')).sort();
      const hash = createHash('sha256');
      for (const f of files) hash.update(f).update(readFileSync(join(outDir, f)));
      const version = pkg.version + '-' + hash.digest('hex').slice(0, 10);
      const sw = readFileSync(join(publicDir, 'sw.js'), 'utf8')
        .replace("const VERSION = 'dev';", `const VERSION = ${JSON.stringify(version)};`)
        .replace('const PRECACHE = [];', `const PRECACHE = ${JSON.stringify(['./', ...files])};`);
      writeFileSync(join(outDir, 'sw.js'), sw);
    },
  };
}

// Relative base so the same build runs from file-like origins inside Capacitor and as a PWA.
export default defineConfig({
  base: './',
  define: { __AFTERLIGHT_BUILD__: JSON.stringify(pkg.version) },
  plugins: [pwa()],
  build: {
    target: 'es2020',
    outDir: 'dist',
    sourcemap: false,
    chunkSizeWarningLimit: 1300,
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (id.includes('node_modules/three')) return 'three';
          return undefined;
        },
      },
    },
  },
  server: { host: true, port: 5173 },
  preview: { host: true, port: 4173, strictPort: true },
});
