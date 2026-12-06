"""Blender Cycles still of the same source mesh; no modeling modifiers or textures."""
import array
import base64
import hashlib
import json
from pathlib import Path
import sys

import bpy
from mathutils import Matrix, Vector

src, receipt, out=map(Path,sys.argv[sys.argv.index('--')+1:])
raw=json.loads(src.read_text())
cfg=json.loads(receipt.read_text())
p,idx=(base64.b64decode(raw[k]) for k in ('position','indices'))
assert hashlib.sha256(p).hexdigest()==cfg['sourcePositionSha256']
assert hashlib.sha256(idx).hexdigest()==cfg['sourceIndexSha256']
v=array.array('f');v.frombytes(p);f=array.array('I');f.frombytes(idx)
tri=list(zip(f[0::3],f[1::3],f[2::3]))
assert len(tri)==114248
if cfg['windingCorrected']:tri=[(a,c,b) for a,b,c in tri]
realized=array.array('I',(x for face in tri for x in face))
assert hashlib.sha256(realized.tobytes()).hexdigest()==cfg['renderIndexSha256']
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
mesh=bpy.data.meshes.new('Alvar 123 original')
mesh.from_pydata(list(zip(v[0::3],v[1::3],v[2::3])),[],tri)
mesh.update()
assert len(mesh.vertices)==57036 and len(mesh.polygons)==114248
pointbuf=array.array('f',[0])*len(v);mesh.vertices.foreach_get('co',pointbuf)
assert hashlib.sha256(pointbuf.tobytes()).hexdigest()==cfg['sourcePositionSha256']
for poly in mesh.polygons:poly.use_smooth=True
obj=bpy.data.objects.new('Right teres minor',mesh);scene.collection.objects.link(obj);obj.scale.x=-1
def linear(s):return s/12.92 if s<.04045 else ((s+.055)/1.055)**2.4
mat=bpy.data.materials.new('Illustrative teaching palette');mat.use_nodes=True
bsdf=mat.node_tree.nodes.get('Principled BSDF')
bsdf.inputs['Base Color'].default_value=(*[linear(x/255) for x in (153,87,124)],1)
bsdf.inputs['Roughness'].default_value=.78
mesh.materials.append(mat)
camera=bpy.data.cameras.new('Matched posterior camera')
cam=bpy.data.objects.new('Matched posterior camera',camera);scene.collection.objects.link(cam)
col=cfg['views']['posterior']['cameraMatrix']
cam.matrix_world=Matrix([[col[r+4*c] for c in range(4)] for r in range(4)])
camera.type='ORTHO';camera.ortho_scale=2*cfg['half']*cfg['dimensions'][0]/cfg['dimensions'][1]
camera.clip_start=.1;camera.clip_end=cfg['dist']*3;scene.camera=cam
center=Vector(cfg['center'])
for name,off,energy,size,color in (
    ('Key',(-95,145,-150),565000,135,(1,.90,.83)),
    ('Fill',(105,35,-100),179000,115,(.80,.89,1)),
    ('Rim',(20,95,95),431000,150,(.88,.94,1))
):
    d=bpy.data.lights.new(name,'AREA');d.energy=energy;d.shape='DISK';d.size=size;d.color=color
    o=bpy.data.objects.new(name,d);scene.collection.objects.link(o)
    o.location=center+Vector(off);o.rotation_euler=(center-o.location).to_track_quat('-Z','Y').to_euler()
world=bpy.data.worlds.new('Neutral studio world');world.use_nodes=True
world.node_tree.nodes['Background'].inputs[0].default_value=(.19,.22,.27,1)
world.node_tree.nodes['Background'].inputs[1].default_value=.44;scene.world=world
scene.render.engine='CYCLES';scene.cycles.device='CPU';scene.cycles.samples=64
scene.cycles.use_denoising=False;scene.cycles.seed=123
scene.render.threads_mode='FIXED';scene.render.threads=6
scene.render.film_transparent=True;scene.render.image_settings.file_format='PNG'
scene.render.image_settings.color_mode='RGBA';scene.render.resolution_x,scene.render.resolution_y=cfg['dimensions']
scene.render.resolution_percentage=100;scene.view_settings.view_transform='AgX'
scene.render.filepath=str(out/'posterior-blender.png')
bpy.ops.render.render(write_still=True)
(out/'blender-receipt.json').write_text(json.dumps(dict(version=bpy.app.version_string,
 engine='Cycles CPU',samples=64,denoised=False,view='AgX',cameraMatrix=col,orthographicWidth=camera.ortho_scale,
 vertices=len(mesh.vertices),triangles=len(mesh.polygons),positionsSha256=hashlib.sha256(pointbuf.tobytes()).hexdigest(),
 indicesSha256=hashlib.sha256(realized.tobytes()).hexdigest(),limits='Offline comparison; materials, lighting, tone mapping, smooth normal implementation and rasterization may differ between engines.'),indent=2)+'\n')
