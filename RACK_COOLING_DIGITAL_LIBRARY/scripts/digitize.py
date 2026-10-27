"""Read all supplied PDFs, preserve page text/tables and drawing references."""
import hashlib, json, subprocess
from pathlib import Path
from pypdf import PdfReader
import pdfplumber
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
FILES = ['IT_Rack_D.pdf','IT_Cooling_DE.pdf','manual-sidecooler_cw-20220909.pdf','quickstartguide-sidecooler-cw_20170704de.pdf','sidecooler-cw-vergroesserter-wue_pdb201906.pdf']
index=[]
for name in FILES:
    bundled=ROOT/'sources/originals'/name
    src=bundled if bundled.exists() else Path.home()/'Downloads'/name
    reader=PdfReader(src)
    stem=src.stem
    pages=[]
    with pdfplumber.open(src) as doc:
        for i,p in enumerate(doc.pages,1):
            txt=p.extract_text(layout=False) or ''
            tables=p.extract_tables() if name in FILES[:2] else []
            rec={'pdf':name,'pdf_page':i,'text':txt,'tables':tables,'width_pt':float(p.width),'height_pt':float(p.height)}
            pages.append(rec)
    (ROOT/'sources/text'/f'{stem}.json').write_text(json.dumps(pages,ensure_ascii=False,indent=2))
    (ROOT/'sources/text'/f'{stem}.txt').write_text('\n\n'.join(f'=== PDF PAGE {p["pdf_page"]} ===\n{p["text"]}' for p in pages))
    thumbdir=ROOT/'sources/pages'/stem
    thumbdir.mkdir(exist_ok=True)
    subprocess.run(['pdftoppm','-scale-to','450','-jpeg','-jpegopt','quality=80',str(src),str(thumbdir/'page')],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    thumbs=sorted(thumbdir.glob('page-*.jpg'))
    for start in range(0,len(thumbs),24):
        sheet=Image.new('RGB',(6*245,4*365),'#e9e9e9');d=ImageDraw.Draw(sheet)
        for n,f in enumerate(thumbs[start:start+24]):
            im=Image.open(f);im.thumbnail((235,335));x=(n%6)*245;y=(n//6)*365
            sheet.paste(im,(x,y+22));d.text((x+5,y+4),f'{name} | PDF {start+n+1}',fill='black')
        sheet.save(ROOT/'sources/pages'/f'{stem}_contact_{start+1:03d}.jpg',quality=90)
    index.append({'id':stem,'filename':name,'original_path':str(src),'bundled_path':str(bundled.relative_to(ROOT)) if bundled.exists() else None,'sha256':hashlib.sha256(src.read_bytes()).hexdigest(),'pages':len(pages),'size_bytes':src.stat().st_size,'extraction':'pdfplumber page text and detected tables; original remains authoritative'})
    print(name,len(pages), 'pages extracted',flush=True)
(ROOT/'sources/index.json').write_text(json.dumps(index,ensure_ascii=False,indent=2))
