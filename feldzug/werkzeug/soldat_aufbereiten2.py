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
r,g,b=c[:,0],c[:,1],c[:,2];mx=c[:,:3].max(1);mn=c[:,:3].min(1)
gesicht=(((p[:,1]>.005)&(p[:,1]<.085)) if NAME=='rohr' else (p[:,1]<-.02))&(p[:,2]>G0)&(p[:,2]<G1)&ok
def weit(m,n):
  m=m.reshape(N,N)
  for _ in range(n):
    q=m.copy();q[1:]|=m[:-1];q[:-1]|=m[1:];q[:,1:]|=m[:,:-1];q[:,:-1]|=m[:,1:];m=q
  return m.reshape(-1)
grau=(((mn>.30)&(mx-mn<.09))|((mn>.36)&(mx-mn<.14)))&~gesicht&ok
if NAME=='rohr':grau|=(r>.42)&(g>.38)&(b<.30)&(p[:,1]>.03)&ok
grau=weit(grau,10)&ok&~gesicht
rand=np.zeros_like(ok);haut=(r>g+.10)&(r>.42)&ok
print('GRAU',grau.sum()/ok.sum())
rng=np.random.default_rng(3);neu=c.copy()
def fuelle(ziel,quelle,k):
  q=np.flatnonzero(quelle);q=rng.choice(q,min(len(q),160000),replace=False);T=kdtree.KDTree(len(q))
  for i,j in enumerate(q):T.insert(p[j],i)
  T.balance();z=np.flatnonzero(ziel)
  for j in z:
    f=T.find_n(p[j],k);w=np.array([1/(e[2]+.002) for e in f]);neu[j,:3]=(c[q[[e[1] for e in f]],:3]*w[:,None]).sum(0)/w.sum()
fuelle(grau,ok&~grau&~gesicht&~haut,14)
print('FUELL',time.time()-t0)
# Farben kräftiger, Ränder der UV-Inseln mitziehen
bearb=(neu!=c).any(1);a=neu.reshape(N,N,4);f=ok.reshape(N,N).copy()
bb=bearb.reshape(N,N)
for _ in range(6):
  for ax,s in((0,1),(0,-1),(1,1),(1,-1)):
    rf=np.roll(bb,s,ax)&~f&~bb;a[rf]=np.roll(a,s,ax)[rf];bb=bb|rf
ref=bpy.data.images.load(P+'/soldat.png');rc=np.empty(N*N*4,np.float32);ref.pixels.foreach_get(rc);rc=rc.reshape(-1,4)[::7,:3]
v=neu[:,:3];l=v.mean(1,keepdims=True);v=l+(v-l)*1.12;v=np.clip((v-.03)*1.22,0,1)
ziel=np.median(rc,0);ist=np.median(v[ok&~haut],0);f=(ziel/ist);print('FARBE',ziel,ist)
bunt=np.clip(((v.max(1)-v.min(1))-.03)/.07,0,1)[:,None];HH=weit(haut&gesicht,2);h=v[HH];hl=h.mean(1,keepdims=True);v=np.clip(v*(1+(f-1)*.8*bunt+(f.mean()-1)*.4*(1-bunt)),0,1);v[HH]=np.clip((hl+(h-hl)*.72)*np.array([.9,.88,.86]),0,1);neu[:,:3]=v
img2=bpy.data.images.new(NAME,N,N);img2.pixels.foreach_set(neu.reshape(-1).astype(np.float32));img2.filepath_raw=P+'/'+NAME+'.png';img2.file_format='PNG';img2.save()
tn.image=img2;bs=[n for n in nt.nodes if n.type=='BSDF_PRINCIPLED'][0];bs.inputs['Roughness'].default_value=.86;bs.inputs['Metallic'].default_value=0
o.name='Soldat';mat.name='Soldat'
d=o.modifiers.new('d','DECIMATE');d.ratio=48000/len(o.data.polygons);bpy.ops.object.modifier_apply(modifier='d');bpy.ops.object.shade_smooth()
print('FLAECHEN',len(o.data.polygons))
bpy.ops.export_scene.gltf(filepath=P+'/'+NAME+'.glb',export_format='GLB',export_image_format='JPEG',export_image_quality=86,use_selection=True,export_animations=False)
print('FERTIG',time.time()-t0)
