// The car used by both the 3D view and the driving game. Units are metres, forward is -z.
import * as T from 'three';
import{mergeGeometries}from'three/addons/utils/BufferGeometryUtils.js';
const interp=(k,u)=>{if(!k.m){const n=k.length,d=[],m=[];for(let i=0;i<n-1;i++)d.push((k[i+1][1]-k[i][1])/(k[i+1][0]-k[i][0]));m[0]=d[0];m[n-1]=d[n-2];for(let i=1;i<n-1;i++){if(d[i-1]*d[i]<=0)m[i]=0;else{const h0=k[i][0]-k[i-1][0],h1=k[i+1][0]-k[i][0],a=2*h1+h0,c=h1+2*h0;m[i]=(a+c)/(a/d[i-1]+c/d[i])}}k.m=m}
let i=0;while(i<k.length-2&&u>k[i+1][0])i++;const h=k[i+1][0]-k[i][0],t=Math.min(1,Math.max(0,(u-k[i][0])/h)),q=t*t,c=q*t;return(2*c-3*q+1)*k[i][1]+(c-2*q+t)*h*k.m[i]+(3*q-2*c)*k[i+1][1]+(c-q)*h*k.m[i+1]};
/* ---------- body: cross-sections along the length, u = 0 at the nose, 4.6 at the tail ---------- */
const LEN=4.6,H0=2.3;
const DECK=[[0,.6],[.05,.655],[.14,.7],[.4,.765],[.95,.85],[1.42,.925],[3.3,.965],[3.95,.985],[4.3,.99],[4.5,.965],[4.57,.93],[4.6,.89]];
const WID=[[0,.62],[.04,.7],[.12,.78],[.3,.855],[.6,.9],[1.4,.915],[3.2,.92],[4,.905],[4.35,.865],[4.5,.81],[4.57,.75],[4.6,.7]];
const ROOF=[[1.2,.93],[1.55,1.13],[1.95,1.325],[2.3,1.425],[2.7,1.455],[3.05,1.435],[3.45,1.34],[3.85,1.18],[4.28,.992]];
export const AX=[.88,3.68],R=.345,TR=.785,WB=AX[1]-AX[0];
const ARC=.395,flare=u=>AX.reduce((m,a)=>m+.022*Math.exp(-(((u-a)/.4)**2)),0);
const yb=u=>{let y=u<.16?.2+(.16-u)*.9:u>4.38?.22+(u-4.38)*.8:.2;for(const a of AX){const d=Math.abs(u-a);if(d<ARC)y=Math.max(y,.325+Math.sqrt(ARC*ARC-d*d))}return y};
const PR=[[.93,0],[.955,.08],[.972,.2],[.978,.38],[.99,.56],[1,.66],[.992,.73],[.968,.82],[.92,.905],[.84,.962],[.7,.99],[.5,1.012],[.25,1.024],[0,1.028]];
const sec=u=>{const w=interp(WID,u)+flare(u),h=interp(DECK,u),b=yb(u),o=.2,k=h-o;const P=PR.map(([x,y])=>[x*w,o+y*k]);let e=P[0];for(let i=1;i<P.length;i++)if(P[i-1][1]<=b&&P[i][1]>b){const t=(b-P[i-1][1])/(P[i][1]-P[i-1][1]);e=[P[i-1][0]+(P[i][0]-P[i-1][0])*t,b];break}return P.map(p=>p[1]<b?[e[0],b]:p)};
export const surf=(u,y)=>{const P=sec(u);for(let i=1;i<P.length;i++)if(P[i][1]>=y){const t=(y-P[i-1][1])/(P[i][1]-P[i-1][1]||1);return P[i-1][0]+(P[i][0]-P[i-1][0])*t}return 0};
const strip=r=>[...r,...r.slice(0,-1).reverse().map(([x,y])=>[-x,y])];
function loft(us,f,pick,n,cap=true){const pos=[],idx=Array.from({length:n},()=>[]),m=f(us[0]).length;us.forEach(u=>{for(const[x,y]of f(u))pos.push(x,y,u-H0)});
for(let i=0;i<us.length-1;i++)for(let j=0;j<m-1;j++){const a=i*m+j,b=a+1,c=a+m,d=c+1,y=(pos[a*3+1]+pos[b*3+1]+pos[c*3+1]+pos[d*3+1])/4;idx[pick((us[i]+us[i+1])/2,Math.min(j,m-2-j),y)].push(a,b,c,b,d,c)}
if(cap)for(const e of[0,us.length-1]){const o=e*m,k=pos.length/3;for(let j=0;j<m;j++)pos.push(pos[(o+j)*3],pos[(o+j)*3+1],pos[(o+j)*3+2]);for(let j=1;j<(m-1)/2;j++){const a=k+j-1,b=k+j,c=k+m-1-j,d=k+m-j;idx[0].push(...(e?[a,b,c,a,c,d]:[a,c,b,a,d,c]))}}
const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));const all=[];idx.forEach((x,i)=>{if(x.length)g.addGroup(all.length,x.length,i);for(const q of x)all.push(q)});g.setIndex(all);g.computeVertexNormals();return g}
const range=(a,b,s)=>{const o=[];for(let u=a;u<b-1e-6;u+=s)o.push(u);o.push(b);return o};
let cache={};
function shell(step){if(cache[step])return cache[step];
// extra stations where the shape bends quickly: nose, tail and the edges of the wheel arches
let us=range(0,LEN,step);const add=[.01,.02,.035,.06,.09,.12,4.45,4.5,4.53,4.555,4.575,4.59];for(const a of AX)for(const k of[-1,-.985,-.95,-.88,.88,.95,.985,1])add.push(a+k*ARC);us=[...new Set([...us,...add].map(q=>+q.toFixed(4)))].sort((a,b)=>a-b);
// 0 paint, 1 black trim
const body=loft(us,u=>strip(sec(u)),(u,q)=>q<1?1:0,2);
const under=loft(us,u=>{const b=yb(u),x=sec(u)[0][0];return[[x,b],[0,b],[-x,b]]},()=>0,1,false);
const cab=loft(range(1.2,4.28,step),u=>{const h=interp(ROOF,u),y0=.9,e=Math.min(1,Math.max(0,(h-.93)/.5)),wb=interp([[1.2,.74],[1.7,.79],[3.4,.79],[4,.72],[4.28,.64]],u),wt=wb-e*.215;return strip([[wb,y0],[wb-(wb-wt)*.3,y0+(h-y0)*.33],[wb-(wb-wt)*.68,y0+(h-y0)*.66],[wt+.02,h-.085*e-.004],[wt-.012,h-.045*e],[wt-.06,h-.014*e],[wt*.6,h+.006],[wt*.3,h+.012],[0,h+.014]])},(u,q)=>q===3||q===4?1:q>=5?(u>2.02&&u<3.3?2:0):u>3.62||(u<1.62&&q<1)?1:u>2.64&&u<2.74?2:0,3);
return cache[step]={body,under,cab}}
const std=(c,o={})=>new T.MeshStandardMaterial({color:c,roughness:.5,metalness:.2,...o});
export const M={glass:new T.MeshStandardMaterial({color:0x0b1115,roughness:.04,metalness:.75}),roof:new T.MeshStandardMaterial({color:0x07090b,roughness:.08,metalness:.5}),black:std(0x101418,{roughness:.62}),tyre:std(0x131618,{roughness:.93,metalness:0}),rim:std(0xdfe5e9,{roughness:.2,metalness:.95}),rimd:std(0x23292e,{roughness:.35,metalness:.8}),
hv:std(0xff7a1a,{emissive:0xff6a00,emissiveIntensity:.35}),steel:std(0xb9c4cc,{roughness:.3,metalness:.8}),dark:std(0x2b353c,{roughness:.55,metalness:.5}),sig:std(0x2fd08f,{emissive:0x18a56a,emissiveIntensity:.6}),white:std(0xf1f4f6,{roughness:.35}),ecu:std(0x1b6b4c,{roughness:.5})};
const LIN=new T.MeshStandardMaterial({color:0x0d1012,roughness:.9,side:2});
const box=(w,h,d,m)=>new T.Mesh(new T.BoxGeometry(w,h,d),m),cyl=(r,l,m,s=24)=>new T.Mesh(new T.CylinderGeometry(r,r,l,s),m);
const at=(o,x,y,z)=>{o.position.set(x,y,z);return o};
const V=(x,y,z)=>new T.Vector3(x,y,z),UP=V(0,1,0);
export const place=(m,a,b)=>{const d=b.clone().sub(a),l=d.length();m.scale.set(1,l,1);m.position.copy(a).addScaledVector(d,.5);m.quaternion.setFromUnitVectors(UP,d.divideScalar(l))};
const rod=(r,m,a,b)=>{const o=cyl(r,1,m,14);if(a)place(o,a,b);return o};
let WG;
function wheel(){WG??=(()=>{const p=[[.235,-.1],[.3,-.112],[.325,-.104],[.341,-.085],[.345,-.06],[.345,.06],[.341,.085],[.325,.104],[.3,.112],[.235,.1]].map(q=>new T.Vector2(...q)),tyre=new T.LatheGeometry(p,44).rotateZ(Math.PI/2);
const br=[[.232,-.1],[.225,-.085],[.21,-.06],[.21,.06],[.225,.085],[.232,.1]].map(q=>new T.Vector2(...q)),barrel=new T.LatheGeometry(br,40).rotateZ(Math.PI/2),light=[],dark=[barrel];
for(const s of[-1,1]){light.push(new T.TorusGeometry(.226,.011,8,44).rotateY(Math.PI/2).translate(s*.099,0,0));for(let i=0;i<5;i++){const a=i*Math.PI*.4;for(const o of[-.11,.11]){const q=new T.BoxGeometry(.02,.19,.026);q.translate(0,.128,0);q.rotateX(o*.9);q.translate(s*.092,0,o*.1);q.rotateX(a);light.push(q)}const d=new T.BoxGeometry(.016,.2,.05).translate(s*.078,.12,0);d.rotateX(a);dark.push(d)}light.push(new T.CylinderGeometry(.05,.055,.02,20).rotateZ(Math.PI/2).translate(s*.094,0,0));dark.push(new T.CylinderGeometry(.027,.027,.03,16).rotateZ(Math.PI/2).translate(s*.094,0,0))}
return{tyre,light:mergeGeometries([...light,new T.CylinderGeometry(.165,.165,.03,30).rotateZ(Math.PI/2)]),dark:mergeGeometries(dark),disc:new T.CylinderGeometry(.165,.165,.03,30).rotateZ(Math.PI/2),cal:new T.BoxGeometry(.075,.075,.15)}})();
const g=new T.Group(),sp=new T.Group();g.add(sp);sp.add(new T.Mesh(WG.tyre,M.tyre),new T.Mesh(WG.light,M.rim),new T.Mesh(WG.dark,M.rimd));const c=new T.Mesh(WG.cal,M.hv);c.position.set(0,.09,.115);c.rotation.x=.9;g.add(c);return{g,sp}}
export function textTex(t,{w=512,h=128,bg='#fff',fg='#14191E',f=84,edge=null}={}){const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');if(bg){x.fillStyle=bg;x.fillRect(0,0,w,h)}if(edge){x.strokeStyle=edge;x.lineWidth=h*.05;x.strokeRect(h*.06,h*.06,w-h*.12,h-h*.12)}x.fillStyle=fg;x.textAlign='center';x.textBaseline='middle';const L=t.split('\n');x.font=`700 ${f}px BarlowC,"Arial Narrow",sans-serif`;L.forEach((l,i)=>x.fillText(l,w/2,h/2+(i-(L.length-1)/2)*f*1.05+3,w-28));const q=new T.CanvasTexture(c);q.colorSpace=T.SRGBColorSpace;q.anisotropy=8;return q}
// traffic: everything that does not move becomes one mesh with coloured vertices
export function tint(list){const g=mergeGeometries(list.map(([q,c])=>{const gr=q.groups,ix=q.index;const n0=ix?ix.count:q.attributes.position.count;const k=q.index?q.toNonIndexed():q.clone();for(const a of Object.keys(k.attributes))if(a!=='position'&&a!=='normal')k.deleteAttribute(a);k.clearGroups();const col=new Float32Array(n0*3),put=(a,b,h)=>{const o=new T.Color(h);for(let i=a;i<b;i++)col.set([o.r,o.g,o.b],i*3)};if(Array.isArray(c))for(const r of gr)put(r.start,r.start+r.count,c[r.materialIndex]);else put(0,n0,c);k.setAttribute('color',new T.BufferAttribute(col,3));return k}));return g}
const LITE={},liteM=new T.MeshStandardMaterial({vertexColors:true,roughness:.3,metalness:.35,side:2}),wheelM=new T.MeshStandardMaterial({vertexColors:true,roughness:.5,metalness:.4});let LW;
export function liteCar(color,step=.09){const key=color+':'+step;if(!LITE[key]){const S=shell(step),b=(w,h,d,x,y,z)=>new T.BoxGeometry(w,h,d).translate(x,y,z),L=[[S.body,[color,0x101418]],[S.under,0x0a0c0e],[S.cab,[0x0b1115,color,0x07090b]],[b(1.36,.15,.05,0,.35,H0-.012),0x101418],[b(.62,.13,.03,0,.62,H0),0xe9e9e4],[b(1.0,.1,.05,0,.41,-H0+.012),0x101418],[b(1.2,.03,.03,0,.61,-H0+.006),0xffffff]];for(const s of[-1,1]){const m=new T.SphereGeometry(1,10,8).scale(.115,.066,.075).translate(s*1.02,1,-.86);L.push([m,color],[b(.1,.022,.05,s*.92,.965,-.85),0x101418],[b(.03,.04,.4,s*.84,.665,-H0+.33),0xffffff])}const t=mergeGeometries([b(1.38,.037,.03,0,.851,H0-.004),b(.03,.037,.2,-.8,.851,H0-.12),b(.03,.037,.2,.8,.851,H0-.12)]);LITE[key]={g:tint(L),t}}
wheel();LW??=tint([[WG.tyre,0x131618],[WG.light,0xd5dce1],[WG.dark,0x23292e]]);
const g=new T.Group(),m=new T.Mesh(LITE[key].g,liteM),tm=new T.MeshBasicMaterial({color:0x8a1610});m.castShadow=true;g.add(m,new T.Mesh(LITE[key].t,tm));const sh=new T.Mesh(SHG??=new T.PlaneGeometry(2.5,5.3).rotateX(-Math.PI/2).translate(0,.014,0),SHM??=new T.MeshBasicMaterial({map:shadowTex(),transparent:true,depthWrite:false,opacity:.6}));g.add(sh);
const wh=[];for(const a of AX)for(const s of[-1,1]){const w=new T.Mesh(LW,wheelM);w.position.set(s*TR,R,a-H0);g.add(w);wh.push(w)}
return{g,roll(d){for(const w of wh)w.rotation.x-=d/R},brake(o){tm.color.set(o?0xff3020:0x8a1610)},blink(){},steer(){},len:4.6,wd:1.85}}
let SHG,SHM;
export function makeCar({color=0xff6a0a,step=.03,name=null,inside=false,simple=false,flake=null}={}){
const g=new T.Group(),paint=simple?std(color,{roughness:.3,metalness:.45}):new T.MeshPhysicalMaterial({color,roughness:.36,metalness:.55,clearcoat:1,clearcoatRoughness:.04,envMapIntensity:1.15});
flake?.(paint);const S=shell(step),skin=new T.Group();g.add(skin);
const glass=simple?M.glass:new T.MeshPhysicalMaterial({color:0x10181d,roughness:.03,metalness:.2,transparent:true,opacity:.74,clearcoat:1,clearcoatRoughness:.02,envMapIntensity:1.5}),trim=simple?M.black:M.black.clone();trim.side=2;const roof=simple?M.roof:M.roof.clone();
const lm=new T.MeshStandardMaterial({color:0xffffff,emissive:0xfff3d8,emissiveIntensity:1.1,roughness:.15}),tm=new T.MeshStandardMaterial({color:0x8a0d08,emissive:0xff1a10,emissiveIntensity:.45,roughness:.15}),im=[0,1].map(()=>new T.MeshStandardMaterial({color:0xa85a08,emissive:0xff9a00,emissiveIntensity:0,roughness:.2}));
const body=new T.Mesh(S.body,[paint,trim]),cab=new T.Mesh(S.cab,[glass,paint,roof]);body.castShadow=cab.castShadow=true;skin.add(body,new T.Mesh(S.under,simple?LIN:trim),cab);
const e=new T.SphereGeometry(1,20,14);
const patch=(u0,u1,y0,y1,s,m,o=.004)=>{const p=[],ix=[],n=8;for(let i=0;i<=n;i++){const u=u0+(u1-u0)*i/n;for(const f of[y0,y1]){const y=typeof f==='function'?f(u):f;p.push(s*(surf(u,y)+o),y,u-H0)}}for(let i=0;i<n;i++){const a=i*2;ix.push(a,a+1,a+2,a+1,a+3,a+2)}const q=new T.BufferGeometry();q.setAttribute('position',new T.Float32BufferAttribute(p,3));q.setIndex(ix);q.computeVertexNormals();return new T.Mesh(q,m)};
for(const m of[lm,tm,...im])m.side=T.DoubleSide;
for(const s of[-1,1]){const q=im[s<0?0:1];skin.add(patch(.012,.5,u=>.592+.1*u,u=>.628+.17*u-.09*u*u,s,lm),patch(.515,.62,u=>.592+.1*u,u=>.628+.17*u-.09*u*u,s,q),patch(4.2,4.33,.835,.868,s,q),patch(4.345,4.6,u=>.835-(u-4.345)*.02,.872,s,tm));}
// tail: one light bar across, plate below, black lower bumper
const bar=box(1.38,.037,.03,tm);skin.add(at(bar,0,.851,H0-.004));for(const s of[-1,1])skin.add(at(box(.2,.022,.03,im[s<0?0:1]),s*.57,.815,H0-.004));
skin.add(at(box(1.36,.15,.05,trim),0,.35,H0-.012),at(box(1.0,.22,.03,trim),0,.615,H0-.006),at(box(.62,.035,.05,M.steel),0,.29,H0+.004));
// nose: slim intake and a light strip
skin.add(at(box(1.0,.1,.05,trim),0,.41,-H0+.012),at(box(1.2,.03,.03,lm),0,.61,-H0+.006));
const c0=()=>skin.children.length;let k0=0;
if(!simple){for(const s of[-1,1]){let o=new T.Mesh(e,paint);o.scale.set(.115,.066,.075);o.rotation.y=-s*.15;skin.add(at(o,s*1.02,1.0,-.86));o=box(.1,.022,.05,trim);skin.add(at(o,s*.92,.965,-.85));o=new T.Mesh(new T.PlaneGeometry(.17,.095),M.rim);skin.add(at(o,s*1.02,1.0,-.783));
// door gaps and flush handles follow the skin
const gap=pts=>{const c=new T.CatmullRomCurve3(pts.map(([u,y])=>V(s*(surf(u,y)+.001),y,u-H0)));skin.add(new T.Mesh(new T.TubeGeometry(c,24,.0045,5),trim))};gap([[1.5,.29],[1.47,.45],[1.46,.7],[1.52,.86],[1.56,.92]]);gap([[2.62,.29],[2.64,.5],[2.67,.75],[2.68,.93]]);gap([[3.22,.33],[3.36,.52],[3.6,.76],[3.62,.94]]);gap([[1.5,.29],[2,.285],[2.62,.29],[3.22,.33]]);
for(const u of[2.36,3.3]){o=box(.012,.024,.19,M.rimd);skin.add(at(o,s*(surf(u,.79)+.002),.79,u-H0))}}
// cabin: seats, dashboard, screen
k0=c0();const seat=std(0x2a2f34,{roughness:.85});for(const s of[-1,1]){skin.add(at(box(.46,.14,.5,seat),s*.37,.62,.1));let o=box(.44,.62,.13,seat);o.rotation.x=.22;skin.add(at(o,s*.37,.92,.4),at(box(.22,.13,.09,seat),s*.37,1.24,.5))}let o=box(1.2,.5,.14,seat);o.rotation.x=.3;skin.add(at(o,0,.86,1.2),at(box(1.4,.16,.34,seat),0,.86,-.72));o=box(.36,.2,.02,new T.MeshStandardMaterial({color:0x0c1a22,emissive:0x2f8fb8,emissiveIntensity:.5}));o.rotation.x=-.25;skin.add(at(o,0,1.0,-.55));for(let i=k0;i<c0();i++)skin.children[i].userData.cab=1;
o=new T.Mesh(new T.ConeGeometry(.035,.1,4),trim);o.scale.z=2.4;skin.add(at(o,0,1.44,1.0))}
const decals=[];
if(name){skin.add(at(new T.Mesh(new T.PlaneGeometry(.82,.17),new T.MeshBasicMaterial({map:textTex(name.toUpperCase(),{w:410,h:85,f:70,edge:'#14191E'}),toneMapped:false,color:0xe6e6e6})),0,.62,H0+.012));for(const s of[-1,1]){const d=new T.Mesh(new T.PlaneGeometry(1.15,.2),new T.MeshBasicMaterial({map:textTex(name,{w:720,h:128,bg:null,fg:'#fff',f:112}),transparent:true}));d.rotation.y=s*Math.PI/2;skin.add(at(d,s*.915,.5,.02));decals.push(d)}}
const sh=new T.Mesh(new T.PlaneGeometry(2.5,5.3),new T.MeshBasicMaterial({map:shadowTex(),transparent:true,depthWrite:false,opacity:.72}));sh.rotation.x=-Math.PI/2;sh.position.y=.014;g.add(sh);
const wh=[];for(const[i,a]of AX.entries())for(const s of[-1,1]){const p=new T.Group(),w=wheel();p.add(w.g);at(p,s*TR,R,a-H0);g.add(p);wh.push({p,w:w.sp,s,front:i===0})}
const car={g,skin,body,decals,paint,glass,wh,shadow:sh,
roll(d){for(const q of wh)q.w.rotation.x-=d/R},
brake(on){tm.emissiveIntensity=on?3.4:car.lit?1.1:.45},
lights(on){car.lit=on;lm.emissiveIntensity=on?2.6:1.1},
blink(l,r){im[0].emissiveIntensity=l?3.2:0;im[1].emissiveIntensity=r?3.2:0},
xray(on,k=1){for(const m of[paint,glass,trim,roof,lm,tm,...im]){m.transparent=on||m===glass;m.opacity=on?(m===glass||m===roof?.05:.1)*k:m===glass?.74:1;m.depthWrite=!on;m.needsUpdate=true}paint.color.set(on?0xb9d4e4:color);skin.renderOrder=on?5:0;skin.children.forEach(c=>{if(c.material?.color&&c.geometry?.type==='BoxGeometry'&&![trim,lm,tm,...im].includes(c.material))c.visible=!on})},
steer(d){for(const q of wh)if(q.front)q.p.rotation.y=-d}};
if(inside)addInside(car);return car}
let shT;function shadowTex(){if(shT)return shT;const c=document.createElement('canvas');c.width=64;c.height=128;const x=c.getContext('2d');x.translate(32,64);x.scale(1,2);const q=x.createRadialGradient(0,0,10,0,0,31);q.addColorStop(0,'rgba(0,0,0,.95)');q.addColorStop(.65,'rgba(0,0,0,.7)');q.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=q;x.fillRect(-32,-32,64,64);return shT=new T.CanvasTexture(c)}
// Steering and powertrain parts
function addInside(car){const n=new T.Group();car.g.add(n);car.inside=n;const zf=AX[0]-H0,zr=AX[1]-H0,zk=zf+.2,yk=.34,X=.37;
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
// the shaft carries a spiral stripe, so you can see it turn
const spiral=(()=>{const c=document.createElement('canvas');c.width=64;c.height=128;const x=c.getContext('2d');x.fillStyle='#c6d0d7';x.fillRect(0,0,64,128);x.fillStyle='#FF7A1A';for(let k=-2;k<4;k++){x.beginPath();x.moveTo(0,k*64);x.lineTo(64,k*64+64);x.lineTo(64,k*64+84);x.lineTo(0,k*64+20);x.fill()}const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(1,3);return new T.MeshStandardMaterial({map:t,roughness:.4,metalness:.3})})();
const up=rod(.021,spiral,hw,uj);top.add(up);const lowr=rod(.021,spiral,uj,pin),q0=[up.quaternion.clone(),lowr.quaternion.clone()];
const low=G();low.add(lowr,at(new T.Mesh(new T.SphereGeometry(.034,14,10),M.steel),uj.x,uj.y,uj.z));const pb=box(.1,.12,.12,M.dark);low.add(at(pb,X,yk,zk));
// motors
const mid=(a,c,t)=>a.clone().lerp(c,t),dir=(o,a,c)=>o.quaternion.setFromUnitVectors(UP,c.clone().sub(a).normalize());
const teeth=(r,w,n)=>{const l=[new T.CylinderGeometry(r,r,w,36)];for(let i=0;i<n;i++){const q=new T.BoxGeometry(.012,w,.016);q.translate(r+.004,0,0);q.rotateY(i/n*Math.PI*2);l.push(q)}const h=new T.BoxGeometry(r*1.5,w+.006,.014);l.push(h);return mergeGeometries(l)};
// Column Drive: a motor turns a worm, the worm turns a gear wheel on the column
const cd=G(),cg=new T.Mesh(teeth(.072,.045,26),M.hv);cg.position.copy(mid(hw,uj,.62));dir(cg,hw,uj);const cq=cg.quaternion.clone();cd.add(cg);const cx=V(1,0,0).cross(uj.clone().sub(hw).normalize()).normalize(),wc=cg.position.clone().addScaledVector(cx,.1),worm=cyl(.022,.2,spiral,14);worm.rotation.z=Math.PI/2;cd.add(at(worm,wc.x-.03,wc.y,wc.z));const cm=cyl(.052,.17,M.hv);cm.rotation.z=Math.PI/2;cd.add(at(cm,wc.x-.21,wc.y,wc.z));
// Belt Drive: motor beside the rack, toothed belt, ball nut around the rack
const bd=G(),bz=zk+.17,bx=-.26,bm=cyl(.058,.26,M.hv);bm.rotation.z=Math.PI/2;bd.add(at(bm,-.09,yk+.02,bz));const pl=(r,z,y)=>{const o=new T.Mesh(teeth(r,.04,Math.round(r*300)),M.steel),k=new T.Group();o.rotation.z=Math.PI/2;k.add(o);bd.add(at(k,bx,y,z));return k};const p1=pl(.03,bz,yk+.02),p2=pl(.062,zk,yk);
const beltT=(()=>{const c=document.createElement('canvas');c.width=128;c.height=8;const x=c.getContext('2d');x.fillStyle='#FF7A1A';x.fillRect(0,0,128,8);x.fillStyle='#14191E';for(let i=0;i<4;i++)x.fillRect(i*32,0,12,8);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=T.RepeatWrapping;t.repeat.set(5,1);return t})();
{const A=[],n=40,r1=.036,r2=.068,D=Math.hypot(bz-zk,.02),al=Math.acos((r2-r1)/D),ba=Math.atan2(.02,bz-zk);for(let i=0;i<=n;i++){const a=ba+al+(2*Math.PI-2*al)*i/n;A.push([zk+Math.cos(a)*r2,yk+Math.sin(a)*r2])}for(let i=0;i<=n;i++){const a=ba-al+2*al*i/n;A.push([bz+Math.cos(a)*r1,yk+.02+Math.sin(a)*r1])}A.push(A[0]);const p=[],uv=[],ix=[];let L=0;A.forEach((q,i)=>{if(i)L+=Math.hypot(q[0]-A[i-1][0],q[1]-A[i-1][1]);for(const e of[-.022,.022]){p.push(bx+e,q[1],q[0]);uv.push(L*2.2,e>0?1:0)}if(i){const k=i*2;ix.push(k-2,k-1,k,k-1,k+1,k)}});const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();bd.add(new T.Mesh(g,new T.MeshStandardMaterial({map:beltT,side:2,roughness:.6})))}
const bn=cyl(.05,.13,M.dark);bn.rotation.z=Math.PI/2;bd.add(at(bn,bx+.09,yk,zk));
// Steer-by-Wire: a small motor right behind the steering wheel, and nothing below it
const fb=G(),fm=cyl(.066,.15,M.hv);fm.position.copy(mid(hw,uj,.2));dir(fm,hw,uj);fb.add(fm);
// electronics
const curve=p=>new T.CatmullRomCurve3(p.map(q=>V(...q)),false,'catmullrom',.15),tube=(p,m,r=.012)=>new T.Mesh(new T.TubeGeometry(curve(p),40,r,8),m);
n.add(at(box(.24,.07,.17,M.ecu),-.05,.6,-.56),at(box(.3,.06,.2,M.ecu),-.5,.6,-.6),at(box(.12,.05,.05,M.dark),0,1.33,-.32),at(box(.12,.06,.04,M.dark),0,.45,-2.2));
const wi=G();wi.add(tube([[-.05,.58,-.62],[-.06,.5,-.85],[-.08,.42,zk+.2]],M.sig),tube([[-.17,.6,-.56],[-.36,.6,-.6]],M.sig),tube([[0,1.31,-.32],[-.35,1.12,-.62],[-.5,.63,-.6]],M.sig,.008),tube([[0,.47,-2.18],[-.3,.55,-1.7],[-.5,.6,-.7]],M.sig,.008));
const w2=G();w2.add(tube([[.07,.6,-.56],[.18,.64,-.5],[X-.05,.76,-.42]],M.sig));
// powertrain
const pt=G(),bt=box(1.3,.12,1.75,M.dark);pt.add(at(bt,0,.27,.13));for(let i=0;i<4;i++)for(let j=0;j<6;j++)pt.add(at(box(.29,.05,.255,M.ecu),-.465+i*.31,.345,-.6+j*.29));
const mt=cyl(.17,.42,M.hv,30);mt.rotation.z=Math.PI/2;pt.add(at(mt,-.05,R,zr));const ax=cyl(.025,1.4,M.steel);ax.rotation.z=Math.PI/2;pt.add(at(ax,0,R,zr));pt.add(at(box(.34,.14,.24,M.hv),.1,.62,zr-.02),at(box(.3,.12,.22,M.hv),-.5,.62,zr-.3));
const cp=cyl(.055,.04,M.hv);cp.rotation.z=Math.PI/2;pt.add(at(cp,-.86,.78,1.75),tube([[-.84,.78,1.75],[-.68,.74,1.5],[-.52,.68,1.1]],M.hv,.018),tube([[-.5,.57,.95],[-.5,.45,.92],[-.45,.33,.85]],M.hv,.018),tube([[.25,.33,.98],[.25,.45,1.1],[.14,.57,1.25]],M.hv,.018));
car.kind='sbw';car.l4=false;
car.setType=(k,l4)=>{car.kind=k;car.l4=l4;const j=k!=='sbw'&&!l4;top.visible=!l4;up.visible=k!=='sbw';low.visible=j;cd.visible=k==='cd'&&!l4;bd.visible=k!=='cd'||l4;fb.visible=k==='sbw'&&!l4;w2.visible=!l4};
const base=car.steer;car.steer=(d,hand=0)=>{base(d);let dx=0;const p=[-1,1].map(s=>{const a=V(-s*.12,0,.17).applyAxisAngle(UP,-d);dx+=(a.x+s*.12)/2;return[V(s*TR,yk,zf),V(s*TR+a.x,yk,zf+a.z)]});bar.position.x=dx;p.forEach(([c,e],i)=>{place(arm[i],c,e);place(tie[i],V((i?1:-1)*.53+dx,yk,zk),e)});spin.rotation.z=-hand;const rt=(o,q,a)=>o.quaternion.copy(q).multiply(new T.Quaternion().setFromAxisAngle(UP,a));rt(up,q0[0],hand);rt(lowr,q0[1],hand);rt(cg,cq,hand);worm.rotation.x=hand*9;p2.rotation.x=dx*90;p1.rotation.x=dx*186;beltT.offset.x=dx*12};
car.setPower=v=>{pt.visible=v};
car.pts={wheel:hw.clone().add(V(.19,0,0)),shaft:mid(uj,pin,.45),gap:mid(uj,pin,.45),rack:V(.12,yk,zk),tie:V(-.64,yk,zk),fw:V(-TR,R+.3,zf),cm:V(wc.x-.24,wc.y,wc.z),bm:V(-.02,yk+.06,bz),fb:fm.position.clone(),ecu:V(-.05,.64,-.56),adas:V(-.5,.63,-.6),cam:V(0,1.36,-.32),bat:V(.3,.37,.3),mot:V(-.05,R+.12,zr),inv:V(.1,.69,zr-.02),dc:V(-.5,.68,zr-.3),cp:V(-.88,.8,1.75)};
car.setType('sbw',false);car.steer(0,0)}
export function studio(r,plain){const s=new T.Scene();s.background=new T.Color(plain?0x5d6d79:0x18222a);const add=(w,h,x,y,z,c,i)=>{const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(i),side:2}));m.position.set(x,y,z);m.lookAt(0,0,0);s.add(m)};add(12,4,0,9,0,0xffffff,5);add(3,8,-9,3,2,0xbfd4e4,2.4);add(3,8,9,3,-2,plain?0xbfd4e4:0xffc58a,plain?1.2:2.4);add(30,2,0,.5,-14,plain?0xa9bccb:0xff9a55,plain?1.1:1.6);add(30,30,0,-4,0,0x20282e,1);const p=new T.PMREMGenerator(r),t=p.fromScene(s,.03).texture;p.dispose();return t}
export{T};
