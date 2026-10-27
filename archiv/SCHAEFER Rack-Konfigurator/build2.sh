#!/bin/sh
# Baut die v2-Dateien aus src2/. Aufruf: ./build2.sh [app|dist|test]
#   app  – index.html im Projektordner (Entwicklung, Vorführung)
#   dist – zusätzlich das Auslieferungspaket dist/ für die Veröffentlichung (siehe VEROEFFENTLICHUNG.md)
cd "$(dirname "$0")"
MODE=${1:-app}
IMPORTS="import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { HorizontalBlurShader } from 'three/addons/shaders/HorizontalBlurShader.js';
import { VerticalBlurShader } from 'three/addons/shaders/VerticalBlurShader.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { USDZExporter } from 'three/addons/exporters/USDZExporter.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';"
if [ "$MODE" = "test" ]; then
  { cat src2/00-test-head.html; echo '<script type="module">'; echo "$IMPORTS"; cat src2/10-catalog.js src2/11-products.js src2/12-rules.js src2/20-engine.js src2/30-gfx.js src2/31-devices.js src2/32-rack.js src2/40-stage.js src2/99-test-boot.js; echo '</script></body></html>'; } > test3d.html
  echo "test3d.html gebaut"
else
  # Schutz: ein wörtliches </script> in den Quelltexten würde das eingebettete App-Skript vorzeitig beenden
  if grep -n '</script' src2/[1-8]*.js; then echo "FEHLER: </script> in src2/*.js – bitte als <\\/script> schreiben"; exit 1; fi
  # onerror: scheitert das Laden einer Bibliothek, zeigt die Startprüfung sofort ihren Hinweis
  { cat src2/00-head.html; echo '<script type="module" onerror="window.__rkFailLoad && window.__rkFailLoad()">'; echo "$IMPORTS"; for f in src2/[1-8]*.js; do cat "$f"; echo; done; echo '</script></body></html>'; } > index.html
  echo "index.html gebaut ($(wc -c < index.html) Bytes)"
  if [ "$MODE" = "dist" ]; then
    # Auslieferungspaket für einen beliebigen Webserver/Unterpfad: nur Laufzeitdateien, keine Quellen, Werkzeuge oder Recherche
    rm -rf dist && mkdir -p dist/assets
    cp index.html dist/ && cp -R vendor dist/
    python3 tools/dist_assets.py dist
    echo "dist/ erstellt ($(du -sh dist | cut -f1)) – Inhalt per Upload in das Zielverzeichnis kopieren"
  fi
fi
