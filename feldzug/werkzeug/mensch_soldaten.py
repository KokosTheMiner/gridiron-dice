# Soldaten aus der Menschen-Werkstatt (Gabi) fürs Spiel: Haltung einfrieren, Teile je Farbbild zusammenfassen, Blick nach glTF +z wie die alten.
# blender -b -P werkzeug/mensch_soldaten.py -- <Ordner Neue_Soldaten> <Ausgabe>     Maße bleiben Meter; soldaten.js stellt sie auf Spielgröße
import bpy,bmesh,sys,math,os
from mathutils import Matrix
EIN,AUS=sys.argv[-2:]
# der Offizier steht in der Turmluke: alles unter dem Boden der Luke fällt weg
LUKE=('offizier',)
# Name im Spiel: Datei, Sekunde der Bewegung, Teile (None = alle), Verschiebung danach, Dreiecke der kleinen Fassung
WAS={'offizier':('offizier',0,None,Matrix.Translation((0,0,-.85)),5000),'mg':('mg_soldat',0,None,Matrix.Translation((-.3,0,0)),6000),'rohr':('stinger_soldat',.25,None,Matrix(),6000),
 'granate':('moerserstellung',0,('Soldat_1','Granate_1'),Matrix.Rotation(-math.pi/2,4,'Z')@Matrix.Translation((.12,.79,0)),5200),
 'moerser':('moerserstellung',0,None,Matrix(),12000),
 'soldat':('gewehrschuetze',.3,None,Matrix(),5200),'sitz':('lkw_soldat',0,None,Matrix(),4600),'pionier':('pionier',0,None,Matrix(),6500),'richter':('richtschuetze',0,None,Matrix(),5200)}
# mehrere Bewegungen im Modell: diese nehmen
WELCHE={'soldat':os.environ.get('HALTUNG','Ruhe')}
NUR=os.environ.get('NUR')
for name,(datei,zeit,teile,M,ziel) in WAS.items():
 if NUR and name!=NUR:continue
 for klein in(False,True):
  bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=f'{EIN}/{datei}_mensch_spiel.glb')
  sc=bpy.context.scene
  if name in WELCHE:
   for o in sc.objects:
    if o.type=='ARMATURE' and o.animation_data:
     for t in o.animation_data.nla_tracks:t.mute=True
     a=bpy.data.actions[WELCHE[name]];o.animation_data.action=a;o.animation_data.action_slot=a.slots[0]
  f=zeit*sc.render.fps;sc.frame_set(int(f),subframe=f%1);dg=bpy.context.evaluated_depsgraph_get();neu=[]
  for o in list(sc.objects):
   if o.type!='MESH' or o.name.startswith('Icosphere'):continue
   if teile and o.name.split('.')[0] not in teile:continue
   m=bpy.data.meshes.new_from_object(o.evaluated_get(dg),preserve_all_data_layers=True,depsgraph=dg);m.transform(Matrix.Rotation(-math.pi/2,4,'Z')@M@o.matrix_world)
   if name in LUKE:b=bmesh.new();b.from_mesh(m);bmesh.ops.delete(b,geom=[f for f in b.faces if max(v.co.z for v in f.verts)<0],context='FACES');b.to_mesh(m);b.free()
   neu.append((o.name,m))
  for o in list(sc.objects):bpy.data.objects.remove(o)
  alle=sum(len(m.polygons) for _,m in neu);grup={}
  for n,m in neu:
   o=bpy.data.objects.new(n,m);sc.collection.objects.link(o)
   if klein:
    bpy.context.view_layer.objects.active=o;bpy.ops.object.select_all(action='DESELECT');o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.remove_doubles(threshold=.0006);bpy.ops.object.mode_set(mode='OBJECT')
    d=o.modifiers.new('d','DECIMATE');d.ratio=min(1,ziel/alle*(1.8 if 'Soldat' not in n else 1));bpy.ops.object.modifier_apply(modifier='d')
    if o.data.has_custom_normals:bpy.ops.mesh.customdata_custom_splitnormals_clear()
    bpy.ops.object.shade_smooth()
   grup.setdefault(m.materials[0].name if 'Soldat' in n or teile is None and name!='moerser' else 'Geraet',[]).append(o)
  for g,l in grup.items():
   bpy.ops.object.select_all(action='DESELECT')
   for o in l:o.select_set(True)
   bpy.context.view_layer.objects.active=l[0]
   if len(l)>1:bpy.ops.object.join()
   l[0].name=g
  for i in bpy.data.images:
   if i.size[0]>768 and klein:i.scale(768,768)
  n=sum(len(o.data.polygons) for o in sc.objects);b=[(round(min(v.co[k] for o in sc.objects for v in o.data.vertices),2),round(max(v.co[k] for o in sc.objects for v in o.data.vertices),2)) for k in range(3)]
  print('SOLDAT',name,'klein' if klein else 'gross',n,b,[(o.name,[x.name for x in o.data.materials]) for o in sc.objects])
  bpy.ops.object.select_all(action='SELECT')
  bpy.ops.export_scene.gltf(filepath=f'{AUS}/{name}{"_klein" if klein else ""}.glb',export_format='GLB',export_image_format='JPEG',export_image_quality=86,use_selection=True,export_animations=False)
