import{T,makeCar,studio}from'./car.js';
const $=i=>document.getElementById(i),box=$('see'),calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
const state={ty:'cd',lv:2,view:'steer',steer:0,used:false};
const LAB={steer:[['wheel','Steering wheel',84,34],['shaft','Shaft',90,0],['cm','Motor on the column',-150,30],['bm','Belt motor on the rack',-10,-136],['fb','Feedback motor',120,-14],['rack','Rack',40,-62],['tie','Tie rod',-60,-60],['ecu','Steering ECU',-10,56],['adas','ADAS computer',-70,44]],car:[['wheel','Steering wheel',60,-62],['rack','Rack',-20,-64],['bat','Battery',150,-34],['mot','Motor',20,96],['inv','Inverter',110,40],['dc','DC-DC converter',-130,60],['cp','Charge port',-90,52],['adas','ADAS computer',-120,-20]]};
const SAY={cd:'Connected. The steering wheel turns the shaft, the shaft moves the rack, and the rack turns the front wheels. The motor helps on the column.',bd:'Connected. The steering wheel turns the shaft, the shaft moves the rack, and the rack turns the front wheels. A motor and belt push the rack.',sbw:'Not connected. There is no shaft between the steering wheel and the rack. The ECU reads the steering wheel and moves the rack with a motor.',l4:'No steering wheel required at all. At Level 4 the car steers the rack by itself, so there is no steering wheel and no shaft.'};
let R,S,C,car,cur={th:.6,ph:1.05,r:4,t:new T.Vector3()},goal,labs={},drag=null,on=false,prev,t=0,hand=0;
function init(){try{R=new T.WebGLRenderer({antialias:true,alpha:true})}catch(e){$('seefail').hidden=false;return false}
R.toneMapping=T.ACESFilmicToneMapping;R.setPixelRatio(Math.min(devicePixelRatio,2));box.prepend(R.domElement);S=new T.Scene();S.environment=studio(R);S.add(new T.HemisphereLight(0xcfe0ea,0x20282e,1));const d=new T.DirectionalLight(0xffffff,1.6);d.position.set(3,6,-2);S.add(d);
C=new T.PerspectiveCamera(32,1,.1,60);car=makeCar({inside:true,name:'Adarsh Ideal'});car.xray(true);S.add(car.g);
const e=R.domElement;e.addEventListener('pointerdown',v=>{drag=[v.clientX,v.clientY];e.setPointerCapture(v.pointerId)});e.addEventListener('pointermove',v=>{if(!drag)return;goal.th-=(v.clientX-drag[0])*.008;goal.ph=Math.min(1.45,Math.max(.25,goal.ph-(v.clientY-drag[1])*.005));drag=[v.clientX,v.clientY]});for(const k of['pointerup','pointercancel'])e.addEventListener(k,()=>drag=null);
new ResizeObserver(size).observe(box);size();apply(true);return true}
function size(){const w=box.clientWidth,h=box.clientHeight;if(!w)return;R.setSize(w,h,false);C.aspect=w/h;C.updateProjectionMatrix();view()}
function view(){const nar=C.aspect<1.1;goal=state.view==='steer'?{th:.2,ph:.66,r:nar?4.7:3.05,t:new T.Vector3(0,.45,-.84)}:{th:-.62,ph:.78,r:nar?12:7.6,t:new T.Vector3(0,.4,.05)}}
function apply(jump){const l4=state.lv===4;car.setType(state.ty,l4);car.setPower(state.view==='car');car.decals.forEach(d=>d.visible=state.view==='car');$('sees').textContent=l4?SAY.l4:SAY[state.ty];$('nosteer').hidden=!l4;
document.querySelectorAll('[name=ity]').forEach(e=>{e.disabled=l4});
Object.values(labs).forEach(e=>e.remove());labs={};const hide={wheel:l4,shaft:l4||state.ty==='sbw',cm:l4||state.ty!=='cd',bm:!l4&&state.ty==='cd',fb:l4||state.ty!=='sbw'};
for(const[k,n,x,y]of LAB[state.view]){if(hide[k])continue;const e=document.createElement('span');e.className='lab';e.innerHTML=`<svg width="1" height="1"><line x1="0" y1="0" x2="${x}" y2="${y}"/><circle r="4"/></svg><b style="left:${x}px;top:${y}px">${n}</b>`;e.dx=x;e.dy=y;box.append(e);labs[k]=e}
if(state.view==='steer'&&state.ty==='sbw'&&!l4){const e=document.createElement('span');e.className='lab gap';e.innerHTML='<svg width="1" height="1"><line x1="0" y1="0" x2="70" y2="8"/><circle r="4"/></svg><b style="left:70px;top:8px">No shaft here</b>';e.dx=70;e.dy=8;box.append(e);labs.gap=e}
view();if(jump)cur={...goal,t:goal.t.clone()}}
const v=new T.Vector3();
function frame(n){const dt=Math.min((n-(prev??n))/1000,.05);prev=n;if(on){t+=dt;if(!state.used&&!calm)state.steer=Math.sin(t*.9)*.8;const ratio=state.ty==='sbw'?9:15,d=state.steer*.5;hand+=(d*ratio-hand)*Math.min(1,dt*12);car.steer(d,d*ratio*.6);if(!state.used)$('isteer').value=state.steer*100;
$('iso').textContent=Math.abs(d)<.01?'Straight':`${Math.round(Math.abs(d)*57.3)}° ${d<0?'left':'right'}`;
const k=Math.min(1,dt*6);cur.th+=(goal.th-cur.th)*k;cur.ph+=(goal.ph-cur.ph)*k;cur.r+=(goal.r-cur.r)*k;cur.t.lerp(goal.t,k);C.position.set(cur.t.x+cur.r*Math.sin(cur.ph)*Math.sin(cur.th),cur.t.y+cur.r*Math.cos(cur.ph),cur.t.z+cur.r*Math.sin(cur.ph)*Math.cos(cur.th)*(state.view==='steer'?1:1));C.lookAt(cur.t);R.render(S,C);
const w=box.clientWidth,h=box.clientHeight;for(const q in labs){v.copy(car.pts[q]).project(C);const X=(v.x+1)/2*w,Y=(1-v.y)/2*h,e=labs[q],b=e.lastChild,m=(e.w??=b.offsetWidth)/2+6,k=w<640?.62:1,bx=Math.min(w-m,Math.max(m,X+e.dx*k))-X,by=e.dy*(w<640?.85:1);e.style.transform=`translate(${X}px,${Y}px)`;b.style.left=bx+'px';b.style.top=by+'px';const l=e.firstChild.firstChild;l.setAttribute('x2',bx);l.setAttribute('y2',by)}}
requestAnimationFrame(frame)}
document.querySelectorAll('[name=ity]').forEach(e=>e.addEventListener('change',()=>{state.ty=e.value;apply()}));
document.querySelectorAll('[name=ilv]').forEach(e=>e.addEventListener('change',()=>{state.lv=+e.value;apply()}));
document.querySelectorAll('[name=ivw]').forEach(e=>e.addEventListener('change',()=>{state.view=e.value;apply()}));
$('isteer').addEventListener('input',e=>{state.used=true;state.steer=e.target.value/100});
for(const[n,x]of[['ity','cd'],['ilv','2'],['ivw','steer']])document.querySelector(`[name=${n}][value="${x}"]`).checked=true;
if(init()){new IntersectionObserver(e=>on=e[0].isIntersecting).observe(box);document.fonts.ready.then(()=>{});requestAnimationFrame(frame);window.__see={state,apply,go:()=>goal}}
