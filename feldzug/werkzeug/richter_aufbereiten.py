import bpy,sys,time,numpy as np
from mathutils import kdtree
EIN,NAME,G0,G1,P=sys.argv[-5:];G0=float(G0);G1=float(G1);t0=time.time()
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=EIN)
o=[o for o in bpy.context.scene.objects if o.type=='MESH'][0];bpy.context.view_layer.objects.active=o;o.select_set(True)
bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
h0=[v.co.z for v in o.data.vertices];z0=min(h0);k=1/(max(h0)-z0)
for v in o.data.vertices:v.co=((v.co.x)*k,(v.co.y)*k,(v.co.z-z0)*k)
mat=o.data.materials[0];nt=mat.node_tree;tn=[n for n in nt.nodes if n.type=='TEX_IMAGE'][0];img=tn.image;N=img.size[0]
bn=None;m=o.data;m.calc_loop_triangles();nt3=len(m.loop_triangles)
L=np.empty(nt3*3,np.int32);m.loop_triangles.foreach_get('loops',L);V=np.empty(nt3*3,np.int32);m.loop_triangles.foreach_get('vertices',V)
co=np.empty(len(m.vertices)*3,np.float32);m.vertices.foreach_get('co',co);co=co.reshape(-1,3)
uv=np.empty(len(m.loops)*2,np.float32);m.uv_layers[0].data.foreach_get('uv',uv);uv=uv.reshape(-1,2)
A=uv[L].reshape(-1,3,2)*N-.5;W=co[V].reshape(-1,3,3)
p=np.zeros((N*N,3),np.float32);ok=np.zeros(N*N,bool)
lo=np.floor(A.min(1)).astype(int);hi=np.ceil(A.max(1)).astype(int);gr=(hi-lo).max(1)+1
for s in np.unique(np.minimum(2**np.ceil(np.log2(np.maximum(gr,1))).astype(int),4096)):
  I=np.flatnonzero((gr<=s)&(gr>s//2));gy,gx=np.mgrid[0:s,0:s];gx=gx.ravel();gy=gy.ravel();st=max(1,3000000//(s*s))
  for k in range(0,len(I),st):
    i=I[k:k+st];X=lo[i,0,None]+gx;Y=lo[i,1,None]+gy;a,b_,c_=A[i,0],A[i,1],A[i,2]
    D=(b_[:,1]-c_[:,1])*(a[:,0]-c_[:,0])+(c_[:,0]-b_[:,0])*(a[:,1]-c_[:,1]);D=np.where(abs(D)<1e-9,1e-9,D)[:,None]
    u=((b_[:,1]-c_[:,1])[:,None]*(X-c_[:,0,None])+(c_[:,0]-b_[:,0])[:,None]*(Y-c_[:,1,None]))/D
    v=((c_[:,1]-a[:,1])[:,None]*(X-c_[:,0,None])+(a[:,0]-c_[:,0])[:,None]*(Y-c_[:,1,None]))/D
    w=1-u-v;q=(u>-.02)&(v>-.02)&(w>-.02)&(X>=0)&(Y>=0)&(X<N)&(Y<N);t,z=np.nonzero(q)
    j=Y[t,z]*N+X[t,z];p[j]=u[t,z,None]*W[i[t],0]+v[t,z,None]*W[i[t],1]+w[t,z,None]*W[i[t],2];ok[j]=True
c=np.empty(N*N*4,np.float32);img.pixels.foreach_get(c);c=c.reshape(-1,4)
print('POS',ok.mean(),p[ok].min(0),p[ok].max(0),time.time()-t0)
# Richtschütze: Klapphocker weg, eingebackenes Licht ausgleichen, Brillengläser dunkel, Farben wie die anderen Soldaten
import bmesh
col=c[:,:3].copy();lum=col.mean(1);q=ok
G=.05;idx=np.clip(((p+np.array([.6,.6,.1]))/G).astype(int),0,31)
def raster(w):
  a=np.zeros((32,32,32),np.float64);np.add.at(a,(idx[q,0],idx[q,1],idx[q,2]),w[q]);
  for _ in range(2):
    for ax in range(3):a=a*.5+.25*np.roll(a,1,ax)+.25*np.roll(a,-1,ax)
  return a
mw=raster(lum.astype(np.float64));mn_=raster(np.ones(len(lum)));m_=mw/np.maximum(mn_,1e-6);lok=m_[idx[:,0],idx[:,1],idx[:,2]]
haut=(col[:,0]>col[:,1]*1.25)&(col[:,0]>.2)&(p[:,2]>.8)&(p[:,2]<.9)&(p[:,1]<0)&ok
gain=np.clip(.26/np.maximum(lok,.02),.6,5)[:,None];v=np.where(haut[:,None],col,col*gain)
mx=v.max(1);mi=v.min(1);weiss=np.zeros(len(col),bool);hart=(lum>.45)&~haut&ok&(p[:,2]>.8);weiss|=hart
oliv=np.array([.27,.265,.18]);f=np.clip(v.mean(1)/.42,.6,1.15)[:,None];v=np.where(weiss[:,None],np.array([.10,.12,.12])*f,v)
l=np.maximum(v.mean(1,keepdims=True),.004);s=.25*(l/.25)**.8;v=np.where(haut[:,None],v,s*(1+(v/l-1)*1.15));stiefel=(p[:,2]<.165)&ok
ref=bpy.data.images.load(P+'/soldat.png');rc=np.empty(ref.size[0]*ref.size[1]*4,np.float32);ref.pixels.foreach_get(rc);rc=rc.reshape(-1,4)[::7,:3]
ziel=np.median(rc,0)*.86;ist=np.median(v[ok&~haut],0);print('FARBE',ziel,ist);v=np.where(haut[:,None],v,v*(1+(ziel/ist-1)*.85));g=np.clip(v.mean(1)/.25,.35,1.5)[:,None];v=np.where(stiefel[:,None],np.array([.285,.245,.175])*g,v);neu=c.copy();neu[:,:3]=np.clip(v,0,.6)
a=neu.reshape(N,N,4);bb=ok.reshape(N,N).copy()
for _ in range(6):
  for ax,s in((0,1),(0,-1),(1,1),(1,-1)):
    rf=np.roll(bb,s,ax)&~bb;a[rf]=np.roll(a,s,ax)[rf];bb=bb|rf
img2=bpy.data.images.new(NAME,N,N);img2.pixels.foreach_set(neu.reshape(-1).astype(np.float32));img2.filepath_raw=P+'/'+NAME+'.png';img2.file_format='PNG';img2.save()
tn.image=img2;bs=[n for n in nt.nodes if n.type=='BSDF_PRINCIPLED'][0]
for e in('Metallic','Roughness'):
  for lk in list(bs.inputs[e].links):nt.links.remove(lk)
bs.inputs['Roughness'].default_value=.86;bs.inputs['Metallic'].default_value=0
def raus(datei):bpy.ops.export_scene.gltf(filepath=P+'/'+datei+'.glb',export_format='GLB',export_image_format='JPEG',export_image_quality=88,use_selection=True,export_animations=False);print('FLAECHEN',datei,len(o.data.polygons))
bm=bmesh.new();bm.from_mesh(m)
weg=[f for f in bm.faces if (lambda q:q.z<.312 and q.y>-.035)(f.calc_center_median())];print("HOCKER",len(weg));bmesh.ops.delete(bm,geom=weg,context="FACES")
bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=.0004);bm.verts.ensure_lookup_table();seen=set();teile=[]
for v0 in bm.verts:
  if v0 in seen:continue
  st=[v0];seen.add(v0);t=[]
  while st:
    x=st.pop();t.append(x)
    for e in x.link_edges:
      y=e.other_vert(x)
      if y not in seen:seen.add(y);st.append(y)
  teile.append(t)
teile.sort(key=len,reverse=True)
for t in teile[:8]:print('TEIL',len(t),[round(f(w.co[i] for w in t),2) for i in range(3) for f in(min,max)])
bm.to_mesh(m);bpy.ops.object.shade_smooth()
voll=m.copy();raus(NAME)
def klein(datei):
  d=o.modifiers.new('d','DECIMATE');d.ratio=4600/len(o.data.polygons);bpy.ops.object.modifier_apply(modifier='d')
  if o.data.has_custom_normals:bpy.ops.mesh.customdata_custom_splitnormals_clear()
  bpy.ops.object.shade_smooth();img2.scale(512,512);raus(datei)
klein(NAME+'_klein');print('FERTIG',time.time()-t0)
