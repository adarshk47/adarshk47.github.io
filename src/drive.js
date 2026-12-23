import{T,makeCar,studio,textTex,M}from'./car.js';
const $=i=>document.getElementById(i),clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t;
/* ---------- road ---------- */
const END=1800,L=2.74,LANE=3.5,OUT=-6.05,IN=-2.55,EDGE=-7.95,MED=-.75;
const c0=s=>16*Math.sin(s/130)+9*Math.sin(s/57+1)+5*Math.sin(s/210),B=c0(0);
const cx=s=>c0(s)-B,c1=s=>(cx(s+.5)-cx(s-.5)),c2=s=>(cx(s+2)-2*cx(s)+cx(s-2))/4;
const phi=s=>Math.atan(c1(s)),kap=s=>c2(s)*Math.cos(phi(s))**3;
const pos=(s,d,y=0)=>[cx(s)+d/Math.cos(phi(s)),y,-s];
const SIG=[240,560,900,1230,1540].map(t=>{let b=t,m=9;for(let s=t-45;s<t+45;s+=3){const k=Math.abs(kap(s))*60+Math.abs(phi(s));if(k<m){m=k;b=s}}return b});
/* ---------- types ---------- */
const TY={cd:{n:'Column Drive',lag:5.5,ratio:()=>17,car:'Small city car'},bd:{n:'Belt Drive',lag:9.5,ratio:()=>15,car:'Large car or SUV'},sbw:{n:'Steer-by-Wire',lag:14,ratio:v=>lerp(8,15,clamp((v*3.6-10)/60,0,1)),car:'Car made for self-driving'}};
const LV={0:'No help',2:'Level 2',4:'Level 4'};
/* ---------- state ---------- */
let R,S,C,me,world,ty='sbw',lv=2,G=null,keys={},touch={go:false,brake:false,steer:null},xr=false,view=0,muted=false,ac,prev,mode='menu',pr=1,prT=0,slow=.0167;
const fresh=()=>({s:0,d:OUT,x:pos(0,OUT)[0],z:0,yaw:phi(0),v:0,th:0,del:0,acc:0,t:0,ind:0,indT:0,horn:-9,hornN:0,score:0,ok:0,bad:0,stops:0,pass:0,red:0,hit:0,turn:0,over:0,overT:0,lastInd:-9,indSide:0,lane:0,km:0,next:0,track:new Map(),armed:0,top:0,ap:{lane:0,t:0,why:''},msgT:0,brk:false,wrong:0,aeb:-9,ratioTip:0,hitT:-9});
/* ---------- build world ---------- */
function ribbon(a,b,y,m,s0=-120,s1=END+260,st=4){const p=[],n=[],i=[],uv=[];let k=0;for(let s=s0;s<=s1;s+=st){for(const o of[a,b]){p.push(...pos(s,o,y));n.push(0,1,0);uv.push(o===a?0:1,s/10)}if(k)i.push(k-2,k-1,k,k-1,k+1,k);k+=2}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(i);return new T.Mesh(g,m)}
const lam=(c,o={})=>new T.MeshLambertMaterial({color:c,side:2,...o});
const ob=new T.Object3D();
function inst(geo,mat,list){const m=new T.InstancedMesh(geo,mat,list.length);list.forEach((q,i)=>{ob.position.set(...q.p);ob.rotation.set(0,q.r||0,0);ob.scale.set(...(q.s||[1,1,1]));ob.updateMatrix();m.setMatrixAt(i,ob.matrix);if(q.c)m.setColorAt(i,new T.Color(q.c))});m.frustumCulled=false;S.add(m);return m}
let rs=7;const rnd=()=>(rs=(rs*16807)%2147483647)/2147483647;
function winTex(){const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');x.fillStyle='#2b3842';x.fillRect(0,0,128,128);for(let i=0;i<4;i++)for(let j=0;j<4;j++){x.fillStyle=rnd()<.42?['#ffcf87','#ffe3b3','#f4b765'][i%3]:'#1b252d';x.fillRect(9+i*32,8+j*32,15,18)}const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;return t}
function sky(){const c=document.createElement('canvas');c.width=4;c.height=256;const x=c.getContext('2d'),g=x.createLinearGradient(0,0,0,256);g.addColorStop(0,'#1a2b3c');g.addColorStop(.3,'#3d5468');g.addColorStop(.44,'#a37a68');g.addColorStop(.5,'#f0a56a');g.addColorStop(.56,'#5c5a5c');g.addColorStop(1,'#33383c');x.fillStyle=g;x.fillRect(0,0,4,256);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;const m=new T.Mesh(new T.SphereGeometry(420,20,30),new T.MeshBasicMaterial({map:t,side:1,fog:false,depthWrite:false}));m.renderOrder=-1;return m}
let skyM,sigs=[],npc=[],opp=[];
function sign(text,s,d,w=5,h=1.6,y=4.6,post=true){const g=new T.Group();g.position.set(...pos(s,d));g.rotation.y=-phi(s);const p=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:textTex(text,{w:640,h:Math.round(640*h/w),bg:'#0E6B45',fg:'#fff',f:text.includes('\n')?76:96})}));p.position.set(0,y,0);g.add(p);const b=new T.Mesh(new T.BoxGeometry(w+.15,h+.15,.08),lam(0xdfe6ea));b.position.set(0,y,-.06);g.add(b);{const q=new T.Mesh(new T.CylinderGeometry(.13,.16,y+h/2,10),lam(0x7b8790));q.position.set(-5.2,(y+h/2)/2,-.2);g.add(q);const a=new T.Mesh(new T.BoxGeometry(5.4+w/2,.16,.16),lam(0x7b8790));a.position.set((w/2-5)/2,y+.3,-.16);g.add(a)}S.add(g)}
function buildWorld(){skyM=sky();S.add(skyM);S.fog=new T.Fog(0x8a7468,90,330);
const gr=new T.Mesh(new T.PlaneGeometry(900,END+900),lam(0x3b4a3f));gr.rotation.x=-Math.PI/2;gr.position.set(0,-.12,-END/2);S.add(gr);
S.add(ribbon(-11.5,11.5,-.02,lam(0x767c80)),ribbon(-8.3,8.3,0,lam(0x33393e)),ribbon(-8.05,-7.9,.012,lam(0xffffff)),ribbon(7.9,8.05,.012,lam(0xffffff)),ribbon(-.42,.42,.01,lam(0x8b8f90)));
const med=[],kerb=[],dash=[],lamp=[],lampT=[],glow=[],bld=[],tree=[],trunk=[];
const near=s=>SIG.some(q=>Math.abs(s-q)<15);
for(let s=-100;s<END+240;s+=2.5)if(!near(s))med.push({p:pos(s,0,.2),r:-phi(s),s:[.5,.4,2.55],c:Math.round(s/2.5)%2?0xffffff:0x222222});
for(let s=-100;s<END+240;s+=9)if(!near(s))for(const o of[-4.3,4.3])dash.push({p:pos(s,o,.013),r:-phi(s)});
for(let s=-90;s<END+240;s+=34)if(!near(s))for(const o of[-1,1]){lamp.push({p:pos(s,o*9.6,3.6),r:-phi(s)});lampT.push({p:pos(s,o*8.4,7.15),r:-phi(s)});}
for(let s=-90;s<END+250;s+=17)for(const o of[-1,1])if(!near(s)&&!near(s+8)){if(rnd()<.8){const w=11+rnd()*5,h=9+Math.floor(rnd()*7)*4,q=20+rnd()*7;bld.push({p:pos(s,o*q,h/2),r:-phi(s),s:[w,h,14.5],c:[0xb9c0c4,0xd8c3a5,0xa7b6bd,0xc99f7d,0x98a79f][Math.floor(rnd()*5)]})}if(rnd()<.6){const k=.62+rnd()*.4;tree.push({p:pos(s+7,o*12.2,2.9*k+.4),s:[k,k*1.15,k],c:rnd()<.5?0x3f6b45:0x557a3f});trunk.push({p:pos(s+7,o*12.2,.9)})}}
inst(new T.BoxGeometry(1,1,1),lam(0xffffff),med);inst(new T.PlaneGeometry(.16,4).rotateX(-Math.PI/2),lam(0xffffff),dash);
inst(new T.CylinderGeometry(.07,.1,7.2,8),lam(0x59656d),lamp);inst(new T.BoxGeometry(2.4,.1,.3),new T.MeshBasicMaterial({color:0xffe2b0}),lampT);
const bg=new T.BoxGeometry(1,1,1),uv=bg.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*2.25,uv.getY(i)*3.5);const wt=winTex();inst(bg,new T.MeshLambertMaterial({map:wt,emissive:0xffffff,emissiveMap:wt,emissiveIntensity:.32}),bld);
inst(new T.IcosahedronGeometry(1.7,1),lam(0xffffff),tree);inst(new T.CylinderGeometry(.14,.2,1.8,7),lam(0x5d4837),trunk);
SIG.forEach((s,i)=>{const g=new T.Group();g.position.set(...pos(s,0));g.rotation.y=-phi(s);const cr=new T.Mesh(new T.PlaneGeometry(150,13),lam(0x353b40));cr.rotation.x=-Math.PI/2;cr.position.y=.006;g.add(cr);
const st=new T.Mesh(new T.PlaneGeometry(7.2,.45),lam(0xffffff));st.rotation.x=-Math.PI/2;st.position.set(-4.3,.016,12);g.add(st);for(let k=0;k<13;k++){const z=new T.Mesh(new T.PlaneGeometry(.55,2.6),lam(0xffffff));z.rotation.x=-Math.PI/2;z.position.set(-7.5+k*1.25,.015,9.2);g.add(z)}
const lamps=[];const head=(x,y,z,k)=>{const b=new T.Mesh(new T.BoxGeometry(.75*k,2.1*k,.35),lam(0x11161a));b.position.set(x,y,z);g.add(b);['r','a','g'].forEach((n,j)=>{const m=new T.MeshBasicMaterial({color:0x222222}),o=new T.Mesh(new T.CircleGeometry(.26*k,20),m);o.position.set(x,y+(1-j)*.65*k,z+.19);g.add(o);lamps.push([n,m])})};
const po=new T.Mesh(new T.CylinderGeometry(.1,.13,6.4,8),lam(0x59656d));po.position.set(-9.1,3.2,8);g.add(po);const ar=new T.Mesh(new T.BoxGeometry(6.4,.14,.14),lam(0x59656d));ar.position.set(-6,6.3,8);g.add(ar);head(-4.3,5.7,8.1,1.25);head(-9.1,3.3,8.2,.8);S.add(g);sigs.push({s:s-12,c:s,lamps,st:'g',t:0,red:i!==2,armed:false,wait:0})});
sign('iDealworld\n1.7 km',95,-4.3,6.4,2,6.6);sign('iDealworld\n800 m',1010,-4.3,6.4,2,6.6);
// the finish gate
const g=new T.Group();g.position.set(...pos(END,0));g.rotation.y=-phi(END);for(const x of[-10.5,10.5]){const p=new T.Mesh(new T.BoxGeometry(1.3,9,1.3),lam(0xff7a1a));p.position.set(x,4.5,0);g.add(p)}const bm=new T.Mesh(new T.BoxGeometry(22.3,3.2,1),lam(0x14191e));bm.position.y=9.1;g.add(bm);const tx=new T.Mesh(new T.PlaneGeometry(20,2.8),new T.MeshBasicMaterial({map:textTex('iDealworld',{w:1024,h:143,bg:'#14191E',fg:'#FF7A1A',f:128})}));tx.position.set(0,9.1,.53);g.add(tx);S.add(g)}
function setSig(q,st){q.st=st;for(const[n,m]of q.lamps)m.color.set(n===st?{r:0xff2a1c,a:0xffb000,g:0x2dff93}[n]:0x23282c)}
/* other road users */
function rickshaw(){const g=new T.Group(),y=lam(0xf2b705),k=lam(0x15803d),b=lam(0x16191c);const a=(w,h,d,x,yy,z,m)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,yy,z);g.add(o);return o};a(1.35,.62,2.1,0,.62,.2,k);a(.9,.55,.6,0,.6,-1.1,k);a(1.4,.12,2.3,0,1.72,.1,y);a(1.36,.7,.1,0,1.3,1.2,y);a(.07,.8,.07,.62,1.3,-.95,b);a(.07,.8,.07,-.62,1.3,-.95,b);a(1.2,.5,.1,0,1.1,.35,b);const w=new T.CylinderGeometry(.24,.24,.14,16).rotateZ(Math.PI/2);for(const[x,z]of[[-.6,.85],[.6,.85],[0,-1.2]]){const o=new T.Mesh(w,b);o.position.set(x,.24,z);g.add(o)}const t=new T.MeshBasicMaterial({color:0x8a1610});a(.22,.12,.05,-.5,.78,1.27,t);a(.22,.12,.05,.5,.78,1.27,t);return{g,len:2.9,wd:1.4,brake:o=>t.color.set(o?0xff3020:0x8a1610),blink(){},roll(){},steer(){}}}
function bus(){const g=new T.Group(),r=lam(0xb3261e),w=lam(0xf0eee8),b=lam(0x11171b);const a=(x,y,z,W,H,D,m)=>{const o=new T.Mesh(new T.BoxGeometry(W,H,D),m);o.position.set(x,y,z);g.add(o)};a(0,.95,0,2.35,1.1,8.6,r);a(0,1.95,0,2.36,.95,8.5,b);a(0,2.62,0,2.35,.42,8.6,w);for(const z of[-2.2,0,2.2])a(0,1.95,z,2.38,.95,.12,w);const c=new T.CylinderGeometry(.46,.46,.28,18).rotateZ(Math.PI/2);for(const[x,z]of[[-1.05,-2.7],[1.05,-2.7],[-1.05,2.6],[1.05,2.6]]){const o=new T.Mesh(c,b);o.position.set(x,.46,z);g.add(o)}const t=new T.MeshBasicMaterial({color:0x8a1610});a(-.95,1,4.32,.3,.2,.05,t);a(.95,1,4.32,.3,.2,.05,t);return{g,len:8.7,wd:2.4,brake:o=>t.color.set(o?0xff3020:0x8a1610),blink(){},roll(){},steer(){}}}
const COL=[0xe8ecef,0x2f6fb0,0x9aa5ad,0x7a1f2b,0x1f2a33,0x3f7f6a];
function mk(i){if(i%5===2)return rickshaw();if(i%7===4)return bus();const c=makeCar({color:COL[i%6],step:.1,simple:true});return{...c,len:4.5,wd:1.85}}
function traffic(){for(const n of npc)S.remove(n.m.g);npc=[];
const plan=[[70,OUT,23],[150,OUT,26],[215,IN,24],[330,OUT,22],[415,OUT,27],[480,IN,25],[650,OUT,24],[735,IN,23],[790,OUT,27],[1000,OUT,22],[1075,OUT,28],[1150,IN,25],[1320,OUT,24],[1400,IN,24],[1470,OUT,26],[1630,OUT,24],[1700,IN,26]];
plan.forEach(([s,d,k],i)=>{const m=pool[i]??=mk(i);S.add(m.g);npc.push({m,s,d,td:d,v:k/3.6,v0:k/3.6,i})})}
const pool=[];
function oncoming(){for(let i=0;i<9;i++){const m=mk(i+3);S.add(m.g);opp.push({m,s:120+i*95,d:i%2?6.05:2.55,v:(34+i%4*4)/3.6})}}
/* ---------- sound ---------- */
function audio(){if(!ac){try{ac=new(window.AudioContext||window.webkitAudioContext)()}catch(e){}}ac?.resume?.()}
function tone(f,d,g=.06,ty='square',w=0){if(!ac||muted)return;const o=ac.createOscillator(),a=ac.createGain(),l=ac.createBiquadFilter(),t=ac.currentTime+w;l.type='lowpass';l.frequency.value=1800;o.type=ty;o.frequency.value=f;a.gain.setValueAtTime(0,t);a.gain.linearRampToValueAtTime(g,t+.015);a.gain.setValueAtTime(g,t+d-.04);a.gain.linearRampToValueAtTime(0,t+d);o.connect(l).connect(a).connect(ac.destination);o.start(t);o.stop(t+d+.02)}
const horn=()=>{if(!G||mode!=='run'||G.t-G.horn<.4)return;G.horn=G.t;G.hornN++;tone(415,.42,.09);tone(522,.42,.08);$('horn').classList.add('on');setTimeout(()=>$('horn').classList.remove('on'),350);
for(const n of npc)if(Math.abs(n.s-G.s-14)<16&&n.s>G.s&&Math.abs(n.d-G.d)<1.6&&n.td===IN){const free=!npc.some(o=>o!==n&&o.td===OUT&&Math.abs(o.s-n.s)<12);if(free){n.td=OUT;note('The car ahead heard your horn and is moving left')}}};
function indicate(k){if(!G)return;G.ind=G.ind===k?0:k;G.indT=G.t;if(G.ind){G.lastInd=G.t;G.indSide=k}}
/* ---------- messages and score ---------- */
function note(m,p=0){if(p){G.score=Math.max(0,G.score+p);p>0?G.ok++:G.bad++}const e=document.createElement('p');e.className=p>0?'g':p<0?'b':'';e.textContent=m;if(p){const b=document.createElement('b');b.textContent=(p>0?'+':'−')+Math.abs(p);e.prepend(b)}const q=$('notes');q.prepend(e);while(q.children.length>3)q.lastChild.remove();setTimeout(()=>e.classList.add('old'),5200)}
/* ---------- autopilot and helpers ---------- */
const lead=(d,s=G.s)=>{let b=null;for(const n of npc)if(n.s>s&&(Math.abs(n.d-d)<1.9||Math.abs(n.td-d)<1.2)&&(!b||n.s<b.s))b=n;return b};
const gap=n=>n?n.s-G.s-2.25-n.m.len/2:999;
const sigAhead=()=>sigs.find(q=>q.s>G.s+1.6);
const follow=(v,g,vl)=>g>70?3:clamp((g-(4+v*.9))*.35+(vl-v)*1.1,-8,3);
function steerTo(d){const v=Math.max(G.v,3),f=phi(G.s),yd=f+clamp((d-G.d)*.11,-.13,.13);return clamp(Math.atan(L*(kap(G.s+v*.15)*v+1.7*(yd-G.yaw))/v),-.45,.45)}
function pilot(dt){const p=G.ap,tgt=p.lane?IN:OUT,ld=lead(tgt),g=gap(ld);let a=clamp((13.6-G.v)*1.2,-3,2.2);if(ld)a=Math.min(a,follow(G.v,g,ld.v));const q=sigAhead();if(q&&q.st!=='g'){const x=q.s-G.s-3.2;if(x<70)a=Math.min(a,x<.4?-8:G.v<.4&&x<2?-1:-(G.v*G.v)/(2*Math.max(x,.3))*1.12+(G.v<2&&x>1.5?1:0))}
const settled=Math.abs(G.d-tgt)<.6,sig=q&&q.s-G.s<75&&q.st!=='g';p.t+=dt;
const clear=d=>!npc.some(n=>Math.abs(n.d-d)<1.9&&n.s-G.s>-11&&n.s-G.s<(d===IN?26:30));
if(p.want===undefined&&settled&&p.t>1.5&&!sig){if(!p.lane&&g<30&&ld.v<11&&clear(IN)){p.want=1;p.t=0;indicate(1);horn()}else if(p.lane&&clear(OUT)&&(!lead(OUT)||gap(lead(OUT))>34)){p.want=0;p.t=0;indicate(-1)}else if(p.lane&&g<16&&G.t-G.horn>4)horn()}
if(p.want!==undefined&&p.t>1.1){p.lane=p.want;p.want=undefined;p.t=0}
return{a,del:steerTo(tgt)}}
/* ---------- step ---------- */
function step(dt){const g=G;g.t+=dt;const T0=TY[ty],ratio=T0.ratio(g.v);let a,ht,l4=lv===4;
const go=keys.ArrowUp||keys.KeyW||touch.go,br=keys.ArrowDown||keys.KeyS||keys.Space||touch.brake,le=keys.ArrowLeft||keys.KeyA,ri=keys.ArrowRight||keys.KeyD;
if(l4){const p=pilot(dt);a=p.a;ht=p.del*ratio}
else{const dm=Math.min(.5,Math.atan(L*3/Math.max(g.v*g.v,8)));a=go?2.7*(1-g.v/24):g.v>.05?-.55:0;if(br)a=-6.5;
if(touch.steer!==null)ht=touch.steer*dm*ratio;else if(le||ri)ht=(ri?1:-1)*dm*ratio;else ht=lv===2&&g.v>1.5?steerTo(Math.abs(g.d-IN)<Math.abs(g.d-OUT)?IN:OUT)*ratio:0;
const ld=lead(g.d),q=gap(ld);if(lv===2&&ld&&q<60){const f=follow(g.v,q,ld.v);if(f<a&&g.v>.3){a=f}if(q<2.2&&g.v>ld.v)a=-8;if(f<-4.5&&g.t-g.aeb>8){g.aeb=g.t;note('Level 2 is braking for the vehicle ahead')}}}
if(g.brkHard)a=-8;
// hands turn the wheel at a human speed; the motor adds its own response time
const old=g.th,rate=(l4?16:touch.steer!==null?12:7)*dt;g.th+=clamp(ht-g.th,-rate,rate);if(!l4)g.turn+=Math.abs(g.th-old)*57.3;
g.del+=(g.th/ratio-g.del)*Math.min(1,dt*T0.lag);g.acc=a;g.v=clamp(g.v+a*dt,0,22.3);g.brk=a<-1.2||(br&&!l4);
g.yaw+=g.v*Math.tan(g.del)/L*dt;g.x+=g.v*Math.sin(g.yaw)*dt;g.z-=g.v*Math.cos(g.yaw)*dt;const s0=g.s;g.s=-g.z;const f=phi(g.s);g.d=(g.x-cx(g.s))*Math.cos(f);g.km+=g.v*dt;g.top=Math.max(g.top,g.v);
if(g.d<EDGE+1||g.d>MED-1){g.d=clamp(g.d,EDGE+1,MED-1);g.x=cx(g.s)+g.d/Math.cos(f);g.yaw+=(f-g.yaw)*Math.min(1,dt*6);if(g.v>5)g.v-=dt*4;if(g.t-g.hitT>4){g.hitT=g.t;note(g.d<-4?'Too close to the kerb':'Too close to the divider',-20)}}
// lane change checks
const ln=g.d>(IN+OUT)/2?1:0;if(ln!==g.lane){const side=ln?1:-1,ok=g.ind===side||(g.t-g.lastInd<4&&g.indSide===side);if(!l4){if(!ok)note('Lane change without the indicator',-40)}g.laneInd=ok;g.laneT=g.t;g.lane=ln;g.off=g.t+1.3}
if(g.ind&&g.off&&g.t>g.off&&(Math.abs(g.d-IN)<.7||Math.abs(g.d-OUT)<.7)){g.ind=0;g.off=0}if(g.ind){g.lastInd=g.t}
// passing
for(const n of npc){const ah=n.s>g.s;if(g.track.has(n)&&g.track.get(n)&&!ah&&Math.abs(n.s-g.s)<8){const h=g.t-g.horn<24,i=g.laneInd!==false&&g.t-(g.laneT??-99)<26;g.pass++;if(n.d<g.d+.5&&i&&h)note('Good overtake: indicator and horn used',100);else if(i||h)note(i?'Passed safely. A short horn warns the other driver':'Passed. Use the indicator before you change lane',50);else note('Passed',20)}g.track.set(n,ah)}
// signals
for(const q of sigs){const x=q.s-g.s;if(!q.armed&&x<115&&x>0){q.armed=true;if(q.red){setSig(q,'a');q.t=0}}if(q.armed&&q.red&&q.st!=='g'||q.st==='a'){q.t+=dt;if(q.st==='a'&&q.t>2.4){setSig(q,'r');q.t=0}else if(q.st==='r'){if(x<14&&x>-1&&g.v<.4)q.wait+=dt;if(q.wait>3||q.t>22){if(q.wait>1){g.stops++;note('You stopped for the red signal',100)}setSig(q,'g');q.red=false;tone(880,.12,.04,'sine')}}}
if(s0<q.s&&g.s>=q.s&&q.st==='r'){g.red++;q.red=false;note('You crossed a red signal',-150);setTimeout(()=>setSig(q,'g'),2500)}}
if(g.v*3.6>56){g.over+=dt;if(g.over>2){g.over=0;note('Speed limit is 50 km/h. Slow down',-25)}}else g.over=0;
const h=Math.floor(g.s/100);if(h>g.next){g.next=h;g.score+=10}
if(ty==='sbw'&&!l4&&!g.ratioTip&&g.v>10.5){g.ratioTip=1;note('Steer-by-Wire made the steering calmer at this speed')}
// other vehicles
for(const n of npc){let t=n.v0,b=1.6;const q=sigs.find(o=>o.s>n.s+n.m.len/2);if(q&&q.st!=='g'&&q.armed&&q.s-n.s-n.m.len/2<24)t=q.s-n.s-n.m.len/2<1.6?0:Math.min(t,(q.s-n.s-n.m.len/2)*.32);let g0=999;for(const o of npc)if(o!==n&&o.s>n.s&&Math.abs(o.d-n.d)<1.9)g0=Math.min(g0,o.s-n.s-(o.m.len+n.m.len)/2);if(G.s>n.s&&Math.abs(G.d-n.d)<2)g0=Math.min(g0,G.s-n.s-2.3-n.m.len/2);if(g0<14)t=Math.min(t,Math.max(0,(g0-2.6)*.6));if(t<n.v)b=5;n.v+=clamp(t-n.v,-b*dt,b*dt);n.br=t<n.v-.2||n.v<.3;n.s+=n.v*Math.cos(phi(n.s))*dt;const od=n.d;n.d+=clamp(n.td-n.d,-1.5*dt,1.5*dt);
// contact
if(Math.abs(n.s-g.s)<(n.m.len+4.5)/2-.1&&Math.abs(n.d-g.d)<(n.m.wd+1.85)/2-.12){if(g.t-g.hitT>2.5){g.hitT=g.t;g.hit++;tone(90,.2,.12,'sawtooth');note('You touched another vehicle',-100)}if(n.s>g.s&&Math.abs(n.d-g.d)<1.4){g.v=Math.min(g.v,n.v*.6);const b=n.s-(n.m.len+4.5)/2;g.s=b;g.z=-b;g.x=cx(b)+g.d/Math.cos(phi(b))}else{g.d+=(g.d>n.d?1:-1)*dt*2.5;g.x=cx(g.s)+g.d/Math.cos(f)}}}
for(const o of opp){o.s-=o.v*dt;if(o.s<g.s-70)o.s=g.s+330+(o.v*37%60)}
if(g.s>END-2)finish()}
/* ---------- draw ---------- */
const put=(m,s,d,r=0)=>{m.g.position.set(...pos(s,d));m.g.rotation.y=-phi(s)+r};
let camX=0,camY=0,camZ=0;
function draw(dt,sn){const g=G;me.g.position.set(g.x,0,g.z);me.g.rotation.y=-g.yaw;me.g.rotation.z=0;me.skin.rotation.x=clamp(-g.acc*.0035,-.02,.025);me.skin.rotation.z=clamp(g.v*g.v*Math.tan(g.del)/L*.006,-.03,.03);me.roll(g.v*dt);me.steer(g.del,g.th);me.brake(g.brk);const bl=(g.t-g.indT)%.7<.38;me.blink(g.ind<0&&bl,g.ind>0&&bl);
for(const n of npc){const vis=Math.abs(n.s-g.s)<330;n.m.g.visible=vis;if(vis){put(n.m,n.s,n.d,-clamp((n.td-n.d)*.08,-.1,.1));n.m.brake(n.br);n.m.roll(n.v*dt)}}for(const o of opp){put(o.m,o.s,o.d,Math.PI);o.m.roll(o.v*dt)}
const por=C.aspect<1,top=xr;const back=top?5.4:por?8.4:6.6,up=top?4.6:por?3.6:2.65,look=top?-.2:9,k=sn?1:Math.min(1,dt*7),y=g.yaw*.55+phi(g.s)*.45;if(sn)camY=y;camY+=(y-camY)*k;const sx=Math.sin(camY),cz=Math.cos(camY);
C.position.set(g.x-sx*back,up,g.z+cz*back);C.lookAt(g.x+sx*look,top?.3:por?-.9:1.05,g.z-cz*look);skyM.position.set(g.x,0,g.z);R.render(S,C)}
/* ---------- panel ---------- */
let bt=0,hudT=0;
function hud(dt){const g=G,k=g.v*3.6,l4=lv===4;$('hw').setAttribute('transform',`rotate(${g.th*57.3} 100 176)`);const a=g.del*57.3*1.6,r=a*Math.PI/180,dx=-Math.sin(r)*16;$('wl').setAttribute('transform',`rotate(${a} 22 36)`);$('wr').setAttribute('transform',`rotate(${a} 178 36)`);$('rk').setAttribute('transform',`translate(${dx} 0)`);
for(const[id,x,s]of[['t1',22,1],['t2',178,-1]]){const X=x+s*9*Math.cos(r)-16*Math.sin(r),Y=36+s*9*Math.sin(r)+16*Math.cos(r);$(id).setAttribute('d',`M${x+s*30+dx} 56L${X} ${Y}`)}
$('gr').setAttribute('transform',`rotate(${g.th*57.3} 100 108)`);
hudT-=dt;if(hudT>0)return;hudT=.1;$('kmh').textContent=Math.round(k);$('kmh').parentElement.classList.toggle('fast',k>52);$('brk').classList.toggle('on',g.brk);const bl=(g.t-g.indT)%.7<.38;$('il').classList.toggle('on',g.ind<0&&bl);$('ir').classList.toggle('on',g.ind>0&&bl);if(g.ind&&bl!==bt)tone(bl?1500:1150,.03,.025);bt=bl;$('sc').textContent=g.score;$('left').textContent=END-g.s>1000?((END-g.s)/1000).toFixed(1)+' km':Math.max(0,Math.round((END-g.s)/10)*10)+' m';
const q=sigAhead(),x=q?q.s-g.s:999,ld=lead(g.d),gp=gap(ld);let m='',c='';
if(q&&x<115&&q.st!=='g'){m=g.v<.5&&x<14?'Wait for green':`${q.st==='r'?'Red':'Amber'} signal in ${Math.round(x)} m. ${l4?'The car is braking':'Brake'}`;c=q.st==='r'?'r':'a'}
else if(!l4&&ld&&gp<38&&ld.v<9.5){if(Math.abs(g.d-IN)<1.7)m='Slow vehicle. Sound the horn, it may move left';else m=!(g.ind>0)?'Slow vehicle. Right indicator first':g.t-g.horn>8?'Now sound the horn':'Now move right and pass';c='o'}
else if(!l4&&g.v<.4&&g.t<4)m=matchMedia('(pointer:coarse)').matches?'Hold Go to start':'Hold the up arrow key to start';
else if(!l4&&g.lane===1&&(!lead(OUT)||gap(lead(OUT))>24)&&!npc.some(n=>n.d<-4&&Math.abs(n.s-g.s)<9))m='Road is clear. Left indicator, then move back left';
else if(q&&x<115)m='Green signal. Drive on';
$('tip').textContent=m;$('tip').className=c;
const rt=TY[ty].ratio(g.v),help=Math.round(clamp(Math.abs(g.del)*260*(1.3-k/110),0,100)),kn=(clamp(Math.abs(g.del)*42*(1.35-k/90),0,11)).toFixed(1);
const F=l4?[['Steering wheel','Not needed'],['Who drives','The car'],['Next step',m.includes('signal')?'Stop at signal':g.ind>0?'Overtaking':g.ind<0?'Moving back left':'Keeping lane']]:ty==='cd'?[['Motor on the column',help+'% help'],['Shaft','Connected'],['Steering ratio','17 to 1, fixed']]:ty==='bd'?[['Belt push on the rack',kn+' kN'],['Shaft','Connected'],['Steering ratio','15 to 1, fixed']]:[['Steering ratio',rt.toFixed(1)+' to 1'],['Shaft','None'],['Feedback motor',(k>50?'Firm':k>20?'Medium':'Light')+' feel']];
$('feat').innerHTML=F.map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}
function rig(){const l4=lv===4,j=ty!=='sbw'&&!l4;const s=(i,o)=>$(i).style.display=o?'':'none';s('hw',!l4);s('shaftS',j);s('mcd',ty==='cd'&&!l4);s('mbd',ty!=='cd'||l4);s('msb',ty==='sbw'&&!l4);s('nos',l4);s('gapS',ty==='sbw'&&!l4);$('rigname').textContent=l4?'Level 4':TY[ty].n+(lv?', Level 2':', no help')}
/* ---------- scores ---------- */
const KEY='idealworld-scores';const load=()=>{try{return JSON.parse(localStorage.getItem(KEY))||[]}catch(e){return mem}};let mem=[];const save=a=>{mem=a;try{localStorage.setItem(KEY,JSON.stringify(a))}catch(e){}};
const ch=(()=>{const p=new URLSearchParams(location.hash.slice(1)),s=parseInt(p.get('s'),10),n=(p.get('n')||'').replace(/[^\p{L}\p{N} ._-]/gu,'').slice(0,16).trim(),t=p.get('t');return s>=0&&s<5000?{s,n:n||'A friend',t:TY[t]?t:null}:null})();
let last=null;
const esc=t=>t.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function table(){const a=load().slice(),r=a.map(x=>({...x}));if(ch)r.push({n:ch.n,s:ch.s,t:ch.t,c:1});r.sort((x,y)=>y.s-x.s);$('board').innerHTML=r.slice(0,8).map((x,i)=>`<tr${last&&x.id===last.id?' class="you"':''}><td>${i+1}</td><td>${esc(x.n)}${x.c?' <span>challenge</span>':''}</td><td>${x.t?TY[x.t].n:''}</td><td>${x.s}</td></tr>`).join('')||'<tr><td colspan="4">No scores yet.</td></tr>'}
const rank=s=>s>=900?'Excellent driver':s>=650?'Safe driver':s>=400?'Good start':'Learner';
function finish(){mode='end';$('hud').hidden=true;$('end').hidden=false;const g=G,l4=lv===4;$('endh').textContent=l4?'The car reached iDealworld by itself':'You reached iDealworld';$('ends').textContent=g.score;$('endr').textContent=l4?'Score of the Level 4 car. Can you beat it?':rank(g.score);
$('stat').innerHTML=[['Signals obeyed',g.stops],['Vehicles passed',g.pass],['Mistakes',g.bad],['Steering wheel turned',l4?'0°':Math.round(g.turn).toLocaleString('en-IN')+'°']].map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
$('mine').hidden=l4;let nm='';try{nm=localStorage.getItem('idealworld-name')||''}catch(e){}$('nm').value=$('nm').value||nm;
if(!l4){last={id:Date.now(),n:$('nm').value.trim()||'You',s:g.score,t:ty,h:lv,turn:Math.round(g.turn)};const a=load();a.push(last);a.sort((x,y)=>y.s-x.s);save(a.slice(0,20))}else last=null;
$('vs').textContent=ch&&!l4?(g.score>ch.s?`You beat ${ch.n} by ${g.score-ch.s} points.`:g.score===ch.s?`You tied with ${ch.n}.`:`${ch.n} is ahead by ${ch.s-g.score} points. Try again.`):'';
const tn={};for(const x of load())if(x.turn)tn[x.t]=Math.min(tn[x.t]??1e9,x.turn);$('cmp').innerHTML=['cd','bd','sbw'].map(t=>`<tr><td>${TY[t].n}</td><td>${TY[t].car}</td><td>${tn[t]?tn[t].toLocaleString('en-IN')+'°':'Not driven yet'}</td></tr>`).join('');table();$('endh').focus()}
function rename(){const n=$('nm').value.trim().slice(0,16);if(!last)return;last.n=n||'You';const a=load(),q=a.find(x=>x.id===last.id);if(q)q.n=last.n;save(a);try{localStorage.setItem('idealworld-name',n)}catch(e){}table()}
const link=()=>`${location.origin}${location.pathname}#s=${last.s}&t=${last.t}&n=${encodeURIComponent(last.n==='You'?'':last.n)}`;
async function share(){rename();const text=`I scored ${last.s} driving to iDealworld with ${TY[last.t].n}. Can you beat me?`,url=link();try{if(navigator.share){await navigator.share({title:'Drive to iDealworld',text,url});return}}catch(e){if(e.name==='AbortError')return}try{await navigator.clipboard.writeText(text+' '+url);$('shared').textContent='Challenge link copied. Paste it in any chat.'}catch(e){$('shared').textContent=url}}
/* ---------- start ---------- */
function start(){audio();G=fresh();for(const q of sigs){q.armed=false;q.wait=0;q.t=0;setSig(q,'g')}sigs.forEach((q,i)=>q.red=i!==2);traffic();opp.forEach((o,i)=>o.s=60+i*42);me.setType(ty,lv===4);rig();$('notes').innerHTML='';$('menu').hidden=$('end').hidden=true;$('hud').hidden=false;mode='run';keys={};touch={go:false,brake:false,steer:null};$('pads').classList.toggle('auto',lv===4);$('pause').textContent='Pause';$('shared').textContent='';prev=undefined;draw(0,true);R.domElement.focus?.()}
function menu(){mode='menu';$('hud').hidden=$('end').hidden=true;$('menu').hidden=false;if(ch){$('chal').hidden=false;$('chal').textContent=`${ch.n} scored ${ch.s}${ch.t?' with '+TY[ch.t].n:''}. Beat it.`}}
function pick(){ty=document.querySelector('[name=gt]:checked').value;lv=+document.querySelector('[name=gl]:checked').value;const l4=lv===4;document.querySelectorAll('[name=gt]').forEach(e=>e.disabled=l4);$('l4n').hidden=!l4;if(l4)ty='sbw';$('startb').textContent=l4?'Watch the car drive':'Start driving'}
function xray(o){xr=o;me.xray(o);me.inside.visible=o;$('xr').setAttribute('aria-pressed',o)}
function size(){const w=innerWidth,h=innerHeight;R.setSize(w,h);C.aspect=w/h;C.fov=w<h?62:55;C.updateProjectionMatrix()}
function init(){try{R=new T.WebGLRenderer({antialias:devicePixelRatio<2,powerPreference:'high-performance'})}catch(e){$('nogl').hidden=false;$('startb').disabled=true;return}
R.toneMapping=T.ACESFilmicToneMapping;R.toneMappingExposure=1.15;R.setPixelRatio(pr=Math.min(devicePixelRatio,1.5));$('stage').append(R.domElement);S=new T.Scene();S.environment=studio(R);S.environmentIntensity=.55;S.add(new T.HemisphereLight(0xdbe6f0,0x55483f,2.1));const d=new T.DirectionalLight(0xffd2a6,1.9);d.position.set(-40,50,-60);S.add(d);C=new T.PerspectiveCamera(55,1,.2,700);
buildWorld();me=makeCar({inside:true,name:'Adarsh Ideal',step:.04});me.inside.visible=false;S.add(me.g);oncoming();size();addEventListener('resize',size);G=fresh();traffic();G.s=0;draw(0,true);
const loop=n=>{const raw=(n-(prev??n))/1000,dt=Math.min(raw,.1);prev=n;if(mode==='run'){if(raw>0&&raw<.25){slow=slow*.95+raw*.05;if(slow>.0215&&pr>.65&&n-prT>1200){pr*=.82;prT=n;slow=.0167;R.setPixelRatio(pr)}}const k=Math.max(2,Math.ceil(dt/.017));for(let i=0;i<k&&mode==='run';i++)step(dt/k);draw(dt);if(mode==='run')hud(dt)}requestAnimationFrame(loop)};requestAnimationFrame(loop);window.__g={get G(){return G},get mode(){return mode},step,draw,hud,sigs,keys:()=>keys,set(k,v){keys[k]=v},horn,indicate,phi,kap,lead2:()=>{const l=lead(G.d);return l?{gap:gap(l),v:l.v}:null},clear2:(g,d)=>!npc.some(n=>Math.abs(n.d-d)<1.9&&n.s-g.s>-11&&n.s-g.s<26)}}
addEventListener('keydown',e=>{if(mode!=='run'||e.target.tagName==='INPUT')return;if(/^Arrow|Space/.test(e.code))e.preventDefault();if(e.repeat)return;keys[e.code]=true;if(e.code==='KeyH')horn();if(e.code==='KeyQ')indicate(-1);if(e.code==='KeyE')indicate(1);if(e.code==='KeyX')xray(!xr);if(e.code==='KeyP')$('pause').click()});addEventListener('keyup',e=>keys[e.code]=false);addEventListener('blur',()=>{keys={}});
const hold=(id,k)=>{const b=$(id);b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);touch[k]=true;b.classList.add('on')});for(const v of['pointerup','pointercancel','lostpointercapture'])b.addEventListener(v,()=>{touch[k]=false;b.classList.remove('on')})};hold('go','go');hold('stopb','brake');
let gx=null;$('rig').addEventListener('pointerdown',e=>{if(lv===4||mode!=='run')return;e.preventDefault();gx=e.clientX;touch.steer=0;$('rig').setPointerCapture(e.pointerId)});$('rig').addEventListener('pointermove',e=>{if(gx!==null)touch.steer=clamp((e.clientX-gx)/75,-1,1)});for(const v of['pointerup','pointercancel'])$('rig').addEventListener(v,()=>{gx=null;touch.steer=null});
$('horn').addEventListener('click',horn);$('il').addEventListener('click',()=>indicate(-1));$('ir').addEventListener('click',()=>indicate(1));$('xr').addEventListener('click',()=>xray(!xr));$('mute').addEventListener('click',()=>{muted=!muted;$('mute').textContent=muted?'Sound on':'Sound off'});$('pause').addEventListener('click',()=>{mode=mode==='run'?'pause':'run';prev=undefined;$('pause').textContent=mode==='run'?'Pause':'Continue'});$('quit').addEventListener('click',menu);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='run')$('pause').click()});
$('startb').addEventListener('click',()=>{pick();start()});$('again').addEventListener('click',start);$('other').addEventListener('click',menu);$('share').addEventListener('click',share);$('nm').addEventListener('input',rename);document.querySelectorAll('[name=gt],[name=gl]').forEach(e=>e.addEventListener('change',pick));
document.querySelector('[name=gt][value=cd]').checked=true;document.querySelector('[name=gl][value="2"]').checked=true;pick();
(document.fonts?.load?document.fonts.load('700 80px BarlowC').catch(()=>{}):Promise.resolve()).then(()=>{init();menu()});
