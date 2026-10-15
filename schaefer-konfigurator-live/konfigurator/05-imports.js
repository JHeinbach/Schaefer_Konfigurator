/* =====================================================================
   IMPORTE – Bibliotheken für das App-Skript des Konfigurators
   ---------------------------------------------------------------------
   Inhalt
     1. three.js und Zusatzmodule (Steuerung, Nachbearbeitung, Shader)
     2. Regel-Engine und Baukasten-Metadaten (/shared)
     3. 3D-Baukästen und GLB-Lader (buildModel, setGlbOptions) und Material-Bausteine
     4. Kulissen mit Requisiten für die belebten Räume (Werkhalle, Sozialraum)
   Die Bausteine 05–79 werden von tools/build-konfigurator.mjs zu EINEM Modul
   in public/konfigurator.html zusammengesetzt (Reihenfolge = Dateiname).
   ===================================================================== */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { HorizontalBlurShader } from 'three/addons/shaders/HorizontalBlurShader.js';
import { VerticalBlurShader } from 'three/addons/shaders/VerticalBlurShader.js';
import * as Engine from '/shared/engine.js';
import { configurationView } from '/shared/configuration-view.js';
import { RAL_COLORS, resolveModelParams } from '/shared/builders-meta.js';
import { buildModel, setGlbOptions } from '/assets/js/builders/index.js';
import { initKit, defineMaterials as defineKitMaterials } from '/assets/js/kit.js';
import { buildSet as buildKulisse, disposeSet as disposeKulisse } from '/assets/js/kulissen.js';
