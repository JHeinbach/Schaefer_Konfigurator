#!/bin/sh
# Baut die eigenständige index.html aus den Quellteilen in src/
cd "$(dirname "$0")"
{
  cat src/01-head.html
  echo '<script type="module">'
  echo "import * as THREE from 'three';"
  echo "import { OrbitControls } from 'three/addons/controls/OrbitControls.js';"
  echo "import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';"
  echo "import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';"
  echo "import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';"
  cat src/02-data.js src/03-scene.js src/035-overview.js src/04-ui.js
  echo '</script>'
  echo '</body>'
  echo '</html>'
} > index.html
echo "index.html gebaut ($(wc -c < index.html) Bytes)"
