#!/usr/bin/env python3
"""Legt die Laufzeit-Bibliotheken lokal unter vendor/ ab (keine Abhängigkeit von CDN oder Google Fonts).
Aufruf:  python3 tools/vendor.py            (lädt die Pakete per `npm pack` aus der npm-Registry)
         python3 tools/vendor.py <ordner>   (nutzt bereits entpackte Pakete: <ordner>/three/package, <ordner>/inter/package)
Kopiert nur die Dateien, die die App wirklich lädt (Abhängigkeiten der Three.js-Erweiterungen werden aufgelöst)."""
import os, re, shutil, subprocess, sys, tempfile, tarfile, glob
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
THREE_VERSION, INTER_VERSION = '0.169.0', '5.3.0'
ENTRY = ['controls/OrbitControls.js', 'renderers/CSS2DRenderer.js', 'geometries/RoundedBoxGeometry.js', 'utils/BufferGeometryUtils.js',
         'postprocessing/EffectComposer.js', 'postprocessing/RenderPass.js', 'postprocessing/GTAOPass.js', 'postprocessing/UnrealBloomPass.js',
         'postprocessing/OutputPass.js', 'postprocessing/Pass.js', 'shaders/HorizontalBlurShader.js', 'shaders/VerticalBlurShader.js',
         'exporters/GLTFExporter.js', 'exporters/USDZExporter.js', 'loaders/GLTFLoader.js']

def fetch(tmp):
    for spec, name in [(f'three@{THREE_VERSION}', 'three'), (f'@fontsource-variable/inter@{INTER_VERSION}', 'inter')]:
        out = subprocess.run(['npm', 'pack', spec, '--silent'], cwd=tmp, capture_output=True, text=True, check=True).stdout.strip().splitlines()[-1]
        os.makedirs(os.path.join(tmp, name), exist_ok=True)
        with tarfile.open(os.path.join(tmp, out)) as t: t.extractall(os.path.join(tmp, name), filter='data')

def main():
    src = sys.argv[1] if len(sys.argv) > 1 else None
    tmp = None
    if not src: tmp = tempfile.mkdtemp(); fetch(tmp); src = tmp
    three, inter = os.path.join(src, 'three', 'package'), os.path.join(src, 'inter', 'package')
    dst = os.path.join(ROOT, 'vendor'); shutil.rmtree(dst, ignore_errors=True)
    # Three.js: Kern + benötigte Erweiterungen samt ihren relativen Importen
    jsm = os.path.join(three, 'examples', 'jsm'); todo, seen = list(ENTRY), set()
    while todo:
        rel = os.path.normpath(todo.pop()); 
        if rel in seen: continue
        seen.add(rel); code = open(os.path.join(jsm, rel), encoding='utf-8').read()
        for imp in re.findall(r"""(?:from|import)\s*\(?\s*['"](\.{1,2}/[^'"]+)['"]""", code):
            todo.append(os.path.normpath(os.path.join(os.path.dirname(rel), imp)))
    for rel in sorted(seen):
        os.makedirs(os.path.join(dst, 'three', 'examples', 'jsm', os.path.dirname(rel)), exist_ok=True)
        shutil.copy(os.path.join(jsm, rel), os.path.join(dst, 'three', 'examples', 'jsm', rel))
    os.makedirs(os.path.join(dst, 'three', 'build'), exist_ok=True)
    shutil.copy(os.path.join(three, 'build', 'three.module.js'), os.path.join(dst, 'three', 'build'))
    shutil.copy(os.path.join(three, 'LICENSE'), os.path.join(dst, 'three', 'LICENSE'))
    # Schrift Inter (variabel, SIL Open Font License): Lateinisch + Lateinisch erweitert
    fd = os.path.join(dst, 'fonts'); os.makedirs(fd, exist_ok=True)
    for f in ['inter-latin-wght-normal.woff2', 'inter-latin-ext-wght-normal.woff2']: shutil.copy(os.path.join(inter, 'files', f), fd)
    shutil.copy(os.path.join(inter, 'LICENSE'), os.path.join(fd, 'LICENSE-Inter-OFL.txt'))
    css = open(os.path.join(inter, 'wght.css'), encoding='utf-8').read()
    faces = [b for b in re.findall(r'/\* inter-(latin(?:-ext)?)-wght-normal \*/\s*(@font-face\s*\{[^}]*\})', css)]
    with open(os.path.join(fd, 'inter.css'), 'w', encoding='utf-8') as o:
        o.write('/* Inter (variabel) – lokal ausgeliefert, SIL Open Font License 1.1 (LICENSE-Inter-OFL.txt) */\n')
        for name, face in faces: o.write(face.replace("'Inter Variable'", "'Inter'").replace('./files/', './') + '\n')
    n = sum(len(fs) for _, _, fs in os.walk(dst)); size = sum(os.path.getsize(os.path.join(r, f)) for r, _, fs in os.walk(dst) for f in fs)
    print(f'vendor/: {n} Dateien, {size / 1e6:.1f} MB (Three.js {THREE_VERSION}: {len(seen)} Erweiterungsdateien)')
    if tmp: shutil.rmtree(tmp, ignore_errors=True)
main()
