import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const require=createRequire(path.join(ROOT,'..','SCHAEFER Konfigurator-Plattform','package.json'));
const validator=require('gltf-validator');
const {inspectGlb}=await import(pathToFileURL(path.join(ROOT,'..','SCHAEFER Konfigurator-Plattform/server/lib/glb-inspect.js')));
const {modelIssues}=await import(pathToFileURL(path.join(ROOT,'..','SCHAEFER Konfigurator-Plattform/shared/model-contract.js')));
const modules=JSON.parse(fs.readFileSync(path.join(ROOT,'data/modules.json'),'utf8'));
const results=[];const kit=[];const assets=[];
fs.mkdirSync(path.join(ROOT,'exports/mappings'),{recursive:true});
function jsonOf(b){return JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString('utf8').trim());}
const files=[...modules.map(m=>({file:m.glb,module:m})),...fs.readdirSync(path.join(ROOT,'exports/assemblies')).filter(f=>f.endsWith('.glb')).map(f=>({file:'exports/assemblies/'+f}))];
for(const [i,{file,module:m}] of files.entries()){
 const b=fs.readFileSync(path.join(ROOT,file));const doc=jsonOf(b);const rep=await validator.validateBytes(new Uint8Array(b),{maxIssues:0,externalResourceFunction:()=>Promise.reject(Error('external resource'))});
 const inspection=inspectGlb(b);const movements=[];
 for(const n of doc.nodes||[]){
  const ex=n.extras||{};if(ex.movement_type){const type=ex.movement_type;movements.push({id:'motion_'+movements.length,name:n.name,kind:type==='rotate'?'door':'slide',type,axis:ex.movement_axis_gltf||'y',from:0,to:type==='rotate'?ex.movement_to_deg:ex.movement_to_mm,pivot:[0,0,0]});}
 }
 const mapping={type:'glb',url:'../'+path.relative('exports',file),scale:1,nodes:[],materials:inspection.materials.filter(m=>m.name.startsWith('ZONE_')).map(m=>({name:m.name,colorFrom:'farbe'})),movements,animations:[]};
 const issues=modelIssues(mapping,inspection);
 const missingExtras=(doc.nodes||[]).filter(n=>n.mesh!==undefined&&(!n.extras?.component_id||!n.extras?.source_reference||!n.extras?.verification_level));
 const r={file,sha256:await import('node:crypto').then(c=>c.createHash('sha256').update(b).digest('hex')),bytes:b.length,nodes:doc.nodes.length,meshes:doc.meshes?.length,errors:rep.issues.numErrors,warnings:rep.issues.numWarnings,infos:rep.issues.numInfos,validator_version:rep.validatorVersion,messages:rep.issues.messages,platform_issues:issues,platform_warnings:inspection.warnings,missing_mesh_extras:missingExtras.length,under_80MiB:b.length<=80*1024*1024,under_15MiB:b.length<=15*1024*1024,movements:movements.length};
 r.pass=!r.errors&&!r.warnings&&!issues.length&&!inspection.warnings.length&&!r.missing_mesh_extras&&r.under_80MiB;
 results.push(r);
 const basename=path.basename(file,'.glb');fs.writeFileSync(path.join(ROOT,'exports/mappings',basename+'.model.json'),JSON.stringify(mapping,null,2)+'\n');
 assets.push({id:basename,file,sha256:r.sha256,bytes:b.length,source:m?.source||null,verification:m?.verification||'D',release:'visualization_reconstruction',mapping:'exports/mappings/'+basename+'.model.json',provisional_movements:movements});
 if(m)kit.push({id:m.kind+'_'+r.sha256.slice(0,12),label:m.label,glb:path.relative('exports',file),attach:null,colorZones:Object.fromEntries(inspection.materials.filter(x=>x.name.startsWith('ZONE_')).map(x=>[x.name,'{farbe}'])),movements,verification:m.verification});
 if(!r.pass)console.log('FAIL',file,JSON.stringify({err:r.errors,warn:r.warnings,issues,missing:r.missing_mesh_extras,messages:r.messages.filter(x=>x.severity<=1).slice(0,3)}));
 else if(i%50===0)console.log('PASS',i+1,'/',files.length,file);
}
const report={generated:new Date().toISOString(),count:results.length,passed:results.filter(x=>x.pass).length,failed:results.filter(x=>!x.pass).length,limitations:'Format and existing platform mapping checks only; no website integration, no manufacturer geometry approval or collision-free installation certification.',results};
fs.writeFileSync(path.join(ROOT,'qa/glb-validation.json'),JSON.stringify(report,null,2)+'\n');
fs.writeFileSync(path.join(ROOT,'exports/asset-index.json'),JSON.stringify(assets,null,2)+'\n');
fs.writeFileSync(path.join(ROOT,'exports/kit.json'),JSON.stringify({product:'schaefer-rack-cooling',kit_version:'0.1.0',units:'m',sources:JSON.parse(fs.readFileSync(path.join(ROOT,'sources/index.json'),'utf8')).map(x=>({title:x.filename,file:x.bundled_path?'../'+x.bundled_path:x.original_path,date:'2026-10-27'})),modules:kit},null,2)+'\n');
console.log(JSON.stringify({count:report.count,passed:report.passed,failed:report.failed,maxMiB:Math.max(...results.map(x=>x.bytes))/1048576}));
process.exitCode=report.failed?1:0;
