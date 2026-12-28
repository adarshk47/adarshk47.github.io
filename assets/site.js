(()=>{const $=i=>document.getElementById(i),calm=matchMedia('(prefers-reduced-motion: reduce)');
// motor windings
let c='';for(let i=0;i<6;i++){const a=i*60*Math.PI/180,x=86+55*Math.sin(a),y=116-55*Math.cos(a);c+=`<circle cx="${x}" cy="${y}" r="13" fill="#2A6A99" stroke="#0A3357" stroke-width="2"/><text x="${x}" y="${y+5}" text-anchor="middle">${'ABC'[i%3]}</text>`}
$('coils').innerHTML=c;const dots=[...$('coils').querySelectorAll('circle')],col=['#C2540A','#7F8D98','#1B8F60'];
// six-step commutation: each phase +,0,-,-,0,+ shifted by 120 degrees
const six=a=>{a=((a%360)+360)%360;return a<120?1:a<180?0:a<300?-1:0},phase=(k,a)=>six(a-k*120);
const ps=[...$('ph').children];let ang=0;
const motor=()=>{$('rotor').setAttribute('transform',`rotate(${ang} 86 116)`);
dots.forEach((d,i)=>d.setAttribute('fill',phase(i%3,ang)?col[i%3]:'#2A6A99'));
ps.forEach((p,k)=>{let d='',last;const y0=48+k*70;for(let x=0;x<=138;x+=2){const v=phase(k,ang-(138-x)*4),y=y0-v*22;d+=(x?'L':'M')+(196+x)+' '+(last??y)+'L'+(196+x)+' '+y;last=y}p.setAttribute('d',d)})};
// drive control: second-order speed response
const N=154;let tr=Array(N).fill(.6),sp=Array(N).fill(.6),v=.6,dv=0,acc=0;
const drive=()=>{const l=a=>a.map((q,i)=>(i?'L':'M')+(20+i*2)+' '+(212-q*106).toFixed(1)).join('');$('tg').setAttribute('d',l(tr));$('ac').setAttribute('d',l(sp))};
const stepDrive=()=>{const t=$('tq').value/100;for(let i=0;i<4;i++){dv+=((t-v)*34-dv*6.2)*.0125;v+=dv*.0125}tr.push(t);tr.shift();sp.push(Math.max(0,Math.min(1.06,v)));sp.shift()};
// converter
let clk=0;const conv=()=>{const D=$('du').value/100,W=113.3,Y=58;let d='',o='';for(let i=0;i<6;i++){const x=i*W/2,u=i%2?Y+26:Y-26,e=x+W/2*D;d+=`${i?'L':'M'}${x} ${Y}L${x} ${u}L${e} ${u}L${e} ${Y}L${x+W/2} ${Y}`;const y=166-46*D;o+=`${i?'L':'M'}${x} ${y+2}L${e} ${y-2}L${x+W/2} ${y+2}`}$('pw').setAttribute('d',d);$('vo').setAttribute('d',o);
const p=(clk*.55)%1,h=p<.5?0:1,on=(p%.5)*2<D;$('cur').setAttribute('transform',`translate(${((clk*.55)%3)*W} 0)`);$('pa').style.display=on&&!h?'':'none';$('pb').style.display=on&&h?'':'none';[[1,0],[4,0],[2,1],[3,1]].forEach(([q,k])=>$('q'+q).firstChild.setAttribute('fill',on&&k===h?'#C24C00':'#0A3357'));const f=50*D;$('bat').setAttribute('height',f);$('bat').setAttribute('y',177-f)};
const txt=(i,o)=>{$(o).textContent=$(i).value+'%'};
[['tq','tqo'],['ms','mso'],['du','duo']].forEach(([i,o])=>$(i).addEventListener('input',()=>{txt(i,o);if(calm.matches){const t=$('tq').value/100;tr.fill(t);v=0;dv=0;sp=sp.map(()=>{const q=v;for(let k=0;k<4;k++){dv+=((t-v)*34-dv*6.2)*.0125;v+=dv*.0125}return q});if(i==='ms')ang+=30}drive();motor();conv()}));
drive();motor();conv();
let seen=false;new IntersectionObserver(e=>seen=e[0].isIntersecting).observe($('powertrain'));
let prev,t0;const loop=n=>{const dt=Math.min((n-(prev??n))/1000,.05);prev=n;t0??=n;
if(!calm.matches){ang+=dt*$('ms').value*5.4;clk+=dt*.7;if(seen||scrollY<900){motor()}if(seen){acc+=dt;while(acc>.03){stepDrive();acc-=.03}drive();conv()}}
requestAnimationFrame(loop)};requestAnimationFrame(loop);
})();
// the hero drives like a car: it arrives fast and slows down, brakes to a stop, and pulls away again
const ride=(()=>{const sc=document.getElementById('scene'),car=sc.querySelector('.car'),calm=matchMedia('(prefers-reduced-motion: reduce)').matches;let v=1,to=1,raf=0,prev;
const set=()=>{for(const a of sc.getAnimations({subtree:true}))if(a.effect?.getTiming().iterations===Infinity)a.playbackRate=v},tick=n=>{const dt=Math.min((n-(prev??n))/1000,.05);prev=n;const d=to-v,a=Math.sign(d)*Math.min(Math.abs(d)/Math.max(dt,.001),v>1.05?3.2:.95);v+=a*dt;if(Math.abs(to-v)<.02)v=to;set();car.style.setProperty('--pitch',(v===to?0:v>1.05?.5:a>0?-.8:.9)+'deg');if(v!==to)raf=requestAnimationFrame(tick);else{raf=0;prev=undefined;if(!v)sc.classList.add('off')}};
const go=t=>{to=t;if(t)sc.classList.remove('off');if(!raf){prev=undefined;raf=requestAnimationFrame(tick)}};car.querySelector('.bob').style.transition='rotate .35s cubic-bezier(.3,1.5,.5,1)';
if(!calm){v=5;go(1)}return{stop(){go(0)},start(){go(1)},get on(){return to>0}}})();
document.getElementById('stop').addEventListener('click',e=>{ride.on?ride.stop():ride.start();e.target.textContent=ride.on?'Stop the car':'Drive'});
// parallax: layers move by their distance, with the scroll and with the pointer
(()=>{if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;const h=document.getElementById('top');let x=0,tx=0,raf=0;const sc=()=>{const y=scrollY/h.offsetHeight;if(y<=1.1)h.style.setProperty('--hy',Math.min(1,Math.max(0,y)).toFixed(4))};addEventListener('scroll',sc,{passive:true});sc();
const f=()=>{x+=(tx-x)*.07;h.style.setProperty('--mx',x.toFixed(3));raf=Math.abs(tx-x)>.002?requestAnimationFrame(f):0};if(matchMedia('(pointer:fine)').matches)h.addEventListener('pointermove',e=>{tx=e.clientX/innerWidth*2-1;if(!raf)raf=requestAnimationFrame(f)})})();

// the small car under the header, the colour of the day, and the parts that wait until they are seen
(()=>{const E=document.documentElement,D=[[0,[230,244,252]],[.3,[240,249,255]],[.55,[255,242,212]],[.76,[255,232,214]],[1,[243,218,232]]],calm=matchMedia('(prefers-reduced-motion: reduce)').matches;let q=false;
const go=()=>{q=false;const p=Math.min(1,Math.max(0,scrollY/Math.max(1,E.scrollHeight-innerHeight)));E.style.setProperty('--p',p.toFixed(4));let i=0;while(i<D.length-2&&p>D[i+1][0])i++;const[a,x]=D[i],[b,y]=D[i+1],k=(p-a)/(b-a);document.body.style.setProperty('--day',`rgb(${x.map((v,j)=>Math.round(v+(y[j]-v)*k))})`)};
addEventListener('scroll',()=>{if(!q){q=true;requestAnimationFrame(go)}},{passive:true});addEventListener('resize',go);go();
const n=document.getElementById('night');n.append(document.querySelector('#scene .car').cloneNode(true));
const see=(id,f,o)=>new IntersectionObserver(e=>f(e[e.length-1].isIntersecting),o).observe(document.getElementById(id));
see('gantry',v=>v&&!calm&&document.getElementById('gantry').classList.add('go-in'),{threshold:.2});see('lanes',v=>document.getElementById('lanes').classList.toggle('seen',v));
let off=false;see('night',v=>n.classList.toggle('off',!v));see('scene',v=>{if(!v){off=!document.getElementById('scene').classList.contains('off');if(off)document.getElementById('scene').classList.add('off')}else if(off){off=false;document.getElementById('scene').classList.remove('off')}})})();
