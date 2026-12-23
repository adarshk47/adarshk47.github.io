(()=>{const $=i=>document.getElementById(i),calm=matchMedia('(prefers-reduced-motion: reduce)');
// steer
const st=$('steer');let used=false;
const steer=v=>{const w=v/5;$('sw').setAttribute('transform',`rotate(${v} 590 300)`);$('fl').setAttribute('transform',`rotate(${w} 650 105)`);$('fr').setAttribute('transform',`rotate(${w} 650 355)`);const n=Math.round(v),s=n?Math.abs(n)+'° '+(n<0?'left':'right'):'0°';$('so').textContent=s;st.setAttribute('aria-valuetext',s)};
st.addEventListener('input',()=>{used=true;steer(+st.value)});
// motor windings
let c='';for(let i=0;i<6;i++){const a=i*60*Math.PI/180,x=86+55*Math.sin(a),y=116-55*Math.cos(a);c+=`<circle cx="${x}" cy="${y}" r="13" fill="#33404A" stroke="#14191E" stroke-width="2"/><text x="${x}" y="${y+5}" text-anchor="middle">${'ABC'[i%3]}</text>`}
$('coils').innerHTML=c;const dots=[...$('coils').querySelectorAll('circle')],col=['#C2540A','#7F8D98','#1B8F60'];
// six-step commutation: each phase +,0,-,-,0,+ shifted by 120 degrees
const six=a=>{a=((a%360)+360)%360;return a<120?1:a<180?0:a<300?-1:0},phase=(k,a)=>six(a-k*120);
const ps=[...$('ph').children];let ang=0;
const motor=()=>{$('rotor').setAttribute('transform',`rotate(${ang} 86 116)`);$('rot').setAttribute('transform',`rotate(${ang} 225 230)`);
dots.forEach((d,i)=>d.setAttribute('fill',phase(i%3,ang)?col[i%3]:'#33404A'));
ps.forEach((p,k)=>{let d='',last;const y0=48+k*70;for(let x=0;x<=138;x+=2){const v=phase(k,ang-(138-x)*4),y=y0-v*22;d+=(x?'L':'M')+(196+x)+' '+(last??y)+'L'+(196+x)+' '+y;last=y}p.setAttribute('d',d)})};
// drive control: second-order speed response
const N=154;let tr=Array(N).fill(.6),sp=Array(N).fill(.6),v=.6,dv=0,acc=0;
const drive=()=>{const l=a=>a.map((q,i)=>(i?'L':'M')+(20+i*2)+' '+(212-q*106).toFixed(1)).join('');$('tg').setAttribute('d',l(tr));$('ac').setAttribute('d',l(sp))};
const stepDrive=()=>{const t=$('tq').value/100;for(let i=0;i<4;i++){dv+=((t-v)*34-dv*6.2)*.0125;v+=dv*.0125}tr.push(t);tr.shift();sp.push(Math.max(0,Math.min(1.06,v)));sp.shift()};
// converter
let clk=0;const conv=()=>{const D=$('du').value/100;let d='';for(let i=0;i<5;i++){const x=20+i*61;d+=`${i?'L':'M'}${x} 212L${x} 156L${x+61*D} 156L${x+61*D} 212L${x+61} 212`}$('pw').setAttribute('d',d);const y=212-56*D;let o='';for(let i=0;i<5;i++){const x=20+i*61;o+=`${i?'L':'M'}${x} ${y+3}L${x+61*D} ${y-3}L${x+61} ${y+3}`}$('vo').setAttribute('d',o);const h=42*D;$('bat').setAttribute('height',h);$('bat').setAttribute('y',100-h);$('swt').setAttribute('d',clk%1<D?'M84 30L122 30':'M84 30L118 17')};
const txt=(i,o)=>{$(o).textContent=$(i).value+'%'};
[['tq','tqo'],['ms','mso'],['du','duo']].forEach(([i,o])=>$(i).addEventListener('input',()=>{txt(i,o);if(calm.matches){const t=$('tq').value/100;tr.fill(t);v=0;dv=0;sp=sp.map(()=>{const q=v;for(let k=0;k<4;k++){dv+=((t-v)*34-dv*6.2)*.0125;v+=dv*.0125}return q});if(i==='ms')ang+=30}drive();motor();conv()}));
steer(0);drive();motor();conv();
let seen=false;new IntersectionObserver(e=>seen=e[0].isIntersecting).observe($('powertrain'));
let prev,t0;const loop=n=>{const dt=Math.min((n-(prev??n))/1000,.05);prev=n;t0??=n;
if(!calm.matches){if(!used&&n-t0<4200&&n-t0>700){const p=(n-t0-700)/3500,q=Math.sin(p*Math.PI*2)*80*(1-p*.3);steer(q);st.value=q}
ang+=dt*$('ms').value*5.4;clk+=dt*.7;if(seen||scrollY<900){motor()}if(seen){acc+=dt;while(acc>.03){stepDrive();acc-=.03}drive();conv()}}
requestAnimationFrame(loop)};requestAnimationFrame(loop);
})();
document.getElementById('stop').addEventListener('click',e=>{const o=document.getElementById('scene').classList.toggle('off');e.target.textContent=o?'Drive':'Stop the car'});
