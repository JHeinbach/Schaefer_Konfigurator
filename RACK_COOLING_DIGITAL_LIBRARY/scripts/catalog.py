"""Source-indexed catalog and deduplicated geometric modules. No inferred SKU creation."""
import json, re, itertools, hashlib
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def write(name,obj):
    (ROOT/'data'/name).write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n')
def src(pdf,p,detail=''):
    return {'file':pdf+'.pdf','pdf_page':p,'detail':detail}
R=lambda p,detail='':src('IT_Rack_D',p,detail)
C=lambda p,detail='':src('IT_Cooling_DE',p,detail)
M=lambda p,detail='':src('manual-sidecooler_cw-20220909',p,detail)
sources={p.stem:json.loads(p.read_text()) for p in (ROOT/'sources/text').glob('*.json')}
conflicts=[
 {'id':'R15-height','source':R(15),'issue':'Gedruckte Gestellhöhen-Tabelle enthält unplausible Werte (z.B. HE25: Nennmaß1300/A600/B25); im Seitenbild bestätigt. Nicht als Fertigungsmaß verwenden.','resolution':'Nomenklatur S15 für Nennhöhe; exakte Rahmenhöhe und HE-Nullpunkt bleiben D.'},
 {'id':'R17-height','source':R(17),'issue':'Netzwerkschrankhöhen umfassen 100-mm-Sockel; einzelne Zeile B56820104520 nennt 2300 statt zur Artikelkodierung passender 2100.','resolution':'Originalzeile erhalten; Geometrie nach Nennhöhe im Artikelcode; Widerspruch markieren.'},
 {'id':'R19-code21','source':R(19),'issue':'B5062109/B5082109: Tabelle Höhe2000, Nomenklatur kennt nur20 für2000; gedruckte Nummer21 erhalten.','resolution':'Kein erfundener Ersatzartikel. Nominalgeometrie2000 laut Zeile, Artikelklärung offen.'},
 {'id':'R22-IP','source':R(22),'issue':'Fließtext IP54, technische Kurzzeile IP20.','resolution':'S23 Tabelle IP54; keine IP-Zertifizierung des 3D-Modells.'},
 {'id':'R57-duplicate','source':R(57),'issue':'Zwei B600/H2000-Zeilen (2 Lochwinkel) wiederholen B800-Bestellnummern.','resolution':'Beide Originalzeilen speichern; diese beiden Rezepte sperren, keine Nummer automatisch korrigieren.'},
 {'id':'C25-LED','source':C(25),'issue':'LED für GB1200 und1800 gelistet, einziges Maß1197x297x50.','resolution':'Keine Skalierung auf1797. 1800-Montageschnittstelle unbelegt.'},
 {'id':'C54-rating','source':C(54),'issue':'Leistungstabelle19/23/30kW; sämtliche Artikeltypen lauten BackCooler23 3R auch bei600/800.','resolution':'Typbezeichnung und Leistungstabelle getrennt halten.'},
 {'id':'SC-generations','source':C(43),'issue':'2017 Datenblatt: Rahmen1=100/2=200; Manual2022:2=100/3=200; Katalog2026:1=200/2=100/3=>300. 19 vs17 Positionen.','resolution':'Drei versionierte Codeschemata; kein stilles Umschlüsseln.'},
 {'id':'SC-width','source':M(20),'issue':'Deckelzeichnung298mm; IS1-Rahmen297mm; Nennbreite300mm.','resolution':'Separate Größen. Aktueller Enterprise übernimmt nur Nennmaß, keine ungeprüfte Übertragung alter Fertigungsmaße.'},
 {'id':'C49-DX25','source':C(49),'issue':'Spaltenname DX25kW, Nennleistung28kW.','resolution':'Beides im Datensatz erhalten.'},
 {'id':'C65-no-dimensions','source':C(65),'issue':'ProtectaCool enthält keine vermaßte Gehäuse-/Hydraulikzeichnung.','resolution':'Digitale Komponentenliste, keine als exakt ausgegebene Geometrie.'}
]
write('conflicts.json',conflicts)

# Lossless row inventory: original text, page, table and row indices. Parsed cells
# are intentionally not promoted to verified dimensions without family context.
rows=[]; mentions=[]
sku_re=re.compile(r'(?<![\w])(?:B\d[\d ]{5,17}\d|\d{7,12})(?![\w])')
for stem,pages in sources.items():
 for page in pages:
  for ti,t in enumerate(page['tables']):
   for ri,row in enumerate(t): rows.append({'source':src(stem,page['pdf_page']),'table_index':ti,'row_index':ri,'cells':row,'review_status':'raw_extraction'})
  for line in page['text'].splitlines():
   if re.search(r'\bB\d{2,}|(?<!\d)\d{7,10}(?!\d)',line):
    mentions.append({'source':src(stem,page['pdf_page']),'original_line':line,'review_status':'raw_extraction'})
write('raw_table_rows.json',rows);write('article_mentions.json',mentions)

modules={}
def mod(kind,label,source,verification='D',**dims):
 key=kind+'__'+'_'.join(f'{k}{str(v).replace(".","p")}' for k,v in dims.items())
 key=key.lower()
 if key not in modules:
  modules[key]={'id':key,'kind':kind,'label':label,'parameters':dims,'source':source,'verification':verification,
    'dimension_policy':'Documented nominal/interface sizes A; un-dimensioned profiles, clearances and positions D unless specifically overridden.',
    'glb':'exports/modules/'+key+'.glb','geometry_status':'reconstructed','release':'visualization_only_pending_manufacturer_CAD'}
 return key

rack=[]
for page_no in [17,19,21,23,55,57,59]:
 page=sources['IT_Rack_D'][page_no-1]
 rear_split=False
 for li,line in enumerate(page['text'].splitlines()):
  if line=='Rücktür zweiflüglig':rear_split=True
  if line=='Rücktür einflüglig':rear_split=False
  found=re.findall(r'B(?:5\d{10}|7[05]\s*\d{5}\s*\d{3}\s*\d)',line)
  if not found or not re.match(r'^\d{3}\s',line):continue
  nums=re.findall(r'\d[\d.]*',line.split('B')[0]); vals=[int(n.replace('.','')) for n in nums]
  for match in found:
   article=match.replace(' ','');family='is1' if article[1]=='5' else 'px'
   w=vals[0]; h=vals[1];d=vals[2];he=vals[4] if page_no==21 else vals[3]
   if family=='is1':
    nominal_h=int(article[4:6])*100
    if nominal_h==2100:nominal_h=h
    ft=int(article[8]);rt=int(article[9]);side=article[10]=='2';ral='9005' if article[-1]=='5' else '7035'
    compartments=2 if article[2]=='2' else 3 if article[2]=='3' else 1
    base=100 if article[2] in ['1','5','6'] else 0
    spacing=vals[6] if page_no==21 else vals[4]
   else:
    nominal_h=h;ft=3 if page_no==59 else 1;rt=7 if page_no==57 else (6 if rear_split else 3) if page_no==59 else (5 if rear_split else 2)
    side=(article[-2]=='2');ral='7035';compartments=1;base=0
    spacing=vals[5] if page_no==57 and vals[4]==4 else None if page_no==57 else vals[4]
   issues=[]
   if page_no==57 and w==600 and h==2000 and article[-1]=='1':issues.append('R57-duplicate')
   if family=='is1' and article[4:6]=='21':issues.append('R19-code21')
   if page_no==17 and h != nominal_h+100:issues.append('R17-height')
   rack.append({'id':article+('-b600-conflict' if 'R57-duplicate' in issues else ''),'article':article,'family':family,'source':R(page_no),'original_line':line,
     'nominal_width_mm':w,'nominal_height_mm':nominal_h,'nominal_depth_mm':d,'listed_height_mm':h,'he':he,'he_per_compartment':he if compartments>1 else None,'compartments':compartments,
     'rail_spacing_mm':spacing,'rail_count':vals[4] if page_no==57 else 4,'front_door_code':ft,'rear_door_code':rt,'side_panels':side,'ral':ral,'plinth_height_mm':base,'issues':issues,
     'orderability':'blocked_ambiguous_source' if 'R57-duplicate' in issues else 'catalog_listed_not_revalidated_commercially'})

def recipe_rack(v):
 w,h,d,he=v['nominal_width_mm'],v['nominal_height_mm'],v['nominal_depth_mm'],v['he']
 f=v['family'];b=v['plinth_height_mm'];offset=16+b
 parts=[]
 def add(id,xyz=(0,0,0),rot=(0,0,0),role=None):parts.append({'module':id,'position_mm_blender':list(xyz),'rotation_deg_blender':list(rot),'role':role or id.split('__')[0]})
 add(mod('frame',f'{f.upper()} Rahmen {w}/{h}/{d}',R(15 if f=='is1' else 53),family=f,w=w,h=h,d=d),(0,0,offset))
 add(mod('roof',f'{f.upper()} Dach {w}/{d}',R(24 if f=='is1' else 55),family=f,w=w,d=d,closed=int(v['article'][2]=='1') if f=='is1' else 0),(0,0,offset+h))
 if b:add(mod('plinth','Sockel',R(27),w=w,d=d,h=b,vent=int(v['article'][2]!='1')),(0,0,16))
 for x in [-1,1]:
  for y in [-1,1]:add('foot_m12',(x*(w-(65.5 if f=='is1' else 37.5))/2,y*(d-(65.5 if f=='is1' else 37.5))/2,0))
 railhe=he if v['compartments']==1 else he*v['compartments']
 for face,code,y,rz in [('front',v['front_door_code'],-(d-3)/2,0),('rear',v['rear_door_code'],(d-3)/2,180)]:
  kind={0:'none',1:'glass',2:'solid',3:'hex' if f=='is1' else 'round',4:'glass_split',5:'solid_split',6:'hex_split' if f=='is1' else 'round_split',7:'solid'}[code]
  if kind=='none':continue
  for c in range(v['compartments']):
   dh=h if v['compartments']==1 else (h-100)/v['compartments']
   add(mod('door',f'{f} {face} {kind}',R(25 if f=='is1' else 60),family=f,w=w,h=dh,style=kind),(0,y,offset+c*dh+(0 if v['compartments']==1 else 50)),(0,0,rz),face+'_door')
 if v['side_panels']:
  for side in [-1,1]:add(mod('side','Seitenwand',R(26 if f=='is1' else 61),family=f,h=h,d=d),((w-3)/2*side,0,offset),(0,0,0 if side==1 else 180))
 if v['compartments']>1:
  for c in range(1,v['compartments']):add(mod('partition','Colocation Trennboden',R(21),w=w-90,d=d-90,t=1.5),(0,0,offset+50+(h-100)*c/v['compartments']))
 usable=he*44.45
 railz=offset+(h-usable)/2
 front_offset=162 if f=='is1' and w==600 and d==1200 and v['compartments']>1 else 112
 front_y=-(d-3)/2+front_offset
 for ci in range(v['compartments']):
  for xx in [-232.55,232.55]:
   for yy in ([front_y,front_y+(v['rail_spacing_mm'] or d-253)] if v['rail_count']==4 else [front_y]):
    add(mod('rail','19 Zoll Lochwinkel',R(29 if f=='is1' else 61),family=f,he=he,t=2), (xx+(50 if w==700 else 0),yy,railz if v['compartments']==1 else offset+50+ci*(h-100)/v['compartments']+((h-100)/v['compartments']-usable)/2),(0,0,0 if xx<0 else 180),'rail')
 return parts

modules['foot_m12']={'id':'foot_m12','kind':'foot','label':'Stellfuß M12x25 / Teller60','parameters':{'diameter':60,'thread_d':12,'thread_length':25,'min_height':16},'source':R(28),'verification':'B','glb':'exports/modules/foot_m12.glb','geometry_status':'reconstructed','dimension_policy':'Diameter/thread A; cap profile D','release':'visualization_only_pending_manufacturer_CAD'}
for v in rack:v['parts']=recipe_rack(v)

nt=[]
for i in [66,68]:
 for line in sources['IT_Rack_D'][i-1]['text'].splitlines():
  nums=[int(x.replace('.','')) for x in re.findall(r'\d[\d.]*',line)]
  if re.match(r'^\d',line) and len(nums)>=5 and re.search(r'\d{7}$',line):
   if i==66:d,he,h,w,sku=nums;variant='nt_flatpack' if str(sku).startswith('74') else 'nt_box'
   else:depth,rear,he,h,w,sku=nums;d=depth+rear;variant='nt_threepart'
   mid=mod('nt',variant,R(i),w=w,h=h,d=d,he=he,variant=variant,style='glass')
   nt.append({'id':str(sku),'article':str(sku),'source':R(i),'module':mid,'nominal_width_mm':w,'nominal_height_mm':h,'nominal_depth_mm':d,'he':he})
for sku,style in [('7318680','glass'),('7318690','round')]:
 mid=mod('nt','NT Mini Rack18HE',R(70),w=570,h=910,d=600,he=18,variant='nt_mini',style=style);nt.append({'id':sku,'article':sku,'source':R(70),'module':mid})
for sku,w,he in [('7317000',245,4),('7318000',350,6)]:
 mid=mod('nt','NT Slimline',R(72),w=w,h=600,d=600,he=he,variant='nt_slimline',style='glass');nt.append({'id':sku,'article':sku,'source':R(72),'module':mid})

# Deduplicated accessory dimensions; geometric options rather than fabricated stock numbers.
for w in [600,700,800]:
 for h in [1200,2000,2200]:
  if w==700 and h==1200:continue
  for style in ['glass','solid','hex']+(['glass_split','solid_split','hex_split'] if w==800 and h>=2000 else []):
   mod('door','IS1 Einzeltür',R(25),family='is1',w=w,h=h,style=style)
for h,d in [(1200,x) for x in [600,800,900,1000]]+[(1800,x) for x in [600,800,900,1000,1200]]+[(h,d) for h in [2000,2200] for d in [600,800,900,1000,1200,1400]]:
 mod('side','IS1 Seitenwand IP20/IP54',R(26),family='is1',h=h,d=d)
for w,d in [(600,d) for d in [600,800,900,1000,1200]]+[(700,d) for d in [1000,1200]]+[(800,d) for d in [600,800,900,1000,1200]]:
 for closed in [0,1]:mod('roof','IS1 Dach',R(24),family='is1',w=w,d=d,closed=closed)
 for h in [100,200]:
  for vent in [0,1]:mod('plinth','IS1 Sockel',R(27),w=w,d=d,h=h,vent=vent)
 for brush in [0,1]:mod('floor','Bodenmodule',R(27),w=w,d=d,brush=brush)
for he in [6,9,12,15,18,21,25,34,38,43,47,52,56]:
 mod('rail','19 Zoll Lochwinkel',R(29),family='is1',he=he,t=2 if he>=25 else 1.5)
for w in [600,700,800]:
 for h in [2000,2200]:mod('baffle','Universalschottset',R(30),w=w,h=h)
for length in [600,700,800,900,1000,1200]:
 mod('c_channel','C-Profil',R(31),length=length)
 mod('strut','Systemstrebe75',R(31),length=length)
for h in [2000,2200]:
 for w in [100,150,200]:mod('cable_tray','Kabelrinne',R(32),w=w,h=h)
 mod('cable_manager','Kabelmanager90x112',R(33),w=90,h=(41 if h==2000 else 45)*44.45,d=112)
for length in [440,597,1880]:mod('earth_bus','Potentialausgleichsschiene',R(82),'B',length=length)
for he in [1,2,3,5]:mod('blank','19 Zoll SnapIn Metall',R(82),'B',he=he,brush=0)
mod('blank','19 Zoll Bürstenblende',R(83),'B',he=1,brush=1)
for w,d,h,t,slide in [(445,250,44.45,1.5,0),(445,400,88.9,1.5,0),(420,400,88.9,1.5,1)]+[(448,d,44.45,1,0) for d in [400,500,600]]+[(422,d,44.45,1,1) for d in [400,500,600]]+[(410,500,59,2,1)]:
 mod('shelf','Fachboden',R(83 if w==445 else 84 if w!=410 else 85),'B',w=w,d=d,h=h,t=t,slide=slide)
for he,d,iw,idepth,ih in [(1,485,415,420,35),(2,395,408,387,78)]:mod('drawer','Dokumentenschublade',R(85),'B',he=he,d=d,iw=iw,id=idepth,ih=ih)
for w,d in [(148,64.5),(250,126)]:mod('filter_fan','Filterlüfter',R(81),'B',w=w,d=d)
mod('led_rack','Innenleuchte',R(81),'B',w=448,d=54.5,h=26)
mod('pocket','Schaltplantasche',R(86),'B',w=264,h=236,d=32.5)
for variant,w,h,d,p in [('wired',40,240,26,45),('wireless',40,240,26,44),('standalone',40,240,26,46),('1150',36,170,18,46)]:mod('handle','e-lock '+variant,R(p),'B',w=w,h=h,d=d,variant=variant)
for name,w,h,d,p in [('access',135,33,126,47),('locking',135,33,235,48),('control',140,33,123,48),('keypad',64,113,12,50),('doorcontact',9.5,7,50,50),('rfid',85.6,53.98,.76,50)]:mod('electronics',name,R(p),'B',w=w,h=h,d=d,variant=name)
for he in [1,2]:mod('cable_panel','Horizontaler Kabelmanager',R(34),he=he)
for length in [547,647,747]:mod('slide_rail','Gleitschiene',R(86),length=length)
mod('roof_fans','Aktivlüfter2fach',R(80),w=280,d=140,h=45)
mod('caster','Doppellenkrolle',R(28),h=100)
mod('sensor','Strömungssensor',C(27),'B',diameter=9,length=110)
mod('sensor','PT1000',C(27),'B',diameter=5,length=50)
mod('leak_sensor','Leckagesensor',C(28),'B',w=44,h=16,d=29)
for d in [210,375]:mod('rack_controller','1HE Regler/Lüftereinschub',C(30),'B',w=437,d=d,he=1,fans=6 if d==375 else 0)

cooling=[]
for h in [2000,2200,2400]:
 for d in [1000,1200,1400]:
  generation='enterprise2026'
  mid=mod('sidecooler_core','SideCooler Enterprise Kern',C(41 if h!=2400 and d!=1400 else 43),w=300,h=h,d=d,generation=generation)
  for closed in [0,1]:mod('cooler_door','SideCooler Front/Rückwand',C(38),w=300,h=h,closed=closed,generation=generation)
  mod('coil_v','V-Wärmeübertragerpaar',C(40),h=h,d=d,generation=generation)
  cooling.append({'id':f'enterprise-{h}-{d}','family':'enterprise2026','source':C(43),'nominal_width_mm':300,'nominal_height_mm':h,'nominal_depth_mm':d,'core':mid,'max_fans':5 if h==2000 else 6,'nominal_rating_kw':30 if h==2000 else 40 if h==2200 else None,'release':'dimensional_reconstruction'})
for h in [2000,2200]:
 for d in [1000,1200]:
  mid=mod('sidecooler_core','Sidecooler CW 2022 Rahmen297/Deckel298',M(18),w=297,h=h,d=d,generation='cw2022')
  mod('coil_v','CW V-Wärmeübertragerpaar',M(19),h=h,d=d,generation='cw2022')
  for closed in [0,1]:mod('cooler_door','CW alte Türgeneration',M(18),w=297,h=h,closed=closed,generation='cw2022')
  cooling.append({'id':f'cw2022-{h}-{d}','family':'cw2022','source':M(37),'core':mid,'nominal_width_mm':300,'frame_width_mm':297,'cover_width_mm':298,'nominal_height_mm':h,'nominal_depth_mm':d,'max_fans':5 if h==2000 else 6})
mid=mod('sidecooler_core','HPC Kern',C(45),w=300,h=2200,d=1200,generation='hpc2026')
mod('coil_v','HPC Wärmetauscher',C(45),h=2200,d=1200,generation='hpc2026')
cooling.append({'id':'hpc-2200-1200','family':'hpc2026','source':C(45),'core':mid,'nominal_width_mm':300,'nominal_height_mm':2200,'nominal_depth_mm':1200,'max_fans':5,'nominal_rating_kw':60})
for h in [2000,2200]:
 for d in [1000,1200]:
  mod('sidecooler_core','DX Innengerät',C(49),w=300,h=h,d=d,generation='dx2026')
  mod('coil_v','DX Wärmeübertrager',C(48),h=h,d=d,generation='dx2026')
for generation in ['enterprise2026','cw2022','hpc2026','dx2026']:
 mod('ec_fan','EC Radiallüftermodul',C(36) if generation!='cw2022' else M(18),w=260,h=300 if generation!='hpc2026' else 350,d=190,generation=generation)
 mod('pipe_set','Kühlmittelanschluss',M(20) if generation=='cw2022' else C(41),generation=generation,top=0)
 mod('pipe_set','Kühlmittelanschluss oben',M(20) if generation=='cw2022' else C(41),generation=generation,top=1)
for h in [2000,2200]:
 for w in [600,700,800]:
  for side in ['left','right']:
   for top in [0,1]:mod('backcooler','BackCooler',C(54),'B',w=w,h=h,d=120,side=side,top=top)
  mod('ivu','Inside Ventilation Unit',C(57),'B',w=w-197,h=h-298,d=153)
for d in [934,1134]:
 for side in ['left','right']:
  for top in [0,1]:mod('slotin','Slot-InCooler',C(35),'B',w=105,h=1710,d=d,side=side,top=top)
for extreme in [0,1]:mod('dlc','InRack DLC Einschub',C(61),'B',w=482.6,h=6*44.45,d=1000,extreme=extreme)
for h,ports in [(1601,31),(1906,38)]:
 for coupling in ['uqd02','uqd04','uqd06','uqd08']:mod('manifold','Manifold',C(63),'B',w=50,d=50,h=h,ports=ports,coupling=coupling)
for w,h,d,fans,kw in [(809,630,300,1,4.5),(950,943,330,1,8),(1050,1338,370,2,10),(1050,1338,370,2,15),(1050,1338,370,2,20),(1050,1338,370,2,25)]:mod('outdoor','DX Außengerät',C(49),'B',w=w,h=h,d=d,fans=fans,kw=kw)
for length,h,kw in [(1700,2121,11.3),(1700,2121,14.9),(2330,2121,26.9),(2330,2221,47)]:mod('chiller','Kaltwassersatz mit Freikühlung',C(69),'B',w=1025,d=length,h=h,kw=kw)
for w,h,d,fans,kw in [(1126,873,486,1,5),(1126,873,486,1,8),(1276,973,522,1,13),(1126,1378,509,2,18),(1276,1580,540,2,22),(1276,1580,540,2,26)]:mod('outdoor','R290 Inverter Kaltwassersatz',C(71),'B',w=w,h=h,d=d,fans=fans,kw=kw)
for aisle in [1000,1200,1800]:
 for length in [300,600,700,800]:mod('aisle_roof','Gangdach',C(24),'B',aisle=aisle,length=length)
 for h in [2000,2200]:
  for style in ['slide_double','hinged_double']+(['slide_single'] if aisle!=1800 else []):mod('aisle_door','Gangabschlusstür',C(22 if style=='slide_double' else 24 if style=='hinged_double' else 23),'B',aisle=aisle,h=h,style=style)
mod('aisle_led','Gang LED',C(25),'B',w=1197,d=297,h=50)
for h in [100,200]:mod('aisle_riser','Dacherhöhung',C(25),'B',w=2400,h=h,d=22)
for w in [1200,1800]:mod('aisle_end','Gangabschluss800-Segment',C(26),'B',w=w,h=800,d=22)

write('rack_configurations.json',rack);write('nt_configurations.json',nt);write('cooling_families.json',cooling)
write('modules.json',list(modules.values()))
def findmod(kind,**params):
 return next((m['id'] for m in modules.values() if m['kind']==kind and all(m['parameters'].get(k)==v for k,v in params.items())),None)
products=[]
def product(article,module,source,**details):
 if module:products.append({'article':article,'module':module,'source':source,'release':'reconstructed_visualization','details':details})
for page_no in [24,25,26,27]:
 style='solid';closed=1;floors=False
 for line in sources['IT_Rack_D'][page_no-1]['text'].splitlines():
  if page_no==24 and line.startswith('Dach, 2-teilig'):closed=0
  if page_no==25:
   if line.endswith('Sichttüren') and 'nur bei' not in line:style='glass'
   if line=='Passiv belüftete Türen':style='hex'
  if page_no==27 and line=='Bodenmodule':floors=True
  skus=re.findall(r'(?<!\d)\d{9}(?!\d)',line)
  if not skus or not re.match(r'^\d',line):continue
  vals=[int(n.replace('.','')) for n in re.findall(r'\d[\d.]*',line)]
  if page_no==24 and len(skus)==2:
   for sku,ral in zip(skus,['7035','9005']):product(sku,findmod('roof',family='is1',w=vals[0],d=vals[1],closed=closed),R(24),ral=ral)
  elif page_no==25 and len(skus)==2 and re.search(r'\b[12]teilig',line):
   sty=style+('_split' if '2teilig' in line else '')
   for sku,ral in zip(skus,['7035','9005']):product(sku,findmod('door',family='is1',w=vals[0],h=vals[1],style=sty),R(25),ral=ral)
  elif page_no==26 and len(skus)==4:
   for j,(hh,dd) in enumerate([(vals[0],vals[1]),(vals[4],vals[5])]):
    for sku,ral in zip(skus[j*2:j*2+2],['7035','9005']):product(sku,findmod('side',family='is1',h=hh,d=dd),R(26),ral=ral,ip='IP20' if j==0 else 'IP54')
  elif page_no==27 and floors and len(skus)==2:
   for sku,brush in zip(skus,[1,0]):product(sku,findmod('floor',w=vals[0],d=vals[1],brush=brush),R(27),brush=bool(brush))
  elif page_no==27 and len(skus)==4:
   for j in range(2):
    start=j*5
    for sku,ral in zip(skus[j*2:j*2+2],['7035','9005']):product(sku,findmod('plinth',w=vals[start],d=vals[start+1],h=vals[start+2],vent=1-j),R(27),ral=ral)

cooling_products=[]
top=1;side='left'
for line in sources['IT_Cooling_DE'][34]['text'].splitlines():
 if 'Anschlussbaugruppe oben' in line:top=1
 if 'Anschlussbaugruppe unten' in line:top=0
 if 'IS-1 Slot-InCooler' in line:
  dims=re.search(r'(\d\.\d{3}) x (\d\.\d{3})',line);skus=re.findall(r'B\d{9}',line)
  if dims and skus:
   hh,dd=[int(x.replace('.','')) for x in dims.groups()];side='left' if 'links' in line else 'right'
   cooling_products.append({'article':skus[0],'module':findmod('slotin',w=105,h=1710,d=dd-66,side=side,top=top),'source':C(35),'rack_height_mm':hh,'rack_depth_mm':dd,'mount_side':side,'connection':'top' if top else 'bottom'})
top=1;side='left'
for line in sources['IT_Cooling_DE'][53]['text'].splitlines():
 if 'Anschlussbaugruppe oben' in line:top=1
 if 'Anschlussbaugruppe unten' in line:top=0
 if 'Türanschlag links' in line:side='left'
 if 'Türanschlag rechts' in line:side='right'
 if line.startswith('IS-1 BackCooler'):
  dims=re.search(r'(600|700|800) x (\d\.\d{3})',line);skus=re.findall(r'B\d{9}',line)
  if dims:
   ww,hh=[int(x.replace('.','')) for x in dims.groups()]
   for sku,ral in zip(skus,['7035','9005']):cooling_products.append({'article':sku,'module':findmod('backcooler',w=ww,h=hh,side=side,top=top),'source':C(54),'ral':ral,'rated_kw':None,'issue':'C54-rating'})
for ww in [600,700,800]:
 for hh in [2000,2200]:cooling_products.append({'article':f'B5060{str(hh)[:2]}{ww}','module':findmod('ivu',w=ww-197,h=hh-298),'source':C(57)})
for h,base in [(1601,1300),(1906,1340)]:
 for i,coupling in enumerate(['uqd02','uqd04','uqd06','uqd08']):
  for packing in [0,5]:cooling_products.append({'article':'B50806'+str(base+i*10+packing),'module':findmod('manifold',h=h,coupling=coupling),'source':C(63),'mounted':packing==5})
for i,kw in enumerate([11.3,14.9,26.9,47]):
 for master in [0,1]:cooling_products.append({'article':'B780'+str(2700+i*10+master*40),'module':findmod('chiller',kw=kw),'source':C(69),'master':bool(master)})
for i,kw in enumerate([5,8,13,18,22,26]):cooling_products.append({'article':'B780'+str(2600+i*10),'module':findmod('outdoor',kw=kw),'source':C(71)})
product('504000150','foot_m12',R(28),quantity_per_sales_unit=4)
for he,article in [(25,'506783500'),(43,'506785000'),(47,'506780500')]:product(article,findmod('rail',family='is1',he=he,t=2),R(29),quantity_per_sales_unit=2)
for length,article in [(600,'506106000'),(700,'506107000'),(800,'506108000'),(900,'506109000'),(1000,'506110000'),(1200,'506112000')]:product(article,findmod('c_channel',length=length),R(31),quantity_per_sales_unit=2)
for length,article in [(600,'504000010'),(700,'504000130'),(800,'504000020'),(900,'506742500'),(1000,'504000030'),(1200,'504000040')]:product(article,findmod('strut',length=length),R(31),quantity_per_sales_unit=2)
for length,article in [(440,'507760200'),(597,'507760100'),(1880,'507760300')]:product(article,findmod('earth_bus',length=length),R(82))
for he,a,b in [(1,'507976000','507976050'),(2,'507976500','507976550'),(3,'507977000','507977050'),(5,'507976800','507976850')]:
 for article,ral in [(a,'7035'),(b,'9005')]:product(article,findmod('blank',he=he,brush=0),R(82),ral=ral)
for article,ral in [('507977600','7035'),('507977650','9005')]:product(article,findmod('blank',he=1,brush=1),R(83),ral=ral,quantity_per_sales_unit=2)
for w,d,h,slide,a,b,page in [(445,250,44.45,0,'7750250','7750260',83),(445,400,88.9,0,'6750000','6750050',83),(420,400,88.9,1,'6750500','6750550',84),(448,400,44.45,0,'6550400','6550450',84),(448,500,44.45,0,'6550500','6550550',84),(448,600,44.45,0,'6550600','6550650',84),(422,400,44.45,1,'6757500','6757550',84),(422,500,44.45,1,'6758500','6758550',84),(422,600,44.45,1,'6760500','6760550',84),(410,500,59,1,'6796000','6796050',85)]:
 for article,ral in [(a,'7035'),(b,'9005')]:product(article,findmod('shelf',w=w,d=d,h=h,slide=slide),R(page),ral=ral)
for he,a,b in [(1,'7963500','7963550'),(2,'7540500','7800015')]:
 for article,ral in [(a,'7035'),(b,'9005')]:product(article,findmod('drawer',he=he),R(85),ral=ral)
for w,article in [(148,'7680000'),(250,'7680500')]:product(article,findmod('filter_fan',w=w),R(81),ral='7035')
for variant,article,page in [('wired','7809000',45),('wireless','7809010',44),('standalone','7809020',46),('1150','7809030',46),('1150','7809040',46),('1150','7809070',46)]:product(article,findmod('handle',variant=variant),R(page))
for variant,article,page in [('access','7809120',47),('access','7809100',47),('locking','7809140',48),('control','7809130',48),('keypad','7809340',50),('doorcontact','507809320',50),('doorcontact','7809390',50),('rfid','7809300',50)]:product(article,findmod('electronics',variant=variant),R(page))
product('7764200',findmod('led_rack'),R(81));product('7964500',findmod('pocket'),R(86));product('7719300',findmod('roof_fans'),R(80));product('506790300',findmod('caster'),R(28),quantity_per_sales_unit=4)
for h,a,b in [(41*44.45,'506001000','506001050'),(45*44.45,'506002000','506002050')]:
 for article,ral in [(a,'7035'),(b,'9005')]:product(article,findmod('cable_manager',h=h),R(33),ral=ral)
for w,h,a,b in [(100,2000,'506102000','506102050'),(150,2000,'506152000','506152050'),(200,2000,'506202000','506202050'),(100,2200,'506102200','506102250'),(150,2200,'506152200','506152250'),(200,2200,'506202200','506202250')]:
 for article,ral in [(a,'7035'),(b,'9005')]:product(article,findmod('cable_tray',w=w,h=h),R(32),ral=ral)
for he,a,b in [(1,'506005000','506005050'),(2,'506006000','506006050')]:
 for article,ral in [(a,'7035'),(b,'9005')]:product(article,findmod('cable_panel',he=he),R(34),ral=ral)
for a,d in [('B6670500',210),('B6670520',375)]:product(a,findmod('rack_controller',d=d),C(30))
product('B506347100',findmod('sensor',diameter=9),C(27))
for a in ['B506347200','B506347300','B506347500']:product(a,findmod('sensor',diameter=5),C(27))
for aisle,articles in [(1000,['B506341300','B506341600','B506341000','B506341920']),(1200,['B506341700','B506341100','B506341900','B506341400']),(1800,['B506341800','B506341200','B506341910','B506341500'])]:
 for length,a in zip([300,600,700,800],articles):product(a,findmod('aisle_roof',aisle=aisle,length=length),C(24))
for a,aisle in [('B506342100',1200),('B506342180',1800)]:product(a,findmod('aisle_led'),C(25),aisle_mm=aisle,issue='C25-LED' if aisle==1800 else None)
for entry in products+cooling_products:
 reference=entry['source'];page=sources[Path(reference['file']).stem][reference['pdf_page']-1]['text'];flat=re.sub(r'[^A-Za-z0-9]','',page)
 if entry['article'] not in flat:raise ValueError('Article not found on claimed source page: '+entry['article'])
write('accessory_configurations.json',products);write('cooling_configurations.json',cooling_products)
write('parameters.json',{
 'platform_palette_srgb':{'RAL9005':'#0E0E10','RAL7035':'#CDCFCC','source':'SCHAEFER Konfigurator-Plattform/shared/builders-meta.js; digital color references, not physical color calibration'},
 'external_interface_checks':[{'url':'https://www.rittal.com/imf/none/3_9074/5302053_Technika_r_eacute_szletesen_DE','scope':'465.1 /44.45 interfaces','checked':'2026-10-27'},{'url':'https://sumitomoelectric.com/jp/sites/japan/files/2024-07/download_documents/0_optigate_2024.pdf','scope':'EIA310-D universal hole pitch and465.1','checked':'2026-10-27'}],
 'units':'mm','axes_blender':{'up':'+Z','front':'-Y'},'axes_gltf':{'up':'+Y','front':'+Z'},'origin':'Module assembly coordinate system; whole rack floor at0; mounting offsets in recipes',
 'grades':{'A':'Explizites Herstellermaß/Normschnittstelle','B':'Form in Herstellerabbildung sichtbar; exakte Kontur nicht vermaßt','C':'Nachvollziehbare Ableitung/Messung','D':'Annahme; Hersteller-CAD oder Messung nötig'},
 'documented_dimensions':[
  {'name':'IS1 width/depth frame','formula':'nominal-3','grade':'A','source':M(21)},
  {'name':'IS1 foot centres','formula':'nominal-65.5','grade':'A','source':M(21)},
  {'name':'IS1 internal width/depth','formula':'nominal-90','grade':'A','source':R(15)},
  {'name':'IS1 side sheet','value':.75,'grade':'A','source':R(16)},
  {'name':'IS1 frame/door/roof sheet','value':1.5,'grade':'A','source':R(16)},
  {'name':'IS1 glass','value':3,'grade':'A','source':R(16)},
  {'name':'19 rail square holes','value':9.5,'grade':'A','source':R(29)},
  {'name':'19 rail sheet','value':2,'grade':'A','source':R(29)},
  {'name':'19 vertical U pitch','value':44.45,'grade':'A','source':R(17,'EIA310-D Schnittstelle')},
  {'name':'19 hole centres horizontally','value':465.1,'grade':'A','source':R(17,'EIA310-D; separat von482.6 Frontplattenbreite')},
  {'name':'19 U hole offsets','values':[6.35,22.225,38.1],'grade':'A','source':R(17,'EIA310-D Schnittstelle')},
  {'name':'CW2022 roof width','value':298,'grade':'A','source':M(20)},
  {'name':'CW2022 top pipe location1200','value':761,'grade':'A','source':M(20)},
  {'name':'CW2022 top connector separation vertical','value':150,'grade':'A','source':M(20)},
  {'name':'CW2022 pipe hole centre from front','value':656.1,'grade':'A','source':M(20)},
  {'name':'CW2022 pipe aperture diameter','value':35,'grade':'A','source':M(20)},
  {'name':'CW2022 condensate OD','value':16.5,'grade':'A','source':M(20)},
  {'name':'CW2022 condensate position from front','value':237.5,'grade':'A','source':M(20)},
 ],
 'unmeasured_parameters':{'frame_height':'Nominal height used; R15-height unresolved','frame_profile':'Cross-section envelope derived nominal/internal; individual folds/bend radii D','rail_zero':'Centered usable U field D; rail cross section D','door_margins':'40/50mm profiles and clearances D','cooler_fan':'260x300x190 module envelope photo-based D, HPC350 high D','coil':'V layout B; core thickness, fins/pitch/pipe routing D','screw_locations':'Visual reconstruction D, not fastening design','anchor_positions':'Interface axes follow nominal dimensions; provisional unless explicitly dimensioned','protectacool':'No geometric dimensions supplied; omitted geometry, data preserved','wallcooler':'No dimensioned product drawing in supplied five PDFs; omitted geometry','cable_trunking_overhead':'Photos/text only; fitting bend radii/precise cross sections missing; data preserved'}
})

# Versioned order-code positions. Indexes are deliberately not shared across years.
common={'form':['O','C','H'],'medium':['W','D'],'height':['N','H'],'depth':['1','2','3'],'color':['1','2']}
schemas={
 'cw2017':{'source':src('sidecooler-cw-vergroesserter-wue_pdb201906',2),'fields':list(common)+['base','filter','fans','connection','coil','pump','meter','emergency','smoke','protocol','temperature','doorcontact','io','supply'],'allowed':{**common,'base':['0','1','2'],'filter':['0'],'fans':list('0123456'),'connection':['U','O','S'],'coil':['S','V'],'pump':['0','1'],'meter':['0','1'],'emergency':list('01234'),'smoke':['0','1'],'protocol':['S','B'],'temperature':list('01234'),'doorcontact':list('01234'),'io':['0','1'],'supply':['0','1']},'base_mm':{'0':0,'1':100,'2':200}},
 'cw2022':{'source':M(13),'fields':list(common)+['base','filter','fans','connection','coil','pump','meter','emergency','smoke','protocol','temperature','doorcontact','io','supply'],'allowed':{**common,'base':['0','2','3'],'filter':list('01234'),'fans':list('0123456'),'connection':['U','O','S'],'coil':['S','V'],'pump':['0','1'],'meter':['0','1'],'emergency':list('01234'),'smoke':['0','1'],'protocol':['S','B'],'temperature':list('01234'),'doorcontact':list('01234'),'io':['0','1'],'supply':['0','1']},'base_mm':{'0':0,'2':100,'3':200}},
 'enterprise2026':{'source':C(43),'fields':['form','medium','height','depth','color','base','fans','connection','connection_set','pump','meter','smoke','protocol','temperature','doorcontact','io','supply'],'allowed':{'form':['O','C','H','Y'],'medium':['W'],'height':['N','H','M'],'depth':['1','2','3'],'color':['1','2'],'base':list('0123'),'fans':list('0123456'),'connection':['U','O','S'],'connection_set':['U'],'pump':['0','1'],'meter':['0','1'],'smoke':['0','1'],'protocol':['S','B'],'temperature':list('01234'),'doorcontact':list('01234'),'io':['0','1'],'supply':['0','1']},'base_mm':{'0':0,'1':200,'2':100,'3':None}}
}
write('sidecooler_codes.json',schemas)
write('coverage.json',{'source_pages':sum(len(p) for p in sources.values()),'raw_table_rows':len(rows),'article_mention_lines':len(mentions),'rack_recipe_rows':len(rack),'rack_unique_articles':len({x['article'] for x in rack}),'nt_configurations':len(nt),'cooling_article_assignments':len(cooling_products),'accessory_article_assignments':len(products),'geometric_modules':len(modules),'not_fully_dimensioned':['ProtectaCool Rack internals','WallCooler','overhead cable-trunking fittings','universal mounting brackets/PDU brackets','small controls/sensor variants without sizes','all proprietary profile sections and final mounting-hole positions'],'statement':'Full source digitization; modular reconstructed visualization assets. No claim of manufacturing accuracy or exhaustive physical reconstruction of every unspecified component.'})
print(json.dumps(json.loads((ROOT/'data/coverage.json').read_text()),ensure_ascii=False,indent=2))
