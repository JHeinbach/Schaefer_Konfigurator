"""OpenCascade reference interfaces only; not manufacturer production CAD."""
import cadquery as cq,json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];out=ROOT/'cad/interfaces';out.mkdir(parents=True,exist_ok=True)
report=[]
for he in [6,9,12,15,18,21,25,34,38,43,47,52,56]:
    h=he*44.45;t=2 if he>=25 else 1.5
    plate=cq.Workplane('XY').box(25,h,t,centered=(True,False,True))
    pts=[(0,u*44.45+a) for u in range(he) for a in [6.35,22.225,38.1]]
    # Global XY coordinates of holes, projected from a workplane at the sheet face.
    cutters=cq.Workplane('XY',origin=(0,0,-t)).pushPoints(pts).rect(9.5,9.5).extrude(2*t)
    shape=plate.cut(cutters)
    path=out/f'19inch_INTERFACE_ONLY_{he}U.step';cq.exporters.export(shape,str(path))
    bbox=shape.val().BoundingBox();vol=shape.val().Volume();expected=(25*h-len(pts)*9.5**2)*t
    report.append({'file':str(path.relative_to(ROOT)),'he':he,'holes':len(pts),'height_mm':bbox.ylen,'expected_height_mm':h,'volume_mm3':vol,'expected_volume_mm3':expected,'valid':shape.val().isValid(),'pass':shape.val().isValid() and abs(bbox.ylen-h)<1e-6 and abs(vol-expected)<1e-4,'note':'Interface web only.25mm flange width is reconstruction D; U/9.5 hole dimensions are documented. Not full proprietary rail.'})
(ROOT/'qa/cad-interfaces.json').write_text(json.dumps(report,indent=2))
print('CAD interfaces',len(report),'passed',sum(x['pass'] for x in report))
