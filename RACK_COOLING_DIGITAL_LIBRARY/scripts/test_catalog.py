import unittest,json,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT/'scripts'))
from configuration import encode_sidecooler,decode_sidecooler,select_rack,validate_geometric_config,SCHEMAS
def load(n):return json.loads((ROOT/'data'/n).read_text())
class CatalogTests(unittest.TestCase):
 def test_complete_pages(self):self.assertEqual(sum(x['pages'] for x in json.loads((ROOT/'sources/index.json').read_text())),263)
 def test_independent_article_inventory(self):
  old=ROOT.parent/'.claude/worktrees/rack-realismus/schaefer-konfigurator-live/docs/rack-katalog/schrank-bestellnummern.json'
  if not old.exists():self.skipTest('independent existing catalog inventory unavailable')
  self.assertEqual({x['article'] for x in load('rack_configurations.json')},set(json.loads(old.read_text())['nummern']))
 def test_colocation_u_counts(self):
  rows=[x for x in load('rack_configurations.json') if x['compartments']>1]
  self.assertEqual(len(rows),32)
  for x in rows:self.assertGreaterEqual(x['he'],13);self.assertLess(x['he']*x['compartments']*44.45,x['nominal_height_mm'])
 def test_ambiguous_article_blocked(self):
  for sku in ['B75820061721','B75820081721']:
   with self.assertRaises(ValueError):select_rack(sku)
 def test_no_invented_articles(self):
  with self.assertRaises(ValueError):select_rack('B50824143325')
 def test_all_recipe_modules_exist(self):
  ids={x['id'] for x in load('modules.json')}
  self.assertEqual(len(ids),len(load('modules.json')))
  for x in load('rack_configurations.json'):
   self.assertTrue(all(p['module'] in ids for p in x['parts']))
 def test_nt_count(self):self.assertEqual(len(load('nt_configurations.json')),33)
 def test_accessory_heading_context(self):
  products=load('accessory_configurations.json');modules={x['id']:x for x in load('modules.json')}
  p=next(x for x in products if x['article']=='506980500');self.assertEqual(modules[p['module']]['parameters']['style'],'glass')
 def test_cooling_article_coverage(self):
  a=load('cooling_configurations.json');self.assertEqual(len(a),100);self.assertTrue(all(x['module'] for x in a))
  p=next(x for x in a if x['article']=='B503221221');self.assertEqual(p['mount_side'],'right');self.assertEqual(p['connection'],'top')
 def test_foot_centres_family_specific(self):
  for x in load('rack_configurations.json'):
   p=[p for p in x['parts'] if p['module']=='foot_m12'];xs=sorted({a['position_mm_blender'][0] for a in p})
   self.assertAlmostEqual(xs[1]-xs[0],x['nominal_width_mm']-(65.5 if x['family']=='is1' else 37.5))
 def test_current_code_roundtrip(self):
  s={'form':'C','medium':'W','height':'H','depth':'2','color':'2','base':'0','fans':'6','connection':'U','connection_set':'U','pump':'0','meter':'0','smoke':'0','protocol':'S','temperature':'0','doorcontact':'0','io':'0','supply':'1'}
  code=encode_sidecooler('enterprise2026',s);self.assertEqual(len(code),19);self.assertEqual(decode_sidecooler('enterprise2026',code),s)
 def test_base_codes_do_not_silently_translate(self):
  self.assertEqual(SCHEMAS['cw2017']['base_mm']['1'],100);self.assertEqual(SCHEMAS['cw2022']['base_mm']['2'],100);self.assertEqual(SCHEMAS['enterprise2026']['base_mm']['1'],200)
 def test_six_fans_at_2000_rejected(self):
  with self.assertRaises(ValueError):validate_geometric_config({'family':'sidecooler','height_mm':2000,'fans':6})
 def test_hpc_specific(self):
  self.assertEqual(validate_geometric_config({'family':'sidecooler','generation':'hpc2026','height_mm':2200,'depth_mm':1200,'fans':5})['fans'],5)
  with self.assertRaises(ValueError):validate_geometric_config({'family':'sidecooler','generation':'hpc2026','fans':6})
 def test_open_fanless_rejected(self):
  with self.assertRaises(ValueError):validate_geometric_config({'family':'sidecooler','form':'O','fans':0})
 def test_unmeasured_special_geometry_rejected(self):
  with self.assertRaises(ValueError):validate_geometric_config({'family':'sidecooler','plinth_mm':200})
 def test_legacy_depth_1400_rejected(self):
  with self.assertRaises(ValueError):validate_geometric_config({'family':'sidecooler','generation':'cw2022','depth_mm':1400})
if __name__=='__main__':unittest.main(verbosity=2)
