"""Bundle original evidence and native embedded PDF visuals without redrawing."""
from pathlib import Path
import json,shutil,hashlib,io
from PIL import Image
from pypdf import PdfReader
ROOT=Path(__file__).resolve().parents[1]
originals=ROOT/'sources/originals';originals.mkdir(exist_ok=True);images=ROOT/'sources/images';images.mkdir(exist_ok=True)
index=json.loads((ROOT/'sources/index.json').read_text());visuals=[];seen={}
for doc in index:
 src=Path(doc['original_path']);dst=originals/doc['filename']
 if not src.exists():src=dst
 if not dst.exists():shutil.copy2(src,dst)
 assert hashlib.sha256(dst.read_bytes()).hexdigest()==doc['sha256']
 doc['bundled_path']=str(dst.relative_to(ROOT))
 for i,page in enumerate(PdfReader(src).pages,1):
  for im in page.images:
   try:
    pic=Image.open(io.BytesIO(im.data));w,h=pic.size
    if w<120 or h<100:continue
    digest=hashlib.sha256(im.data).hexdigest()
    if digest not in seen:
     ext=Path(im.name).suffix or '.png';file=images/(digest[:16]+ext);file.write_bytes(im.data);seen[digest]=str(file.relative_to(ROOT))
    visuals.append({'pdf':doc['filename'],'pdf_page':i,'image_name':im.name,'pixels':[w,h],'sha256':digest,'file':seen[digest],'note':'Native embedded PDF visual. No assumption that photo perspective is orthographic or true scale.'})
   except Exception as e:visuals.append({'pdf':doc['filename'],'pdf_page':i,'image_name':im.name,'extraction_error':type(e).__name__})
 print(doc['filename'],'visual references indexed',flush=True)
(ROOT/'sources/index.json').write_text(json.dumps(index,ensure_ascii=False,indent=2))
(ROOT/'sources/visual-index.json').write_text(json.dumps(visuals,ensure_ascii=False,indent=2))
print('unique native visuals',len(seen),'page occurrences',len(visuals))
