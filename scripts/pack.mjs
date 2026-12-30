/** Builds the game for a portal, checks it against the rules that can be checked here, and packs it into a ZIP to upload: `node scripts/pack.mjs youtube|crazygames`. */
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { crc32, deflateRawSync } from 'node:zlib';

const PORTAL = process.argv[2], RULES = {
  youtube: { hosts: ['www.youtube.com'], banned: ['visibilitychange', 'navigator.language', 'document.cookie', 'indexedDB'], first: true },
  crazygames: { hosts: ['sdk.crazygames.com'], banned: ['requestFullscreen(', 'document.cookie'], first: false },
}, rules = RULES[PORTAL];
if (!rules) { console.error(`Which portal? ${Object.keys(RULES).join(' or ')}`); process.exit(1); }
const OUT = `dist-${PORTAL}`, ZIP = `wobbins-eggventure-${PORTAL}.zip`, MIB = 1024 * 1024;
const built = spawnSync('npx', ['vite', 'build', '--outDir', OUT], { stdio: 'inherit', env: { ...process.env, VITE_PORTAL: PORTAL } });
if (built.status) process.exit(built.status ?? 1);

const walk = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p]; });
const files = walk(OUT).map((p) => ({ name: relative(OUT, p).replaceAll('\\', '/'), data: readFileSync(p) })), wrong = [];
const total = files.reduce((n, f) => n + f.data.length, 0), html = files.find((f) => f.name === 'index.html').data.toString();
if (total >= 15 * MIB) wrong.push('larger than the 15 MiB advised for a first download');
// w3.org and phaser.io are never fetched: a namespace, and a line in Phaser's console banner, which is off.
for (const f of files) {
  if (!/^[\w./-]+$/.test(f.name)) wrong.push(`file name not allowed: ${f.name}`);
  if (f.data.length >= 30 * MIB) wrong.push(`${f.name} is 30 MiB or more`);
  if (!/\.(js|css|html)$/.test(f.name)) continue;
  const text = f.data.toString();
  for (const u of new Set(text.match(/https?:\/\/[\w.-]+/g))) if (![...rules.hosts, 'www.w3.org', 'phaser.io'].includes(u.split('//')[1])) wrong.push(`${f.name} mentions ${u}`);
  for (const w of rules.banned) if (text.includes(w)) wrong.push(`${f.name} uses ${w}`);
}
if (/(src|href)="\//.test(html)) wrong.push('index.html has an absolute path');
if (rules.first && !(html.indexOf('youtube.com/game_api/v1') > 0 && html.indexOf('youtube.com/game_api/v1') < html.indexOf('type="module"'))) wrong.push("YouTube's script must come before the game's");
if (wrong.length) { console.error(`Not packed:\n- ${wrong.join('\n- ')}`); process.exit(1); }

const u16 = (...n) => { const b = Buffer.alloc(n.length * 2); n.forEach((v, i) => b.writeUInt16LE(v, i * 2)); return b; }, u32 = (...n) => { const b = Buffer.alloc(n.length * 4); n.forEach((v, i) => b.writeUInt32LE(v >>> 0, i * 4)); return b; };
const parts = [], index = [];
let at = 0;
for (const { name, data } of files) {
  const body = deflateRawSync(data, { level: 9 }), title = Buffer.from(name), about = Buffer.concat([u16(20, 0, 8, 0, 0x21), u32(crc32(data), body.length, data.length), u16(title.length, 0)]);
  const part = Buffer.concat([u32(0x04034b50), about, title, body]);
  index.push(u32(0x02014b50), u16(20), about, u16(0, 0, 0), u32(0, at), title);
  parts.push(part); at += part.length;
}
const list = Buffer.concat(index);
writeFileSync(ZIP, Buffer.concat([...parts, list, u32(0x06054b50), u16(0, 0, files.length, files.length), u32(list.length, at), u16(0)]));
console.log(`${ZIP}: ${files.length} files, ${(total / MIB).toFixed(2)} MiB unpacked, ${(statSync(ZIP).size / MIB).toFixed(2)} MiB packed. Entry point: index.html`);
