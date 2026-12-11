#!/usr/bin/env node
// Generates the Android launcher icons from the procedural icon (scripts/icon.mjs):
//   res/mipmap-<dpi>/ic_launcher.png and ic_launcher_round.png (legacy launchers, API < 26)
//   res/drawable/ic_launcher_foreground.xml (vector foreground of the adaptive icon)
//   res/mipmap-anydpi-v26/ic_launcher.xml and ic_launcher_round.xml, res/values/ic_launcher_background.xml
// With --pwa <dir> it also writes the PWA icons into <dir> (the Vite build does this by itself).
// Usage: node scripts/gen-icons.mjs [--android android] [--pwa dist]
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { adaptiveForegroundXml, iconPng, pwaIcons } from './icon.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : fallback; };

const DENSITIES = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
const BACKGROUND = '#080C16';

function write(file, data) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, data);
}

function android(dir) {
  const res = join(ROOT, dir, 'app', 'src', 'main', 'res');
  if (!existsSync(res)) {
    console.error(`no Android project at ${res}: run \`npx cap add android\` first`);
    process.exit(1);
  }
  for (const [dpi, size] of Object.entries(DENSITIES)) {
    const folder = join(res, 'mipmap-' + dpi);
    // the Capacitor template ships bitmap foregrounds; the vector drawable replaces them
    for (const f of existsSync(folder) ? readdirSync(folder) : []) if (f.startsWith('ic_launcher_foreground')) rmSync(join(folder, f));
    write(join(folder, 'ic_launcher.png'), iconPng(size, { corner: 0.16 }));
    write(join(folder, 'ic_launcher_round.png'), iconPng(size, { round: true }));
  }
  write(join(res, 'drawable', 'ic_launcher_foreground.xml'), adaptiveForegroundXml());
  const adaptive = [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">',
    '    <background android:drawable="@color/ic_launcher_background"/>',
    '    <foreground android:drawable="@drawable/ic_launcher_foreground"/>',
    '    <monochrome android:drawable="@drawable/ic_launcher_foreground"/>',
    '</adaptive-icon>',
    '',
  ].join('\n');
  write(join(res, 'mipmap-anydpi-v26', 'ic_launcher.xml'), adaptive);
  write(join(res, 'mipmap-anydpi-v26', 'ic_launcher_round.xml'), adaptive);
  write(join(res, 'values', 'ic_launcher_background.xml'), `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${BACKGROUND}</color>\n</resources>\n`);
  console.log(`android icons written to ${res}`);
}

function pwa(dir) {
  for (const [name, bytes] of Object.entries(pwaIcons())) write(join(ROOT, dir, name), bytes);
  console.log(`PWA icons written to ${join(ROOT, dir)}`);
}

const androidDir = opt('--android', args.includes('--pwa') ? null : 'android');
const pwaDir = opt('--pwa', null);
if (androidDir) android(androidDir);
if (pwaDir) pwa(pwaDir);
