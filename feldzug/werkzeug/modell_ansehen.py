import bpy,sys,math
from mathutils import Vector
a=sys.argv[sys.argv.index('--')+1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=a[0])
ms=[o for o in bpy.context.scene.objects if o.type=='MESH']
for o in ms:
  print('MESH',o.name,len(o.data.vertices),len(o.data.polygons),[tuple(round(x,3) for x in o.matrix_world@Vector(c)) for c in (o.bound_box[0],o.bound_box[6])],[m.name for m in o.data.materials])
for i in bpy.data.images: print('IMG',i.name,i.size[:],i.colorspace_settings.name); 
for m in bpy.data.materials:
  for n in m.node_tree.nodes: print('NODE',m.name,n.type,getattr(getattr(n,'image',None),'name',''))
sc=bpy.context.scene;sc.render.engine='BLENDER_WORKBENCH';sc.display.shading.light='FLAT' if len(a)>2 else 'STUDIO';sc.display.shading.color_type='TEXTURE'
sc.render.resolution_x=500;sc.render.resolution_y=900;sc.view_settings.view_transform='Standard';sc.display.shading.show_specular_highlight=False
cd=bpy.data.cameras.new('c');cd.type='ORTHO';cd.ortho_scale=1.08;c=bpy.data.objects.new('c',cd);sc.collection.objects.link(c);sc.camera=c
pts=[o.matrix_world@Vector(b) for o in ms for b in o.bound_box];mid=sum(pts,Vector())/len(pts);H=max(p.z for p in pts)-min(p.z for p in pts);cd.ortho_scale=H*1.06
import os
if os.environ.get('NAH'):
  mid=Vector((0,0,.9*H));cd.ortho_scale=.24*H;sc.render.resolution_y=500
for k,w in enumerate((0,60,120,180,240,300) if not os.environ.get('NAH') else (0,35,70,-35,-70,180)):
  r=math.radians(w);c.location=mid+Vector((math.sin(r)*5,-math.cos(r)*5,0));c.rotation_euler=(math.pi/2,0,r);sc.render.filepath=f'{a[1]}{k}.png';bpy.ops.render.render(write_still=True)
