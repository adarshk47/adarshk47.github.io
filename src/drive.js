import{T,makeCar,studio}from'./car.js';
import{END,OUT,IN,EDGE,MED,cx,phi,kap,pos,zone,ZONES,buildWorld,applyWeather,weatherAt,wname,tick,follow as sunTo,shadows,sigs,setSig,mk}from'./world.js';
const $=i=>document.getElementById(i),clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t;
const L=2.8;
/* ---------- types ---------- */
const TY={cd:{n:'Column Drive',lag:7,ratio:()=>17,car:'Compact city car'},bd:{n:'Belt Drive',lag:9.5,ratio:()=>15.5,car:'Large car or SUV'},sbw:{n:'Steer-by-Wire',lag:14,ratio:v=>lerp(5,15,clamp(v*3.6/90,0,1)),car:'Car made for self-driving'}};
const LV={0:'No help',2:'Level 2',4:'Level 4'};
/* ---------- state ---------- */
let R,S,C,me,beam,world,ty='sbw',lv=2,G=null,keys={},touch={go:false,brake:false,steer:null},xr=false,view=0,muted=false,ac,prev,mode='menu',ready=false,pr=1,prT=0,slow=.0167,shd=true;
const fresh=()=>({s:0,d:OUT,x:pos(0,OUT)[0],z:0,yaw:phi(0),v:0,th:0,del:0,acc:0,t:0,ind:0,indT:0,horn:-9,hornN:0,score:0,ok:0,bad:0,stops:0,pass:0,red:0,hit:0,turn:0,over:0,overT:0,lastInd:-9,indSide:0,lane:0,km:0,next:0,track:new Map(),armed:0,top:0,ap:{lane:0,t:0,why:''},msgT:0,brk:false,wrong:0,aeb:-9,ratioTip:0,hitT:-9,ev:[],wetT:0,wetN:-9,close:0,closeN:-9,zone:'',wT:0,wN:'',hornMiss:0});
/* ---------- other vehicles ---------- */
let npc=[],opp=[],wx='mix',wet=0,W=null;
function traffic(){for(const n of npc)S.remove(n.m.g);npc=[];
const plan=[[62,OUT,23],[118,OUT,25],[205,IN,24],[318,OUT,22],[395,IN,25],[462,OUT,24],[540,OUT,27],[655,IN,24],[705,OUT,22],[790,OUT,26],[872,IN,25],[985,OUT,23],[1050,OUT,25],[1255,OUT,24],[1335,OUT,27],[1525,OUT,23],[1610,OUT,26],[1840,OUT,25]];
plan.forEach(([s,d,k],i)=>{const m=pool[i]??=mk(i);S.add(m.g);npc.push({m,s,d,td:d,v:k/3.6,v0:k/3.6,i})})}
const pool=[];
function oncoming(){for(let i=0;i<9;i++){const m=mk(i+13);S.add(m.g);opp.push({m,s:120+i*95,d:i%2?6.05:2.55,v:(34+i%4*4)/3.6})}}
/* ---------- sound ---------- */
function audio(){if(!ac){try{ac=new(window.AudioContext||window.webkitAudioContext)()}catch(e){}}ac?.resume?.()}
function tone(f,d,g=.06,ty='square',w=0){if(!ac||muted)return;const o=ac.createOscillator(),a=ac.createGain(),l=ac.createBiquadFilter(),t=ac.currentTime+w;l.type='lowpass';l.frequency.value=1800;o.type=ty;o.frequency.value=f;a.gain.setValueAtTime(0,t);a.gain.linearRampToValueAtTime(g,t+.015);a.gain.setValueAtTime(g,t+d-.04);a.gain.linearRampToValueAtTime(0,t+d);o.connect(l).connect(a).connect(ac.destination);o.start(t);o.stop(t+d+.02)}
let rn=null;function rainVol(v){if(!ac||(!rn&&v<.02))return;if(!rn){const b=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate),x=b.getChannelData(0);for(let i=0;i<x.length;i++)x[i]=Math.random()*2-1;const s=ac.createBufferSource(),f=ac.createBiquadFilter();rn=ac.createGain();s.buffer=b;s.loop=true;f.type='bandpass';f.frequency.value=2600;f.Q.value=.5;rn.gain.value=0;s.connect(f).connect(rn).connect(ac.destination);s.start()}rn.gain.setTargetAtTime(muted||mode!=='run'?0:v*.05,ac.currentTime,.4)}
const horn=()=>{if(!G||mode!=='run'||G.t-G.horn<.4)return;G.horn=G.t;G.hornN++;tone(415,.42,.09);tone(522,.42,.08);$('horn').classList.add('on');setTimeout(()=>$('horn').classList.remove('on'),350);
for(const n of npc)if(Math.abs(n.s-G.s-14)<16&&n.s>G.s&&Math.abs(n.d-G.d)<1.6&&n.td===IN){const free=!npc.some(o=>o!==n&&o.td===OUT&&Math.abs(o.s-n.s)<12);if(free){n.td=OUT;note('The car ahead heard your horn and is moving left')}}};
function indicate(k){if(!G)return;G.ind=G.ind===k?0:k;G.indT=G.t;if(G.ind){G.lastInd=G.t;G.indSide=k}}
/* ---------- messages and score ---------- */
function note(m,p=0,k=''){if(k)G.ev.push([k,zone(G.s)]);if(p){G.score=Math.max(0,G.score+p);p>0?G.ok++:G.bad++}const e=document.createElement('p');e.className=p>0?'g':p<0?'b':'';e.textContent=m;if(p){const b=document.createElement('b');b.textContent=(p>0?'+':'−')+Math.abs(p);e.prepend(b)}const q=$('notes');q.prepend(e);while(q.children.length>3)q.lastChild.remove();setTimeout(()=>e.classList.add('old'),5200)}
/* ---------- autopilot and helpers ---------- */
const lead=(d,s=G.s)=>{let b=null;for(const n of npc)if(n.s>s&&(Math.abs(n.d-d)<1.9||Math.abs(n.td-d)<1.2)&&(!b||n.s<b.s))b=n;return b};
const gap=n=>n?n.s-G.s-2.25-n.m.len/2:999;
const sigAhead=()=>sigs.find(q=>q.s>G.s+1.6);
const follow=(v,g,vl)=>g>70?3:clamp((g-(4+v*.9))*.35+(vl-v)*1.1,-8,3);
function steerTo(d){const v=Math.max(G.v,3),f=phi(G.s),yd=f+clamp((d-G.d)*.11,-.13,.13);return clamp(Math.atan(L*(kap(G.s+v*.15)*v+1.7*(yd-G.yaw))/v),-.45,.45)}
function pilot(dt){const p=G.ap,tgt=p.lane?IN:OUT,ld=lead(tgt),g=gap(ld);let a=clamp((13.6-2.9*wet-G.v)*1.2,-3,2.2);if(ld)a=Math.min(a,follow(G.v,g,ld.v));const q=sigAhead();if(q&&q.st!=='g'){const x=q.s-G.s-3.2;if(x<70)a=Math.min(a,x<.4?-8:G.v<.4&&x<2?-1:-(G.v*G.v)/(2*Math.max(x,.3))*1.12+(G.v<2&&x>1.5?1:0))}
const settled=Math.abs(G.d-tgt)<.6,sig=q&&q.s-G.s<75&&q.st!=='g';p.t+=dt;
const clear=d=>!npc.some(n=>Math.abs(n.d-d)<1.9&&n.s-G.s>-11&&n.s-G.s<(d===IN?26:30));
if(p.want===undefined&&settled&&p.t>1.5&&!sig){if(!p.lane&&g<30&&ld.v<11&&clear(IN)){p.want=1;p.t=0;indicate(1);horn()}else if(p.lane&&clear(OUT)&&(!lead(OUT)||gap(lead(OUT))>34)){p.want=0;p.t=0;indicate(-1)}else if(p.lane&&g<16&&G.t-G.horn>4)horn()}
if(p.want!==undefined&&p.t>1.1){p.lane=p.want;p.want=undefined;p.t=0}
return{a,del:steerTo(tgt)}}
/* ---------- step ---------- */
function step(dt){const g=G;g.t+=dt;const T0=TY[ty],ratio=T0.ratio(g.v);let a,ht,l4=lv===4;
const go=keys.ArrowUp||keys.KeyW||touch.go,br=keys.ArrowDown||keys.KeyS||keys.Space||touch.brake,le=keys.ArrowLeft||keys.KeyA,ri=keys.ArrowRight||keys.KeyD;
if(l4){const p=pilot(dt);a=p.a;ht=p.del*ratio}
else{const dm=Math.min(.5,Math.atan(L*(3-.8*wet)/Math.max(g.v*g.v,8)));a=go?2.7*(1-g.v/24):g.v>.05?-.55:0;if(br)a=-6.6+2*wet;
if(touch.steer!==null)ht=touch.steer*dm*ratio;else if(le||ri)ht=(ri?1:-1)*dm*ratio;else ht=lv===2&&g.v>1.5?steerTo(Math.abs(g.d-IN)<Math.abs(g.d-OUT)?IN:OUT)*ratio:0;
const ld=lead(g.d),q=gap(ld);if(lv===2&&ld&&q<60){const f=follow(g.v,q,ld.v);if(f<a&&g.v>.3){a=f}if(q<2.2&&g.v>ld.v)a=-8;if(f<-4.5&&g.t-g.aeb>8){g.aeb=g.t;note('Level 2 is braking for the vehicle ahead')}}}
if(g.brkHard)a=-8;
// hands turn the wheel at a human speed; the motor adds its own response time
const old=g.th,rate=(l4?16:touch.steer!==null?12:7)*dt;g.th+=clamp(ht-g.th,-rate,rate);if(!l4)g.turn+=Math.abs(g.th-old)*57.3;
g.del+=(g.th/ratio-g.del)*Math.min(1,dt*T0.lag);g.acc=a;g.v=clamp(g.v+a*dt,0,22.3);g.brk=a<-1.2||(br&&!l4);
g.yaw+=g.v*Math.tan(g.del)/L*dt;g.x+=g.v*Math.sin(g.yaw)*dt;g.z-=g.v*Math.cos(g.yaw)*dt;const s0=g.s;g.s=-g.z;const f=phi(g.s);g.d=(g.x-cx(g.s))*Math.cos(f);g.km+=g.v*dt;g.top=Math.max(g.top,g.v);
if(g.d<EDGE+1||g.d>MED-1){g.d=clamp(g.d,EDGE+1,MED-1);g.x=cx(g.s)+g.d/Math.cos(f);g.yaw+=(f-g.yaw)*Math.min(1,dt*6);if(g.v>5)g.v-=dt*4;if(g.t-g.hitT>4){g.hitT=g.t;note(g.d<-4?'Too close to the kerb':'Too close to the divider',-20,'kerb')}}
// lane change checks
const ln=g.d>(IN+OUT)/2?1:0;if(ln!==g.lane){const side=ln?1:-1,ok=g.ind===side||(g.t-g.lastInd<4&&g.indSide===side);if(!l4){if(!ok)note('Lane change without the indicator',-40,'ind')}g.laneInd=ok;g.laneT=g.t;g.lane=ln;g.off=g.t+1.3}
if(g.ind&&g.off&&g.t>g.off&&(Math.abs(g.d-IN)<.7||Math.abs(g.d-OUT)<.7)){g.ind=0;g.off=0}if(g.ind){g.lastInd=g.t}
// passing
for(const n of npc){const ah=n.s>g.s;if(g.track.has(n)&&g.track.get(n)&&!ah&&Math.abs(n.s-g.s)<8){const h=g.t-g.horn<24,i=g.laneInd!==false&&g.t-(g.laneT??-99)<26;g.pass++;if(n.d<g.d+.5&&i&&h)(g.clean=(g.clean||0)+1,note('Good overtake: indicator and horn used',100));else if(i||h){note(i?'Passed safely. A short horn warns the other driver':'Passed. Use the indicator before you change lane',50);if(i&&!h&&!l4)g.ev.push(['horn',zone(g.s)])}else note('Passed',20)}g.track.set(n,ah)}
// signals
for(const q of sigs){const x=q.s-g.s;if(!q.armed&&x<115&&x>0){q.armed=true;if(q.red){setSig(q,'a');q.t=0}}if(q.armed&&q.red&&q.st!=='g'||q.st==='a'){q.t+=dt;if(q.st==='a'&&q.t>2.4){setSig(q,'r');q.t=0}else if(q.st==='r'){if(x<34&&x>-1&&g.v<.4)q.wait+=dt;if(q.wait>3||q.t>22){if(q.wait>1){g.stops++;note('You stopped for the red signal',100)}setSig(q,'g');q.red=false;tone(880,.12,.04,'sine')}}}
if(s0<q.s&&g.s>=q.s&&q.st==='r'){g.red++;q.red=false;note('You crossed a red signal',-150,'red');setTimeout(()=>setSig(q,'g'),2500)}}
if(!l4){if(wet>.6&&g.v*3.6>43){g.wetT+=dt;if(g.wetT>2.5&&g.t-g.wetN>12){g.wetN=g.t;g.wetT=0;note('Wet road. Stay under 40 km/h',-15,'wet')}}else g.wetT=0;const q=lead(g.d),gp=gap(q);if(q&&g.v>6&&gp<g.v*.55&&q.v<g.v+1){g.close+=dt;if(g.close>1.6&&g.t-g.closeN>14){g.closeN=g.t;g.close=0;note('Too close to the vehicle ahead',-15,'close')}}else g.close=0}
{const z=zone(g.s);if(z!==g.zone){g.zone=z;const e=$('zone');e.textContent=z;e.classList.remove('in');void e.offsetWidth;e.classList.add('in')}const w=weatherAt(g.s,wx);g.wT-=dt;if(w!==W||g.wT<=0){g.wT=.2;W=w;wet=w.rain;applyWeather(w);me.lights(w.win>.25);beam.visible=w.win>.25;beam.material.opacity=.3*Math.min(1,w.win);rainVol(w.rain);const n=wname(w);if(n!==g.wN){if(g.wN&&n==='Rain')note('It is raining. Brake earlier and drive slower');else if(g.wN&&g.wN==='Rain')note('The rain has stopped');g.wN=n}}}
if(g.v*3.6>56){g.over+=dt;if(g.over>3.5){g.over=0;note('Speed limit is 50 km/h. Slow down',-25,'speed')}}else g.over=0;
const h=Math.floor(g.s/100);if(h>g.next){g.next=h;g.score+=10}
if(ty==='sbw'&&!l4&&!g.ratioTip&&g.v>10.5){g.ratioTip=1;note('Steer-by-Wire made the steering calmer at this speed')}
// other vehicles
for(const n of npc){let t=n.v0*(1-.12*wet),b=1.6;const q=sigs.find(o=>o.s>n.s+n.m.len/2);if(q&&q.st!=='g'&&q.armed&&q.s-n.s-n.m.len/2<24)t=q.s-n.s-n.m.len/2<1.6?0:Math.min(t,(q.s-n.s-n.m.len/2)*.32);let g0=999;for(const o of npc)if(o!==n&&o.s>n.s&&Math.abs(o.d-n.d)<1.9)g0=Math.min(g0,o.s-n.s-(o.m.len+n.m.len)/2);if(G.s>n.s&&Math.abs(G.d-n.d)<2)g0=Math.min(g0,G.s-n.s-2.3-n.m.len/2);if(g0<14)t=Math.min(t,Math.max(0,(g0-2.6)*.6));if(t<n.v)b=5;n.v+=clamp(t-n.v,-b*dt,b*dt);n.br=t<n.v-.2||n.v<.3;n.s+=n.v*Math.cos(phi(n.s))*dt;const od=n.d;n.d+=clamp(n.td-n.d,-1.5*dt,1.5*dt);
// contact
if(Math.abs(n.s-g.s)<(n.m.len+4.5)/2-.1&&Math.abs(n.d-g.d)<(n.m.wd+1.85)/2-.12){if(g.t-g.hitT>2.5){g.hitT=g.t;g.hit++;tone(90,.2,.12,'sawtooth');note('You touched another vehicle',-100,'hit')}if(n.s>g.s&&Math.abs(n.d-g.d)<1.4){g.v=Math.min(g.v,n.v*.6);const b=n.s-(n.m.len+4.5)/2;g.s=b;g.z=-b;g.x=cx(b)+g.d/Math.cos(phi(b))}else{g.d+=(g.d>n.d?1:-1)*dt*2.5;g.x=cx(g.s)+g.d/Math.cos(f)}}}
for(const o of opp){o.s-=o.v*dt;if(o.s<g.s-70)o.s=g.s+330+(o.v*37%60)}
if(g.s>END-2)finish()}
/* ---------- draw ---------- */
const put=(m,s,d,r=0)=>{m.g.position.set(...pos(s,d));m.g.rotation.y=-phi(s)+r};
let camX=0,camY=0,camZ=0;
function draw(dt,sn){const g=G;me.g.position.set(g.x,0,g.z);me.g.rotation.y=-g.yaw;me.g.rotation.z=0;me.skin.rotation.x=clamp(-g.acc*.0035,-.02,.025);me.shadow.material.opacity=.45+.3*wet;me.skin.rotation.z=clamp(g.v*g.v*Math.tan(g.del)/L*.006,-.03,.03);me.roll(g.v*dt);me.steer(g.del,g.th);me.brake(g.brk);const bl=(g.t-g.indT)%.7<.38;me.blink(g.ind<0&&bl,g.ind>0&&bl);
for(const n of npc){const vis=n.s-g.s>-25&&n.s-g.s<Math.min(300,W?W.f:300);n.m.g.visible=vis;if(vis){put(n.m,n.s,n.d,-clamp((n.td-n.d)*.08,-.1,.1));n.m.brake(n.br);n.m.roll(n.v*dt)}}for(const o of opp){const vis=o.s-g.s>-20&&o.s-g.s<Math.min(270,W?W.f:270);o.m.g.visible=vis;if(vis){put(o.m,o.s,o.d,Math.PI);o.m.roll(o.v*dt)}}
const por=C.aspect<1,top=xr;const back=top?5.4:por?8.4:6.6,up=top?4.6:por?3.6:2.65,look=top?-.2:9,k=sn?1:Math.min(1,dt*7),y=g.yaw*.55+phi(g.s)*.45;if(sn)camY=y;camY+=(y-camY)*k;const sx=Math.sin(camY),cz=Math.cos(camY);
C.position.set(g.x-sx*back,up,g.z+cz*back);C.lookAt(g.x+sx*look,top?.3:por?-1.35:1.05,g.z-cz*look);sunTo(me.g.position);tick(dt,G.t,C.position,camY,g.v);R.render(S,C)}
/* ---------- panel ---------- */
let bt=0,hudT=0;
function hud(dt){const g=G,k=g.v*3.6,l4=lv===4;$('hw').setAttribute('transform',`rotate(${g.th*57.3} 100 176)`);const a=clamp(g.del*57.3*2.6,-34,34),r=a*Math.PI/180,dx=-Math.sin(r)*16;$('wl').setAttribute('transform',`rotate(${a} 22 36)`);$('wr').setAttribute('transform',`rotate(${a} 178 36)`);$('rk').setAttribute('transform',`translate(${dx} 0)`);
for(const[id,x,s]of[['t1',22,1],['t2',178,-1]]){const X=x+s*9*Math.cos(r)-16*Math.sin(r),Y=36+s*9*Math.sin(r)+16*Math.cos(r);$(id).setAttribute('d',`M${x+s*30+dx} 56L${X} ${Y}`)}
$('gr').setAttribute('transform',`rotate(${g.th*57.3} 100 108)`);$('beltS').setAttribute('stroke-dashoffset',g.del*160);$('shaftM').setAttribute('stroke-dashoffset',g.th*14);
hudT-=dt;if(hudT>0)return;hudT=.1;$('kmh').textContent=Math.round(k);$('kmh').parentElement.classList.toggle('fast',k>52);$('brk').classList.toggle('on',g.brk);const bl=(g.t-g.indT)%.7<.38;$('il').classList.toggle('on',g.ind<0&&bl);$('ir').classList.toggle('on',g.ind>0&&bl);if(g.ind&&bl!==bt)tone(bl?1500:1150,.03,.025);bt=bl;$('sc').textContent=g.score;$('left').textContent=END-g.s>1000?((END-g.s)/1000).toFixed(1)+' km':Math.max(0,Math.round((END-g.s)/10)*10)+' m';
const q=sigAhead(),x=q?q.s-g.s:999,ld=lead(g.d),gp=gap(ld);let m='',c='';
if(q&&x<115&&q.st!=='g'){m=g.v<.5&&x<14?'Wait for green':`${q.st==='r'?'Red':'Amber'} signal in ${Math.round(x)} m. ${l4?'The car is braking':'Brake'}`;c=q.st==='r'?'r':'a'}
else if(!l4&&ld&&gp<38&&ld.v<9.5){if(Math.abs(g.d-IN)<1.7)m='Slow vehicle. Sound the horn, it may move left';else m=!(g.ind>0)?'Slow vehicle. Right indicator first':g.t-g.horn>8?'Now sound the horn':'Now move right and pass';c='o'}
else if(!l4&&g.v<.4&&g.t<4)m=matchMedia('(pointer:coarse)').matches?'Hold Go to start':'Hold the up arrow key to start';
else if(!l4&&g.lane===1&&(!lead(OUT)||gap(lead(OUT))>24)&&!npc.some(n=>n.d<-4&&Math.abs(n.s-g.s)<9))m='Road is clear. Left indicator, then move back left';
else if(q&&x<115)m='Green signal. Drive on';
$('tip').textContent=m;$('tip').className=c;
const rt=TY[ty].ratio(g.v),help=Math.round(clamp(Math.abs(g.del)*260*(1.3-k/110),0,100)),kn=(clamp(Math.abs(g.del)*42*(1.35-k/90),0,11)).toFixed(1);
const ang=x=>{const v=Math.abs(x*57.3);return v<.5&&v>.05?v.toFixed(1)+'°':Math.round(v)+'°'},dirn=x=>Math.abs(x)<.004?'':x<0?' left':' right';
const F=l4?[['Steering wheel','Not needed'],['Tyres',ang(g.del)+dirn(g.del)],['Who drives','The car'],['Next step',m.includes('signal')?'Stop at signal':g.ind>0?'Overtaking':g.ind<0?'Moving back left':'Keeping lane']]:[['Steering wheel',ang(g.th)+dirn(g.th)],['Tyres',ang(g.del)+dirn(g.del)],['Steering ratio',rt.toFixed(rt%1?1:0)+' to 1'+(ty==='sbw'?'':', fixed')],ty==='cd'?['Worm gear motor',help+'% help']:ty==='bd'?['Belt push on the rack',kn+' kN']:['Feedback motor',(k>50?'Firm':k>20?'Medium':'Light')+' feel']];
$('rigang').textContent=l4?'Tyres '+ang(g.del):'Steering '+ang(g.th)+', tyres '+ang(g.del);
$('feat').innerHTML=F.map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}
function rig(){const l4=lv===4,j=ty!=='sbw'&&!l4;const s=(i,o)=>$(i).style.display=o?'':'none';s('hw',!l4);s('shaftS',j);s('shaftM',j);s('mcd',ty==='cd'&&!l4);s('mbd',ty!=='cd'||l4);s('msb',ty==='sbw'&&!l4);s('nos',l4);s('gapS',ty==='sbw'&&!l4);$('rigname').textContent=l4?'Level 4':TY[ty].n+(lv?', Level 2':', no help')}
/* ---------- driving review ---------- */
const TIP={red:['Red signal crossed','Lift off as soon as the amber light shows, and stop before the white line.'],hit:['Another vehicle touched','Keep a two-second gap, and check the next lane before you move.'],ind:['Lane changed without the indicator','Switch the indicator on about one second before you steer.'],wet:['Too fast on the wet road','Stay under 40 km/h in the rain, because the car needs more distance to stop.'],speed:['Over the 50 km/h limit','Release Go at about 45 km/h and let the car hold its speed.'],close:['Too close to the vehicle ahead','Count two seconds between you and the vehicle in front.'],kerb:['Too near the kerb or divider',()=>ty==='sbw'?'Use small, short steering inputs. In Steer-by-Wire a small turn moves the tyres a lot.':'Start turning a little earlier, and straighten the steering sooner.'],horn:['Passed without a horn','Give one short horn before you pass, so the other driver knows.']};
const ORD=['hit','red','ind','wet','speed','close','kerb','horn'];
function review(g,l4){const by={};for(const[k,z]of g.ev)(by[k]??=[]).push(z);const bad=ORD.filter(k=>by[k]);const e=(t,s)=>{const li=document.createElement('li'),b=document.createElement('b');b.textContent=t;li.append(b,document.createTextNode(s));return li};
const W0=$('wrong'),G0=$('good');W0.replaceChildren();G0.replaceChildren();if(l4){$('wrongh').textContent='The car drove itself';W0.append(e('Your turn. ','Choose No help or Level 2 and get a review of your own driving.'));$('goodh').hidden=true;return}
for(const k of bad.slice(0,5)){const z=[...new Set(by[k])],n=by[k].length,t=TIP[k][1];W0.append(e(`${TIP[k][0]}${n>1?` ${n} times`:''}, ${z.length>2?'in '+z.length+' areas':(z.includes('Durgam Cheruvu bridge')&&z.length===1?'on the ':'in ')+z.join(' and ')}. `.replace(/in Durgam Cheruvu bridge/,'on the Durgam Cheruvu bridge'),typeof t==='function'?t():t))}
$('wrongh').textContent=bad.length?'What went wrong, and how to improve':'Nothing went wrong';
if(!bad.length)W0.append(e('Clean drive. ',lv===2?'Next, try it with No help.':wx!=='rain'?'Next, try it with rain all the way.':'You handled the hardest setting.'));
if(!g.pass)W0.append(e('No vehicles passed. ','When a slow vehicle is ahead, use the right indicator, sound the horn and pass. Each clean pass gives 100 points.'));
const ok=[];if(g.stops)ok.push(['Signals. ',`You stopped at ${g.stops} red signal${g.stops>1?'s':''}.`]);if(g.clean)ok.push(['Overtaking. ',`${g.clean} pass${g.clean>1?'es':''} with both indicator and horn.`]);if(!by.speed)ok.push(['Speed. ','You stayed within the limit.']);if(!by.hit)ok.push(['Safe distance. ','You did not touch any vehicle.']);if(!by.kerb)ok.push(['Steering. ','You stayed clear of the kerb and the divider.']);for(const[a,b]of ok.slice(0,4))G0.append(e(a,b));$('goodh').hidden=!ok.length}
/* ---------- scores ---------- */
const KEY='idealworld-scores';const load=()=>{try{return JSON.parse(localStorage.getItem(KEY))||[]}catch(e){return mem}};let mem=[];const save=a=>{mem=a;try{localStorage.setItem(KEY,JSON.stringify(a))}catch(e){}};
const ch=(()=>{const p=new URLSearchParams(location.hash.slice(1)),s=parseInt(p.get('s'),10),n=(p.get('n')||'').replace(/[^\p{L}\p{N} ._-]/gu,'').slice(0,16).trim(),t=p.get('t');return s>=0&&s<9000?{s,n:n||'A friend',t:TY[t]?t:null}:null})();
let last=null;
const esc=t=>t.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function table(){const a=load().slice(),r=a.map(x=>({...x}));if(ch)r.push({n:ch.n,s:ch.s,t:ch.t,c:1});r.sort((x,y)=>y.s-x.s);$('board').innerHTML=r.slice(0,8).map((x,i)=>`<tr${last&&x.id===last.id?' class="you"':''}><td>${i+1}</td><td>${esc(x.n)}${x.c?' <span>challenge</span>':''}</td><td>${x.t?TY[x.t].n:''}</td><td>${x.s}</td></tr>`).join('')||'<tr><td colspan="4">No scores yet.</td></tr>'}
const rank=s=>s>=1100?'Excellent driver':s>=800?'Safe driver':s>=450?'Good start':'Learner';
function finish(){mode='end';$('hud').hidden=true;$('end').hidden=false;const g=G,l4=lv===4;$('endh').textContent=l4?'The car reached Ideal World by itself':'You reached Ideal World';$('ends').textContent=g.score;$('endr').textContent=l4?'Score of the Level 4 car. Can you beat it?':rank(g.score);
$('stat').innerHTML=[['Signals obeyed',g.stops],['Vehicles passed',g.pass],['Mistakes',g.bad],['Steering wheel turned',l4?'0°':Math.round(g.turn).toLocaleString('en-IN')+'°']].map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
review(g,l4);$('mine').hidden=l4;let nm='';try{nm=localStorage.getItem('idealworld-name')||''}catch(e){}$('nm').value=$('nm').value||nm;
if(!l4){last={id:Date.now(),n:$('nm').value.trim()||'You',s:g.score,t:ty,h:lv,turn:Math.round(g.turn)};const a=load();a.push(last);a.sort((x,y)=>y.s-x.s);save(a.slice(0,20))}else last=null;
$('vs').textContent=ch&&!l4?(g.score>ch.s?`You beat ${ch.n} by ${g.score-ch.s} points.`:g.score===ch.s?`You tied with ${ch.n}.`:`${ch.n} is ahead by ${ch.s-g.score} points. Try again.`):'';
const tn={};for(const x of load())if(x.turn&&x.h===(l4?2:lv))tn[x.t]=Math.min(tn[x.t]??1e9,x.turn);$('cmp').innerHTML=['cd','bd','sbw'].map(t=>`<tr><td>${TY[t].n}</td><td>${TY[t].car}</td><td>${tn[t]?tn[t].toLocaleString('en-IN')+'°':'Not driven yet'}</td></tr>`).join('');table();$('endh').focus()}
function rename(){const n=$('nm').value.trim().slice(0,16);if(!last)return;last.n=n||'You';const a=load(),q=a.find(x=>x.id===last.id);if(q)q.n=last.n;save(a);try{localStorage.setItem('idealworld-name',n)}catch(e){}table()}
const link=()=>`${location.origin}${location.pathname}#s=${last.s}&t=${last.t}&n=${encodeURIComponent(last.n==='You'?'':last.n)}`;
async function share(){rename();const text=`I scored ${last.s} driving to Ideal World with ${TY[last.t].n}. Can you beat me?`,url=link();try{if(navigator.share){await navigator.share({title:'Drive to Ideal World',text,url});return}}catch(e){if(e.name==='AbortError')return}try{await navigator.clipboard.writeText(text+' '+url);$('shared').textContent='Challenge link copied. Paste it in any chat.'}catch(e){$('shared').textContent=url}}
/* ---------- start ---------- */
function start(){audio();G=fresh();W=null;for(const q of sigs){q.armed=false;q.wait=0;q.t=0;setSig(q,'g')}sigs.forEach((q,i)=>q.red=i!==2);traffic();opp.forEach((o,i)=>o.s=60+i*42);me.setType(ty,lv===4);rig();$('notes').innerHTML='';$('menu').hidden=$('end').hidden=true;$('hud').hidden=false;mode='run';keys={};touch={go:false,brake:false,steer:null};$('pads').classList.toggle('auto',lv===4);$('pause').textContent='Pause';$('shared').textContent='';prev=undefined;draw(0,true);R.domElement.focus?.()}
function menu(){mode='menu';$('hud').hidden=$('end').hidden=true;$('menu').hidden=false;if(ch){$('chal').hidden=false;$('chal').textContent=`${ch.n} scored ${ch.s}${ch.t?' with '+TY[ch.t].n:''}. Beat it.`}}
function pick(){ty=document.querySelector('[name=gt]:checked').value;lv=+document.querySelector('[name=gl]:checked').value;wx=document.querySelector('[name=gw]:checked').value;const l4=lv===4;document.querySelectorAll('[name=gt]').forEach(e=>e.disabled=l4);$('l4n').hidden=!l4;if(l4)ty='sbw';if(ready)$('startb').textContent=l4?'Watch the car drive':'Start driving'}
function xray(o){xr=o;me.xray(o);me.inside.visible=o;$('xr').setAttribute('aria-pressed',o)}
function size(){const w=innerWidth,h=innerHeight;R.setSize(w,h);C.aspect=w/h;C.fov=w<h?62:55;C.updateProjectionMatrix()}
// measure this device once behind the menu and pick a quality it can hold
function tune(){try{R.compile(S,C);const gl=R.getContext(),px=new Uint8Array(4),go=()=>{const t=performance.now();for(let i=0;i<3;i++){draw(.016);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px)}return(performance.now()-t)/3};go();for(let i=0;i<5&&go()>15.5;i++){if(pr>1.05)R.setPixelRatio(pr=1);else if(shd){shd=false;shadows(false)}else if(pr>.7)R.setPixelRatio(pr*=.84)}}catch(e){}}
function init(){try{R=new T.WebGLRenderer({antialias:devicePixelRatio<2,powerPreference:'high-performance'})}catch(e){$('nogl').hidden=false;$('startb').textContent='Not available';return false}
R.toneMapping=T.ACESFilmicToneMapping;R.toneMappingExposure=1.02;R.setPixelRatio(pr=Math.min(devicePixelRatio,1.5));$('stage').append(R.domElement);S=new T.Scene();S.environment=studio(R);S.environmentIntensity=.7;R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;C=new T.PerspectiveCamera(55,1,.2,900);
buildWorld(S,studio(R,true));me=makeCar({inside:true,name:'Adarsh Ideal',step:.035});me.inside.visible=false;S.add(me.g);
{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');for(const o of[-22,22]){const q=x.createRadialGradient(64+o,118,4,64+o*1.3,70,62);q.addColorStop(0,'rgba(255,240,205,.95)');q.addColorStop(1,'rgba(255,240,205,0)');x.fillStyle=q;x.fillRect(0,0,128,128)}const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;beam=new T.Mesh(new T.PlaneGeometry(8,17),new T.MeshBasicMaterial({map:t,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending}));beam.rotation.x=-Math.PI/2;beam.position.set(0,.03,-10.4);me.g.add(beam)}
oncoming();size();addEventListener('resize',size);G=fresh();traffic();applyWeather(weatherAt(0,'clear'));beam.visible=false;draw(0,true);tune();
const loop=n=>{const raw=(n-(prev??n))/1000,dt=Math.min(raw,.1);prev=n;if(mode==='run'){if(raw>0&&raw<.25){slow=slow*.95+raw*.05;if(slow>.0215&&n-prT>1200){prT=n;slow=.0167;if(pr>1.05)R.setPixelRatio(pr*=.8);else if(shd){shd=false;shadows(false)}else if(pr>.65)R.setPixelRatio(pr*=.82)}}const k=Math.max(2,Math.ceil(dt/.017));for(let i=0;i<k&&mode==='run';i++)step(dt/k);draw(dt);if(mode==='run')hud(dt)}requestAnimationFrame(loop)};requestAnimationFrame(loop);window.__g={wet:()=>wet,get G(){return G},R,S,C,apply:()=>{W=null},get mode(){return mode},step,draw,hud,sigs,keys:()=>keys,set(k,v){keys[k]=v},horn,indicate,phi,kap,lead2:()=>{const l=lead(G.d);return l?{gap:gap(l),v:l.v}:null},clear2:(g,d)=>!npc.some(n=>Math.abs(n.d-d)<1.9&&n.s-g.s>-11&&n.s-g.s<26)}}
addEventListener('keydown',e=>{if(mode!=='run'||e.target.tagName==='INPUT')return;if(/^Arrow|Space/.test(e.code))e.preventDefault();if(e.repeat)return;keys[e.code]=true;if(e.code==='KeyH')horn();if(e.code==='KeyQ')indicate(-1);if(e.code==='KeyE')indicate(1);if(e.code==='KeyX')xray(!xr);if(e.code==='KeyP')$('pause').click()});addEventListener('keyup',e=>keys[e.code]=false);addEventListener('blur',()=>{keys={}});
const hold=(id,k)=>{const b=$(id);b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);touch[k]=true;b.classList.add('on')});for(const v of['pointerup','pointercancel','lostpointercapture'])b.addEventListener(v,()=>{touch[k]=false;b.classList.remove('on')})};hold('go','go');hold('stopb','brake');
let gx=null;$('rig').addEventListener('pointerdown',e=>{if(lv===4||mode!=='run')return;e.preventDefault();gx=e.clientX;touch.steer=0;$('rig').setPointerCapture(e.pointerId)});$('rig').addEventListener('pointermove',e=>{if(gx!==null)touch.steer=clamp((e.clientX-gx)/75,-1,1)});for(const v of['pointerup','pointercancel'])$('rig').addEventListener(v,()=>{gx=null;touch.steer=null});
$('horn').addEventListener('click',horn);$('il').addEventListener('click',()=>indicate(-1));$('ir').addEventListener('click',()=>indicate(1));$('xr').addEventListener('click',()=>xray(!xr));$('mute').addEventListener('click',()=>{muted=!muted;$('mute').textContent=muted?'Sound on':'Sound off'});$('pause').addEventListener('click',()=>{mode=mode==='run'?'pause':'run';prev=undefined;$('pause').textContent=mode==='run'?'Pause':'Continue'});$('quit').addEventListener('click',menu);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='run')$('pause').click()});
$('startb').addEventListener('click',()=>{pick();start()});$('again').addEventListener('click',start);$('other').addEventListener('click',menu);$('share').addEventListener('click',share);$('nm').addEventListener('input',rename);document.querySelectorAll('[name=gt],[name=gl],[name=gw]').forEach(e=>e.addEventListener('change',pick));
document.querySelector('[name=gt][value=cd]').checked=true;document.querySelector('[name=gl][value="2"]').checked=true;document.querySelector('[name=gw][value=mix]').checked=true;pick();
(document.fonts?.load?document.fonts.load('700 80px BarlowC').catch(()=>{}):Promise.resolve()).then(()=>new Promise(r=>setTimeout(r,60))).then(()=>{if(init()!==false){ready=true;$('startb').disabled=false;pick()}menu()});
