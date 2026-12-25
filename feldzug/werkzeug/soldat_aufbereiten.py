import bpy,sys,time,numpy as np
from mathutils import kdtree
P=sys.argv[-1];t0=time.time()
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath='glb/s.glb')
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
front=(p[:,1]<-.02);brille=front&(p[:,2]>.924)&(p[:,2]<.99)&(np.abs(p[:,0])<.055)
grau=(((mn>.33)&(b>g-.035)&(mx-mn<.09))|((mn>.36)&(mx-mn<.13)&(p[:,2]<.35)))&~brille&ok
haut=(r>g+.10)&(r>.42)&ok
rand=(p[:,2]>.9155)&ok&((r>g+.035)|(b>g+.0))&(p[:,2]<.94)&~(brille&(p[:,2]>.9335))
def weit(m,n):
  m=m.reshape(N,N)
  for _ in range(n):
    q=m.copy();q[1:]|=m[:-1];q[:-1]|=m[1:];q[:,1:]|=m[:,:-1];q[:,:-1]|=m[:,1:];m=q
  return m.reshape(-1)
grau=weit(grau,9)&ok&~brille;rand=weit(rand,5)&ok&(p[:,2]>.9155)
print('GRAU',grau.sum()/ok.sum(),'RAND',rand.sum()/ok.sum())
rng=np.random.default_rng(3);neu=c.copy()
def fuelle(ziel,quelle,k):
  q=np.flatnonzero(quelle);q=rng.choice(q,min(len(q),160000),replace=False);T=kdtree.KDTree(len(q))
  for i,j in enumerate(q):T.insert(p[j],i)
  T.balance();z=np.flatnonzero(ziel)
  for j in z:
    f=T.find_n(p[j],k);w=np.array([1/(e[2]+.002) for e in f]);neu[j,:3]=(c[q[[e[1] for e in f]],:3]*w[:,None]).sum(0)/w.sum()
fuelle(grau&~rand,ok&~grau&~rand,14)
fuelle(rand,ok&~grau&~rand&~haut&(p[:,2]>.93)&~brille&(mx-mn>.03),10)
print('FUELL',time.time()-t0)
# Farben kräftiger, Ränder der UV-Inseln mitziehen
bearb=(neu!=c).any(1);a=neu.reshape(N,N,4);f=ok.reshape(N,N).copy()
bb=bearb.reshape(N,N)
for _ in range(6):
  for ax,s in((0,1),(0,-1),(1,1),(1,-1)):
    rf=np.roll(bb,s,ax)&~f&~bb;a[rf]=np.roll(a,s,ax)[rf];bb=bb|rf
v=neu[:,:3];l=v.mean(1,keepdims=True);v=l+(v-l)*1.18;v=np.clip((v-.03)*1.22,0,1);H=haut&~rand&~grau;H=weit(H,2)&(neu[:,0]>neu[:,1]+.07)&(p[:,2]>.8);h=neu[H,:3];hl=h.mean(1,keepdims=True);v[H]=np.clip((hl+(h-hl)*.8)*np.array([.93,.9,.88]),0,1);lauf=(p[:,0]>.115)&(p[:,1]<-.02)&(p[:,2]>.4)&(p[:,2]<.555)&(mx-mn<.07);v[lauf]=v[lauf].mean(1,keepdims=True)*.5;neu[:,:3]=v
img2=bpy.data.images.new('soldat',N,N);img2.pixels.foreach_set(neu.reshape(-1).astype(np.float32));img2.filepath_raw=P+'/soldat.png';img2.file_format='PNG';img2.save()
tn.image=img2;bs=[n for n in nt.nodes if n.type=='BSDF_PRINCIPLED'][0];bs.inputs['Roughness'].default_value=.86;bs.inputs['Metallic'].default_value=0
o.name='Soldat';mat.name='Soldat'
d=o.modifiers.new('d','DECIMATE');d.ratio=45000/len(o.data.polygons);bpy.ops.object.modifier_apply(modifier='d');bpy.ops.object.shade_smooth()
print('FLAECHEN',len(o.data.polygons))
bpy.ops.export_scene.gltf(filepath=P+'/soldat.glb',export_format='GLB',export_image_format='JPEG',export_image_quality=86,use_selection=True,export_animations=False)
print('FERTIG',time.time()-t0)
