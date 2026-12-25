import bpy,sys,time,numpy as np
from mathutils import kdtree
EIN,NAME,G0,G1,P=sys.argv[-5:];G0=float(G0);G1=float(G1);t0=time.time()
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=EIN)
o=[o for o in bpy.context.scene.objects if o.type=='MESH'][0];bpy.context.view_layer.objects.active=o;o.select_set(True)
bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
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
# Offizier: Hautflecken auf dem Fernglas und graue Flecken übermalen, ab dem Gürtel abschneiden
import bmesh
r,g,b=c[:,0],c[:,1],c[:,2];mx=c[:,:3].max(1);mn=c[:,:3].min(1);x,y,z=p[:,0],p[:,1],p[:,2]
def weit(m,n):
  m=m.reshape(N,N)
  for _ in range(n):
    q=m.copy();q[1:]|=m[:-1];q[:-1]|=m[1:];q[:,1:]|=m[:,:-1];q[:,:-1]|=m[:,1:];m=q
  return m.reshape(-1)
oben=ok&(z>.54);orden=(z>.67)&(z<.80)&(x>.0)&(x<.08)&(y<0)
haut=(r>g+.05)&(r>.22)&(r>b+.05)&ok&~orden
glas=oben&(y<-.024)&(abs(x)<.062)&(z>.865)
kopf=oben&(y>-.024)&(abs(x)<.062)&(z>.855)&(z<.955)
grau=weit((mn>.17)&(mx-mn<.09)&oben&~orden,8)&oben&~orden
flecken=weit(haut&glas,8)&glas
grau&=~flecken
schirm=grau&kopf&(z>.928);kinn=grau&kopf&~schirm&(z>.872);rest=grau&~schirm&~kinn
print('ANTEIL',grau.sum()/oben.sum(),flecken.sum(),schirm.sum(),kinn.sum())
rng=np.random.default_rng(3);neu=c.copy()
def fuelle(ziel,quelle,k):
  q=np.flatnonzero(quelle);q=rng.choice(q,min(len(q),90000),replace=False);T=kdtree.KDTree(len(q))
  for i,j in enumerate(q):T.insert(p[j],i)
  T.balance()
  for j in np.flatnonzero(ziel):
    f=T.find_n(p[j],k);w=np.array([1/(e[2]+.002) for e in f]);neu[j,:3]=(c[q[[e[1] for e in f]],:3]*w[:,None]).sum(0)/w.sum()
dunkel=oben&~grau&~haut&~flecken&(mx<.2)
fuelle(kinn,kopf&haut&~grau,12);fuelle(schirm|rest,dunkel,10)
neu[flecken,:3]=np.array([.055,.058,.062])+c[flecken,:3].mean(1,keepdims=True)*.05
f=neu[:,:3];hh=((f[:,0]>f[:,1]+.05)&(f[:,0]>.25)&(f[:,0]>f[:,2]+.05))[:,None]
neu[:,:3]=np.where(hh,f*np.array([.88,.84,.8]),np.clip(f*1.7+.02,0,1))
a=neu.reshape(N,N,4);bb=ok.reshape(N,N).copy()
for _ in range(6):
  for ax,s in((0,1),(0,-1),(1,1),(1,-1)):
    rf=np.roll(bb,s,ax)&~bb;a[rf]=np.roll(a,s,ax)[rf];bb=bb|rf
img2=bpy.data.images.new(NAME,N,N);img2.pixels.foreach_set(neu.reshape(-1).astype(np.float32));img2.filepath_raw=P+'/'+NAME+'.png';img2.file_format='PNG';img2.save()
tn.image=img2;bs=[n for n in nt.nodes if n.type=='BSDF_PRINCIPLED'][0];bs.inputs['Roughness'].default_value=.8;bs.inputs['Metallic'].default_value=0
bm=bmesh.new();bm.from_mesh(m);bmesh.ops.delete(bm,geom=[v for v in bm.verts if v.co.z<.55],context='VERTS');bm.to_mesh(m);bm.free()
for ziel,datei,gr in((36000,NAME,0),(4000,NAME+'_klein',512)):
  if gr:
    bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.remove_doubles(threshold=.0004);bpy.ops.object.mode_set(mode='OBJECT');img2.scale(gr,gr)
  d=o.modifiers.new('d','DECIMATE');d.ratio=min(1,ziel/len(o.data.polygons));bpy.ops.object.modifier_apply(modifier='d')
  if gr and o.data.has_custom_normals:bpy.ops.mesh.customdata_custom_splitnormals_clear()
  bpy.ops.object.shade_smooth();print('FLAECHEN',datei,len(o.data.polygons))
  bpy.ops.export_scene.gltf(filepath=P+'/'+datei+'.glb',export_format='GLB',export_image_format='JPEG',export_image_quality=88,use_selection=True,export_animations=False)
print('FERTIG',time.time()-t0)
