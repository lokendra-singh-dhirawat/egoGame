/** Joins screenshots into one picture: `node scripts/sheet.mjs out.png columns width a.png b.png ...` */
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
const [out, cols, width, ...files] = process.argv.slice(2);
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: cols * width, height: 100 } });
await p.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(${cols},1fr)">${files.map((f) => `<img style="width:100%" src="data:image/png;base64,${readFileSync(f, 'base64')}">`).join('')}`);
await p.screenshot({ path: out, fullPage: true });
await b.close();
