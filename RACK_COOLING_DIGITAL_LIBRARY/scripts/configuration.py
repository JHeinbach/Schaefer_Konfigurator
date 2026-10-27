"""Strict data-only configuration validation. No price/cooling engineering solver."""
import json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
SCHEMAS=json.loads((ROOT/'data/sidecooler_codes.json').read_text())
def encode_sidecooler(generation,selection):
    if generation not in SCHEMAS:raise ValueError('Unknown code generation')
    schema=SCHEMAS[generation]
    if set(selection)!=set(schema['fields']):raise ValueError('Exactly the generation-specific fields are required')
    for field,value in selection.items():
        if str(value) not in schema['allowed'][field]:raise ValueError(f'Invalid {field}: {value}')
    fans=int(selection['fans'])
    if selection['height']=='N' and fans>5:raise ValueError('Six fans require height2200/2400')
    if selection['form']=='O' and fans==0:raise ValueError('Open architecture requires active ventilation')
    if selection.get('filter','0')!='0' and selection['form'] not in ['C','H']:raise ValueError('2022 filter only C/H')
    if selection['connection']=='S' and schema['base_mm'][selection['base']] not in [200,None]:raise ValueError('Connection in plinth requires200mm plinth or project-specific frame')
    if schema['base_mm'][selection['base']] is None:raise ValueError('Project-specific frame >300mm requires a specified measured height')
    if selection['depth']=='3' and generation!='enterprise2026':raise ValueError('Special depth has no defined numeric dimension in old schema')
    return 'SC'+''.join(str(selection[f]) for f in schema['fields'])
def decode_sidecooler(generation,code):
    schema=SCHEMAS[generation]
    if not code.startswith('SC') or len(code)!=len(schema['fields'])+2:raise ValueError('Wrong code length for generation')
    selection=dict(zip(schema['fields'],code[2:]));encode_sidecooler(generation,selection);return selection
def select_rack(article):
    rows=json.loads((ROOT/'data/rack_configurations.json').read_text())
    candidates=[x for x in rows if x['article']==article]
    if not candidates:raise ValueError('Article not in supplied catalog')
    if any(x['orderability']=='blocked_ambiguous_source' for x in candidates):raise ValueError('Ambiguous duplicate article in catalog p57; manufacturer clarification required')
    return candidates[0]
def validate_geometric_config(config):
    family=config['family']
    if family=='rack':return select_rack(config['article'])
    if family=='nt':
        return next(x for x in json.loads((ROOT/'data/nt_configurations.json').read_text()) if x['article']==config['article'])
    if family=='component':
        rows=[]
        for filename in ['accessory_configurations.json','cooling_configurations.json']:rows+=json.loads((ROOT/'data'/filename).read_text())
        candidates=[x for x in rows if x['article']==config['article']]
        if not candidates:raise ValueError('Component article is not mapped to verified source row')
        if len({x['module'] for x in candidates})!=1:raise ValueError('Source maps the article to conflicting geometries')
        return candidates[0]
    if family!='sidecooler':raise ValueError('Unknown configuration family')
    gen=config.get('generation','enterprise2026');h=config.get('height_mm',2200);d=config.get('depth_mm',1200);fans=config.get('fans',6);form=config.get('form','C')
    if gen not in ['enterprise2026','cw2022','hpc2026','dx2026']:raise ValueError('Geometry for this generation is not defined')
    if gen=='hpc2026' and (h,d,fans)!=(2200,1200,5):raise ValueError('HPC catalog geometry:2200x1200,5 fans')
    if gen in ['cw2022','dx2026'] and (h not in [2000,2200] or d not in [1000,1200]):raise ValueError('Geometry not documented for generation')
    if gen=='enterprise2026' and (h not in [2000,2200,2400] or d not in [1000,1200,1400]):raise ValueError('Geometry not documented')
    if not isinstance(fans,int) or fans<0 or fans>(5 if h==2000 or gen=='hpc2026' else 6):raise ValueError('Invalid fan count')
    if form not in (['O','C','H','Y'] if gen=='enterprise2026' else ['O','C','H']):raise ValueError('Architecture not documented')
    if form=='O' and fans==0:raise ValueError('Open architecture requires fans')
    if config.get('connection','bottom') not in ['bottom','top']:raise ValueError('Connection must be bottom or top')
    if config.get('ral','9005') not in ['9005','7035']:raise ValueError('Color not catalog-listed')
    if config.get('plinth_mm',0) not in [0,100,200]:raise ValueError('Unspecified plinth geometry')
    if config.get('plinth_mm',0):raise ValueError('SideCooler-specific plinth drawing missing; do not substitute rack plinth without verification')
    return {'generation':gen,'height_mm':h,'depth_mm':d,'fans':fans,'form':form,'connection':config.get('connection','bottom'),'ral':config.get('ral','9005')}
