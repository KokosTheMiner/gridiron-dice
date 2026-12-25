import bpy,sys
P=sys.argv[-1]
for n in('soldat','mg','rohr'):
  bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=P+'/'+n+'.glb')
  o=[o for o in bpy.context.scene.objects if o.type=='MESH'][0];bpy.context.view_layer.objects.active=o;o.select_set(True)
  bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.remove_doubles(threshold=.0004);bpy.ops.object.mode_set(mode='OBJECT')
  d=o.modifiers.new('d','DECIMATE');d.ratio=4600/len(o.data.polygons);bpy.ops.object.modifier_apply(modifier='d')
  if o.data.has_custom_normals:bpy.ops.mesh.customdata_custom_splitnormals_clear()
  bpy.ops.object.shade_smooth()
  i=[i for i in bpy.data.images if i.size[0]>9][0];i.scale(512,512)
  print('KLEIN',n,len(o.data.polygons),len(o.data.vertices))
  bpy.ops.export_scene.gltf(filepath=P+'/'+n+'_klein.glb',export_format='GLB',export_image_format='JPEG',export_image_quality=88,use_selection=True,export_animations=False)
