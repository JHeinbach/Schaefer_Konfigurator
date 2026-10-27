"""Freeze a reviewable local handoff. No Git, network, or deployment operations."""
from pathlib import Path
from datetime import datetime
from zoneinfo import ZoneInfo
import json,hashlib,zipfile,shutil
ROOT=Path(__file__).resolve().parents[1]
def load(p):return json.loads((ROOT/p).read_text())
native=load('qa/blender-measurements.json');gltf=load('qa/glb-validation.json');cad=load('qa/cad-interfaces.json')
if native['failed'] or gltf['failed'] or not all(x['pass'] for x in cad):raise RuntimeError('Quality gates have unresolved failures')
if not load('qa/kit-schema.json')['pass']:raise RuntimeError('Kit schema gate failed')
testlog=(ROOT/'qa/catalog-tests.log').read_text()
if 'Ran 17 tests' not in testlog or not testlog.rstrip().endswith('OK'):raise RuntimeError('Catalog tests not successful')
if (ROOT/'qa/render-final.log').read_text().count('RENDERED ')<10:raise RuntimeError('Latest render set incomplete')
for example in ['rack','sidecooler','nt']:
 if 'ASSEMBLED '+example not in (ROOT/'qa'/('assemble-'+example+'.log')).read_text():raise RuntimeError('Missing successful assembly '+example)
manifest={m['glb'] for m in load('data/modules.json')}
stale=[f for f in (ROOT/'exports/modules').glob('*.glb') if str(f.relative_to(ROOT)) not in manifest]
for f in stale:
 dst=ROOT/'qa/superseded-exports'/f.name;dst.parent.mkdir(exist_ok=True);shutil.move(f,dst)
now=datetime.now(ZoneInfo('Europe/Berlin')).isoformat(timespec='seconds')
maxbytes=max(x['bytes'] for x in gltf['results']);oversize=[x['file'] for x in gltf['results'] if not x['under_15MiB']]
summary=f'''# Qualitätsstand - lokale Offline-Bibliothek

Stand: {now} (Europe/Berlin). Version0.1.0, geometrische Rekonstruktion.

- **{len(load('data/modules.json'))} Modul-Collections** in der erneut geöffneten Blender-Datei;13 Inspektionsszenen.
- **{gltf['count']} GLB-Dateien**: Khronos vollständig ohne Meldungslimit; {gltf['passed']} bestanden, {gltf['failed']} fehlgeschlagen. Bestehende Plattform-Prüfung für Container, Namen, Metadaten und erzeugte Modellzuordnungen ebenfalls berücksichtigt.
- **{native['passed']} native Geometrie-/Metadatenprüfungen bestanden**, {native['failed']} fehlgeschlagen: maßhaltige19-Zoll-Raster, Loch-Abzugsvolumen, Außenmaße der geprüften Kühler/NT-Module, geschlossene Meshgrenzen, Flächen ohne Nullfläche, positive Volumenorientierung, Quelleneigenschaften, Lüfterzahl/-höhen und Farbzonen.
- **13/13 STEP-Schnittstellenreferenzen**: OpenCascade gültig; Höhe und analytisches Loch-Abzugsvolumen stimmen.
- **17 Katalog-/Konfigurationsprüfungen** erfolgreich; insbesondere235 Rack-Artikel unabhängig gegen vorhandenes Katalogregister abgeglichen, Colocation-HE, PX/IS1-Fußabstände, getrennte Codegenerationen, ungültige Lüfter-/Sonderkonfigurationen und Cooling-Artikelzuordnung.
- **Drei reale CLI-Montagen** als zusätzlicher Ende-zu-Ende-Nachweis (Rack, SideCooler-Hybrid mit4Lüftern/Anschlussoben, dreiteilige NT Box); alle drei Abschlussprotokolle bestätigen ASSEMBLED.
- Größte geprüfte GLB: {maxbytes/1048576:.2f}MiB; alle unter80MiB. {len(oversize)} detailreiche Komplettmodelle über15MiB; Web-LOD ist noch offen.
- Ursprungsdokumente:263 Seiten; fünf Originaldateien perSHA256 erhalten;399 eindeutige Originalbilder/418 Seitenvorkommen;1062 Roh-Tabellenzeilen.

## Aussagegrenzen

Diese Prüfungen bestätigen Dateistruktur, die genannten Schnittstellen und den dokumentierten Rekonstruktionsstand. Sie bestätigen **keine** vollständige Hersteller-CAD-Übereinstimmung, keine flächendeckende Kollisionsfreiheit oder thermische/fertigungstechnische Freigabe. Viele proprietäre Konturen und Befestigungslagen bleibenB/D. Einige Module (z.B.WallCooler/ProtectaCool-Innenaufbau) fehlen als belastbar vermaßte Geometrie; siehe `OFFENE_MASSE.md`.

Nicht jede denkbare Optionskombination wurde als eigene Komplettdatei dupliziert. Vorbereitet sind Einzelmodule, dokumentierte Artikelrezepte und ein lokaler Montageschritt. Die Website wurde nicht geändert oder veröffentlicht. Native CAD-/Blender-Ergebnisse sind lokal; die automatische GitHub-Sicherung ist davon getrennt und lässt große Dateien aus.

Detailprotokolle: `blender-measurements.json`, `glb-validation.json`, `cad-interfaces.json`, `catalog-tests.log`, `assemble-*.log`. Maße je Modul stehen in `blender-measurements.json`, Quellenkonflikte in `data/conflicts.json`.
'''
(ROOT/'qa/QUALITY_REPORT.md').write_text(summary)
allfiles=[p for p in ROOT.rglob('*') if p.is_file() and '__pycache__' not in p.parts and 'deliverables' not in p.parts and 'superseded-exports' not in p.parts and p.suffix not in ['.blend1','.log']]
large=[{'file':str(p.relative_to(ROOT)),'bytes':p.stat().st_size,'automatic_backup':'excluded_by_20MiB_limit'} for p in allfiles if p.stat().st_size>20*1024*1024]
(ROOT/'qa/large-artifacts.json').write_text(json.dumps(large,ensure_ascii=False,indent=2))
checksums=[]
for p in allfiles:
 if p.name in ['SHA256SUMS.txt','release.json']:continue
 checksums.append(hashlib.sha256(p.read_bytes()).hexdigest()+'  '+str(p.relative_to(ROOT)))
(ROOT/'SHA256SUMS.txt').write_text('\n'.join(sorted(checksums))+'\n')
dest=ROOT/'deliverables';dest.mkdir(exist_ok=True);archive=dest/'SCHAEFER_Rack_Cooling_Library_v0.1.zip'
with zipfile.ZipFile(archive,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=3) as z:
 for p in ROOT.rglob('*'):
  if p.is_file() and '__pycache__' not in p.parts and 'deliverables' not in p.parts and 'superseded-exports' not in p.parts and p.suffix not in ['.blend1']:
   z.write(p,str(p.relative_to(ROOT)))
with zipfile.ZipFile(archive) as z:
 bad=z.testzip()
 if bad:raise RuntimeError('Archive CRC failed: '+bad)
release={'created':now,'version':'0.1.0','status':'local_reconstructed_not_manufacturer_approved','zip':str(archive.relative_to(ROOT)),'zip_sha256':hashlib.sha256(archive.read_bytes()).hexdigest(),'zip_bytes':archive.stat().st_size,'module_count':len(manifest),'gltf_count':gltf['count'],'native_checks_passed':native['passed'],'archive_crc':'pass','large_files_not_automatically_backed_up':large}
(ROOT/'release.json').write_text(json.dumps(release,ensure_ascii=False,indent=2));print(json.dumps({k:v for k,v in release.items() if k!='large_files_not_automatically_backed_up'},indent=2))
