#!/usr/bin/env python3
"""Kopiert für das Auslieferungspaket (./build2.sh dist) nur die Bilder, die die App lädt:
Logo, freigestellte Modell-/Vorlagenbilder, Ansichten der Vorlagen laut Manifest und die Optionsbilder.
Veraltete Dateien (frühere Vorlagen, Drehteller) bleiben außen vor."""
import json, os, re, shutil, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
dst = os.path.join(ROOT, sys.argv[1] if len(sys.argv) > 1 else 'dist')
A = lambda *p: os.path.join(ROOT, 'assets', *p)
def cp(rel):
    src = A(*rel.split('/')); out = os.path.join(dst, 'assets', *rel.split('/'))
    os.makedirs(os.path.dirname(out), exist_ok=True); shutil.copy2(src, out)
cat = open(os.path.join(ROOT, 'src2', '10-catalog.js'), encoding='utf-8').read()
models = re.search(r"const MODEL_ORDER = \[([^\]]*)\]", cat).group(1).replace("'", '').replace(' ', '').split(',')
presets = re.findall(r"^  (\w+): \{ model: '", cat, re.M)
man = json.load(open(A('views', 'manifest.json'), encoding='utf-8'))
dirs = sorted({e['dir'] for e in man['entries'].values()})
missing = [k for k in presets if k not in dirs]
cp('schaefer-it-systems-logo.png'); cp('views/manifest.json')
for m in models: cp(f'thumbs/cut-model-{m}.webp')
for k in presets: cp(f'thumbs/cut-preset-{k}.webp')
for d in dirs:
    for f in os.listdir(A('views', d)): cp(f'views/{d}/{f}')
shutil.copytree(A('options'), os.path.join(dst, 'assets', 'options'), dirs_exist_ok=True)
n = sum(len(fs) for _, _, fs in os.walk(os.path.join(dst, 'assets')))
print(f'assets: {n} Dateien · {len(models)} Grundmodelle · {len(presets)} Vorlagen · Ansichten für {len(dirs)} Vorlagen' + (f' · OHNE Ansichten: {missing}' if missing else ''))
if missing: sys.exit(1)
# Auslieferung ohne Entwicklungs-Einträge: der Bildgenerator (nur lokal) lädt Pathtracer-Bibliotheken von jsDelivr –
# im Paket gibt es keine einzige externe Adresse mehr
idx = os.path.join(dst, 'index.html'); html = open(idx, encoding='utf-8').read()
html = re.sub(r', "three/examples/jsm/": "https://[^"]+", "three-mesh-bvh": "https://[^"]+", "three-gpu-pathtracer": "https://[^"]+"', '', html)
html = re.sub(r'<!-- \(three/examples/jsm, three-mesh-bvh[^>]*-->\n', '', html)
open(idx, 'w', encoding='utf-8').write(html)
ext = sorted(set(re.findall(r'https?://(?!www\.w3\.org)[a-z0-9.-]+', html)))
print('externe Adressen in dist/index.html:', ', '.join(ext) or 'keine')
