// ---------- renderer: painted backdrop as a G-buffer + live water, light, shadow and characters ----------
const PIT=50*Math.PI/180,SP=Math.sin(PIT),CP=Math.cos(PIT),TW=64,TH=42.666667,MW=192,MH=213.333333;
const cl=(x,a=0,b=1)=>x<a?a:x>b?b:x,mix=(a,b,t)=>a+(b-a)*t,sst=(a,b,x)=>{x=cl((x-a)/(b-a));return x*x*(3-2*x)},hyp=Math.hypot;
let seed=7;const R=()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296},rr=(a,b)=>a+(b-a)*R();
const cv=document.getElementById('c'),gl=cv.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance'});
let SUN=(l=>[-.62/l,-.34/l,.86/l])(hyp(.62,.34,.86));
const HD=`#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
const float SP=${SP.toFixed(6)},CP=${CP.toFixed(6)};uniform vec3 uSun,uSunC,uSky,uFogC;uniform vec4 uEnv,uWL;
#define SUN uSun
// uEnv: night, wetness, rain, daylight   uWL: water level, first map?, open sea?, abyss

uniform vec2 uCam,uHalf;uniform float uT;
vec4 proj(vec3 p){vec2 q=vec2(p.x,p.y*SP+p.z*CP);return vec4((q-uCam)/uHalf,(p.y*CP-p.z*SP)/200.,1.);}
`;
const LIT=`
uniform vec4 uLp[14];uniform vec3 uLc[14];uniform int uLn;uniform highp sampler2DShadow uSh;uniform mat4 uSM;uniform vec3 uDark;
vec3 curve(vec3 c){c*=1.42;c=c*(1.+c*.10)/(1.+c*.82);return clamp(c,0.,1.);}
float shadow(vec3 p){vec3 s=(uSM*vec4(p,1.)).xyz*.5+.5;if(s.x<.01||s.y<.01||s.x>.99||s.y>.99)return 1.;float a=0.;vec2 e=vec2(1.3/1536.);for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++)a+=texture(uSh,vec3(s.xy+vec2(i,j)*e,s.z-.0016));return a/9.;}
vec3 lights(vec3 p,vec3 n,float wrap){vec3 L=vec3(0);for(int i=0;i<uLn;i++){vec3 d=uLp[i].xyz-p;float r=length(d);float a=max(0.,1.-r/uLp[i].w);if(a<=0.)continue;L+=uLc[i]*a*a/(.35+r*.35)*clamp((dot(n,d/r)+wrap)/(1.+wrap),0.,1.);}return L;}
`;
const WORLD=`
uniform sampler2D uCol,uHgt,uT1,uT2,uFld,uNoi;
float wlvl(vec4 f){return f.a*8.5-5.;}
float dech(float c){c*=255.;return c<30.?-8.*(30.-c)*(30.-c)/900.:c<170.?(c-30.)/70.:2.+(c-170.)*12./85.;}
vec2 buv(vec2 q){return vec2(q.x/${TW}.,1.-q.y/${TH});}
vec2 wuv(vec2 p){return p/vec2(192.,280.);}vec2 suv(vec2 p){return p/vec2(64.,56.);}
// which water sheet does this screen point belong to: sea below the cliffs, pond level, or the upper river
vec2 solveW(vec2 q,out float wl,out vec4 f){if(q.x>95.&&q.x<110.&&q.y>31.&&q.y<37.4){float lo=q.y/SP-1.35,hi=q.y/SP;for(int i=0;i<9;i++){float m=.5*(lo+hi);if(m*SP+max(0.,wlvl(texture(uFld,wuv(vec2(q.x,m)))))*CP>q.y)hi=m;else lo=m;}f=texture(uFld,wuv(vec2(q.x,hi)));wl=max(0.,wlvl(f));return vec2(q.x,wl<.02?q.y/SP:hi);}
 for(int i=0;i<3;i++){float c=i==0?-5.:i==1?0.:1.5;vec2 s=vec2(q.x,(q.y-c*CP)/SP);f=texture(uFld,wuv(s));wl=wlvl(f);if(abs(wl-c)<.12){wl=c;return s;}}wl=0.;return vec2(q.x,q.y/SP);}
uniform sampler2D uSlab;
// walk toward the sun through the occluder slabs: solids block, foliage thins the light
float march(vec3 p,int N,float t){float so=0.,de=0.;for(int i=0;i<N;i++){float dt=t*.14+.10;vec3 q=p+SUN*t;if(q.z>14.)break;vec3 s=textureLod(uSlab,wuv(q.xy),clamp(log2(dt*4.3),0.,5.)).rgb;float w=.05+t*.035;so=max(so,smoothstep(-w,w,dech(s.r)-q.z-.16));float a=dech(s.g),b=dech(s.b);de+=dt*smoothstep(0.,.35,min(a-q.z,q.z-b)+.12)*step(.05,a-b);t+=dt;}return (1.-so)*exp(-de*1.15);}
bool isLava(vec2 p,float wl){return p.y>165.&&p.y<224.&&wl>1.;}
float hh1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
// raindrop rings on standing water: returns a normal offset
vec2 rings(vec2 p){vec2 o=vec2(0);for(int k=0;k<2;k++){vec2 g=p*(k==0?2.9:4.3)+float(k)*7.3;vec2 c=floor(g);for(int j=0;j<2;j++)for(int i=0;i<2;i++){vec2 e=c+vec2(i,j)-step(fract(g),vec2(.5));float s=hh1(e),t=uT*1.25+s*9.;float n=floor(t);t=fract(t);vec2 r=g-e-.5-.35*(vec2(hh1(e+n),hh1(e-n+3.))-.5);float d=length(r);o+=r/max(d,.01)*sin((d-t*(.22+.34*s))*34.)*smoothstep(.09,0.,abs(d-t*(.22+.34*s)))*(1.-t)*(1.-t)*.7*step(hh1(e+n*1.7),uEnv.z);}}return o;}
`;
function sh(t,s){const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);return o}
function prog(v,f){const p=gl.createProgram(),a=sh(gl.VERTEX_SHADER,HD+v),b=sh(gl.FRAGMENT_SHADER,HD+f);gl.attachShader(p,a);gl.attachShader(p,b);gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error((gl.getShaderInfoLog(a)||'')+(gl.getShaderInfoLog(b)||'')+gl.getProgramInfoLog(p));const u={},n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const k=gl.getActiveUniform(p,i).name.replace('[0]','');u[k]=gl.getUniformLocation(p,k)}return{p,u}}
const FSV=`out vec2 v;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);v=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;
let P={};
function initGL(){
 if(!gl)throw Error('需要支持 WebGL2 的浏览器');gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float');gl.getExtension('OES_texture_float_linear');
 P.bg=prog(FSV,LIT+WORLD+`in vec2 v;out vec4 o;uniform sampler2D uSim,uRef,uSt,uShc,uFldS;uniform vec3 uShW,uAby;uniform vec2 uSO;uniform float uWind;uniform vec4 uPush[16];uniform int uPn;uniform vec4 uGust;uniform vec4 uShk[3];uniform vec3 uPlay;
 vec3 lin(vec3 c){return pow(c,vec3(2.2));}
 void main(){vec2 q=uCam+(v*2.-1.)*uHalf;vec2 uv=buv(q);float h0=dech(texture(uHgt,uv).r);vec2 g0=vec2(q.x,(q.y-clamp(h0,0.,14.)*CP)/SP);
  // living vegetation: wind gusts, feet and blast waves bend the painted plants
  float sway=texture(uT2,uv).r;vec2 off=vec2(0);if(sway>.02){float w=sin(uT*1.1+g0.x*.55+g0.y*.3)*.5+sin(uT*2.3+g0.x*1.3-g0.y*.8)*.3+sin(uT*4.7+g0.x*5.+g0.y*4.)*.16;w*=.55+.9*texture(uNoi,g0*.02+vec2(-uT*.035,uT*.01)).r;w*=uWind;off=vec2(w*.05,w*.012);
   for(int i=0;i<uPn;i++){vec2 d=g0-uPush[i].xy;d.y*=1.25;float r=length(d);float k=1.-smoothstep(.12,uPush[i].z,r);if(k>0.)off+=normalize(d+1e-4)*k*uPush[i].w*vec2(1.,.75);}
   for(int i=0;i<3;i++){vec2 d=g0-uShk[i].xy;float r=length(d);float k=exp(-pow((r-uShk[i].z)*1.7,2.));off+=normalize(d+1e-4)*k*uShk[i].w*vec2(.30,.2);}
   off*=smoothstep(.02,.5,sway);float b0=h0-wlvl(texture(uFld,wuv(g0)));if(b0<.16&&b0>-.05){vec2 su=(g0-uSO)/vec2(44.,28.);vec2 e=vec2(2./512.,2./320.);off+=clamp(vec2(texture(uSim,su+vec2(e.x,0)).r-texture(uSim,su-vec2(e.x,0)).r,texture(uSim,su+vec2(0,e.y)).r-texture(uSim,su-vec2(0,e.y)).r)*1.6,-.14,.14)*step(texture(uFldS,wuv(g0)).a,.5);}}
  vec2 uv2=buv(q-off);if(texture(uT2,uv2).r<.03&&sway<.2)uv2=uv;uv=uv2;
  float h=dech(texture(uHgt,uv).r);vec3 c=lin(texture(uCol,uv).rgb);vec4 t1=texture(uT1,uv);vec3 n=normalize(t1.xyz*2.-1.);n.z=0.;n.xy=t1.xy*2.-1.;n.z=sqrt(max(.05,1.-dot(n.xy,n.xy)));float sf=t1.z;
  vec3 p=vec3(q.x,(q.y-h*CP)/SP,h);
  float th=texture(uT2,uv).g;th=th*th*3.;float mb=texture(uT2,uv).b*255.;float gw=smoothstep(158.,176.,mb),thin=min(1.,mb/118.)*(1.-gw);vec4 fs=texture(uFldS,wuv(p.xy));float cached=dot(texture(uShc,q/vec2(64.,${TH})).rgb,uShW)*mix(.30,1.,fs.b);float sunK=clamp(uSunC.g/2.46,0.,1.2);vec3 Wl=uSky*.42+uSunC/vec3(2.75,2.46,1.82)*.58*mix(.55,1.,cached);float uDk_=0.;vec3 em=vec3(0);vec4 fl=texture(uFld,wuv(p.xy));float wet=0.;
  if(th>.008){ // ---- water
   float wl;vec4 f;vec2 sp0=solveW(q,wl,f);float skd=texture(uFldS,wuv(sp0)).r;bool sea=skd>.2&&skd<.5;vec2 flow=(f.xy*2.-1.)*2.;float foamD=f.z;
   vec2 su=(sp0-uSO)/vec2(44.,28.);vec4 s=texture(uSim,su);vec2 e=vec2(1./512.,1./320.);float hx=texture(uSim,su+vec2(e.x,0)).r-texture(uSim,su-vec2(e.x,0)).r,hy=texture(uSim,su+vec2(0,e.y)).r-texture(uSim,su-vec2(0,e.y)).r;
   float ph=fract(uT*.32),ph2=fract(uT*.32+.5);float wa=abs(ph*2.-1.);vec2 a1=sp0-flow*ph*2.2,a2=sp0-flow*ph2*2.2+7.3;
   vec4 r1=texture(uNoi,a1*.13+vec2(uT*.006,0.)),r2=texture(uNoi,a2*.13-vec2(0.,uT*.007));vec2 rp=mix(r1.zw,r2.zw,wa)-.5;vec4 r3=texture(uNoi,sp0*.42+uT*vec2(.021,.016)),r4=texture(uNoi,sp0*.37-uT*vec2(.018,.023));vec2 rq=(r3.zw+r4.zw)-1.;
   float ice=smoothstep(.35,.62,texture(uSt,suv(sp0)).g+.25*(texture(uNoi,sp0*.31).r-.5));
   vec2 rr=uEnv.z>.02?rings(sp0)*uEnv.z:vec2(0);if(sea){float a=dot(sp0,vec2(.55,-.83));hx+=(sin(a*1.7+uT*1.1+r3.x*4.)*.016+sin(sp0.x*1.1+sp0.y*2.3+uT*1.5)*.010)*smoothstep(.1,1.,th);hy+=cos(a*1.7+uT*1.1+r3.x*4.)*-.018*smoothstep(.1,1.,th);}vec2 nn=(rr*.16+rp*.20+rq*.10*(1.+3.*length(flow)*.3)-vec2(hx,hy)*2.6)*(1.-ice);
   vec2 ru=buv(q+nn*min(th,1.2)*.42);float th2=texture(uT2,ru).g;th2=th2*th2*3.;if(th2<.01){ru=uv;th2=th;}vec3 bed=lin(texture(uCol,ru).rgb);float bs=cached*sunK;bed=curve(bed*(vec3(.38,.45,.54)*uSky*.85+uSunC*cached*.62));
   // caustics on the bed
   vec2 bp=sp0+nn*.6;float ca=min(texture(uNoi,bp*.23+uT*.02).g,texture(uNoi,bp*.27-uT*.017+.4).g);ca=pow(ca,2.2)*3.4;bed*=1.+bs*ca*exp(-th2*.9)*1.5;
   float cl0=texture(uNoi,sp0*.045+vec2(uT*.002,0.)).r*.65+texture(uNoi,sp0*.13-vec2(uT*.003,0.)).r*.35;float pool=smoothstep(.0,.8,cached)*min(1.,sunK+.12);
   vec3 deep=mix(vec3(.012,.036,.046),vec3(.045,.185,.165),smoothstep(.36,.68,cl0+.12*pool)*(.35+.65*pool))*Wl*1.15;if(sea)deep=mix(deep,vec3(.018,.155,.185)*Wl*1.3,.62);vec3 tr=exp(-th2*vec3(1.75,.72,.70));if(sp0.y>222.){float tq=smoothstep(222.,232.,sp0.y);deep=mix(deep,mix(vec3(.012,.30,.33),vec3(.006,.13,.24),smoothstep(.9,2.6,th))*Wl*1.15,tq*.85);tr=mix(tr,exp(-th2*vec3(1.35,.42,.38)),tq);}
   vec3 w=bed*tr*mix(vec3(1.),vec3(.72,.95,.9),min(1.,th2*2.))+deep*(1.-tr.g)*1.25;
   vec3 wn=normalize(vec3(-nn*vec2(1.,1.)*1.6,1.));vec3 rf=lin(texture(uRef,buv(q+nn*vec2(1.6,2.6))).rgb)*(uSky*.55+uSunC*.18);float fr=.10+.62*pow(1.00001-max(0.,dot(wn,vec3(0.,-CP,SP))),3.)*2.2;fr=clamp(fr,.07,.62);w=mix(w,rf*1.15,fr*(1.-.35*pool));
   float shd=shadow(vec3(sp0,wl+.02));w*=mix(.62,1.,shd);float slo=dot(vec2(hx,hy),vec2(.62,.40));w*=clamp(1.-slo*5.5,.45,1.9);w+=vec3(.55,.75,.72)*Wl*pow(clamp(-slo*5.,0.,1.),2.)*(.25+.75*pool)*(1.-ice);w+=uSky*vec3(.30,.38,.44)*clamp(length(rr)*.55-.1,0.,.5);
   vec3 hv=normalize(SUN+vec3(0.,-CP,SP));float spc=pow(max(0.,dot(normalize(vec3(-nn*2.4,1.)),hv)),420.);w+=uSunC*.36*spc*pool*shd*2.2;
   w+=lights(vec3(sp0,wl),wn,.3)*(vec3(.05,.10,.10)+.35*fr);for(int i=0;i<uLn;i++){vec3 d=normalize(uLp[i].xyz-vec3(sp0,wl));float g=pow(max(0.,dot(normalize(vec3(-nn*1.6,1.)),normalize(d+vec3(0.,-CP,SP)))),60.);w+=uLc[i]*g*.10*max(0.,1.-length(uLp[i].xyz-vec3(sp0,wl))/uLp[i].w);}
   // foam: advected filaments, thicker at the fall and wherever the simulation breaks
   float fn=mix(texture(uNoi,a1*vec2(.21,.21)).g,texture(uNoi,a2*vec2(.21,.21)).g,wa),fn2=mix(texture(uNoi,a1*.62).g,texture(uNoi,a2*.62).g,wa);float swb=0.;if(sea){float k=fract(th*1.15+uT*.10+.16*(texture(uNoi,sp0*.09).r-.5)*2.);swb=smoothstep(.70,.98,k)*(1.-smoothstep(.25,1.25,th))*smoothstep(.0,.06,th)*.95;}float shore=swb+(1.-smoothstep(.03,.17+.05*sin(uT*1.3+sp0.x*2.),th))*smoothstep(.0,.05,th)*.30;float fd=foamD+s.b*1.3+shore;float fo=smoothstep(1.-fd*.82,1.12-fd*.45,fn*.72+fn2*.42)*smoothstep(.10,.42,fd);
   float steep=smoothstep(.12,.5,abs(texture(uFld,wuv(sp0+vec2(0.,.35))).a-texture(uFld,wuv(sp0-vec2(0.,.35))).a)*2.);if(steep>0.){vec2 st=vec2(sp0.x-sp0.y*.33+.05*sin(q.y*3.),q.y*.55+uT*1.5);float k=texture(uNoi,st*vec2(1.3,.10)).r*.55+texture(uNoi,st*vec2(3.3,.21)+.3).r*.6;fo=mix(fo,smoothstep(.30,.82,k)*.9,steep);}
   float fd2=texture(uNoi,a1*vec2(.9,.9)+.2).r*.5+texture(uNoi,a2*1.7).g*.5;vec3 fcl=mix(vec3(.34,.47,.50),vec3(.80,.87,.86),smoothstep(.25,.8,fd2*.7+fo*.35+steep*.12))*min(Wl,vec3(1.1));w=mix(w,fcl*mix(.55,1.02,pool)*mix(.75,1.,shd),clamp(fo,0.,1.)*mix(.55,.92,smoothstep(.2,.8,fd2)));
   if(ice>0.){float ck=texture(uNoi,sp0*.33).g,ck2=texture(uNoi,sp0*.95+.3).g;vec3 ic=mix(vec3(.20,.42,.52),vec3(.62,.80,.86),smoothstep(.3,.9,texture(uNoi,sp0*.21).r+ck*.4));ic+=smoothstep(.80,.98,ck)*.20+smoothstep(.86,.99,ck2)*.10+(texture(uNoi,sp0*.7).r-.5)*.10;ic*=mix(.55,1.1,pool)*mix(.6,1.,shd)*Wl;ic+=lights(vec3(sp0,wl),vec3(rq*.3,1.),.3)*.4;w=mix(w,ic,ice*.92);}
   if(sp0.y>182.&&sp0.y<224.&&sp0.x<66.&&wl<1.){float gk=texture(uNoi,sp0*.21+nn*.5+uT*.006).g,gm=smoothstep(.40,.72,texture(uNoi,sp0*.10-uT*.004).r);w+=vec3(.085,.060,.24)*(.22+.55*uEnv.x)*(.18+1.1*gm+1.6*pow(gk,5.))*smoothstep(.05,.9,th)*uDark;}
   if(isLava(sp0,wl)){ // ---- molten rock: a slow skin of crust over the glow
    vec2 fl2=vec2(.012,-.034)*uT;vec4 a0=texture(uNoi,sp0*.047+fl2*.35);vec2 lp=sp0+(a0.zw-.5)*2.4-vec2(hx,hy)*3.;
    float cr=texture(uNoi,lp*.085+fl2*.8).r*.62+texture(uNoi,lp*.25+fl2*1.5).r*.38;float se=texture(uNoi,lp*.155+fl2).g;float s2=texture(uNoi,lp*.42+fl2*1.7).g;
    float sk=smoothstep(.34,.50,cr);float T=mix(.50+1.15*texture(uNoi,lp*.19-fl2).r*texture(uNoi,lp*.55+fl2*2.).r*1.15,.10,sk)+pow(se,5.)*.62*sk+pow(s2,8.)*.22;T+=smoothstep(.30,.0,th)*.22+min(1.,abs(hx)+abs(hy))*3.+s.b*.5;T*=1.-.94*ice;T=clamp(T,0.,1.5);
    vec3 crust=vec3(.060,.030,.028)*(.6+.9*texture(uNoi,lp*.7).r)*(uSky*.6+uSunC*.35*cached);
    vec3 hot=mix(vec3(.40,.018,.004),vec3(1.25,.105,.012),smoothstep(.10,.75,T));hot=mix(hot,vec3(1.9,.42,.045),smoothstep(.85,1.4,T));w=mix(crust,hot,smoothstep(.10,.46,T))*(.94+.06*sin(uT*1.7+sp0.x));w+=vec3(.12,.008,.0);uDk_=max(uDk_,.75);}
   c=w;p=vec3(sp0,wl);h=wl;c*=mix(uDark,vec3(1.),uDk_);
  }else{
   // relight: sky by openness, sun or moon through the cached shadow, then wet sheen
   float ao=sf/.86,sway1=texture(uT2,uv).r,ck=cached*shadow(p+n*.03);float hard=1.-thin,wk=uEnv.y*mix(.30,1.,hard)*smoothstep(-.1,.5,n.z);
   float pn=texture(uNoi,p.xy*.052).r*.62+texture(uNoi,p.xy*.21+.3).r*.38;float pud=smoothstep(.565,.625,pn+uEnv.y*.05-.05)*uEnv.y*hard*smoothstep(.90,.97,n.z)*(1.-smoothstep(.02,.12,sway1))*(1.-smoothstep(.55,.9,h-wlvl(fl)));
   c*=mix(1.,.56,wk);c=mix(c,c*vec3(.62,.66,.68),pud);n=normalize(mix(n,vec3(0.,0.,1.),pud*.9));vec2 rg=pud>.05&&uEnv.z>.02?rings(p.xy*1.3)*uEnv.z:vec2(0);
   float nl=max(dot(n,SUN),0.);nl=mix(nl,.35+.585*abs(dot(n,SUN)),thin);
   if(p.y>108.){float ny=smoothstep(110.,118.,p.y)*(1.-smoothstep(219.,229.,p.y)),sx=smoothstep(125.,133.,p.x),dy=1.-smoothstep(163.,173.,p.y);c*=mix(vec3(1.),mix(mix(vec3(1.),mix(vec3(.80,.79,.76),vec3(.80,.77,.76),smoothstep(58.,70.,p.x)),dy),vec3(.60,.665,.77),sx),ny);{float sb=smoothstep(219.,229.,p.y);float g3=texture(uNoi,p.xy*vec2(.16,.42)).r;c*=mix(vec3(1.),vec3(.70,.69,.68)*(.80+.40*g3),sb*(1.-thin));}}
   vec3 L=vec3(.38,.45,.54)*uSky*ao*(.80+.10*n.z)*mix(.72,1.,ao)+uSunC*ck*nl*mix(.62,1.05,smoothstep(.25,.95,ao))+vec3(.055,.06,.035)*uSky*(.6+.8*fs.b);
   if(p.y>160.){float k9=smoothstep(178.,188.,p.y)*(1.-smoothstep(56.,68.,p.x))*(1.-smoothstep(218.,230.,p.y));L+=vec3(.130,.095,.185)*uSky*ao*k9*2.1;}vec3 em0=vec3(0);if(gw>0.){em0=c*vec3(1.25,.88,.6)*(.10+1.25*max(uEnv.x,uEnv.z*.5))*(.55+.8*texture(uNoi,q*.6+uT*.05).r)*gw;if(p.y>114.){bool cold=p.x>127.&&p.y<224.;float br=.62+.76*texture(uNoi,q*.09+uT*.03).r;em0=c*(cold?vec3(.95,1.05,1.15)*(.06+.75*uEnv.x):p.y>166.&&p.y<(p.x>64.?224.:231.)?(p.x>64.?vec3(1.35,.80,.70):p.y<181.5?vec3(1.15,.95,.75):vec3(1.35,1.0,1.4))*(.62+.75*uEnv.x)*br:vec3(1.25,.88,.6)*(.10+1.25*uEnv.x))*gw;if(cold)L*=1.+.45*gw;}L*=1.-.45*gw;}
   vec3 PL=lights(p,n,.25);vec3 c2=c*L+c*vec3(1.72,1.82,.5)*uSunC/2.75*ck*.24*thin*ao;c2+=c*PL*.85;if(p.y>162.&&fl.z>.01){float fk=fl.z*(.82+.18*sin(uT*2.1+p.x*.7+p.y*.5));c2+=c*vec3(2.7,.34,.045)*fk*fk*(.55+.9*uEnv.x)*(.35+.65*max(0.,1.-n.z*.55))*exp(-max(0.,h-1.5)*.55)*1.7;}
   if(wk>.02){vec3 V=vec3(0.,-CP,SP);vec3 nw=normalize(n+vec3(rg*.22,0.));float fr=.035+.30*pow(1.-max(0.,dot(nw,V)),4.);vec3 sk=vec3(.34,.42,.50)*uSky*(.7+.5*texture(uNoi,p.xy*.03+uT*.004).r);float g2=mix(wk*.55,1.,pud);c2+=sk*fr*g2*ao*(1.+1.5*pud);vec3 H=normalize(SUN+V);c2+=uSunC*ck*pow(max(0.,dot(nw,H)),mix(38.,240.,pud))*g2*mix(.20,1.6,pud);for(int i=0;i<uLn;i++){vec3 d=uLp[i].xyz-p;float r=length(d);float a=max(0.,1.-r/uLp[i].w);if(a<=0.)continue;c2+=uLc[i]*a*pow(max(0.,dot(nw,normalize(d/r+V))),mix(22.,90.,pud))*g2*mix(.16,.75,pud);}}
   c=curve(c2*.80)+em0;{float lm=dot(c,vec3(.3,.59,.11));c*=mix(.80,1.06,smoothstep(.02,.34,lm));}float shd=ck;float sfv=ck*nl;
   vec4 st=texture(uSt,suv(p.xy));float gk=1.-smoothstep(.5,1.6,h-wlvl(fl)-.15);float nz=texture(uNoi,p.xy*.55).r-.5;
   float sc=smoothstep(.12,.75,st.r+nz*.4*step(.02,st.r))*gk;c*=mix(vec3(1.),vec3(.11,.095,.09),sc*.93);float ec=texture(uNoi,p.xy*.42).g;float eb=smoothstep(.35,.95,st.b)*smoothstep(.35,.62,texture(uNoi,p.xy*.9+uT*.03).r+.2*st.b);em+=vec3(1.5,.30,.04)*pow(ec,11.)*eb*gk*1.5;em+=vec3(.35,.07,.01)*pow(ec,3.)*eb*gk;
   float ic=smoothstep(.25,.7,st.g+nz*.5*step(.02,st.g))*gk;vec3 fc=mix(vec3(.30,.46,.56),vec3(.78,.90,.96),smoothstep(.3,.85,texture(uNoi,p.xy*.113).r*.6+texture(uNoi,p.yx*.271+.3).r*.45+texture(uNoi,p.xy*.53).g*.14))*(uSky*.42+uSunC*.36*sfv);c=mix(c,fc,ic*.85);
   {float oc=0.;for(int i=0;i<uPn;i++){vec2 d=(p.xy-uPush[i].xy)*vec2(1.,1.1);oc=max(oc,exp(-dot(d,d)/(uPush[i].z*uPush[i].z*.20)));}c*=1.-.55*oc*(1.-smoothstep(.0,.9,h-.35));}c*=uDark;c+=PL*.012;
  }
  c+=em;
  // drifting low mist, denser toward the forest and the fall
  float m=texture(uNoi,p.xy*.018+vec2(uT*.006,uT*.002)).r*.6+texture(uNoi,p.xy*.05-vec2(uT*.01,-.004*uT)).r*.4;float dn=smoothstep(.45,.95,m)*(.10+.30*fl.b*0.);float hr=max(h-wlvl(fl),0.);{vec2 fo2=(p.xy-vec2(99.,42.3))*vec2(.32,.42);dn+=exp(-dot(fo2,fo2))*.22*(.6+m);}dn+=uEnv.z*.09*m;
  float fgk=clamp(fs.g*smoothstep(9.,0.,hr*.8)*(th>.008?.35:1.)+uEnv.z*.02,0.,.8);c=mix(c,uFogC*uDark,fgk);
  c=mix(c,uFogC*1.7*uDark,clamp(dn*exp(-hr*.35),0.,.6));
  // cloud sea under the ridge
  float aw=smoothstep(.55,.95,fs.r);if(aw>.01&&h<.85){float dp=.85-h;float cs=texture(uNoi,p.xy*.022+vec2(uT*.004,uT*.0015)).r*.6+texture(uNoi,p.xy*.061-vec2(uT*.006,0.)).r*.4;float k=1.-exp(-dp*(.30+.42*smoothstep(.35,.7,cs)));c=mix(c,uAby*(.72+.75*cs),min(k,.97)*aw);}
  if(h<-.8&&p.x>160.&&p.y<62.)c=mix(c,uAby*.8,clamp(-h*.045,0.,.3)*(1.-aw));
  float sfw=texture(uNoi,vec2((p.x*.8-p.y*.45+q.y*.55)*.055,uT*.006)).r;c+=uSunC*vec3(.345,.325,.264)*uDark*smoothstep(.52,.86,sfw)*.035*uEnv.w;
  o=vec4(c,1.);float dz=((q.y-h*CP)/SP)*CP-h*SP;gl_FragDepth=clamp(dz/200.*.5+.5,0.,1.);}`);
 P.sim=prog(FSV,`in vec2 v;out vec4 o;uniform sampler2D uS,uFld,uSt;uniform vec4 uD[12];uniform int uDn;uniform vec2 uSO,uShift;uniform sampler2D uFldS;void main(){vec2 v0=v+uShift;float inn=step(0.,v0.x)*step(v0.x,1.)*step(0.,v0.y)*step(v0.y,1.);vec2 e=vec2(1./512.,1./320.);vec4 s=texture(uS,v0);vec2 w=v*vec2(44.,28.)+uSO;
  #define LAND(p) step(.5,texture(uFld,(p)/vec2(64.,56.)).z*0.+smoothstep(.0,1.,texture(uFld,(p)/vec2(64.,56.)).w*0.))
  float l=texture(uS,v0-vec2(e.x,0)).r,r=texture(uS,v0+vec2(e.x,0)).r,d=texture(uS,v0-vec2(0,e.y)).r,u=texture(uS,v0+vec2(0,e.y)).r;
  vec4 M=vec4(texture(uFldS,(w-vec2(.086,0))/vec2(192.,280.)).a,texture(uFldS,(w+vec2(.086,0))/vec2(192.,280.)).a,texture(uFldS,(w-vec2(0,.0875))/vec2(192.,280.)).a,texture(uFldS,(w+vec2(0,.0875))/vec2(192.,280.)).a);
  l=mix(l,s.r,M.x);r=mix(r,s.r,M.y);d=mix(d,s.r,M.z);u=mix(u,s.r,M.w); // reflecting banks
  float a=(l+r+d+u)*.25-s.r;float vel=(s.g+a*1.15)*.991;float h=(s.r+vel)*.9985;float fo=s.b*.985+max(0.,abs(a)-.012)*2.2;
  vec4 tf=texture(uFld,w/vec2(192.,280.));vec2 fl=(tf.xy*2.-1.)*2.;fo=mix(fo,texture(uS,v0-fl*.033/vec2(44.,28.)).b*.985+max(0.,abs(a)-.012)*2.2,.9);
  for(int i=0;i<uDn;i++){float k=length(w-uD[i].xy)/uD[i].z;h+=uD[i].w*exp(-k*k*3.);fo+=abs(uD[i].w)*.55*exp(-k*k*2.);}
  float ice=smoothstep(.3,.6,texture(uSt,w/vec2(64.,56.)).g);h*=1.-ice*.3;vel*=1.-ice*.3;o=vec4(clamp(h,-.9,.9),vel,min(fo,1.2),0.)*inn;}`.replace(/  #define.*\n/,''));
 P.stamp=prog(`layout(location=0)in vec4 a;layout(location=1)in vec4 c;out vec2 v;out vec4 k;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;v=q;k=c;gl_Position=vec4((a.xy+q*a.z)/vec2(64.,56.)*2.-1.,0.,1.);}`,`in vec2 v;in vec4 k;out vec4 o;void main(){float r=length(v);float a=1.-smoothstep(.35,1.,r);o=k*a;}`);
 P.fade=prog(FSV,`out vec4 o;uniform vec4 uF;void main(){o=uF;}`);
 // ---- skinned characters
 const SKIN=`layout(location=0)in vec3 aP;layout(location=1)in vec4 aN;layout(location=2)in vec4 aC;layout(location=3)in uvec4 aB;layout(location=4)in vec4 aW;uniform vec4 uB[105];uniform float uPs;
 void skin(out vec3 p,out vec3 n){vec4 q=vec4(aP*32767./uPs,1.);p=vec3(0);n=vec3(0);for(int i=0;i<4;i++){float w=aW[i];if(w>0.){int b=int(aB[i])*3;p+=w*vec3(dot(uB[b],q),dot(uB[b+1],q),dot(uB[b+2],q));n+=w*vec3(dot(uB[b].xyz,aN.xyz),dot(uB[b+1].xyz,aN.xyz),dot(uB[b+2].xyz,aN.xyz));}}n=normalize(n);}`;
 P.ch=prog(SKIN+`out vec3 vP,vN,vQ;centroid out vec4 vC;out float vA;void main(){vec3 p,n;skin(p,n);vP=p;vN=n;vC=aC;vA=aN.w*.5+.5;vQ=aP*4.;gl_Position=proj(p);}`,LIT+WORLD+`in vec3 vP,vN,vQ;centroid in vec4 vC;in float vA;out vec4 o;uniform vec4 uTint,uGhost;uniform vec3 uGlow;uniform float uSunv,uDis,uIce;
 float h3(vec3 p){return texture(uNoi,p.xy*.9+p.z*.37).r;}
 void main(){vec3 n=normalize(vN);float ao=vA*2.-1.;ao=clamp(ao,0.,1.);
  if(uGhost.a>0.){if(uGhost.a<.5&&vP.z<wlvl(texture(uFld,wuv(vP.xy)))+.06)discard;float rim=pow(max(0.,1.-abs(dot(n,vec3(0.,-CP,SP)))),1.6);o=vec4(uGhost.rgb*(.18+1.5*rim),uGhost.a*(.25+.75*rim));return;}
  float mb=vC.a*255.;mb=min(mb,255.);bool em=mb>254.5;float metal=em?0.:floor(mb/16.)/15.,gls=em?0.:mod(mb,16.)/15.;vec3 a=pow(vC.rgb,vec3(2.2))*uTint.rgb;
  float brush=texture(uNoi,vQ.xz*1.9+vQ.y*.7).r-.5;a*=1.+brush*.34;
  if(uDis>0.){float d=h3(vQ);if(d<uDis*.9)discard;if(d<uDis*.9+.05){o=vec4(uGlow*4.,1.);return;}}
  float sh=shadow(vP+n*.025)*uSunv;float nl=dot(n,SUN);float dl=smoothstep(-.12,.95,nl);
  vec3 V=vec3(0.,-CP,SP);vec3 H=normalize(SUN+V);vec3 rfl=reflect(-V,n);
  vec3 amb=mix(vec3(.17,.17,.14),vec3(.42,.47,.55),n.z*.5+.5)*(.28+.72*ao)*1.2*uSky;vec3 L=amb+uSunC*dl*sh*(.35+.65*ao);
  vec3 env=mix(vec3(.09,.10,.07)*uSky,mix(vec3(.30,.36,.46)*uSky,uSunC*.55,smoothstep(.45,.95,dot(rfl,SUN))*(.35+.65*uSunv)),smoothstep(-.35,.55,rfl.z));
  vec3 c=a*L*(1.-metal*.55);c+=a*env*metal*1.9*(.3+.7*ao);float sp=pow(max(0.,dot(n,H)),mix(6.,70.,gls));c+=mix(vec3(.05),a*1.6,metal)*sp*sh*mix(.5,4.,max(gls,uEnv.y*.55))*step(0.,nl)*min(vec3(1.),uSunC*.4);
  float rim=pow(1.00001-max(0.,dot(n,V)),3.);c+=rim*(1.+1.2*uEnv.y)*uSky*vec3(.36,.46,.60)*(.35+.65*ao)*(.45+a*1.2)*1.05;
  if(vP.y>162.){float fk=texture(uFld,wuv(vP.xy)).z;c+=a*vec3(2.2,.34,.06)*fk*(.5+.7*uEnv.x)*(.45+.55*max(0.,-n.z*.4+.6))*exp(-max(0.,vP.z-1.5)*.5);}
  c+=a*lights(vP,n,.35)*.75;c+=lights(vP,n,.0)*rim*.32;
  c=min(c,vec3(6.));c=curve(c);{float q=dot(c,vec3(.3,.59,.11));c=mix(vec3(q),c,.88);}c=pow(c,vec3(1.06));c*=uDark;
  if(uIce>0.){float k=smoothstep(1.-uIce,1.2-uIce,texture(uNoi,vQ.xz*.8+vQ.y).r+.3);c=mix(c,vec3(.45,.68,.8)*(.35+.75*max(0.,n.z))+rim*.5,k*.85);}
  if(em)c=vC.rgb*vC.rgb*2.6*uGlow;
  c=mix(c,uTint.rgb*0.+vec3(1.,.93,.85),uTint.a);
  // below the surface
  vec4 f=texture(uFld,wuv(vP.xy));float wl=wlvl(f);float wd=texture(uFld,wuv(vP.xy)).b;float dw=wl-vP.z;if(dw>0.&&vP.z<wl-.01&&uSunv>-1.){float k=1.-exp(-dw*2.6);c=mix(c*vec3(.55,.85,.82),vec3(.03,.10,.105)*(uSky*.5+uSunC*.2),k);}
  o=vec4(c,1.);}`);
 P.chS=prog(SKIN+`uniform mat4 uSM;void main(){vec3 p,n;skin(p,n);gl_Position=uSM*vec4(p,1.);}`,`void main(){}`);
 // ---- props / debris / magic solids (instanced)
 const INST=`layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec4 m0;layout(location=3)in vec4 m1;layout(location=4)in vec4 m2;layout(location=5)in vec4 aC;layout(location=6)in vec4 aE;`;
 P.pr=prog(INST+`out vec3 vP,vN,vQ;out vec4 vC,vE;void main(){vec4 q=vec4(aP,1.);vec3 p=vec3(dot(m0,q),dot(m1,q),dot(m2,q));mat3 M=mat3(m0.xyz,m1.xyz,m2.xyz);vec3 ia=vec3(dot(m0.xyz,m0.xyz)+dot(m1.xyz,m1.xyz)*0.,1.,1.);vN=normalize(aN*M);vec3 sc=vec3(length(vec3(m0.x,m1.x,m2.x)),length(vec3(m0.y,m1.y,m2.y)),length(vec3(m0.z,m1.z,m2.z)));vec3 nn=aN/(sc*sc);vN=normalize(vec3(dot(m0.xyz,nn),dot(m1.xyz,nn),dot(m2.xyz,nn)));vP=p;vQ=aP*sc;vC=aC;vE=aE;gl_Position=proj(p);}`,LIT+WORLD+`in vec3 vP,vN,vQ;in vec4 vC,vE;out vec4 o;uniform sampler2D uFldS;
 void main(){vec3 n=normalize(vN);vec3 V=vec3(0.,-CP,SP);float ty=vE.a;vec3 a=pow(vC.rgb,vec3(2.2));float rim=pow(1.00001-max(0.,dot(n,V)),2.2);
  float n1=texture(uNoi,vQ.xy*.7+vQ.z*.5).r,n2=texture(uNoi,vQ.zx*2.1+vQ.y).g;float sv=march(vP,16,.45)*mix(.30,1.,texture(uFldS,wuv(vP.xy)).b);float sh=shadow(vP+n*.03)*sv;
  if(ty<.5){a*=.62+.8*n1;a=mix(a,a*1.5,smoothstep(.75,.95,n2)*.4);}else if(ty<1.5){float g=texture(uNoi,vec2(vQ.x*3.+vQ.y*3.,vQ.z*.35)).r;a*=.55+.9*g;}
  vec3 L=mix(vec3(.13,.13,.10),vec3(.36,.42,.52),n.z*.5+.5)*uSky+uSunC*smoothstep(-.1,.95,dot(n,SUN))*sh+lights(vP,n,.3)*.8;vec3 c=pow(curve(a*L),vec3(1.12))*uDark;
  if(ty>1.5&&ty<2.5){float f=texture(uNoi,vQ.xz*.9+vQ.y*.4).g*step(vE.r,vE.b+.01);c=c*.62+a*(.22+.55*rim)+vec3(.8,.95,1.)*pow(f,7.)*.30+pow(max(0.,dot(reflect(-V,n),SUN)),18.)*sh*1.6+vE.rgb*(.15+rim*.9);}else c+=vE.rgb*(.4+1.4*pow(n2,2.));
  float dw=wlvl(texture(uFld,wuv(vP.xy)))-vP.z;if(dw>0.01)c=mix(c*vec3(.55,.85,.82),vec3(.03,.10,.105),1.-exp(-dw*2.6));
  float dis=1.-vC.a;if(dis>0.&&texture(uNoi,vQ.xy*1.3+vQ.z).r<dis)discard;o=vec4(c,1.);}`);
 P.prS=prog(INST+`uniform mat4 uSM;void main(){vec4 q=vec4(aP,1.);gl_Position=uSM*vec4(dot(m0,q),dot(m1,q),dot(m2,q),1.);if(aE.a>2.5)gl_Position=vec4(2.);}`,`void main(){}`);
 // ---- magic volumes: shields, vortices, domes
 P.mg=prog(INST+`out vec3 vP,vN,vQ;out vec4 vC,vE;void main(){vec4 q=vec4(aP,1.);vP=vec3(dot(m0,q),dot(m1,q),dot(m2,q));vN=normalize(vec3(dot(m0.xyz,aN),dot(m1.xyz,aN),dot(m2.xyz,aN)));vQ=aP;vC=aC;vE=aE;gl_Position=proj(vP);}`,WORLD+`in vec3 vP,vN,vQ;in vec4 vC,vE;out vec4 o;uniform sampler2D uDep;uniform vec2 uRes;
 void main(){vec3 n=normalize(vN),V=vec3(0.,-CP,SP);float fr=pow(max(0.,1.-abs(dot(n,V))),2.);float d=texture(uDep,gl_FragCoord.xy/uRes).r;float my=(vP.y*CP-vP.z*SP)/200.*.5+.5;if(my>d)discard;float sf=clamp((d-my)*200./.35*2.,0.,1.);float edge=1.-sf;float an=atan(vQ.y,vQ.x)/6.2832;float ty=vE.a;float k=0.;
  if(ty<.5){vec2 h=vec2(an*8.,vQ.z*3.);float hx=textureLod(uNoi,h*.25+uT*.02,1.).g;k=fr*1.1+edge*.8+pow(hx,3.)*.5;}
  else if(ty<1.5){float z=vQ.z;float s=textureLod(uNoi,vec2(an*2.-uT*1.1+z*1.4,z*.5-uT*.5),0.).r*.6+textureLod(uNoi,vec2(an*6.-uT*1.9+z*2.4,z*.8-uT*.8),0.).r*.55;k=smoothstep(.40,.92,s)*(1.-z*.8)*smoothstep(0.,.12,z)*1.35*smoothstep(.02,.7,abs(dot(n,normalize(vec3(0.,-1.,.35)))));}
  else if(ty<2.5){k=fr*fr*2.4;}
  else{float s=textureLod(uNoi,vec2(an*3.+uT*.3,vQ.z*.6-uT*.5),0.).r;k=pow(max(0.,1.-vQ.z),1.6)*smoothstep(.12,.75,s+.35*(1.-vQ.z))*1.25*smoothstep(.0,.65,abs(n.y))*smoothstep(0.,.06,vQ.z);}
  k*=vC.a;o=vec4(vC.rgb*k*.62,clamp(k*(.42+vE.r),0.,.82));}`);
 // ---- ground decals
 P.dc=prog(`layout(location=0)in vec4 a;layout(location=1)in vec4 c;layout(location=2)in vec4 d;out vec2 q;flat out vec4 A,C,D;uniform sampler2D uFld;void main(){float gz=max(-1.,texture(uFld,a.xy/vec2(192.,280.)).a*8.5-4.85);vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;float r=a.z*1.05;vec2 b=vec2(a.x,a.y*SP+(.5+gz)*CP);q=b+k*vec2(r,r*SP+.7);A=a;C=c;D=d;gl_Position=vec4((q-uCam)/uHalf,0.,1.);}`,WORLD+`in vec2 q;flat in vec4 A,C,D;out vec4 o;uniform float uZ;
 float ring(float r,float R,float w){return smoothstep(w,0.,abs(r-R));}
 void main(){vec2 uv=buv(q);float h=dech(texture(uHgt,uv).r);float th=texture(uT2,uv).g;vec2 g;if(th>.09){float wl;vec4 f;g=solveW(q,wl,f);h=0.;}else{g=vec2(q.x,(q.y-h*CP)/SP);h-=wlvl(texture(uFld,wuv(g)))+.15;}float gk=1.-smoothstep(.55,1.3,h);
  vec2 l=(g-A.xy)/A.z;float ca=cos(A.w),sa=sin(A.w);l=vec2(l.x*ca+l.y*sa,-l.x*sa+l.y*ca);float r=length(l),an=atan(l.y,l.x)/6.2832;if(r>1.)discard;float t=D.y,ty=D.x,k=0.,w=.012+.012/A.z;vec3 c=C.rgb;
  if(ty<.5){ // rune circle
   k=ring(r,.96,w)+ring(r,.90,w*.6)+ring(r,.62,w)+ring(r,.58,w*.5)+ring(r,.28,w*.8);float a2=an+uT*.02;float s=fract(a2*18.)-.5,id=floor(a2*18.);vec2 gq=vec2(s*2.,(r-.76)/.10);float hs=fract(sin(id*91.7+D.w)*4375.5);float gm=min(abs(abs(gq.x)*1.3+gq.y*(hs>.5?1.:-1.)-.1),hs>.3?abs(gq.x):abs(length(gq*vec2(1.3,1.))-.55));k+=smoothstep(.16,.04,gm)*step(abs(gq.y),1.)*step(abs(gq.x),.7);
   for(int i=0;i<3;i++){float th2=float(i)*2.0944-uT*.25;vec2 d=vec2(cos(th2),sin(th2));k+=smoothstep(w*1.3,0.,abs(dot(l,d)-.29))*step(r,.58);k+=smoothstep(w*1.3,0.,abs(dot(l,d)+.29))*step(r,.58);}k+=.10*(1.-r);k*=smoothstep(1.,.9,r/max(t,.01)*.9+.1);}
  else if(ty<1.5){float R=t;k=smoothstep(.045,0.,abs(r-R))*1.5+smoothstep(.22,0.,R-r)*step(r,R)*.42;float nn=textureLod(uNoi,vec2(an*3.,r*.35)+D.w,0.).r*.6+textureLod(uNoi,vec2(an*9.,r*1.3)+D.w,0.).r*.5;k*=smoothstep(.22,.8,nn)*1.35;} // shock ring
  else if(ty<2.5){vec2 w2=l*A.z+vec2(D.w*7.);float nn=texture(uNoi,w2*.16).g,n2=texture(uNoi,w2*.34).g,n3=texture(uNoi,w2*.45).r;float cr=smoothstep(.80,.96,nn)*1.3+.55*smoothstep(.84,.98,n2)*(1.-r);k=cr*smoothstep(1.,.45,r+n3*.35-.1+t*.75)*mix(1.8,.62,smoothstep(.02,.14,t));} // glowing cracks
  else if(ty<3.5){k=smoothstep(1.,.2,r);k*=k;} // soft light
  else if(ty<4.5){float a2=an-uT*D.z*.2+log(r+.02)*.35;float s=textureLod(uNoi,vec2(a2*3.,r*.7+uT*.4),0.).r,s2=textureLod(uNoi,vec2(a2*8.,r*1.9+uT*.7),0.).r;k=smoothstep(.42,.9,s*.8+s2*.3)*smoothstep(1.,.45,r)*smoothstep(.0,.3,r)*1.4;} // vortex
  else if(ty<5.5){k=ring(r,.97,w*1.6)*1.2+.16*step(r,.97)+smoothstep(.05,0.,abs(r-t))*.7*step(r,.97);} // telegraph
  else if(ty<6.5){float b=abs(l.y);k=(ring(b,.93,.05)+.18+smoothstep(.12,0.,abs(l.x-(t*2.-1.)))*.6)*step(b,.97)*smoothstep(1.,.97,abs(l.x));}
  else {float a3=abs(fract(an*6.+uT*.03)-.5);k=ring(r,.93,w)+ring(r,.5+.2*cos(an*37.7),w*1.2)+smoothstep(.02,0.,a3-.01)*step(.5,r)*.6+.08;}
  k=min(k,1.6);o=vec4(c*k*C.a*gk*.62,clamp(k*C.a*gk*.42,0.,.55));}`);
 // ---- particles
 P.pt=prog(`layout(location=0)in vec4 a;layout(location=1)in vec4 c;layout(location=2)in vec4 d;out vec2 u;out vec4 C;out float Z,K;void main(){vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;K=d.w;float spr=floor(d.z);u=(vec2(mod(spr,4.),floor(spr/4.))+k*.5*vec2(1.,-1.)*.97+.5)/4.;vec2 ax=vec2(cos(d.x),sin(d.x));vec2 q=vec2(a.x,a.y*SP+a.z*CP)+ax*k.x*a.w*d.y+vec2(-ax.y,ax.x)*k.y*a.w;C=c;Z=(a.y*CP-a.z*SP)/200.*.5+.5;gl_Position=vec4((q-uCam)/uHalf,0.,1.);}`,`in vec2 u;in vec4 C;in float Z,K;out vec4 o;uniform sampler2D uAt,uDep;uniform vec2 uRes;void main(){vec4 t=texture(uAt,u);float d=texture(uDep,gl_FragCoord.xy/uRes).r;float s=clamp((d-Z)*200.*2./.25+.6,0.,1.);if(s<=0.)discard;float k=t.a*C.a*s;o=vec4(C.rgb*mix(vec3(1.),t.rgb,.8)*k,k*K);}`);
 // ---- ribbons
 P.rb=prog(`layout(location=0)in vec4 a;layout(location=1)in vec4 c;layout(location=2)in vec2 d;out vec4 C;out vec2 U;out float Z,W;void main(){U=vec2(a.w,d.x);W=d.y;C=c;Z=(a.y*CP-a.z*SP)/200.*.5+.5;gl_Position=proj(a.xyz);gl_Position.z=0.;}`,`in vec4 C;in vec2 U;in float Z,W;out vec4 o;uniform sampler2D uNoi,uDep;uniform vec2 uRes;void main(){float d=texture(uDep,gl_FragCoord.xy/uRes).r;if(Z>d+.00056)discard;float k;if(W<.5){float n=texture(uNoi,vec2(U.x*.8,U.y*.55)).r*.6+texture(uNoi,vec2(U.x*2.,U.y*2.3)).r*.5;float e=smoothstep(0.,.25,U.y)*smoothstep(1.,.93,U.y);float n4=texture(uNoi,vec2(U.x*.35,U.y*3.1)).r;k=e*smoothstep(.40,.80,n*.45+n4*.62)*pow(U.y,1.4)*1.25+smoothstep(.075,0.,abs(U.y-.93))*1.7*C.a;}else if(W<1.5){float b=abs(U.y*2.-1.);k=pow(max(0.,1.-b),2.)+smoothstep(.28,0.,b)*1.6;}else{float b=abs(U.y*2.-1.);float n=texture(uNoi,vec2(U.x*.35-uT*1.6,U.y*.4)).r;k=pow(max(0.,1.-b),1.3)*(.35+n*1.3)+smoothstep(.3,0.,b)*1.3;}k*=C.a;o=vec4(C.rgb*k*.75,clamp(k*.45,0.,.7));}`);
 P.shd=prog(FSV,WORLD+`in vec2 v;out vec4 o;void main(){vec2 S=vec2(64.,${TH}),q=v*S;q+=S*floor((uCam-q)/S+.5);float h=dech(texture(uHgt,buv(q)).r),th=texture(uT2,buv(q)).g;vec3 p=vec3(q.x,(q.y-h*CP)/SP,h);vec2 n=texture(uT1,buv(q)).xy*2.-1.;p+=vec3(n,sqrt(max(.05,1.-dot(n,n))))*.24;if(th>.06){float wl;vec4 f;vec2 s=solveW(q,wl,f);if(h<wl)p=vec3(s,wl+.02);}o=vec4(march(p,38,.22));}`);
 // rain lives in the world: every drop owns a landing point, falls to it, then splashes there
 P.rain=prog(WORLD+`out float A,Z,M,Rt;out vec2 U;float hs(float n){return fract(sin(n*91.17)*47453.5453);}
 void main(){float id=float(gl_InstanceID);float sn=step(hs(id*3.7+.21),smoothstep(122.,134.,uCam.x)*smoothstep(80.,90.,uCam.y)*(1.-smoothstep(170.,176.,uCam.y)));float c=uT*(1.15+.35*hs(id+.4))*mix(1.,.17,sn)+hs(id)*7.,n=floor(c),t=fract(c);vec2 S=uHalf*2.+vec2(4.,9.);
  vec2 l=vec2(hs(id*1.31+n*3.17),hs(id*2.07+n*5.71))*S;l+=S*floor((uCam-vec2(0.,2.)-l)/S+.5);
  vec2 uv=buv(l);float h=dech(textureLod(uHgt,uv,0.).r),th=textureLod(uT2,uv,0.).g,leaf=textureLod(uT2,uv,0.).r;th=th*th*3.;bool wat=th>.05;if(wat)h+=th*SP;vec3 g=vec3(l.x,(l.y-h*CP)/SP,h);vec2 nn=textureLod(uT1,uv,0.).xy*2.-1.;
  vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1);U=k*2.-1.;const float F=.62;vec3 w=vec3(.16,.03,-1.);
  if(sn>.5){M=2.;float ft=min(t/.8,1.),z=(1.-ft)*7.5;vec3 m=g+vec3(sin(uT*.9+id)*.35+(1.-ft)*1.6,cos(uT*.7+id*1.7)*.25,z);float s=.030+.034*hs(id+.6);vec2 q=vec2(m.x,m.y*SP+m.z*CP)+U*s;A=smoothstep(0.,.12,t)*smoothstep(1.,.82,t)*(wat&&ft>=1.?0.:1.);Z=(m.y*CP-m.z*SP-.08)/200.*.5+.5;gl_Position=vec4((q-uCam)/uHalf,0.,1.);}
  else if(t<F){M=0.;float z=(1.-t/F)*10.;float L=.55+.25*hs(id+.9);vec3 a=g-w*z,b=g-w*(z+L);vec2 qa=vec2(a.x,a.y*SP+a.z*CP),qb=vec2(b.x,b.y*SP+b.z*CP),d=normalize(qb-qa);vec2 q=mix(qa,qb,k.y)+vec2(-d.y,d.x)*(k.x-.5)*.016;A=(.45+.55*hs(id+.2))*smoothstep(10.,7.,z);vec3 m=mix(a,b,k.y);Z=(m.y*CP-m.z*SP-.05)/200.*.5+.5;gl_Position=vec4((q-uCam)/uHalf,0.,1.);}
  else{M=1.;Rt=(t-F)/(1.-F);float flat_=smoothstep(.45,.2,length(nn))*(1.-smoothstep(.10,.35,leaf));A=(1.-Rt)*(wat?.55:mix(.12,1.,flat_))*step(-1.2,h);float s=(wat?.11:.075)*(.7+.6*hs(id+.6));vec2 q=l+vec2(0.,.03)+U*vec2(s,s*1.25);Z=(g.y*CP-g.z*SP-.12)/200.*.5+.5;gl_Position=vec4((q-uCam)/uHalf,0.,A>.02?1.:0.);}}`,`in float A,Z,M,Rt;in vec2 U;out vec4 o;uniform sampler2D uDep;uniform vec2 uRes;void main(){float d=texture(uDep,gl_FragCoord.xy/uRes).r;if(Z>d)discard;float k;if(M>1.5){float r=1.-smoothstep(.25,1.,length(U));o=vec4((uSky*vec3(.86,.92,1.)+vec3(.05))*r*A*.85,r*A*.8);return;}if(M<.5)k=A*(1.-abs(U.x))*sin((U.y*.5+.5)*3.1416)*.34;else{
  // a flat ring hugging the ground and three tiny beads hopping off it
  vec2 e=(U+vec2(0.,.55))*vec2(1.,2.1);float r=length(e);k=smoothstep(.15,0.,abs(r-.15-.7*Rt))*.38*(1.-Rt);for(int i=-1;i<2;i++){vec2 c=vec2(float(i)*.5*Rt,-.55+(2.7*Rt-2.8*Rt*Rt)*(i==0?1.:.7));k+=smoothstep(.13,.03,length(U-c))*.8;}k*=A*.6;}
  o=vec4((uSky*vec3(.60,.72,.86)+.03)*k,k*.35);}`);
 P.dn=prog(FSV,`in vec2 v;out vec4 o;uniform sampler2D uA;uniform vec2 uE;uniform float uK;void main(){vec3 c=vec3(0);for(int j=0;j<2;j++)for(int i=0;i<2;i++){vec3 s=texture(uA,v+(vec2(i,j)*2.-1.)*uE).rgb;if(s.r+s.g+s.b<1e4)c+=clamp(s,0.,60.);}c*=.25;if(uK>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(uK,uK+.9,l);c=min(c,vec3(8.));}o=vec4(c,1.);}`);
 P.up=prog(FSV,`in vec2 v;out vec4 o;uniform sampler2D uA;uniform vec2 uE;void main(){vec3 c=texture(uA,v).rgb*4.;for(int i=0;i<4;i++){vec2 a=vec2(i&1,i>>1)*2.-1.;c+=texture(uA,v+a*uE).rgb*2.;}c+=texture(uA,v+vec2(uE.x*1.6,0)).rgb+texture(uA,v-vec2(uE.x*1.6,0)).rgb+texture(uA,v+vec2(0,uE.y*1.6)).rgb+texture(uA,v-vec2(0,uE.y*1.6)).rgb;o=vec4(c/16.,1.);}`);
 P.post=prog(FSV,`in vec2 v;out vec4 o;uniform sampler2D uA,uBl,uNoi;uniform vec4 uRip[4];uniform vec4 uFade;uniform vec2 uRes;uniform vec3 uHurt;void main(){vec2 u=v;vec2 q=uCam+(v*2.-1.)*uHalf;for(int i=0;i<4;i++){if(uRip[i].w<=0.)continue;vec2 d=q-uRip[i].xy;d.y/=SP;float r=length(d);float k=exp(-pow((r-uRip[i].z)*2.2,2.))*uRip[i].w;u-=normalize(d+1e-4)*k*.012*vec2(uHalf.y/uHalf.x,1.);}
  vec3 c=texture(uA,u).rgb;if(!(c.r+c.g+c.b<1e4))c=texture(uA,u+vec2(2.)/uRes).rgb;c=clamp(c,0.,60.);if(!(c.r+c.g+c.b<1e4))c=vec3(.1);vec3 b=texture(uBl,u).rgb;c+=b*.40;c=max(c,0.);
  {vec3 x=max(vec3(0),c-.72);vec3 a=min(c,vec3(.72))+.28*(1.-exp(-x/.28*.62));float m=max(c.r,max(c.g,c.b));float f=m<.72?m:.72+.28*(1.-exp(-(m-.72)/.28*.45));vec3 h=c*(f/max(m,1e-4));h=mix(h,vec3(f)*vec3(1.,.985,.95),smoothstep(1.8,8.,m)*.75);c=mix(a,h,.62);}
  c=pow(c,vec3(1./2.2));float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.04);c=mix(c*vec3(.96,.985,1.05),c*vec3(1.035,1.,.95),smoothstep(.15,.7,l));c=(c-.5)*1.05+.5+.004;
  vec2 e=(v-.5)*vec2(1.05,1.);float vg=1.-smoothstep(.36,.82,length(e))*.50;c*=vg;c=mix(c,vec3(.45,.02,.0),clamp(uHurt.r*length(e)*length(e)*.9,0.,.5));c=mix(c,uFade.rgb,uFade.a);c+=(texture(uNoi,gl_FragCoord.xy/256.).b-.5)*.008;o=vec4(c,1.);}`);
}
const fsq=()=>gl.drawArrays(gl.TRIANGLES,0,3);
function tex(w,h,ifm,fm,ty,d,o={}){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,ifm,w,h,0,fm,ty,d);tp(o);return t}
function tp(o){const T=gl.TEXTURE_2D;gl.texParameteri(T,gl.TEXTURE_MIN_FILTER,o.min||gl.LINEAR);gl.texParameteri(T,gl.TEXTURE_MAG_FILTER,o.mag||gl.LINEAR);const w=o.rep?gl.REPEAT:gl.CLAMP_TO_EDGE;gl.texParameteri(T,gl.TEXTURE_WRAP_S,w);gl.texParameteri(T,gl.TEXTURE_WRAP_T,w);if(o.mip)gl.generateMipmap(T)}
function itex(img,ifm,fm,o={}){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.texImage2D(gl.TEXTURE_2D,0,ifm,fm,gl.UNSIGNED_BYTE,img);tp(o);return t}
function fbo(t,d){const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);if(t)gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);if(d)gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,d,0);return f}
const T={},F={};let RW=0,RH=0,Qs=1,DPR=1;
function noiseTex(){const N=256,o=new Uint8Array(N*N*4);const h=(x,y,s)=>{let n=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(s,2147483647);n=Math.imul(n^n>>>13,1274126177);return((n^n>>>16)>>>0)/4294967296};
 const vn=(x,y,p,s)=>{const X=Math.floor(x),Y=Math.floor(y);let a=x-X,b=y-Y;a=a*a*(3-2*a);b=b*b*(3-2*b);const w=v=>((v%p)+p)%p;return mix(mix(h(w(X),w(Y),s),h(w(X+1),w(Y),s),a),mix(h(w(X),w(Y+1),s),h(w(X+1),w(Y+1),s),a),b)};
 const fb=(x,y,s,p0,o)=>{let r=0,a=.5,t=0,p=p0;for(let i=0;i<o;i++){r+=a*vn(x*p,y*p,p,s+i);t+=a;a*=.5;p*=2}return r/t};
 const wor=(x,y,p,s)=>{x*=p;y*=p;const X=Math.floor(x),Y=Math.floor(y);let d1=9,d2=9;for(let j=-1;j<2;j++)for(let i=-1;i<2;i++){const a=((X+i)%p+p)%p,b=((Y+j)%p+p)%p;const d=hyp(X+i+.5+.9*(h(a,b,s)-.5)-x,Y+j+.5+.9*(h(a,b,s+7)-.5)-y);if(d<d1){d2=d1;d1=d}else if(d<d2)d2=d}return d2-d1};
 const W=new Float32Array(N*N);for(let y=0;y<N;y++)for(let x=0;x<N;x++){const u=x/N,v=y/N,k=(y*N+x)*4;const r=cl((fb(u,v,1,4,6)-.5)*1.7+.5);const du=(fb(u,v,40,4,3)-.5)*.12,dv=(fb(u,v,50,4,3)-.5)*.12;const e=Math.min(wor(u+du,v+dv,6,3)*1.1,wor(u+dv,v+du,13,9)*1.9+.12);o[k]=r*255;o[k+1]=cl(1-e*1.55)*255;W[y*N+x]=fb(u,v,90,8,4)}
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){const k=(y*N+x)*4;o[k+2]=cl(.5+(W[y*N+(x+1)%N]-W[y*N+(x+N-1)%N])*5)*255;o[k+3]=cl(.5+(W[((y+1)%N)*N+x]-W[((y+N-1)%N)*N+x])*5)*255}return tex(N,N,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,o,{rep:1,mip:1,min:gl.LINEAR_MIPMAP_LINEAR})}
function atlasTex(){const S=1024,C=256,c=document.createElement('canvas');c.width=c.height=S;const g=c.getContext('2d');const cell=(i,f)=>{g.save();g.beginPath();g.rect((i%4)*C,(i>>2)*C,C,C);g.clip();g.translate((i%4)*C+C/2,(i>>2)*C+C/2);f();g.restore()};const rad=(r,s)=>{const q=g.createRadialGradient(0,0,0,0,0,r);for(const[a,b]of s)q.addColorStop(a,b);g.fillStyle=q;g.fillRect(-C/2,-C/2,C,C)};
 seed=99;
 cell(0,()=>rad(124,[[0,'rgba(255,255,255,1)'],[.18,'rgba(255,255,255,.6)'],[.45,'rgba(255,255,255,.16)'],[1,'rgba(255,255,255,0)']]));
 const puff=(n,a)=>{for(let i=0;i<n;i++){const t=R()*6.28,r=Math.sqrt(R())*62,q=rr(20,48);g.save();g.translate(Math.cos(t)*r,Math.sin(t)*r*.9);const d=g.createRadialGradient(-q*.25,-q*.3,0,0,0,q);const l=200+R()*55|0;d.addColorStop(0,`rgba(${l},${l},${l},${a})`);d.addColorStop(.6,`rgba(${l-35},${l-35},${l-30},${a*.6})`);d.addColorStop(1,'rgba(150,150,155,0)');g.fillStyle=d;g.fillRect(-q,-q,q*2,q*2);g.restore()}};
 cell(1,()=>puff(44,.24));cell(2,()=>puff(24,.34));
 cell(3,()=>{const q=g.createLinearGradient(-124,0,124,0);q.addColorStop(0,'rgba(255,255,255,0)');q.addColorStop(.75,'rgba(255,255,255,.9)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.beginPath();g.moveTo(-124,0);g.quadraticCurveTo(60,-13,122,0);g.quadraticCurveTo(60,13,-124,0);g.fill()});
 cell(4,()=>{for(let i=0;i<16;i++){const x=rr(-44,44),h=rr(50,112)*(1-Math.abs(x)/70);const q=g.createLinearGradient(0,96,0,96-h*1.9);q.addColorStop(0,'rgba(255,255,255,.05)');q.addColorStop(.3,'rgba(255,255,255,.40)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.beginPath();g.moveTo(x-19,96);g.bezierCurveTo(x-34,40,x+14,20,x*.4+rr(-14,14),96-h*1.9);g.bezierCurveTo(x+22,20,x+32,52,x+19,96);g.fill()}g.globalCompositeOperation='destination-in';const m=g.createRadialGradient(0,26,14,0,6,112);m.addColorStop(0,'#fff');m.addColorStop(.45,'rgba(255,255,255,.85)');m.addColorStop(.75,'rgba(255,255,255,.28)');m.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=m;g.beginPath();g.rect(-128,-128,256,256);g.fill();g.globalCompositeOperation='source-over'});
 cell(5,()=>{g.fillStyle='#fff';g.beginPath();g.moveTo(-96,8);g.quadraticCurveTo(-30,-64,100,-6);g.quadraticCurveTo(-10,52,-96,8);g.fill();g.strokeStyle='rgba(120,120,120,.8)';g.lineWidth=6;g.beginPath();g.moveTo(-92,8);g.quadraticCurveTo(0,-8,92,-6);g.stroke()});
 cell(6,()=>{g.fillStyle='#fff';g.beginPath();g.moveTo(-60,20);g.lineTo(-14,-60);g.lineTo(70,-26);g.lineTo(38,48);g.closePath();g.fill();g.fillStyle='rgba(120,120,125,1)';g.beginPath();g.moveTo(-60,20);g.lineTo(4,4);g.lineTo(38,48);g.closePath();g.fill()});
 cell(7,()=>{rad(120,[[0,'rgba(255,255,255,0)'],[.72,'rgba(255,255,255,0)'],[.86,'rgba(255,255,255,1)'],[1,'rgba(255,255,255,0)']])});
 cell(8,()=>{rad(60,[[0,'rgba(255,255,255,1)'],[1,'rgba(255,255,255,0)']]);for(let i=0;i<4;i++){g.save();g.rotate(i*Math.PI/4);const L=i%2?70:124;const q=g.createLinearGradient(-L,0,L,0);q.addColorStop(0,'rgba(255,255,255,0)');q.addColorStop(.5,'rgba(255,255,255,1)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.beginPath();g.moveTo(-L,0);g.lineTo(0,-7);g.lineTo(L,0);g.lineTo(0,7);g.fill();g.restore()}});
 cell(9,()=>{g.strokeStyle='#fff';g.lineCap='round';for(let i=0;i<6;i++){g.save();g.rotate(i*Math.PI/3);g.lineWidth=9;g.beginPath();g.moveTo(0,0);g.lineTo(0,-104);g.moveTo(0,-54);g.lineTo(26,-82);g.moveTo(0,-54);g.lineTo(-26,-82);g.stroke();g.restore()}});
 cell(10,()=>{for(let i=0;i<26;i++){const a=R()*6.28,r=R()**.6*92,q=rr(3,12)*(1-r/140);g.fillStyle=`rgba(255,255,255,${rr(.4,1)})`;g.beginPath();g.arc(Math.cos(a)*r,Math.sin(a)*r,q,0,7);g.fill()}});
 cell(11,()=>{g.strokeStyle='#fff';g.lineWidth=7;for(let i=0;i<5;i++){let x=0,y=0,a=i*1.256+R();g.beginPath();g.moveTo(0,0);for(let k=0;k<7;k++){a+=rr(-.8,.8);x+=Math.cos(a)*17;y+=Math.sin(a)*17;g.lineTo(x,y)}g.stroke()}rad(50,[[0,'rgba(255,255,255,.9)'],[1,'rgba(255,255,255,0)']])});
 cell(12,()=>{g.fillStyle='#fff';for(let i=0;i<5;i++){g.save();g.rotate(i*1.2566);g.beginPath();g.ellipse(0,-46,26,46,0,0,7);g.fill();g.restore()}g.fillStyle='#bbb';g.beginPath();g.arc(0,0,18,0,7);g.fill()});
 cell(13,()=>{rad(118,[[0,'rgba(255,255,255,.95)'],[.55,'rgba(255,255,255,.85)'],[.8,'rgba(255,255,255,.35)'],[1,'rgba(255,255,255,0)']])});
 cell(14,()=>{g.fillStyle='#fff';g.beginPath();g.moveTo(-110,0);g.quadraticCurveTo(-20,-30,110,0);g.quadraticCurveTo(-20,30,-110,0);g.fill()});
 cell(15,()=>puff(9,.6));
 return itex(c,gl.RGBA,gl.RGBA,{mip:1,min:gl.LINEAR_MIPMAP_LINEAR})}
function targets(w,h){if(w==RW&&h==RH)return;RW=w;RH=h;cv.width=w;cv.height=h;for(const k in F)if(F[k].size)for(const x of F[k].x||[])gl.deleteTexture(x);
 const hf=gl.HALF_FLOAT,A=gl.RGBA16F;gl.deleteFramebuffer(F.ms);F.ms=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,F.ms);const n=Math.min(4,gl.getParameter(gl.MAX_SAMPLES));for(const r of F.rb||[])gl.deleteRenderbuffer(r);const a=gl.createRenderbuffer(),b=gl.createRenderbuffer();F.rb=[a,b];gl.bindRenderbuffer(gl.RENDERBUFFER,a);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,n,A,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,a);gl.bindRenderbuffer(gl.RENDERBUFFER,b);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,n,gl.DEPTH_COMPONENT24,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,b);
 for(const k of['hdr','dep','b0','b1','b2','b3'])gl.deleteTexture(T[k]);T.hdr=tex(w,h,A,gl.RGBA,hf,null);T.dep=tex(w,h,gl.DEPTH_COMPONENT24,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null,{min:gl.NEAREST,mag:gl.NEAREST});F.hdr=fbo(T.hdr,T.dep);F.fx=fbo(T.hdr);F.b=[];for(let i=0;i<4;i++){const W=Math.max(1,w>>i+1),H=Math.max(1,h>>i+1);T['b'+i]=tex(W,H,A,gl.RGBA,hf,null);F.b.push({f:fbo(T['b'+i]),w:W,h:H,t:T['b'+i]})}}
const U1=(p,k,t,unit,tg)=>{if(p.u[k]===undefined)return;gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t);gl.uniform1i(p.u[k],unit)};
