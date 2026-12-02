// Read-only GLTFLoader validation of an isolated, locally generated trial.
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {Box3} from 'three';
const directory=resolve(process.argv[2]||'');
if(!process.argv[2])throw Error('Pass a candidate folder. No runtime model is loaded.');
const manifest=JSON.parse(readFileSync(resolve(directory,'manifest.json'),'utf8'));
const records=[];
for(const record of manifest.elements){
 const data=readFileSync(resolve(directory,`${record.element}.glb`));
 assert.equal(createHash('sha256').update(data).digest('hex'),record.glbSha256);
 const {scene}=await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'');
 const meshes=[];scene.traverse(n=>{if(n.isMesh)meshes.push(n);});assert.equal(meshes.length,1);
 const mesh=meshes[0];assert.equal(mesh.geometry.attributes.position.count,record.vertices);
 assert.equal(mesh.geometry.index.count,record.triangles*3);
 assert.ok([...mesh.geometry.attributes.normal.array].every(Number.isFinite));
 const bounds=new Box3().setFromObject(scene);
 for(const key of ['min','max'])for(let i=0;i<3;i++)assert.ok(Math.abs(bounds[key].toArray()[i]-record.viewBounds[key][i])<1e-5);
 records.push({element:record.element,vertices:record.vertices,triangles:record.triangles,bounds:bounds.min.toArray().concat(bounds.max.toArray())});
 mesh.geometry.dispose();mesh.material.dispose();
}
const report={scope:'Three.js GLTFLoader round-trip, index/normal/bounds and checksum checks. No render, physical-device or independent anatomical approval.',elements:records,passed:records.length};
if(process.argv[3])writeFileSync(process.argv[3],JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({passed:records.length,scope:report.scope}));
