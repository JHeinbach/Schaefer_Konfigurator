/* =====================================================================
   SCHÄFER Konfigurator Live – Rack-Konfigurator: Bibliotheken
   ---------------------------------------------------------------------
   Inhalt
     1. Three.js und Zusatzmodule aus /vendor (Importmap in 00-head.html)
     2. Ansichtsführung des Kundenkonfigurators (public/assets/js/view-guidance.js), Serveranfragen (request.js)
     3. Anordnung des Produkts (public/assets/js/anordnung.js): Reihenfolge, Bezeichnungen, Ausblenden
   Alle Bausteine rack/src/NN-*.js ergeben zusammen EIN Modul (server/lib/rack.js).
   ===================================================================== */
import * as THREE from 'three';
import '/assets/js/auswahl.js';   // einheitliche Auswahlmenüs statt der eingebauten von macOS/Windows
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
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createViewFollower, observeViewSections, rackFeatureView, rackSectionKey } from '/assets/js/view-guidance.js';
import { createSectionProgress } from '/assets/js/section-progress.js';
import { requestJson } from '/assets/js/request.js';

import { createRackDoors } from '/assets/js/rack-doors.js';
import { createModelButtonLayer } from '/assets/js/model-buttons.js';
import { rackPresentation, restoreRackDoors } from '/assets/js/rack-presentation.js';
import { serveEditorPreview } from '/assets/js/editor-preview.js';
import { createProductDrawer, productPhotos } from '/assets/js/product-drawer.js';
import { snapSliderHtml, initSnapSliders } from '/assets/js/snap-slider.js';

import { createProductStage } from '/assets/js/product-stage.js';
import { createStageFloat } from '/assets/js/stage-float.js';

import * as ProductEngine from '/shared/engine.js';
import { typeKeyBlock } from '/assets/js/type-key.js';

import { createCharacteristicRenderer } from '/assets/js/characteristic-renderer.js';
import { createAnordnung } from '/assets/js/anordnung.js';
import { RAL_COLORS } from '/shared/builders-meta.js';

import { raumVerbindung, raumMomentaufnahme } from '/assets/js/raum-uebergabe.js';

import { angefangeneKonfigurationen } from '/assets/js/angefangen.js';
