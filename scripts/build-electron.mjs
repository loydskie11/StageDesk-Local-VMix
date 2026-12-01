import { build } from 'esbuild';
import { cpSync, mkdirSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');
const outDir = resolve(rootDir, 'dist-electron');

mkdirSync(outDir, { recursive: true });

await Promise.all([
  build({
    entryPoints: [resolve(rootDir, 'electron/main.ts')],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node20',
    outfile: resolve(outDir, 'main.cjs'),
    external: ['electron'],
    sourcemap: true,
  }),
  build({
    entryPoints: [resolve(rootDir, 'electron/preload.ts')],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node20',
    outfile: resolve(outDir, 'preload.cjs'),
    external: ['electron'],
    sourcemap: true,
  }),
]);

const scriptsSrc = resolve(rootDir, 'electron/scripts');
const scriptsDst = resolve(outDir, 'scripts');
if (existsSync(scriptsSrc)) {
  cpSync(scriptsSrc, scriptsDst, { recursive: true });
}

console.log('[build-electron] Built main.cjs, preload.cjs, and copied scripts/');
