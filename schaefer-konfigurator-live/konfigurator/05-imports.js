/* =====================================================================
   IMPORTE – Bibliotheken für das App-Skript des Konfigurators
   ---------------------------------------------------------------------
   Inhalt
     1. three.js und Zusatzmodule (Steuerung, Nachbearbeitung, Shader)
     2. Regel-Engine und Baukasten-Metadaten (/shared), Anordnung des Produkts (anordnung.js), Produktbild (produktfotos.js)
     3. 3D-Baukästen und GLB-Lader (buildModel, setGlbOptions) und Material-Bausteine
   Die Bausteine 05–79 werden von tools/build-konfigurator.mjs zu EINEM Modul
   in public/konfigurator.html zusammengesetzt (Reihenfolge = Dateiname).
   ===================================================================== */
import { TEXTURES } from '/shared/surface-library.js';
import '/assets/js/auswahl.js';   // einheitliche Auswahlmenüs statt der eingebauten von macOS/Windows
import { loadSurfaceLibrary } from '/assets/js/surface-library.js';
import { draftRecovery } from '/assets/js/draft-recovery.js';
import { requestJson } from '/assets/js/request.js';
import { modelDimensions } from '/shared/model-dimensions.js';
import { animationSections } from '/shared/animation-menu.js';
import { createModelButtonLayer } from '/assets/js/model-buttons.js';
import { packSelection, unpackSelection } from '/assets/js/share-state.js';
import * as THREE from 'three';
import { createPriceCounter } from '/assets/js/price-counter.js';
import { createProductControls } from '/assets/js/product-controls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createRoomScenery } from '/assets/js/room-scenes.js';
import { elapsedProgress, createWheelMotion, sampleCameraPath, nearestAngle } from '/assets/js/camera-framing.js';
import * as Engine from '/shared/engine.js';
import { typeKeyBlock, sapParts } from '/assets/js/type-key.js';
import { featureView, focusSection, createViewFollower, observeViewSections } from '/assets/js/view-guidance.js';
import { createSectionProgress } from '/assets/js/section-progress.js';
import { RAL_COLORS, resolveModelParams } from '/shared/builders-meta.js';
import { buildModel, setGlbOptions, hasExampleContent } from '/assets/js/builders/index.js';
import { initKit, defineMaterials as defineKitMaterials } from '/assets/js/kit.js';

import { serveEditorPreview } from '/assets/js/editor-preview.js';

import { createProductStage } from '/assets/js/product-stage.js';
import { createStageFloat } from '/assets/js/stage-float.js';
import { createProductDrawer, productPhotos } from '/assets/js/product-drawer.js';
import { snapSliderHtml, initSnapSliders } from '/assets/js/snap-slider.js';

import { createCharacteristicRenderer } from '/assets/js/characteristic-renderer.js';
import { createAnordnung } from '/assets/js/anordnung.js';   // Anordnung des Produkts: Reihenfolge, Bezeichnungen, Ausblenden
import { produktBild } from '/shared/produktfotos.js';

import { raumVerbindung, raumMomentaufnahme } from '/assets/js/raum-uebergabe.js';

import { angefangeneKonfigurationen } from '/assets/js/angefangen.js';
