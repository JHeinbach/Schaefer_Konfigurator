from pathlib import Path
import json
from jsonschema import Draft202012Validator
ROOT=Path(__file__).resolve().parents[1]
schema=json.loads((ROOT/'schemas/kit.schema.json').read_text());kit=json.loads((ROOT/'exports/kit.json').read_text())
errors=[str(e) for e in Draft202012Validator(schema).iter_errors(kit)]
paths=[]
for m in kit['modules']:
 p=(ROOT/'exports'/m['glb']).resolve();paths.append({'id':m['id'],'file':m['glb'],'exists':p.is_file(),'inside_library':p.is_relative_to(ROOT)})
sources=[]
for s in kit['sources']:
 p=(ROOT/'exports'/s['file']).resolve();sources.append({'file':s['file'],'exists':p.is_file(),'inside_library':p.is_relative_to(ROOT)})
passed=not errors and all(x['exists'] and x['inside_library'] for x in paths+sources) and len({m['id'] for m in kit['modules']})==len(kit['modules'])
report={'pass':passed,'schema_errors':errors,'modules':len(paths),'module_paths':paths,'source_paths':sources}
(ROOT/'qa/kit-schema.json').write_text(json.dumps(report,indent=2));print('KIT_SCHEMA',passed,'modules',len(paths),'errors',len(errors))
if not passed:raise RuntimeError('Invalid kit schema or unresolved paths')
