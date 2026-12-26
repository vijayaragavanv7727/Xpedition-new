import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';

const ROOT = 'C:\\Users\\VIJAYA RAGAVAN\\Desktop\\xpedition\\XPEDITION\\Production';
const require = createRequire(path.join(ROOT, 'package.json'));
const { chromium } = require('@playwright/test');

const auditDir = path.join(ROOT, 'xira', 'vision-lab', 'outputs', 'stage_c_audit');
const tiles = [
  { label: 'SDXL Turbo · dev_01 (512x512)', meta: '35.779s cold · 5083.4 MiB · Solar panel (surface view, clean navy bg)', file: 'images/sdxl-turbo_dev_01.png' },
  { label: 'SDXL Turbo · dev_02 (512x512)', meta: '8.064s warm · 5083.4 MiB · Robotics workshop (strong mood, soft fine details)', file: 'images/sdxl-turbo_dev_02.png' },
  { label: 'INPUT · edit_base_512 / control_ref_512', meta: '512x512 deterministic base (red sphere left + blue cube right)', file: 'inputs/edit_base_512.png' },
  { label: 'InstructPix2Pix · edit_01 (512x512)', meta: '7.988s · 2022.0 MiB · Botanical bg (FAIL: flat green + red sphere leaked green)', file: 'images/instruct-pix2pix_edit_01.png' },
  { label: 'InstructPix2Pix · edit_02 (512x512)', meta: '6.353s · 2021.8 MiB · Library wall (FAIL: brown gradient + bleached both objects)', file: 'images/instruct-pix2pix_edit_02.png' },
  { label: 'ControlNet Canny SDXL · ctrl_01 (768x768)', meta: '49.706s · 7719.4 MiB · Great shape & lighting; material swap (blue sphere / brown cube)', file: 'images/controlnet-canny-sdxl_ctrl_01.png' },
  { label: 'INPUT · enhance_lowres_256 (256x256)', meta: '256x256 input (hardcoded coords cropped shapes; fixed in Stage C.5)', file: 'inputs/enhance_lowres_256.png' },
  { label: 'Lanczos CPU · enh_01 (256->512)', meta: '0.0186s · CPU · Conventional interpolation (blocky curve aliasing)', file: 'images/enhance-lanczos-baseline_enh_01.png' },
  { label: 'Lanczos CPU · enh_02 (256->512)', meta: '0.0178s · CPU · Byte-identical to enh_01 (4x scale bug fixed in C.5)', file: 'images/enhance-lanczos-baseline_enh_02.png' },
];

const cardsHtml = tiles
  .map((t) => {
    const b64 = fs.readFileSync(path.join(auditDir, t.file)).toString('base64');
    return `<div class="card"><img src="data:image/png;base64,${b64}" /><div class="lbl">${t.label}</div><div class="meta">${t.meta}</div></div>`;
  })
  .join('');

const html = `<!doctype html><html><head><style>
  body { margin:0; background:#070d1d; color:#e2e8f0; font-family:Segoe UI,Arial,sans-serif; padding:24px; }
  h1 { margin:0 0 6px; font-size:20px; color:#38bdf8; }
  p { margin:0 0 18px; font-size:12px; color:#94a3b8; }
  .grid { display:grid; grid-template-columns:repeat(3, 380px); gap:18px; }
  .card { background:#0f172a; border:1px solid #1e293b; border-radius:10px; padding:12px; display:flex; flex-direction:column; gap:6px; }
  .card img { width:356px; height:356px; object-fit:contain; background:#020617; border-radius:6px; }
  .lbl { font-size:13px; font-weight:700; color:#f8fafc; }
  .meta { font-size:11px; color:#cbd5e1; line-height:1.4; }
</style></head><body>
  <h1>XPEDITION Phase 3A.2 Stage C — Complete Colab T4 Evidence Contact Sheet (7 Outputs + 2 Unique Inputs)</h1>
  <p>Archive SHA-256: 900d4065d89ab9b8a2bde4ad0af0eafe2fc6542c4aefaac4e6ef9b5d459d457f · 5 Generative Outputs (3 Models) + 2 Conventional Lanczos CPU Outputs · Owner human-review scores remain blank (never fabricated).</p>
  <div class="grid">${cardsHtml}</div>
</body></html>`;

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1240, height: 1560 } });
await page.setContent(html, { waitUntil: 'load' });
const outPath = path.join(auditDir, 'stage_c_complete_contact_sheet.png');
await page.screenshot({ path: outPath, fullPage: true });
await browser.close();
console.log('CREATED:', outPath, fs.statSync(outPath).size, 'bytes');
