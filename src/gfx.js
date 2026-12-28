// Graphics: textures, photo lighting, wet-road reflection, volumetric fog, bloom, colour grading and particles.
import{T}from'./car.js';
import{SunLight}from'three/addons/lights/SunLight.js';
/* ---------- soft shadows: nine rotated taps in place of five, for the cascaded sun ---------- */
{const k='shadowmap_pars_fragment',c=T.ShaderChunk[k],a=c.indexOf('shadow = (\n'),b=c.indexOf(') * 0.2;',a)+8;if(a>0&&b>a)T.ShaderChunk[k]=c.slice(0,a)+`
#if NUM_SUN_LIGHT_SHADOWS > 0
shadow=0.;for(int i=0;i<9;i++)shadow+=texture(shadowMap,vec3(shadowCoord.xy+vogelDiskSample(i,9,phi)*radius,shadowCoord.z));shadow/=9.;
#else
`+c.slice(a,b)+'\n#endif\n'+c.slice(b)}
/* ---------- textures ---------- */
export const X={};
const SR=['road-c','path-c','ground-c','glass-c','glass-e','flat-c','flat-e','leaf','frond'],LI=['road-n','road-r','path-n','ground-n','glass-n','glass-m','flat-n','flat-r','water-n','flake-n','noise','env-clear','env-cloudy','env-eve'];
export const loadTex=on=>{const L=new T.TextureLoader(),N=SR.length+LI.length;let k=0;const got=ok=>{on?.(++k/N);ok()};return Promise.all([...SR,...LI].map(n=>new Promise(ok=>L.load(new URL(`tex/${n}.webp`,import.meta.url).href,t=>{if(SR.includes(n))t.colorSpace=T.SRGBColorSpace;if(n.startsWith('env')){t.generateMipmaps=false;t.minFilter=T.LinearFilter;t.wrapS=T.RepeatWrapping}else{t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=n==='noise'?2:8}X[n]=t;got(ok)},undefined,()=>got(ok)))))};
export const texOk=()=>[...SR,...LI].every(n=>X[n]);
/* ---------- values shared by every shader ---------- */
export const U={wet:{value:0},rain:{value:0},time:{value:0},noise:{value:null},water:{value:null},refl:{value:null},reflK:{value:0},res:{value:new T.Vector2(1,1)}};
const NOI=`float h1(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
vec2 rip(vec2 p,float t){vec2 i=floor(p),f=fract(p)-.5;float h=h1(i),a=fract(t+h);vec2 d=f-(vec2(h1(i+3.1),h1(i+7.7))-.5)*.5;float l=length(d),e=l-a*.42;return d/max(l,.01)*sin(e*60.)*smoothstep(.075,0.,abs(e))*(1.-a);}`;
const world=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW;varying vec2 vR;').replace('#include <project_vertex>',`#include <project_vertex>
{vec4 q=vec4(transformed,1.);
#ifdef USE_INSTANCING
q=instanceMatrix*q;
#endif
vW=(modelMatrix*q).xyz;vR=uv;}`)};
// flat ground of any kind: textures laid out in world space, so tiles never stretch
export function flatM(k,{scale,rough=1,road=false,bump=1,wetR=.4,tone=0xffffff}){const m=new T.MeshStandardMaterial({color:tone,side:2,roughness:1,metalness:0});
m.onBeforeCompile=s=>{Object.assign(s.uniforms,{tA:{value:X[k+'-c']},tN:{value:X[k+'-n']},tR:{value:X['road-r']},uWet:U.wet,uRain:U.rain,uTime:U.time,uNoise:U.noise,uRefl:U.refl,uReflK:U.reflK,uRes:U.res});world(s);
s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vW;varying vec2 vR;uniform sampler2D tA,tN,tR,uNoise,uRefl;uniform float uWet,uRain,uTime,uReflK;uniform vec2 uRes;float pud,wR;vec3 nW;${NOI}`)
.replace('#include <map_fragment>',`vec2 q=vW.xz*${scale.toFixed(3)};float big=texture2D(uNoise,vW.xz*.0137).r,mid=texture2D(uNoise,vW.xz*.061).b;
vec3 al=texture2D(tA,q).rgb;${road?'':'al=mix(al,texture2D(tA,q.yx*.37+.31).rgb,smoothstep(.35,.65,mid)*.55);'}al*=.74+.34*big+.18*mid;
vec3 tn=texture2D(tN,q).xyz*2.-1.;wR=${road?'texture2D(tR,q).g':rough.toFixed(2)};
float dd=vR.x*10.-8.4;pud=0.;
${road?`if(abs(dd)<8.45){float w=min(abs(abs(dd)-1.75),min(abs(abs(dd)-3.4),min(abs(abs(dd)-5.25),abs(abs(dd)-6.9))));al*=1.-.13*smoothstep(.55,.05,w);wR-=.1*smoothstep(.5,.05,w);}
pud=smoothstep(.66-.27*uWet,.74-.24*uWet,texture2D(uNoise,vW.xz*.031+.2).r*.62+mid*.38+.1*smoothstep(5.6,8.2,abs(dd))+.05*smoothstep(1.4,.5,abs(dd)))*smoothstep(.15,.6,uWet);`:''}
float wt=uWet*(.75+.5*big);al*=mix(1.,${road?'.52':'.66'},clamp(wt,0.,1.));al*=1.-.3*pud;wR=mix(wR,${wetR.toFixed(2)},clamp(wt,0.,1.));wR=mix(wR,.045,pud);
diffuseColor.rgb*=al;`)
.replace('#include <roughnessmap_fragment>','float roughnessFactor=wR;')
.replace('#include <normal_fragment_maps>',`float fl=${bump.toFixed(2)}*(1.-pud*.96)*(1.-.45*uWet)*smoothstep(90.,12.,length(vViewPosition));nW=normalize(vec3(tn.x*fl,max(tn.z,.2),-tn.y*fl));
${road?'if(uRain>.02&&length(vViewPosition)<34.){vec2 r=rip(vW.xz*2.3,uTime*1.5)+rip(vW.xz*3.1+9.3,uTime*1.9+.4);nW=normalize(nW+vec3(r.x,0.,r.y)*uRain*(.05+.15*pud));}':''}
normal=normalize((viewMatrix*vec4(nW,0.)).xyz);`)
.replace('#include <opaque_fragment>',`${road?`if(uReflK>.01){float ds=length(vViewPosition),nv=clamp(dot(normalize(vViewPosition),normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz)),0.,1.);
float fr=.05+.95*pow(1.-nv,4.2);vec2 sc=gl_FragCoord.xy/uRes;sc.y=1.-sc.y;sc+=nW.xz*vec2(.16,.3)/(1.+ds*.035);float bl=1.-pud;vec3 rf=vec3(0.);
for(int i=0;i<5;i++){float o=(float(i)-2.)*bl*.021;rf+=textureLod(uRefl,clamp(sc+vec2(o*.12,o),.003,.997),bl*3.1).rgb;}rf=min(rf*.2,vec3(9.));
float km=uReflK*mix(.62,1.,pud);outgoingLight+=(rf*fr*mix(.85,1.15,pud)-reflectedLight.indirectSpecular)*km;}`:''}
#include <opaque_fragment>`)};m.customProgramCacheKey=()=>'flat'+k+road;return m}
// building fronts: each tower starts at another bay, so no two show the same windows
const bay=(s,k=8)=>{s.vertexShader=s.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
#ifdef USE_INSTANCING
{vec2 o=floor(fract(sin(vec2(dot(instanceMatrix[3].xz,vec2(12.98,78.23)),dot(instanceMatrix[3].xz,vec2(39.34,11.13))))*437.5)*${k}.)/${k}.;
#ifdef USE_MAP
vMapUv+=o;
#endif
#ifdef USE_NORMALMAP
vNormalMapUv+=o;
#endif
#ifdef USE_ROUGHNESSMAP
vRoughnessMapUv+=o;
#endif
#ifdef USE_METALNESSMAP
vMetalnessMapUv+=o;
#endif
#ifdef USE_EMISSIVEMAP
vEmissiveMapUv+=o;
#endif
}
#endif`)};
export function facadeM(glass,hi){const n=glass?'glass':'flat',o={map:X[n+'-c'],emissive:0xffffff,emissiveMap:X[n+'-e'],emissiveIntensity:0};const m=!hi?(glass?new T.MeshStandardMaterial({...o,roughness:.2,metalness:.5}):new T.MeshLambertMaterial(o)):new T.MeshStandardMaterial({...o,normalMap:X[n+'-n'],normalScale:new T.Vector2(glass?1:.9,glass?1:.9),roughnessMap:X[glass?'glass-m':'flat-r'],metalnessMap:glass?X['glass-m']:null,roughness:1,metalness:glass?1:0});m.onBeforeCompile=s=>bay(s);m.customProgramCacheKey=()=>'bay';return m}
export function waterM(){const m=new T.MeshStandardMaterial({color:0x1d3f45,roughness:.07,metalness:0});m.onBeforeCompile=s=>{Object.assign(s.uniforms,{tN:U.water,uTime:U.time});world(s);s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vW;varying vec2 vR;uniform sampler2D tN;uniform float uTime;').replace('#include <normal_fragment_maps>',`vec2 a=texture2D(tN,vW.xz*.06+uTime*vec2(.012,.007)).xy*2.-1.+texture2D(tN,vW.zx*.021-uTime*vec2(.006,.004)).xy*2.-1.;normal=normalize((viewMatrix*vec4(normalize(vec3(a.x*.5,1.,a.y*.5)),0.)).xyz);`)};return m}
// tiny metal flakes under the clear coat
export function flakes(m){if(!X['flake-n'])return;m.onBeforeCompile=s=>{s.uniforms.tF={value:X['flake-n']};s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vP,vPn;').replace('#include <begin_vertex>','#include <begin_vertex>\nvP=position;vPn=normal;');s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vP,vPn;uniform sampler2D tF;').replace('#include <normal_fragment_maps>',`{vec2 q=abs(vPn.y)>.6?vP.xz:abs(vPn.x)>.6?vP.zy:vP.xy;vec3 f=texture2D(tF,q*5.).xyz*2.-1.;normal=normalize(normal+f.xyy*vec3(1.,1.,0.)*.16);}`)};m.customProgramCacheKey=()=>'flake'}
// leaves: light shines through a little, and the edge stays smooth
export function leafM(k,hi){const m=new T.MeshLambertMaterial({map:X[k],side:2,alphaTest:hi?.35:.5,alphaToCoverage:!!hi});if(hi)m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal=normalize(vNormal);').replace('#include <opaque_fragment>','outgoingLight*=1.12;\n#include <opaque_fragment>')};m.customProgramCacheKey=()=>'leaf'+!!hi;return m}
/* ---------- full-screen passes ---------- */
const FS=new T.Scene(),FC=new T.OrthographicCamera(-1,1,1,-1,0,1),FQ=new T.Mesh(new T.BufferGeometry());FQ.geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));FQ.frustumCulled=false;FS.add(FQ);
const VS='varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
const pass=(u,f)=>new T.ShaderMaterial({uniforms:u,vertexShader:VS,fragmentShader:'varying vec2 v;\n'+f,depthTest:false,depthWrite:false,toneMapped:false,blending:0});
const blit=(R,m,t)=>{FQ.material=m;R.setRenderTarget(t);R.render(FS,FC)};
const HF={type:T.HalfFloatType,depthBuffer:false,generateMipmaps:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter};
/* ---------- photo lighting: three HDR skies, blended as the weather changes ---------- */
export function makeEnv(R){let out;const pm=new T.PMREMGenerator(R),dec=pass({t:{value:null}},'uniform sampler2D t;void main(){vec3 c=texture2D(t,v).rgb;gl_FragColor=vec4(c*c*c*16.,1.);}');
const at=['clear','cloudy','eve'].map(n=>{const e=new T.WebGLRenderTarget(512,256,{...HF,wrapS:T.RepeatWrapping});e.texture.mapping=T.EquirectangularReflectionMapping;dec.uniforms.t.value=X['env-'+n];blit(R,dec,e);const r=pm.fromEquirectangular(e.texture);const k=n==='eve'?pm.fromEquirectangular(e.texture):null;e.dispose();if(k)out=k;return r});
// blend the three filtered cube maps, level by level
const m=new T.ShaderMaterial({uniforms:{a:{value:at[0].texture},b:{value:at[1].texture},c:{value:at[2].texture},w:{value:new T.Vector3()},l:{value:0}},vertexShader:T.ShaderChunk.cube_vert,fragmentShader:'varying vec3 vWorldDirection;uniform samplerCube a,b,c;uniform vec3 w;uniform float l;void main(){vec3 d=vWorldDirection;gl_FragColor=vec4(textureLod(a,d,l).rgb*w.x+textureLod(b,d,l).rgb*w.y+textureLod(c,d,l).rgb*w.z,1.);}',side:1,blending:0,depthTest:false,depthWrite:false,toneMapped:false}),bx=new T.Mesh(new T.BoxGeometry(5,5,5),m),cc=new T.CubeCamera(1,10,out),last=new T.Vector3(9,9,9);
return{tex:out.texture,set(a,b,c){const w=m.uniforms.w.value.set(a,b,c);if(w.distanceToSquared(last)<4e-4)return;last.copy(w);out.texture.mipmaps.forEach((_,i)=>{const s=out.width>>i;m.uniforms.l.value=i;cc.activeMipmapLevel=i;out.viewport.set(0,0,s,s);cc.update(R,bx)});out.viewport.set(0,0,out.width,out.height)}}}
export const makeSun=()=>{const s=new SunLight(0xffffff,3);s.castShadow=true;s.shadow.camera.far=130;s.shadow.camera.near=1;s.shadow.bias=-.00025;s.shadow.normalBias=.05;s.shadow.radius=2.4;return s};
/* ---------- the pipeline ---------- */
export function makeGfx(R,S,C,sun){const q={fog:12,refl:.5,bloom:true,on:false};let hdr,rf,f1,f2,vl,bl=[],W=0,H=0,fresh=true,lens=0;const pV=new T.Matrix4(),pM=new T.Matrix4(),nV=new T.Matrix4();
const vc=new T.PerspectiveCamera();vc.matrixAutoUpdate=vc.matrixWorldAutoUpdate=false;vc.layers.set(1);const FL=new T.Matrix4().makeScale(1,-1,1);
const fogM=pass({tD:{value:null},tN:U.noise,iP:{value:new T.Matrix4()},cW:{value:new T.Matrix4()},tS:{value:null},sM:{value:[new T.Matrix4(),new T.Matrix4()]},sC:{value:[new T.Vector4(),new T.Vector4()]},sunD:{value:new T.Vector3(0,1,0)},sunC:{value:new T.Color()},sky:{value:new T.Color()},den:{value:0},hf:{value:.1},time:U.time,lamp:{value:Array.from({length:8},()=>new T.Vector3())},lampC:{value:new T.Color()},hp:{value:new T.Vector3()},hd:{value:new T.Vector3(0,0,-1)},hk:{value:0},sh:{value:0}},`
precision highp sampler2DShadow;uniform sampler2D tD,tN;uniform sampler2DShadow tS;uniform mat4 iP,cW,sM[2];uniform vec4 sC[2];uniform vec3 sunD,sunC,sky,lamp[8],lampC,hp,hd;uniform float den,hf,time,hk,sh;
float shade(vec3 p,float vd){if(sh<.5)return 1.;int i=vd<sC[0].y?0:1;if(vd>sC[1].y)return 1.;vec4 c=(i==0?sM[0]:sM[1])*vec4(p,1.);return texture(tS,vec3(c.xy,c.z-.0006));}
void main(){float z=texture2D(tD,v).r;vec4 e=iP*vec4(v*2.-1.,z*2.-1.,1.);e.xyz/=e.w;float L=min(length(e.xyz),150.);vec3 d=normalize((cW*vec4(e.xyz,0.)).xyz),o=cW[3].xyz;float cz=normalize(e.xyz).z;
float ig=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),T=1.,g=.72,k=dot(d,sunD),ph=mix((1.-g*g)/pow(1.+g*g-2.*g*k,1.5)*.08,.08,.35);vec3 c=vec3(0.);float pt=0.;
for(int i=0;i<STEPS;i++){float a=(float(i)+1.)/float(STEPS),t=L*a*a;float dt=t-pt,m=pt+dt*ig;pt=t;vec3 p=o+d*m;
float n=texture2D(tN,p.xz*.009+vec2(time*.006,time*.002)).r*.65+texture2D(tN,p.xz*.034+p.y*.03-time*.008).b*.35;float s=den*exp(-max(p.y,0.)*hf)*smoothstep(.12,.85,n)*1.9;
vec3 l=sky+sunC*ph*shade(p,-cz*m);
if(hk>.01){vec3 w=p-hp;float b=dot(w,hd),r=length(w-b*hd);l+=vec3(1.,.93,.78)*hk*smoothstep(.34*b+.7,.06*b,r)*step(0.,b)*5./(1.+b*b*.03);}
float x=exp(-s*dt);c+=T*l*(1.-x);T*=x;}
if(lampC.r>.001)for(int i=0;i<8;i++){vec3 w=lamp[i]-o;float b=dot(w,d),h=sqrt(max(dot(w,w)-b*b,0.)+.09);c+=lampC*(atan((L-b)/h)+atan(b/h))/h*(.4+T);}
gl_FragColor=vec4(c,T);}`);fogM.defines={STEPS:12};
const blurM=pass({t:{value:null},tD:{value:null},px:{value:new T.Vector2()},nf:{value:new T.Vector2(.2,900)}},`uniform sampler2D t,tD;uniform vec2 px,nf;float ld(vec2 u){float z=texture2D(tD,u).r*2.-1.;return 2.*nf.x*nf.y/(nf.y+nf.x-z*(nf.y-nf.x));}
void main(){float d=ld(v),w=1.;vec4 c=texture2D(t,v);for(int i=0;i<8;i++){float a=float(i)*.785+.3;vec2 o=vec2(cos(a),sin(a))*(i%2==0?1.4:2.6)*px;float k=1./(1.+abs(ld(v+o)-d)*1.5);c+=texture2D(t,v+o)*k;w+=k;}gl_FragColor=c/w;}`);
const dn=pass({t:{value:null},px:{value:new T.Vector2()},th:{value:0}},`uniform sampler2D t;uniform vec2 px;uniform float th;vec3 g(vec2 o){vec3 c=min(texture2D(t,v+o*px).rgb,vec3(30.));if(th>0.){float l=max(c.r,max(c.g,c.b));c*=max(l-th,0.)/(l+.6);c/=1.+l*.06;}return c;}
void main(){gl_FragColor=vec4(g(vec2(0.))*.5+(g(vec2(1.,1.))+g(vec2(-1.,1.))+g(vec2(1.,-1.))+g(vec2(-1.,-1.)))*.125,1.);}`);
const up=pass({t:{value:null},px:{value:new T.Vector2()}},`uniform sampler2D t;uniform vec2 px;void main(){vec3 c=vec3(0.);for(int i=0;i<8;i++){float a=float(i)*.7854;c+=texture2D(t,v+vec2(cos(a),sin(a))*px).rgb*(i%2==0?1.:.8);}gl_FragColor=vec4(c/7.2*.92,1.);}`);up.blending=T.AdditiveBlending;up.transparent=true;
// how far every pixel moved during the exposure: the camera, my car and up to six other vehicles
const NB=6,velM=pass({tD:{value:null},iP:{value:new T.Matrix4()},cW:{value:new T.Matrix4()},pV:{value:new T.Matrix4()},meI:{value:new T.Matrix4()},meP:{value:new T.Matrix4()},k:{value:0},bA:{value:Array.from({length:NB},()=>new T.Vector4())},bB:{value:Array.from({length:NB},()=>new T.Vector4())},bV:{value:Array.from({length:NB},()=>new T.Vector2())}},`uniform sampler2D tD;uniform mat4 iP,cW,pV,meI,meP;uniform float k;uniform vec4 bA[${NB}],bB[${NB}];uniform vec2 bV[${NB}];
void main(){float z=texture2D(tD,v).r;vec4 e=iP*vec4(v*2.-1.,z*2.-1.,1.);e.xyz/=e.w;vec4 p=cW*vec4(e.xyz,1.);vec3 q=p.xyz,m=(meI*p).xyz;
if(abs(m.x)<1.15&&abs(m.z)<2.45&&m.y<1.75&&m.y>.025)q=(meP*vec4(m,1.)).xyz;
else for(int i=0;i<${NB};i++){vec2 d=p.xz-bA[i].xy;float f=d.x*bA[i].z-d.y*bA[i].w,r=d.x*bA[i].w+d.y*bA[i].z;if(abs(f)<bB[i].x&&abs(r)<bB[i].y&&p.y<bB[i].z&&p.y>.03){q.xz-=bV[i];break;}}
vec4 o=pV*vec4(q,1.);vec2 w=o.w>.01?(v-(o.xy/o.w*.5+.5))*k:vec2(0.);float l=length(w);gl_FragColor=vec4(w*min(1.,.05/max(l,1e-5)),min(-e.z,900.),1.);}`);
const end=pass({tV:{value:null},dof:{value:0},fd:{value:6},tC:{value:null},tF:{value:null},tB:{value:null},ex:{value:1},sat:{value:1},con:{value:1},wb:{value:new T.Color(1,1,1)},sha:{value:new T.Color(0,0,0)},hig:{value:new T.Color(1,1,1)},blk:{value:.1},fk:{value:1},time:U.time,asp:{value:1.8}},`uniform sampler2D tC,tF,tB,tV;uniform float dof,fd;uniform float ex,sat,con,blk,fk,time,asp;uniform vec3 wb,sha,hig;
#include <tonemapping_pars_fragment>
vec3 aces(vec3 c){const mat3 A=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);c=A*(c/.6);c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.432951)+.238081);return clamp(B*c,0.,1.);}
vec3 shot(vec2 u){vec3 c=texture2D(tC,u).rgb;vec4 f=texture2D(tF,u);return mix(c,min(c,vec3(24.))*f.a+f.rgb,fk);}
float coc(float d){return dof*clamp(abs(d-fd)/max(d,.2)-.12,0.,1.);}
void main(){vec3 c=shot(v);
#ifdef LENS
{vec4 q=texture2D(tV,v);float R0=coc(q.z),sp=length(q.xy);if(sp>.0012||dof>0.){float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),w=1.;vec3 a=c;for(int i=0;i<LENS;i++){float u=(float(i)+n)/float(LENS),r=sqrt(u)*R0,g=float(i)*2.39996+n*6.283;vec2 o=q.xy*(u-.5)+vec2(cos(g)/asp,sin(g))*r,x=v+o;if(x.x<0.||x.x>1.||x.y<0.||x.y>1.)continue;
vec4 s=texture2D(tV,x);float k=1.;if(s.z<q.z*.94)k=max(clamp(coc(s.z)/(r+1e-5),0.,1.)*step(1e-5,R0),1.-clamp(length(s.xy-q.xy)/(sp+2e-4)*1.6,0.,1.));a+=shot(x)*k;w+=k;}c=a/w;}}
#endif
c+=texture2D(tB,v).rgb*blk;c=aces(c*ex*wb);
c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));
float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,sat);vec3 s=c*c*(3.-2.*c);c=mix(c,s,con);c=c*mix(vec3(1.),hig,smoothstep(.25,.95,l))+sha*(1.-smoothstep(0.,.55,l));
vec2 p=(v-.5)*vec2(min(asp,1.6),1.);c*=1.-.3*smoothstep(.45,1.05,length(p));
c+=(fract(sin(dot(gl_FragCoord.xy+fract(time)*91.,vec2(12.9898,78.233)))*43758.5453)-.5)*.013;gl_FragColor=vec4(c,1.);}`);
const make=()=>{for(const t of[hdr,rf,f1,f2,vl,...bl])t?.dispose();vl=new T.WebGLRenderTarget(W,H,{...HF,minFilter:T.NearestFilter,magFilter:T.NearestFilter});end.uniforms.tV.value=vl.texture;hdr?.depthTexture?.dispose();hdr=new T.WebGLRenderTarget(W,H,{...HF,depthBuffer:true,samples:q.msaa??4,depthTexture:new T.DepthTexture(W,H)});
const r=q.refl||.4;rf=new T.WebGLRenderTarget(Math.max(2,W*r|0),Math.max(2,H*r|0),{...HF,depthBuffer:true,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});U.refl.value=rf.texture;const k=q.fogR||3;f1=new T.WebGLRenderTarget(Math.ceil(W/k),Math.ceil(H/k),HF);f2=f1.clone();bl=[];let w=W,h=H;for(let i=0;i<5;i++){w=Math.max(2,w>>1);h=Math.max(2,h>>1);bl.push(new T.WebGLRenderTarget(w,h,HF))}U.res.value.set(W,H);end.uniforms.asp.value=W/H};
const g={q,vc,
// lens: number of samples for motion blur and depth of field, 0 turns it off
lens(n){lens=n;if(n)end.defines={LENS:n};else end.defines={};end.needsUpdate=true},get lensN(){return lens},cut(){fresh=true},
// me: matrix of my car, cars: the others, dt: real frame time, ex: exposure in seconds
move(me,cars,dt,ex,dof,fd){const u=velM.uniforms;C.updateMatrixWorld();nV.multiplyMatrices(C.projectionMatrix,C.matrixWorldInverse);if(fresh||dt<=0){pV.copy(nV);pM.copy(me);fresh=false}u.pV.value.copy(pV);u.meP.value.copy(pM);u.meI.value.copy(me).invert();const k=dt>0?Math.min(1.6,ex/dt):0;u.k.value=k;for(let i=0;i<NB;i++){const c=cars[i+1];if(!c){u.bB.value[i].set(0,0,0,0);continue}const s=Math.sin(c.yaw),o=Math.cos(c.yaw);u.bA.value[i].set(c.x,c.z,s,o);u.bB.value[i].set(c.len/2+.15,c.w/2+.18,c.h+.1,0);u.bV.value[i].set(s*c.v*dt*c.k,-o*c.v*dt*c.k)}end.uniforms.dof.value=dof;end.uniforms.fd.value=fd;pV.copy(nV);pM.copy(me)},fogU:fogM.uniforms,end:end.uniforms,
size(){const s=R.getDrawingBufferSize(new T.Vector2());if(s.x===W&&s.y===H&&hdr)return;W=s.x;H=s.y;make()},remake(){if(W)make()},
render(){g.size();const sm=R.shadowMap,k=U.wet.value>.12&&q.refl;U.reflK.value=k?Math.min(1,(U.wet.value-.12)*2.2):0;
if(k){sm.autoUpdate=false;C.updateMatrixWorld();vc.projectionMatrix.copy(C.projectionMatrix);vc.projectionMatrixInverse.copy(C.projectionMatrixInverse);vc.near=C.near;vc.far=C.far;vc.matrixWorld.copy(FL).multiply(C.matrixWorld).multiply(FL);vc.matrixWorldInverse.copy(vc.matrixWorld).invert();const t=U.refl.value;U.refl.value=null;U.reflK.value=0;R.setRenderTarget(rf);R.render(S,vc);U.refl.value=t;U.reflK.value=Math.min(1,(U.wet.value-.12)*2.2);sm.autoUpdate=true}
R.setRenderTarget(hdr);R.render(S,C);
const F=fogM.uniforms;if(q.fog&&F.den.value>.0002){const d=sun?.shadow,m=d?.map?.depthTexture;F.tD.value=hdr.depthTexture;F.iP.value.copy(C.projectionMatrixInverse);F.cW.value.copy(C.matrixWorld);if(m&&sun.castShadow){F.tS.value=m;F.sh.value=1;for(let i=0;i<2;i++){F.sM.value[i].copy(d.getMatrix(i));F.sC.value[i].copy(d._cascadeData[i])}}else F.sh.value=0;blit(R,fogM,f1);blurM.uniforms.t.value=f1.texture;blurM.uniforms.tD.value=hdr.depthTexture;blurM.uniforms.px.value.set(1/f1.width,1/f1.height);blurM.uniforms.nf.value.set(C.near,C.far);blit(R,blurM,f2);end.uniforms.fk.value=1}else end.uniforms.fk.value=0;
if(q.bloom){let s=hdr.texture,w=W,h=H;bl.forEach((t,i)=>{dn.uniforms.t.value=s;dn.uniforms.px.value.set(1/w,1/h);dn.uniforms.th.value=i?0:1.05;blit(R,dn,t);s=t.texture;w=t.width;h=t.height});const ac=R.autoClear;R.autoClear=false;for(let i=4;i>0;i--){up.uniforms.t.value=bl[i].texture;up.uniforms.px.value.set(1.2/bl[i].width,1.2/bl[i].height);blit(R,up,bl[i-1])}R.autoClear=ac}
if(lens){velM.uniforms.tD.value=hdr.depthTexture;velM.uniforms.iP.value.copy(C.projectionMatrixInverse);velM.uniforms.cW.value.copy(C.matrixWorld);blit(R,velM,vl)}
end.uniforms.tC.value=hdr.texture;end.uniforms.tF.value=f2.texture;end.uniforms.tB.value=bl[0].texture;blit(R,end,null)},
compile(){g.size();R.setRenderTarget(hdr);R.compile(S,C);R.setRenderTarget(null)},
steps(n){q.fog=n;if(n){fogM.defines.STEPS=n;fogM.needsUpdate=true}},
free(){for(const t of[hdr,rf,f1,f2,vl,...bl])t?.dispose();hdr?.depthTexture?.dispose();hdr=rf=f1=f2=vl=null;bl=[];W=H=0}};return g}
/* ---------- particles: spray, splashes, dust, leaves, confetti ---------- */
export function makeParticles(S,N){const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,0,2,3]);const A=(n,k)=>{const a=new T.InstancedBufferAttribute(new Float32Array(N*k),k);a.setUsage(T.DynamicDrawUsage);g.setAttribute(n,a);return a},P=A('aP',3),Q=A('aQ',4),K=A('aC',3);g.instanceCount=0;
const m=new T.ShaderMaterial({transparent:true,depthWrite:false,side:2,uniforms:{light:{value:new T.Color(1,1,1)},tN:U.noise},vertexShader:`attribute vec3 aP,aC;attribute vec4 aQ;varying vec2 v;varying vec3 c;varying vec2 k;varying float sd;uniform vec3 light;
void main(){v=position.xy;k=vec2(aQ.z,aQ.w);sd=fract(aP.x*.37+aP.z*.11);vec2 q=position.xy*aQ.x;float s=sin(aQ.y),o=cos(aQ.y);vec4 p=viewMatrix*vec4(aP,1.);c=aC*(aQ.z>2.5&&aQ.z<3.5?vec3(1.):light);
if(aQ.z>1.5)q.y*=cos(aQ.y*1.7+aP.x);if(aQ.z>.5&&aQ.z<1.5)q.y+=aQ.x*.5;else q=mat2(o,s,-s,o)*q;p.xy+=q;gl_Position=projectionMatrix*p;}`,
fragmentShader:`varying vec2 v;varying vec3 c;varying vec2 k;varying float sd;uniform sampler2D tN;void main(){float a=1.;vec3 q=c;
if(k.x<.5){float n=texture2D(tN,v*.17+sd).r;a=smoothstep(1.,.05,length(v))*(.35+.9*n);}
else if(k.x<1.5){float r=length(v*vec2(1.,1.5)+vec2(0.,.55));a=smoothstep(.22,0.,abs(r-.72))*smoothstep(-.5,-.1,v.y)*(.5+.5*sin(atan(v.x,v.y+.7)*17.+sd*9.));}
else if(k.x<2.5){a=step(abs(v.y),.62*(1.-v.x*v.x));q*=.8+.35*v.y;}
a*=k.y;if(a<.004)discard;gl_FragColor=vec4(q,a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`});
const M=new T.Mesh(g,m);M.frustumCulled=false;M.renderOrder=12;S.add(M);const L=[];const r=(a=1,b=0)=>b+Math.random()*(a-b);
const add=(ty,x,y,z,vx,vy,vz,s0,s1,life,al,c,gr=0,dr=0)=>{if(L.length<g.userData.max)L.push({ty,x,y,z,vx,vy,vz,s0,s1,life,t:0,al,c,gr,dr,r:r(6.28),w:ty>1.5?r(5,-5):r(.6,-.6)})};g.userData.max=N;
const LC=[[.42,.40,.10],[.55,.36,.08],[.30,.40,.12],[.6,.28,.07]],CC=[[1,.22,.02],[.02,.6,.3],[1,.75,.05],[.05,.35,.9],[.95,.95,.95],[.85,.05,.25]];let ac={};const due=(k,rate,dt)=>{ac[k]=(ac[k]||0)+rate*dt;const n=Math.floor(ac[k]);ac[k]-=n;return Math.min(n,14)};
return{mesh:M,light:m.uniforms.light.value,clear(){L.length=0;ac={}},max(n){g.userData.max=Math.min(N,n)},get n(){return L.length},
// o: camera position, heading, weather, vehicles
emit(dt,o){const sx=Math.sin(o.yaw),cz=Math.cos(o.yaw),at=(f,l)=>[o.x+sx*f+cz*l,o.z-cz*f+sx*l];
if(o.rain>.1)for(let i=due('sp',190*o.rain*o.k,dt);i--;){const[x,z]=at(r(26,1),r(9,-6));add(1,x,.05,z,0,0,0,.05,r(.17,.09),.17,.55*o.rain,[.9,.95,1])}
if(o.wet>.3)for(const[j,c]of o.cars.entries())if(c.v>3.5){const f=Math.min(1,c.v/13);for(let i=due('sy'+j,(c.me?34:26)*f*o.k,dt);i--;){const s=Math.random()<.5?-1:1,a=c.yaw,bx=Math.sin(a),bz=-Math.cos(a);add(0,c.x-bx*(c.len*.36)+Math.cos(a)*s*c.w*.42,.16,c.z-bz*(c.len*.36)+Math.sin(a)*s*c.w*.42,bx*c.v*.42+r(.5,-.5)+Math.cos(a)*s*.5,r(1.5,.5),bz*c.v*.42+r(.5,-.5),.14,r(1.25,.7),r(.75,.45),(c.me?.11:.17)*f*o.wet,[.8,.86,.9],-2.2,1.2)}}
if(o.wet<.2){if(o.dust>0)for(let i=due('du',30*o.dust*o.k,dt);i--;){const c=o.cars[0],a=c.yaw,s=o.side||(Math.random()<.5?-1:1);add(0,c.x-Math.sin(a)*1.7+Math.cos(a)*s*.8,.12,c.z+Math.cos(a)*1.7+Math.sin(a)*s*.8,Math.sin(a)*c.v*.25+r(.6,-.6),r(.8,.25),-Math.cos(a)*c.v*.25+r(.6,-.6),.16,r(1.3,.7),r(1.1,.6),.2,[.62,.5,.36],-.3,1.4)}}
if(o.rain<.15&&o.leaf)for(let i=due('lf',5*o.k*o.leaf,dt);i--;){const[x,z]=at(r(38,7),(Math.random()<.5?-1:1)*r(13,3));add(2,x,r(6.5,3),z,r(1.1,-.2),r(-.5,-1),r(.6,-.6),r(.085,.05),0,r(6,4),1,LC[r(4)|0],0,0)}
if(o.mote>.02)for(let i=due('mo',14*o.k*o.mote,dt);i--;){const[x,z]=at(r(16,2),r(7,-7));add(0,x,r(3.2,.4),z,r(.3,-.3),r(.12,-.06),r(.3,-.3),r(.035,.015),.03,r(3,1.5),.55*o.mote,[1.5,1.15,.75])}
if(o.gate>0)for(let i=due('cf',150*o.gate*o.k,dt);i--;){const s=Math.random()<.5?-1:1;add(3,o.gx+s*r(10,3),r(9,6),o.gz+r(1,-1),-s*r(3.4,.4),r(3.5,.5),r(3,-2),r(.13,.07),0,r(5,3.4),1,CC[r(6)|0],-3.2,.9)}},
step(dt,cx,cy,cz){let n=0;for(let i=L.length;i--;){const p=L[i];p.t+=dt;if(p.t>p.life||(p.ty>1.5&&p.y<.02&&p.t>p.life*.8)){L[i]=L[L.length-1];L.pop();continue}const d=Math.exp(-p.dr*dt);p.vx*=d;p.vz*=d;p.vy=Math.max((p.vy+p.gr*dt)*(p.dr?Math.exp(-p.dr*.4*dt):1),-2.2);if(p.ty===2){p.vx+=Math.sin(p.t*3+p.r)*dt*1.6;p.vz+=Math.cos(p.t*2.3+p.r)*dt*1.2}p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;if(p.y<.03){p.y=.03;if(p.ty>1.5){p.vx=p.vz=0;p.w=0}}p.r+=p.w*dt}
if(L.length>1){for(const p of L)p.q=(p.x-cx)**2+(p.z-cz)**2;L.sort((a,b)=>b.q-a.q)}
for(const p of L){const u=p.t/p.life,f=p.ty>1.5?Math.min(1,(1-u)*5):p.ty===1?1-u:Math.min(1,u*8)*(1-u);P.array.set([p.x,p.y+(p.ty===1?0:0),p.z],n*3);Q.array.set([p.ty>1.5?p.s0:p.s0+(p.s1-p.s0)*Math.sqrt(u),p.r,p.ty,p.al*f],n*4);K.array.set(p.c,n*3);n++}
g.instanceCount=n;M.visible=n>0;P.needsUpdate=Q.needsUpdate=K.needsUpdate=true}}}
