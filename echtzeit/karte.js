/* Karte: Lage von Wald, Seen, Feldern, Wegen und Häusern, Höhe, Hindernisraster und Wegsuche. Kein Bild, nur Regeln. */
export const HX=125,HZ=80;/* halbe Breite und Tiefe des Spielfelds */
export const hash=(a,b)=>{const s=Math.sin(a*127.1+b*311.7)*43758.5453;return s-Math.floor(s)};
export const rausch=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,u=f*f*(3-2*f),v=g*g*(3-2*g);return(hash(i,j)*(1-u)+hash(i+1,j)*u)*(1-v)+(hash(i,j+1)*(1-u)+hash(i+1,j+1)*u)*v};
export const wolkig=(x,y)=>rausch(x,y)*.55+rausch(x*2.1+7,y*2.1)*.3+rausch(x*4.3,y*4.3+3)*.15;
const weich=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
/* Alles doppelt, um die Mitte gedreht: beide Seiten haben dieselben Bedingungen */
const beide=l=>l.flatMap(e=>[e,[-e[0],-e[1],...e.slice(2)]]);
const WAELDER=beide([[-62,-50,19],[-44,-64,15],[-22,48,16],[-8,62,11],[-30,-41,9],[-104,64,17],[-104,-62,14]]);
const SEEN=beide([[-60,20,15],[-50,30,11]]);
/* Felder: x, z, Breite, Tiefe, Drehung, Sorte (0 Getreide, .6 Rüben, 1 gepflügt) */
export const FELDER=beide([[-86,-24,34,22,.2,0],[-32,-18,24,16,-.12,.6],[-92,38,26,20,.12,0],[-84,62,18,12,.3,1]]);
export const WEGE=[[[-190,10],[-125,5],[-90,3],[-60,-5],[-30,-4],[0,0],[30,4],[60,5],[90,-3],[125,-5],[190,-10]],[[-22,-140],[-14,-80],[-7,-46],[-3,-20],[0,0],[3,20],[7,46],[14,80],[22,140]]];
export const HAEUSER=beide([[-9,-7,.3,1.25,.95,1.1],[-10,6.5,-.2,1.5,1,1.6],[-18,5,.1,1.1,.9,1],[7,-9,1.7,1.3,1,1.7],[-19,-12,.15,1.35,1,1.05]]);
const blob=(l,x,z,k)=>{let b=9;for(const[a,c,r]of l){const d=Math.hypot(x-a,z-c)/r;if(d<b)b=d}return b+(b<2?(wolkig(x/8+k,z/8+k)-.5)*.55:0)};
export const seeAbst=(x,z)=>blob(SEEN,x,z,3);
export const wegAbst=(x,z)=>{let b=99;for(const w of WEGE)for(let i=1;i<w.length;i++){const[a,c]=w[i-1],[d,e]=w[i],p=d-a,q=e-c,t=Math.min(1,Math.max(0,((x-a)*p+(z-c)*q)/(p*p+q*q))),l=Math.hypot(x-a-p*t,z-c-q*t);if(l<b)b=l}return b};
export const imWald=(x,z)=>Math.abs(x)<HX&&Math.abs(z)<HZ&&blob(WAELDER,x,z,0)<1&&wegAbst(x,z)>4;
/* Feld an dieser Stelle: [Nummer, Abstand zum Rand] oder null */
export function feldBei(x,z){for(let i=0;i<FELDER.length;i++){const[a,b,w,h,d]=FELDER[i],c=Math.cos(d),s=Math.sin(d),u=(x-a)*c+(z-b)*s,v=-(x-a)*s+(z-b)*c,r=Math.min(w/2-Math.abs(u),h/2-Math.abs(v));if(r>0)return[i,r]}return null}
export function hoehe(x,z){const e=Math.max(Math.abs(x)-HX-8,Math.abs(z)-HZ-8,0),t=Math.min(1,e/120);let h=(rausch(x/42+5,z/42+9)*.7+rausch(x/19+2,z/19)*.3-.42)*2.8+t*t*(3-2*t)*(wolkig(x/80+2,z/80)*36-5);
 if(Math.abs(x)<100&&Math.abs(z)<60){const s=seeAbst(x,z);if(s<1.5){h+=(-.55-h)*weich(1.5,1.02,s);h-=2*weich(1.06,.7,s)}}return h}
export const WASSER=-1.15;

/* ---- Hindernisraster ---- */
export const ZE=2,NX=HX,NZ=HZ,N=NX*NZ;
const roh=(x,z,fuss)=>Math.abs(x)>HX-3||Math.abs(z)>HZ-3||seeAbst(x,z)<1.12||!fuss&&imWald(x,z)||HAEUSER.some(h=>Math.hypot(x-h[0],z-h[1])<2.6);
const RASTER=[0,1].map(k=>{const f=new Uint8Array(N),r=k?.7:1.9;for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++){const x=mx(i),z=mz(j);f[j*NX+i]=[[0,0],[r,0],[-r,0],[0,r],[0,-r]].some(([a,b])=>roh(x+a,z+b,k))?0:1}return f});
/* Gebäude sperren Zellen zusätzlich: Liste aus [x, z, halbe Breite, halbe Tiefe] */
const BASIS=RASTER.map(f=>f.slice());
export function sperren(l){RASTER.forEach((f,k)=>{f.set(BASIS[k]);const r=k?.7:1.9;for(const[x,z,a,b]of l)for(let j=Math.max(0,Math.ceil((z-b-r+HZ)/ZE-.5));j<=Math.min(NZ-1,Math.floor((z+b+r+HZ)/ZE-.5));j++)for(let i=Math.max(0,Math.ceil((x-a-r+HX)/ZE-.5));i<=Math.min(NX-1,Math.floor((x+a+r+HX)/ZE-.5));i++)f[j*NX+i]=0})}
export const baugrund=(x,z,a,b)=>{for(let u=-a;u<=a+.01;u+=a/4)for(let v=-b;v<=b+.01;v+=b/4)if(Math.abs(x+u)>HX-4||Math.abs(z+v)>HZ-4||!BASIS[0][zelle(x+u,z+v)])return false;return true};
export const WALD=new Uint8Array(N);for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++)WALD[j*NX+i]=imWald(mx(i),mz(j))?1:0;
export const WEG=new Uint8Array(N);for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++)WEG[j*NX+i]=wegAbst(mx(i),mz(j))<3?1:0;
function mx(i){return(i+.5)*ZE-HX}function mz(j){return(j+.5)*ZE-HZ}
export const zelle=(x,z)=>Math.min(NZ-1,Math.max(0,Math.floor((z+HZ)/ZE)))*NX+Math.min(NX-1,Math.max(0,Math.floor((x+HX)/ZE)));
/* fuss: Infanterie ohne Fahrzeug darf in den Wald */
export const frei=(x,z,fuss)=>RASTER[fuss?1:0][zelle(x,z)]===1;
export function naechsteFreie(x,z,fuss,belegt){const R=RASTER[fuss?1:0],c=zelle(x,z),ci=c%NX,cj=(c/NX)|0;if(R[c]&&!belegt?.(x,z))return[x,z];let best=null,bd=1e9;for(let r=1;r<40;r++){for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i+=Math.abs(j)===r?1:2*r){const a=ci+i,b=cj+j;if(a<0||b<0||a>=NX||b>=NZ||!R[b*NX+a])continue;const X=mx(a),Z=mz(b);if(belegt?.(X,Z))continue;const d=(X-x)**2+(Z-z)**2;if(d<bd){bd=d;best=[X,Z]}}if(best&&bd<(r*ZE)**2)break}return best||[x,z]}
/* gerade Strecke frei? */
export function sicht(ax,az,bx,bz,fuss){const d=Math.hypot(bx-ax,bz-az),n=Math.ceil(d/.4),R=RASTER[fuss?1:0],w=WALD[zelle(ax,az)];for(let i=1;i<=n;i++){const t=i/n,c=zelle(ax+(bx-ax)*t,az+(bz-az)*t);if(!R[c]||fuss&&WALD[c]!==w)return false}return true}
/* A* auf dem Raster, danach unnötige Zwischenpunkte entfernen. Unerreichbar: so nah wie möglich. */
const G=new Float32Array(N),VON=new Int32Array(N),MARKE=new Uint32Array(N),ZU=new Uint32Array(N);let lauf=0;
const HK=new Float32Array(N*8),HN=new Int32Array(N*8);let hn=0;
const rein=(k,n)=>{let i=hn++;while(i){const p=(i-1)>>1;if(HK[p]<=k)break;HK[i]=HK[p];HN[i]=HN[p];i=p}HK[i]=k;HN[i]=n};
const raus=()=>{const n=HN[0],k=HK[--hn],m=HN[hn];let i=0;for(;;){let c=2*i+1;if(c>=hn)break;if(c+1<hn&&HK[c+1]<HK[c])c++;if(HK[c]>=k)break;HK[i]=HK[c];HN[i]=HN[c];i=c}HK[i]=k;HN[i]=m;return n};
const NB=[[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,1.414],[1,-1,1.414],[-1,1,1.414],[-1,-1,1.414]];
export function suche(ax,az,bx,bz,fuss){const R=RASTER[fuss?1:0];[ax,az]=naechsteFreie(ax,az,fuss);[bx,bz]=naechsteFreie(bx,bz,fuss);if(sicht(ax,az,bx,bz,fuss))return[[bx,bz]];
 const s=zelle(ax,az),e=zelle(bx,bz),ei=e%NX,ej=(e/NX)|0,h=n=>{const a=Math.abs(n%NX-ei),b=Math.abs(((n/NX)|0)-ej);return(a+b-.586*Math.min(a,b))*.92};
 lauf++;hn=0;G[s]=0;VON[s]=-1;MARKE[s]=lauf;rein(h(s),s);let nah=s,nh=h(s),da=false;
 while(hn){const n=raus();if(ZU[n]===lauf)continue;ZU[n]=lauf;if(n===e){da=true;break}const hh=h(n);if(hh<nh){nh=hh;nah=n}const i=n%NX,j=(n/NX)|0;
  for(const[a,b,k]of NB){const x=i+a,z=j+b;if(x<0||z<0||x>=NX||z>=NZ)continue;const m=z*NX+x;if(!R[m]||ZU[m]===lauf)continue;if(a&&b&&(!R[j*NX+x]||!R[z*NX+i]))continue;const g=G[n]+k*(WALD[m]?1.9:WEG[m]?.92:1);if(MARKE[m]===lauf&&g>=G[m])continue;MARKE[m]=lauf;G[m]=g;VON[m]=n;rein(g+h(m),m)}}
 const p=[];for(let n=da?e:nah;n>=0;n=VON[n])p.push([mx(n%NX),mz((n/NX)|0)]);p.reverse();if(da)p[p.length-1]=[bx,bz];
 const w=[];if(p.length>1&&!sicht(ax,az,...p[1],fuss))w.push(p[0]);let a=0;while(a<p.length-1){let b=Math.min(p.length-1,a+60);while(b>a+1&&!sicht(...p[a],...p[b],fuss))b--;if(!a&&b>1&&!w.length&&!sicht(ax,az,...p[b],fuss))w.push(p[0]);w.push(p[b]);a=b}return w.length?w:[p[0]]}
