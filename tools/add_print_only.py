#!/usr/bin/env python3
"""Add a print-only design (no input boxes) from a PDF. Idempotent.
usage: add_print_only.py <pdf> <id> <category> <categoryLabel> <sizeCode> <sizeLabel>"""
import json, subprocess, sys, os
pdf, tid, cat, catlabel, sizecode, sizelabel = sys.argv[1:7]
out = f'assets/bg/{tid}'
subprocess.check_call(['pdftoppm','-jpeg','-jpegopt','quality=90','-r',os.environ.get('DPI','220'),'-singlefile',pdf,out])
info = subprocess.check_output(['pdfinfo',pdf]).decode()
w,h = [float(x) for x in info.split('Page size:')[1].split('pts')[0].replace('x',' ').split()]
d = json.load(open('data/templates.json'))
d[tid] = {"id":tid,"category":cat,"categoryLabel":catlabel,"sizeCode":sizecode,"sizeLabel":sizelabel,
          "page":[w,h],"images":[{"file":f"assets/bg/{tid}.jpg","x":0,"y":0,"w":w,"h":h}],"shapes":[],"boxes":[]}
json.dump(d, open('data/templates.json','w'), ensure_ascii=False, indent=1)
print('added', tid, w, h, os.path.getsize(out+'.jpg'))
