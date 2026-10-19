/* =====================================================================
   TESTS – Merkmalsansichten und zuverlässige Scroll-/Kameraführung
   Inhalt: lange Abschnitte, Rückwärtsscrollen, Detailrückfall, wartende Absichten.
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { featureView, focusSection, createViewFollower } from '../public/assets/js/view-guidance.js';
const shots = { hero: {}, front: {}, side: {}, open: {}, 'v-detail': { label: 'Verschluss' }, 'v-bank': { label: 'Sitzbank' } };
test('Verschlüsse und Unterbauten erhalten Details; fremde Baukästen eine vorhandene Gesamtansicht', () => {
  assert.equal(featureView({id:'verschluss'}, shots), 'v-detail');
  assert.equal(featureView({id:'unterbau'}, shots), 'v-bank');
  assert.equal(featureView({id:'verschluss'}, {hero:{},front:{}}), 'front');
  assert.equal(featureView({id:'boeden',name:'Innenausstattung'}, shots), 'open');
  assert.equal(featureView({id:'farbe'}, shots), 'hero');
  assert.equal(featureView(null, shots, 'missing-view'), 'hero');
});
test('Lesefokus bleibt in langen Abschnitten stabil, auch bei schneller Rückwärtsbewegung', () => {
  const rects = [{id:'masse',top:-900,bottom:50},{id:'unterbau',top:70,bottom:190},{id:'verschluss',top:210,bottom:1600}];
  assert.equal(focusSection(rects, 300).id, 'verschluss');
  assert.equal(focusSection(rects, 180).id, 'unterbau');
  assert.equal(focusSection(rects, 200).id, 'verschluss');
  assert.equal(focusSection(rects, 1700), null);
});
test('Kamerawunsch überlebt Modellaufbau und Eingabepause; nur der neueste Wunsch wird ausgeführt', () => {
  let ready = false, active = true, next = null; const delivered = [];
  const follower = createViewFollower({isReady:()=>ready,isActive:()=>active,show:id=>delivered.push(id),defer:fn=>(next=fn,1),clear:()=>{next=null;}});
  follower.suggest('front'); assert.equal(delivered.length,0);
  follower.suggest('v-detail'); ready=true; next(); assert.deepEqual(delivered,['v-detail']);
  ready=false; follower.suggest('side'); follower.cancel(); assert.equal(next,null);
  active=false; follower.suggest('open'); assert.deepEqual(delivered,['v-detail']);
});
