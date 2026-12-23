// The car used by both the 3D view and the driving game. Units are metres, forward is -z.
import * as T from 'three';
const interp=(k,u)=>{let i=1;while(i<k.length-1&&u>k[i][0])i++;const[a,b]=[k[i-1],k[i]],t=Math.min(1,Math.max(0,(u-a[0])/(b[0]-a[0]))),s=t*t*(3-2*t);return a[1]+(b[1]-a[1])*(t*.45+s*.55)};
const DECK=[[0,.6],[.1,.69],[.45,.79],[.95,.88],[1.35,.94],[3.4,.97],[4.05,.985],[4.38,.95],[4.5,.8]];
const WID=[[0,.6],[.08,.73],[.3,.85],[.86,.915],[1.5,.92],[3.2,.925],[3.8,.905],[4.3,.82],[4.5,.68]];
const ROOF=[[1.15,.93],[1.9,1.33],[2.25,1.425],[2.75,1.45],[3.2,1.4],[3.7,1.2],[4.12,.99]];
export const AX=[.86,3.6],R=.335,TR=.79,WB=AX[1]-AX[0];
const yb=u=>{let y=u<.12?.3-u*.8:u>4.35?.2+(u-4.35)*.9:.2;for(const a of AX){const d=Math.abs(u-a);if(d<.4)y=Math.max(y,.32+Math.sqrt(.16-d*d))}return y};
function loft(us,sec,pick,n){const pos=[],idx=Array.from({length:n},()=>[]),m=sec(us[0]).length;
us.forEach(u=>{const s=sec(u);for(const[x,y]of s)pos.push(x,y,u-2.25)});
for(let i=0;i<us.length-1;i++)for(let j=0;j<m-1;j++){const a=i*m+j,b=a+1,c=a+m,d=c+1;idx[pick((us[i]+us[i+1])/2,j,m)].push(a,b,c,b,d,c)}
for(const e of[0,us.length-1]){const o=e*m;for(let j=1;j<m/2;j++){const a=o+j-1,b=o+j,c=o+m-1-j,d=o+m-j;const q=e?[a,c,b,a,d,c]:[a,b,c,a,c,d];idx[0].push(...q)}}
const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));const all=[];idx.forEach((x,i)=>{g.addGroup(all.length,x.length,i);all.push(...x)});g.setIndex(all);g.computeVertexNormals();return g}
const mir=r=>[...r.map(([x,y])=>[x,y]).reverse(),...r.slice(1).map(([x,y])=>[-x,y])];
// r runs from the centre bottom out and up to the centre top: build a closed-looking strip from +x bottom over the top to -x bottom
const strip=r=>[...r,...r.slice(0,-1).reverse().map(([x,y])=>[-x,y])];
const range=(a,b,s)=>{const o=[];for(let u=a;u<b-1e-6;u+=s)o.push(u);o.push(b);return o};
let cache={};
function shell(step){if(cache[step])return cache[step];
const body=loft(range(0,4.5,step),u=>{const w=interp(WID,u),h=interp(DECK,u),b=yb(u),k=h-b;return strip([[0,b],[w*.88,b],[w*.96,b+Math.min(.06,k*.2)],[w,b+k*.45],[w*.992,b+k*.7],[w*.95,b+k*.88],[w*.86,h-.012],[w*.5,h+.012],[0,h+.022]])},(u,j,m)=>{const q=Math.min(j,m-2-j);return q<2?1:0},2);
const cab=loft(range(1.15,4.12,step),u=>{const h=interp(ROOF,u),e=Math.min(1,Math.max(0,(h-.93)/.5)),wb=.8-.04*Math.max(0,1-e*2),wt=wb-e*.2;return strip([[wb,.9],[wb-(wb-wt)*.45,.9+(h-.9)*.45],[wt+.012,h-.075*e],[wt-.03,h-.03*e],[wt*.6,h+.004],[0,h+.012]])},(u,j,m)=>{const q=Math.min(j,m-2-j);if(q===2)return 1;if(q>2)return u>1.98&&u<3.32?1:0;return u>2.62&&u<2.7?2:0},3);
return cache[step]={body,cab}}
const std=(c,o={})=>new T.MeshStandardMaterial({color:c,roughness:.5,metalness:.2,...o});
export const M={glass:new T.MeshStandardMaterial({color:0x0d1418,roughness:.08,metalness:.6}),black:std(0x0c0f12,{roughness:.8}),tyre:std(0x111417,{roughness:.95,metalness:0}),rim:std(0xd5dce1,{roughness:.25,metalness:.9}),
hv:std(0xff7a1a,{emissive:0xff6a00,emissiveIntensity:.35}),steel:std(0xb9c4cc,{roughness:.3,metalness:.8}),dark:std(0x2b353c,{roughness:.55,metalness:.5}),sig:std(0x2fd08f,{emissive:0x18a56a,emissiveIntensity:.6}),white:std(0xf1f4f6,{roughness:.35}),ecu:std(0x1b6b4c,{roughness:.5})};
const box=(w,h,d,m)=>new T.Mesh(new T.BoxGeometry(w,h,d),m),cyl=(r,l,m,s=24)=>new T.Mesh(new T.CylinderGeometry(r,r,l,s),m);
const at=(o,x,y,z)=>{o.position.set(x,y,z);return o};
const V=(x,y,z)=>new T.Vector3(x,y,z),UP=V(0,1,0);
export const place=(m,a,b)=>{const d=b.clone().sub(a),l=d.length();m.scale.set(1,l,1);m.position.copy(a).addScaledVector(d,.5);m.quaternion.setFromUnitVectors(UP,d.divideScalar(l))};
const rod=(r,m,a,b)=>{const o=cyl(r,1,m,14);if(a)place(o,a,b);return o};
let wheelGeo;
function wheel(){const g=new T.Group();wheelGeo??=(()=>{const p=[[.2,-.1],[.31,-.11],[.33,-.085],[.335,-.05],[.335,.05],[.33,.085],[.31,.11],[.2,.1]].map(q=>new T.Vector2(...q));return{t:new T.LatheGeometry(p,30),r:new T.TorusGeometry(.215,.018,8,30),s:new T.BoxGeometry(.045,.21,.02),h:new T.CylinderGeometry(.045,.045,.03,14),d:new T.CylinderGeometry(.2,.2,.05,24)}})();
const t=new T.Mesh(wheelGeo.t,M.tyre);t.rotation.z=Math.PI/2;g.add(t);const d=new T.Mesh(wheelGeo.d,M.black);d.rotation.z=Math.PI/2;g.add(d);
for(const s of[-1,1]){const f=new T.Group();f.position.x=s*.085;f.rotation.y=s*Math.PI/2;f.add(new T.Mesh(wheelGeo.r,M.rim));for(let i=0;i<5;i++){const a=i*Math.PI*.4,q=new T.Mesh(wheelGeo.s,M.rim);q.position.set(Math.sin(a)*.12,Math.cos(a)*.12,0);q.rotation.z=-a;f.add(q)}const h=new T.Mesh(wheelGeo.h,M.rim);h.rotation.x=Math.PI/2;f.add(h);g.add(f)}return g}
export function textTex(t,{w=512,h=128,bg='#fff',fg='#14191E',f=84,r=0}={}){const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');if(bg){x.fillStyle=bg;x.fillRect(0,0,w,h)}x.fillStyle=fg;x.textAlign='center';x.textBaseline='middle';const L=t.split('\n');x.font=`700 ${f}px BarlowC,"Arial Narrow",sans-serif`;L.forEach((l,i)=>x.fillText(l,w/2,h/2+(i-(L.length-1)/2)*f*1.05+3,w-20));const q=new T.CanvasTexture(c);q.colorSpace=T.SRGBColorSpace;q.anisotropy=4;return q}
export function makeCar({color=0xff6f0f,step=.03,name=null,inside=false,simple=false}={}){
const g=new T.Group(),paint=simple?std(color,{roughness:.38,metalness:.35}):new T.MeshPhysicalMaterial({color,roughness:.34,metalness:.35,clearcoat:1,clearcoatRoughness:.08});
const S=shell(step),skin=new T.Group();g.add(skin);
const glass=simple?M.glass:M.glass.clone(),trim=simple?M.black:M.black.clone();
skin.add(new T.Mesh(S.body,[paint,trim]),new T.Mesh(S.cab,[glass,paint,trim]));
const lm=new T.MeshStandardMaterial({color:0xffffff,emissive:0xfff1cf,emissiveIntensity:1.5}),tm=new T.MeshStandardMaterial({color:0x7a0f0a,emissive:0xff2015,emissiveIntensity:.5}),im=[0,1].map(()=>new T.MeshStandardMaterial({color:0x8a4a05,emissive:0xffa000,emissiveIntensity:0}));
for(const s of[-1,1]){const q=im[s<0?0:1],e=new T.SphereGeometry(1,16,10);let o=new T.Mesh(e,lm);o.scale.set(.17,.05,.16);o.rotation.y=-s*.5;skin.add(at(o,s*.62,.66,-2.1));
o=new T.Mesh(e,q);o.scale.set(.05,.035,.12);o.rotation.y=-s*.35;skin.add(at(o,s*.8,.63,-1.94));
o=box(.4,.075,.1,tm);o.rotation.y=s*.42;skin.add(at(o,s*.56,.83,2.17));o=box(.13,.075,.1,q);o.rotation.y=s*.75;skin.add(at(o,s*.77,.83,2.06));
if(!simple){o=new T.Mesh(e,paint);o.scale.set(.12,.07,.06);skin.add(at(o,s*.95,1.0,-.78));skin.add(at(box(.012,.02,.15,M.steel),s*.925,.82,.12),at(box(.012,.02,.15,M.steel),s*.915,.83,1.0))}}
skin.add(at(box(.85,.1,.05,M.black),0,.42,-2.235));
if(name){const p=new T.Mesh(new T.PlaneGeometry(.78,.17),new T.MeshBasicMaterial({map:textTex(name,{w:640,h:140,f:104})}));skin.add(at(p,0,.61,2.262));
for(const s of[-1,1]){const d=new T.Mesh(new T.PlaneGeometry(1.35,.24),new T.MeshBasicMaterial({map:textTex(name,{w:720,h:128,bg:null,fg:'#fff',f:112}),transparent:true}));d.rotation.y=s*Math.PI/2;skin.add(at(d,s*.932,.6,-.02))}}
const decals=[];skin.traverse(o=>{if(o.material?.map&&Math.abs(o.position.x)>.5)decals.push(o)});
const sh=new T.Mesh(new T.PlaneGeometry(2.5,5.2),new T.MeshBasicMaterial({map:shadowTex(),transparent:true,depthWrite:false,opacity:.75}));sh.rotation.x=-Math.PI/2;sh.position.y=.012;g.add(sh);
const wh=[];for(const[i,a]of AX.entries())for(const s of[-1,1]){const p=new T.Group(),w=wheel();p.add(w);at(p,s*TR,R,a-2.25);g.add(p);wh.push({p,w,s,front:i===0})}
const car={g,skin,decals,paint,glass,wh,
roll(d){for(const q of wh)q.w.rotation.x-=d/R},
brake(on){tm.emissiveIntensity=on?3.2:.5},
blink(l,r){im[0].emissiveIntensity=l?3:0;im[1].emissiveIntensity=r?3:0},
xray(on){for(const m of[paint,glass,trim,lm,tm,...im]){m.transparent=on;m.opacity=on?(m===glass?.05:.1):1;m.depthWrite=!on;m.needsUpdate=true}paint.color.set(on?0xb9d4e4:color);skin.renderOrder=on?5:0},
steer(d){for(const q of wh)if(q.front)q.p.rotation.y=-d}};
if(inside)addInside(car);return car}
let shT;function shadowTex(){if(shT)return shT;const c=document.createElement('canvas');c.width=64;c.height=128;const x=c.getContext('2d');x.translate(32,64);x.scale(1,2);const q=x.createRadialGradient(0,0,10,0,0,31);q.addColorStop(0,'rgba(0,0,0,.95)');q.addColorStop(.65,'rgba(0,0,0,.7)');q.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=q;x.fillRect(-32,-32,64,64);return shT=new T.CanvasTexture(c)}
// Steering and powertrain parts
function addInside(car){const n=new T.Group();car.g.add(n);car.inside=n;const zf=AX[0]-2.25,zr=AX[1]-2.25,zk=zf+.2,yk=.34,X=.37;
const G=()=>{const q=new T.Group();n.add(q);return q};
// rack, tie rods
const hs=cyl(.042,.74,M.dark);hs.rotation.z=Math.PI/2;n.add(at(hs,0,yk,zk));
const bar=new T.Group();n.add(bar);const b=cyl(.02,1.06,M.white);b.rotation.z=Math.PI/2;bar.add(at(b,0,yk,zk));for(const s of[-1,1])bar.add(at(new T.Mesh(new T.SphereGeometry(.034,14,10),M.steel),s*.53,yk,zk));
const tie=[-1,1].map(()=>{const o=rod(.016,M.steel);n.add(o);return o}),arm=[-1,1].map(()=>{const o=rod(.02,M.steel);n.add(o);return o});
// steering wheel and column. The wheel faces the driver (+z) and tilts up
const hw=V(X,.93,-.12),uj=V(X,.62,-.62),pin=V(X,yk+.03,zk);
const top=G(),tilt=new T.Group();tilt.position.copy(hw);tilt.quaternion.setFromUnitVectors(V(0,0,1),hw.clone().sub(uj).normalize());top.add(tilt);const spin=new T.Group();tilt.add(spin);
spin.add(new T.Mesh(new T.TorusGeometry(.185,.018,12,40),M.white));for(const a of[0,Math.PI,-Math.PI/2]){const o=box(.17,.03,.014,M.white);o.position.set(Math.cos(a)*.09,Math.sin(a)*.09,0);o.rotation.z=a;spin.add(o)}
const hub=cyl(.05,.035,M.dark);hub.rotation.x=Math.PI/2;spin.add(hub);const mk=box(.05,.04,.042,M.hv);mk.position.y=.185;spin.add(mk);
const up=rod(.017,M.steel,hw,uj);top.add(up);
const low=G();low.add(rod(.017,M.steel,uj,pin),at(new T.Mesh(new T.SphereGeometry(.034,14,10),M.steel),uj.x,uj.y,uj.z));const pb=box(.1,.12,.12,M.dark);low.add(at(pb,X,yk,zk));
// motors
const mid=(a,c,t)=>a.clone().lerp(c,t),dir=(o,a,c)=>o.quaternion.setFromUnitVectors(UP,c.clone().sub(a).normalize());
const cd=G(),cg=cyl(.07,.07,M.hv);cg.position.copy(mid(hw,uj,.62));dir(cg,hw,uj);cd.add(cg);const cm=cyl(.055,.2,M.hv);cm.rotation.z=Math.PI/2;cd.add(at(cm,X-.17,cg.position.y,cg.position.z));
const bd=G(),bm=cyl(.06,.26,M.hv);bm.rotation.z=Math.PI/2;bd.add(at(bm,-.1,yk+.03,zk+.17));const bc=box(.05,.13,.3,M.hv);bd.add(at(bc,-.26,yk+.01,zk+.085));const bn=cyl(.062,.1,M.hv);bn.rotation.z=Math.PI/2;bd.add(at(bn,-.26,yk,zk));
const fb=G(),fm=cyl(.07,.17,M.hv);fm.position.copy(mid(hw,uj,.42));dir(fm,hw,uj);fb.add(fm);
// electronics
const curve=p=>new T.CatmullRomCurve3(p.map(q=>V(...q)),false,'catmullrom',.15),tube=(p,m,r=.012)=>new T.Mesh(new T.TubeGeometry(curve(p),40,r,8),m);
n.add(at(box(.24,.07,.17,M.ecu),-.02,.6,-.78),at(box(.3,.06,.2,M.ecu),-.5,.6,-.6),at(box(.12,.05,.05,M.dark),0,1.33,-.32),at(box(.12,.06,.04,M.dark),0,.45,-2.2));
const wi=G();wi.add(tube([[-.02,.58,-.8],[-.05,.5,-.95],[-.1,.42,zk+.17]],M.sig),tube([[-.14,.6,-.78],[-.36,.6,-.62]],M.sig),tube([[0,1.31,-.32],[-.35,1.12,-.62],[-.5,.63,-.6]],M.sig,.008),tube([[0,.47,-2.18],[-.3,.55,-1.7],[-.5,.6,-.7]],M.sig,.008));
const w2=G();w2.add(tube([[.1,.6,-.78],[.2,.62,-.7],[X-.05,.72,-.5]],M.sig));
// powertrain
const pt=G(),bt=box(1.3,.12,1.75,M.dark);pt.add(at(bt,0,.27,.13));for(let i=0;i<4;i++)for(let j=0;j<6;j++)pt.add(at(box(.29,.05,.255,M.ecu),-.465+i*.31,.345,-.6+j*.29));
const mt=cyl(.17,.42,M.hv,30);mt.rotation.z=Math.PI/2;pt.add(at(mt,-.05,R,zr));const ax=cyl(.025,1.4,M.steel);ax.rotation.z=Math.PI/2;pt.add(at(ax,0,R,zr));pt.add(at(box(.34,.14,.24,M.hv),.1,.62,zr-.02),at(box(.3,.12,.22,M.hv),-.5,.62,zr-.3));
const cp=cyl(.06,.05,M.hv);cp.rotation.z=Math.PI/2;pt.add(at(cp,-.86,.78,1.75),tube([[-.84,.78,1.75],[-.68,.74,1.5],[-.52,.68,1.1]],M.hv,.018),tube([[-.5,.57,.95],[-.5,.45,.92],[-.45,.33,.85]],M.hv,.018),tube([[.25,.33,.98],[.25,.45,1.1],[.14,.57,1.25]],M.hv,.018));
car.kind='sbw';car.l4=false;
car.setType=(k,l4)=>{car.kind=k;car.l4=l4;const j=k!=='sbw'&&!l4;top.visible=!l4;low.visible=j;cd.visible=k==='cd'&&!l4;bd.visible=k!=='cd'||l4;fb.visible=k==='sbw'&&!l4;w2.visible=!l4};
const base=car.steer;car.steer=(d,hand=0)=>{base(d);let dx=0;const p=[-1,1].map(s=>{const a=V(-s*.12,0,.17).applyAxisAngle(UP,-d);dx+=(a.x+s*.12)/2;return[V(s*TR,yk,zf),V(s*TR+a.x,yk,zf+a.z)]});bar.position.x=dx;p.forEach(([c,e],i)=>{place(arm[i],c,e);place(tie[i],V((i?1:-1)*.53+dx,yk,zk),e)});spin.rotation.z=-hand;cg.rotation.y=0;dir(cg,hw,uj);cg.rotateY(hand)};
car.setPower=v=>{pt.visible=v};
car.pts={wheel:hw.clone().add(V(.19,0,0)),shaft:mid(uj,pin,.45),gap:mid(uj,pin,.45),rack:V(.12,yk,zk),tie:V(-.64,yk,zk),fw:V(-TR,R+.3,zf),cm:V(X-.2,cg.position.y,cg.position.z),bm:V(-.1,yk+.06,zk+.17),fb:fm.position.clone(),ecu:V(-.02,.63,-.78),adas:V(-.5,.63,-.6),cam:V(0,1.36,-.32),bat:V(.3,.37,.3),mot:V(-.05,R+.12,zr),inv:V(.1,.69,zr-.02),dc:V(-.5,.68,zr-.3),cp:V(-.88,.8,1.75)};
car.setType('sbw',false);car.steer(0,0)}
export function studio(r){const s=new T.Scene();s.background=new T.Color(0x18222a);const add=(w,h,x,y,z,c,i)=>{const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(i),side:2}));m.position.set(x,y,z);m.lookAt(0,0,0);s.add(m)};add(12,4,0,9,0,0xffffff,5);add(3,8,-9,3,2,0xbfd4e4,2.4);add(3,8,9,3,-2,0xffc58a,2.4);add(30,2,0,.5,-14,0xff9a55,1.6);add(30,30,0,-4,0,0x20282e,1);const p=new T.PMREMGenerator(r),t=p.fromScene(s,.03).texture;p.dispose();return t}
export{T};
