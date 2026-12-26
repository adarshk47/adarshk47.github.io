(()=>{const $=i=>document.getElementById(i),calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
// r = largest tyre angle in degrees, gh and gt = how much the drawing enlarges the steering wheel and the tyres
const F={2:[{n:'City turns',L:95,A:32,k:20,r:11,gh:1,gt:1.7},{n:'Lane centring',L:150,A:26,k:90,r:.9,gh:5,gt:18,lead:110},{n:'Assisted lane change',L:150,A:0,k:90,r:.8,gh:5.5,gt:20,lc:1}],
3:[{n:'Traffic jam pilot',L:150,A:20,k:40,r:1.4,gh:3.6,gt:12,lead:205},{n:'Highway pilot',L:210,A:26,k:90,r:.7,gh:6,gt:22,lead:80}],
4:[{n:'Robotaxi ride',L:120,A:0,k:35,r:3.2,gh:1,gt:5.5,lc:1},{n:'Low-speed shuttle',L:95,A:30,k:20,r:9,gh:1,gt:2}]};
// degrees of steering wheel for one degree of tyre: fixed with a shaft, 5 to 15 with Steer-by-Wire
const RT=()=>ty==='cd'?17:ty==='bd'?15.5:5+10*Math.min(1,f.k/90);
const T={sbw:['Steer-by-Wire'],cd:['Column Drive'],bd:['Belt Drive']};
let ty='sbw',lv=2,fi=0,f,t=0,s=0,ph=0,v=1,act=0,mode='auto',fault=false,run=!calm,next=0,q=[],lines=[],left=0,prev,seen=false;
const box=$('log');
const log=(src,m,c='')=>{const a=t.toFixed(1)+' s';lines.push(`${a}\t${src}\t${m}`);if(lines.length>400)lines.shift();const d=document.createElement('div');d.className=c;d.innerHTML='<i></i><b></b><span></span>';d.children[0].textContent=a;d.children[1].textContent=src;d.children[2].textContent=m;const stick=box.scrollHeight-box.scrollTop-box.clientHeight<40;box.append(d);if(box.children.length>200)box.firstChild.remove();if(stick)box.scrollTop=box.scrollHeight};
const who=(m,w)=>{$('who').textContent=m;$('who').className=w?'w':''};
const later=(d,fn)=>q.push([t+d,fn]);
const WHO={2:'Level 2: the car helps. The driver watches the road and stays responsible.',3:'Level 3: the car drives. The driver must take over when asked.',4:'Level 4: the car drives itself inside its area. No driver is needed.'};
const joined=()=>ty!=='sbw';
function reset(){f=F[lv][fi];t=s=ph=act=next=0;v=1;mode='auto';fault=false;q=[];lines=[];box.textContent='';
$('spec').dataset.ty=ty;['cd','bd','sbw'].forEach(k=>$('k-'+k).className=k===ty?'on':'');$('shaft').style.display=$('pin').style.display=joined()?'':'none';$('g-sbw').style.display=ty==='sbw'?'':'none';$('g-cd').style.display=ty==='cd'?'':'none';$('g-bd').style.display=ty==='cd'?'none':'';
const l4=lv===4;if(l4)for(const k of['shaft','pin','g-sbw','g-cd'])$(k).style.display='none';if(l4)$('g-bd').style.display='';$('hw').style.display=l4?'none':'';$('nowheel').style.display=l4?'':'none';document.querySelectorAll('.hwire').forEach(e=>e.style.display=l4?'none':'');document.querySelectorAll('[name=ty]').forEach(e=>{e.disabled=l4;e.checked=e.value===ty});
$('fail').textContent='Fail ECU lane A';lane();who(WHO[lv]);
log('System',`${T[ty][0]} selected`);log('ECU','Lanes A and B passed the self-check');log('Sensors','Lane lines found'+(f.lead||f.lc?', vehicle ahead detected':''));log('ADAS',`Level ${lv} on: ${f.n}`);
if(lv===4)log('Steering','No steering wheel, shaft or column in this car');else if(ty==='sbw')log('Steering',lv===2?'Feedback motor gives road feel to the driver':'Steering wheel stays still while the car steers');else log('Steering','Steering wheel turns with the rack');
if(lv!==4)log('Steering',ty==='sbw'?`Ratio ${RT().toFixed(1)} to 1 at ${f.k} km/h`:`Ratio ${RT()} to 1, fixed by the shaft`);
next=1.6;draw(0)}
function lane(){$('la').firstChild.setAttribute('fill',fault?'#B3261E':'#1B6B4C');$('lb').firstChild.setAttribute('fill',fault?'#1B6B4C':'#33404A')}
function feats(){$('ft').innerHTML=F[lv].map((x,i)=>`<label><input type="radio" name="fe" value="${i}"${i===fi?' checked':''}><span>${x.n}</span></label>`).join('')}
function fail(){if(fault){reset();return}fault=true;lane();$('fail').textContent='Repair and restart';play(true);
log('ECU','Lane A stopped answering','e');log('ECU','Lane B has taken over. Steering still works','w');
if(lv===2)later(.8,()=>{mode='driver';log('ADAS',f.n+' is off','w');log('Driver','Steering by hand, '+(joined()?'through the shaft':'by wire through lane B'));who('The feature is off. The driver steers now.',1)});
if(lv===3){mode='ask';left=10;log('ADAS','Take over now: 10 s left','w');later(3,()=>log('ADAS','Take over now: 7 s left','w'));later(6,()=>{mode='driver';left=0;log('Driver','Hands on the wheel, driver has taken over');log('ADAS',f.n+' is off','w');who('The driver took over in time. The feature is off.',1)})}
if(lv===4){mode='stop';log('ADAS','No driver needed. Starting a safe stop','w');who('The car is slowing down to a safe stop by itself.',1)}}
// lane change profile: quintic, x and its second derivative
const qx=p=>p*p*p*(10-15*p+6*p*p),qa=p=>(60*p-180*p*p+120*p*p*p)/5.7735;
// India drives on the left, so the car passes on the right
const mv=p=>p<4?[-35,0]:p<7?[-35+70*qx((p-4)/3),qa((p-4)/3)]:p<10?[35,0]:p<13?[35-70*qx((p-10)/3),-qa((p-10)/3)]:[-35,0];
const cx=Y=>f.A*Math.sin(Y/f.L);
function step(dt){t+=dt;const mid=f.lc&&((ph>4&&ph<7)||(ph>10&&ph<13));
if(mode==='stop'&&!mid){v=Math.max(0,v-dt*.24);if(v===0){mode='done';log('ADAS','Car stopped. Hazard lights on, help requested','w');who('The car has stopped safely with its hazard lights on.',1)}}
s+=dt*v*(60+f.k*1.5);const old=ph;ph=(ph+dt*v)%14;
if(f.lc&&mode!=='driver'){if(old<4&&ph>=4)log('ADAS','Slow vehicle ahead, indicator on, passing on the right');if(old<10&&ph>=10)log('ADAS','Lane is clear, moving back to the left')}
if(mode==='ask'){left=Math.max(0,left-dt);who(`Take over request: ${Math.ceil(left)} s left for the driver.`,1)}
const tgt=v?((f.A?-Math.sin(s/f.L):0)+(f.lc?mv(ph)[1]:0)):act;act+=(tgt-act)*Math.min(1,dt*9);
q=q.filter(e=>{if(t>=e[0]){e[1]();return false}return true});
if(t>=next&&mode!=='done'){next=t+1.8;const b=act*f.r;log(mode==='driver'?'Driver':'ADAS',lv===4?`Tyres ${deg(b)}, rack ${(Math.abs(b)*1.9).toFixed(1)} mm`:`Steering ${still()?'still':deg(b*RT())}, tyres ${deg(b)}, rack ${(Math.abs(b)*1.9).toFixed(1)} mm`)}}
const deg=a=>Math.abs(a)<.05?'0.0°':Math.abs(a).toFixed(1)+'° '+(a<0?'left':'right');
const still=()=>ty==='sbw'&&lv>2&&mode!=='driver';
function draw(){const a=act*f.r*f.gt,h=act*f.r*RT()*f.gh,r=a*Math.PI/180,c=Math.cos(r),n=Math.sin(r),L=[110+24*c-40*n,150+24*n+40*c],R=[790-24*c-40*n,150-24*n+40*c],dx=-40*n;
$('wl').setAttribute('transform',`rotate(${a} 110 150)`);$('wr').setAttribute('transform',`rotate(${a} 790 150)`);
$('rack').setAttribute('d',`M${196+dx} 190H${704+dx}`);$('teeth').setAttribute('stroke-dashoffset',-dx);$('tl').setAttribute('d',`M${196+dx} 190L${L}`);$('tr').setAttribute('d',`M${704+dx} 190L${R}`);
$('hw').setAttribute('transform',`rotate(${still()?0:h} 260 372)`);$('gear').setAttribute('transform',`rotate(${h} 260 258)`);$('belt').setAttribute('stroke-dashoffset',-dx*3);$('shaftM').setAttribute('stroke-dashoffset',h*.25);
let e='',e2='',m='';for(let y=-20;y<=470;y+=14){const x=150+cx(s+330-y);e+=`${e?'L':'M'}${x-74} ${y}`;e2+=`${e2?'L':'M'}${x+74} ${y}`;m+=`${m?'L':'M'}${x} ${y}`}
$('rd').innerHTML=`<path d="${m}" stroke="#36424C" stroke-width="156" fill="none"/><path d="${e}${e2}" stroke="#fff" stroke-width="4" fill="none"/><path d="${m}" stroke="#fff" stroke-width="4" stroke-dasharray="26 24" stroke-dashoffset="${-(s%50)}" fill="none"/>`;
const off=f.lc?mv(ph)[0]:-35,o2=f.lc?mv(ph+.05)[0]:-35,sl=Math.cos(s/f.L)*f.A/f.L+(o2-off)/(.05*(60+f.k*1.5));
$('ego').setAttribute('transform',`translate(${150+cx(s)+off} 330) rotate(${Math.atan(sl)*57.3})`);
const y=f.lc?-80+ph*45.7:f.lead,Y=s+330-y;$('lead').style.display=y===undefined?'none':'';if(y!==undefined)$('lead').setAttribute('transform',`translate(${150+cx(Y)-35} ${y}) rotate(${Math.atan(Math.cos(Y/f.L)*f.A/f.L)*57.3})`);
$('hz').style.display=(mode==='stop'||mode==='done')&&t%1<.55?'':'none';
$('v1').textContent=Math.round(f.k*v)+' km/h';const st=lv===4?'None':still()?'Still':deg(act*f.r*RT());$('v2').textContent=st;$('v4').textContent=deg(act*f.r);$('v3').textContent=(Math.abs(act*f.r)*1.9).toFixed(1)+' mm'}
function play(on){run=on;$('pause').textContent=run?'Pause':'Run'}
document.querySelectorAll('[name=ty]').forEach(e=>e.addEventListener('change',()=>{ty=e.value;reset();play(true)}));
document.querySelectorAll('[name=lv]').forEach(e=>e.addEventListener('change',()=>{lv=+e.value;fi=0;if(lv===4)ty='sbw';feats();reset();play(true)}));
$('ft').addEventListener('change',e=>{fi=+e.target.value;reset();play(true)});
$('fail').addEventListener('click',fail);$('pause').addEventListener('click',()=>play(!run));
$('save').addEventListener('click',()=>{const u=URL.createObjectURL(new Blob([`Simulated steering log\n${T[ty][0]}, Level ${lv}, ${f.n}\n\n${lines.join('\n')}\n`],{type:'text/plain'})),a=document.createElement('a');a.href=u;a.download='steering-log.txt';a.click();setTimeout(()=>URL.revokeObjectURL(u),1e3)});
document.querySelector('[name=ty][value=sbw]').checked=true;document.querySelector('[name=lv][value="2"]').checked=true;
feats();reset();play(run);
new IntersectionObserver(e=>seen=e[0].isIntersecting).observe($('rig'));
const loop=n=>{const dt=Math.min((n-(prev??n))/1000,.05);prev=n;if(run&&seen){step(dt);draw()}requestAnimationFrame(loop)};requestAnimationFrame(loop);
})();
