#!/usr/bin/env python3
"""Redraw the fire-extinguisher inspection sheet (A5 portrait) as real text/lines and
render it to assets/bg/I-01.jpg at 450 dpi. Run from the app root:  python3 tools/make_inspection_sheet.py
Needs: playwright (chromium), pillow."""
import os, pathlib
from playwright.sync_api import sync_playwright
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
FONTS = ROOT / 'fonts'
DPI = 450
ROWS = 12

HTML = """<!doctype html><html lang="th"><head><meta charset="utf-8"><style>
@font-face{font-family:FCV;font-weight:400;src:url('file://%(f)s/FCVisionRounded-Regular.ttf')}
@font-face{font-family:FCV;font-weight:700;src:url('file://%(f)s/FCVisionRounded-Bold.ttf')}
@font-face{font-family:FCV;font-weight:900;src:url('file://%(f)s/FCVisionRounded-Heavy.ttf')}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:148mm;height:210mm;background:#fff;font-family:FCV,sans-serif;color:#000;font-size:3.7mm;line-height:1.15}
.frame{position:absolute;left:8mm;top:8mm;width:132mm;height:194mm;border:.5mm solid #000;display:flex;flex-direction:column}
.head{position:relative;height:28mm;display:flex;align-items:center}
.logo{position:absolute;left:3mm;top:3.5mm;width:27mm;height:16.5mm;border-radius:2.2mm;background:#f17843;color:#fff;
  font-weight:900;font-size:7.4mm;line-height:.82;letter-spacing:.2mm;display:flex;flex-direction:column;align-items:center;justify-content:center}
.titles{margin-left:34mm;width:94mm;text-align:center}
.titles b{display:block;font-size:5mm;font-weight:700}
.titles span{display:block;margin-top:2.6mm;font-size:4.1mm}
.row{display:flex;align-items:flex-end;height:7.5mm;padding:0 2.5mm 1.3mm;white-space:nowrap;border-top:0}
.fill{flex:1;border-bottom:.25mm dotted #000;height:3mm;margin:0 1.5mm}
.box{display:inline-block;width:3.6mm;height:3.6mm;border:.3mm solid #000;margin:0 1.6mm 0 1.6mm;position:relative;top:.5mm}
table{border-collapse:collapse;border-style:hidden;table-layout:fixed;width:131mm}
td,th{border:.3mm solid #000;text-align:center;font-weight:400;height:6.5mm;padding:0}
th{height:7.5mm;font-weight:700;font-size:3.7mm}
.table-top td,.table-top th{border-top:.4mm solid #000}
.lower{flex:1;display:flex;flex-direction:column;border-top:.4mm solid #000;padding-bottom:1.5mm}
.lower h3{text-align:center;font-size:3.9mm;font-weight:700;text-decoration:underline;margin-top:2.2mm}
svg{display:block;margin:0 auto}
.note{text-align:center;font-size:3.2mm;margin-top:.4mm}
.rules{padding:0 3mm;margin-top:1.8mm;font-size:3.5mm}
.rules h4{font-size:3.6mm;font-weight:700;text-decoration:underline;margin-bottom:1mm}
.rules p{margin-top:.9mm}.rules u{font-weight:700}
sub{font-size:.62em;vertical-align:baseline;position:relative;top:.5mm}
</style></head><body><div class="frame">
<div class="head"><div class="logo"><span>Riki</span><span>Riki</span></div>
 <div class="titles"><b>บันทึกตรวจสอบสภาพถังดับเพลิง</b><span>รายละเอียดถังดับเพลิง</span></div></div>
<div class="row" style="border-top:0"><span>ตำแหน่งติดตั้ง</span><span class="fill"></span><span>สาขา</span><span class="fill" style="flex:.75"></span></div>
<div class="row" style="height:8mm"><span>ประเภทถัง :</span><i class="box"></i><span>CO<sub>2</sub></span><i class="box" style="margin-left:4mm"></i><span>ผงเคมีแห้ง</span><i class="box" style="margin-left:4mm"></i><span>อื่นๆ</span><span class="fill"></span></div>
<table class="table-top"><colgroup><col style="width:22mm"><col style="width:17mm"><col style="width:20mm"><col style="width:21mm"><col style="width:16mm"><col style="width:16mm"><col style="width:19mm"></colgroup>
<tr><th rowspan="2">วันที่ตรวจ</th><th colspan="5">เกณฑ์การตรวจสอบ</th><th rowspan="2">ผู้ตรวจ</th></tr>
<tr><th>สลัก</th><th>คันบังคับ</th><th>สภาพถัง</th><th>สายฉีด</th><th>เกจวัด</th></tr>
%(rows)s</table>
<div class="lower"><h3>สภาพถังปกติ</h3>
<svg width="126mm" height="36mm" viewBox="0 0 126 36" font-family="FCV" font-size="3.4">
<defs><marker id="a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10z"/></marker></defs>
<g transform="translate(-3 0)">
<path d="M58 15.6 Q58 12.4 62 12 L70 12 Q74 12.4 74 15.6 L74 33 Q74 35 72 35 L60 35 Q58 35 58 33 Z" fill="#d62a2a" stroke="#9a1c1c" stroke-width=".3"/>
<path d="M60 14 Q60 13 62 12.8 L63.5 12.8 L63.5 34 L60 34Z" fill="#ffffff" opacity=".14"/>
<rect x="59.4" y="17.5" width="13.2" height="9" fill="#f4f4f4" stroke="#8a8a8a" stroke-width=".2"/>
<g stroke="#9a9a9a" stroke-width=".35"><path d="M60.6 19.8h10.8M60.6 21.5h10.8M60.6 23.2h7"/></g>
<rect x="59.4" y="28.5" width="13.2" height="3" fill="#f4f4f4" stroke="#8a8a8a" stroke-width=".2"/>
<rect x="63.4" y="8.6" width="5.2" height="3.8" fill="#b52020"/>
<rect x="61.4" y="5.6" width="9.2" height="3.6" rx=".9" fill="#c62525" stroke="#8d1717" stroke-width=".25"/>
<path d="M60.6 5.6 L74.6 3.6 L75 5.2 L62 7.4Z" fill="#d62a2a" stroke="#8d1717" stroke-width=".25"/>
<path d="M63.6 9.4 L75 11.6 L74.6 12.8 L63 10.8Z" fill="#d62a2a" stroke="#8d1717" stroke-width=".25"/>
<circle cx="61.4" cy="4.4" r="1.7" fill="none" stroke="#d62a2a" stroke-width=".55"/>
<circle cx="68.8" cy="7.4" r="1.6" fill="#fff" stroke="#333" stroke-width=".35"/><path d="M68.8 7.4 L69.6 6.4" stroke="#c00" stroke-width=".3"/>
<path d="M62 7.2 C55.5 5.6 53.6 10.5 53.6 17 C53.6 23 55.2 28 56.2 32" stroke="#1b1b1b" stroke-width="1.6" fill="none" stroke-linecap="round"/>
<rect x="54.6" y="31" width="3.4" height="4.6" rx=".9" fill="#1b1b1b"/>
</g>
<g stroke="#000" stroke-width=".35" marker-end="url(#a)" fill="none">
 <path d="M42 4.4 H56.6"/><path d="M99 3.8 H73.2"/><path d="M99 9.6 L68.4 7.6"/><path d="M42 23 H50.2"/></g>
<text x="14" y="5.6">สลักล็อก</text><text x="101" y="4.9">คันบังคับ</text><text x="101" y="11">เกจความดัน</text><text x="22" y="24.2">สายฉีด</text>
</svg>
<div class="note">*หมายเหตุ: ถังดับเพลิงชนิดคาร์บอนไม่มีเกจความดัน</div>
<div class="rules"><h4>ข้อปฏิบัติ</h4>
<p>1. ตรวจสอบถังดับเพลิง<u>ทุกเดือน</u> และลงชื่อกำกับด้วยตัวเอง</p>
<p>2. หากพบสิ่งผิดปกติให้บันทึกความผิดปกตินั้น และส่งเอกสารให้ จป. ทันที</p></div>
</div></div></body></html>"""

rows = ''.join('<tr>' + '<td></td>' * 7 + '</tr>' for _ in range(ROWS))
html = HTML % {'f': FONTS.as_posix(), 'rows': rows}
HEAD, REST = html.split('</style></head><body>')
INNER = REST.replace('</body></html>', '')
K = 0.70710678  # A5 -> A6
CELL = ('.cell{position:absolute;width:148mm;height:210mm;transform:scale(%s);transform-origin:0 0}'
        '.cut{position:absolute;background:none;border:0 dashed #888}'
        '.cv{left:105mm;top:0;height:297mm;border-left-width:.2mm}.ch{top:148.5mm;left:0;width:210mm;border-top-width:.2mm}') % K
A5 = HEAD + '</style></head><body>' + INNER + '</body></html>'
A4 = (HEAD.replace('html,body{width:148mm;height:210mm;', 'html,body{width:210mm;height:297mm;') + CELL +
      '</style></head><body>' +
      ''.join('<div class="cell" style="left:%smm;top:%smm">%s</div>' % (x, y, INNER) for x, y in ((0, 0), (105, 0), (0, 148.5), (105, 148.5))) +
      '<div class="cut cv"></div><div class="cut ch"></div></body></html>')

def render(doc, name, w_mm, h_mm, vw, vh, out):
    f = ROOT / 'tools' / name
    f.write_text(doc, encoding='utf8')
    W, H = round(w_mm / 25.4 * DPI), round(h_mm / 25.4 * DPI)
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={'width': vw, 'height': vh}, device_scale_factor=DPI / 96)
        pg.goto('file://' + f.as_posix())
        pg.evaluate('document.fonts.ready'); pg.wait_for_timeout(600)
        pg.screenshot(path='/tmp/sheet.png')
        b.close()
    im = Image.open('/tmp/sheet.png').convert('RGB').crop((0, 0, W, H))
    im.save(ROOT / 'assets' / 'bg' / out, quality=92, dpi=(DPI, DPI))
    im.resize((W // 4, H // 4), Image.LANCZOS).save('/tmp/prev_' + out.replace('.jpg', '.png'))
    print('ok', out, im.size, os.path.getsize(ROOT / 'assets' / 'bg' / out))

render(A5, 'inspection_sheet.html', 148, 210, 560, 795, 'I-01.jpg')
render(A4, 'inspection_sheet_a4x4.html', 210, 297, 795, 1124, 'I-02.jpg')
