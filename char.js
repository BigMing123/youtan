// ---------- skeletons: IK poses, foot-planted gait, verlet hair & skirts, ragdolls ----------
const HIP=0,SPI=1,CHE=2,HEAD=3,UAR=4,FAR=5,HAR=6,UAL=7,FAL=8,HAL=9,THR=10,SHR=11,FTR=12,THL=13,SHL=14,FTL=15,HA0=16,SK0=20,WPN=32;
const V=(x,y,z)=>[x,y,z],ad=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sb=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],ml=(a,s)=>[a[0]*s,a[1]*s,a[2]*s],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],ln=a=>Math.hypot(a[0],a[1],a[2]),nm=a=>{const l=ln(a)||1;return[a[0]/l,a[1]/l,a[2]/l]},cr=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],lp=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
// 3x3 row-major
const mv=(m,a)=>[m[0]*a[0]+m[1]*a[1]+m[2]*a[2],m[3]*a[0]+m[4]*a[1]+m[5]*a[2],m[6]*a[0]+m[7]*a[1]+m[8]*a[2]];
const mm=(a,b)=>{const o=new Array(9);for(let i=0;i<3;i++)for(let j=0;j<3;j++)o[i*3+j]=a[i*3]*b[j]+a[i*3+1]*b[3+j]+a[i*3+2]*b[6+j];return o};
const mT=m=>[m[0],m[3],m[6],m[1],m[4],m[7],m[2],m[5],m[8]];
const cols=(x,y,z)=>[x[0],y[0],z[0],x[1],y[1],z[1],x[2],y[2],z[2]];
const eul=(yaw,pit,rol)=>{const a=Math.cos(yaw),b=Math.sin(yaw),c=Math.cos(-pit),d=Math.sin(-pit),e=Math.cos(rol),f=Math.sin(rol);return mm([a,-b,0,b,a,0,0,0,1],mm([1,0,0,0,c,-d,0,d,c],[e,0,f,0,1,0,-f,0,e]))};
const fr2=(d,p)=>{const z=nm(d);let x=cr(p,z);if(ln(x)<1e-4)x=cr([1,.01,0],z);x=nm(x);return cols(x,cr(z,x),z)};// z along d, y toward p
const MESH={},TINT={};
async function loadMesh(n,url){const im=await createImageBitmap(await(await fetch(url)).blob(),{colorSpaceConversion:'none',premultiplyAlpha:'none'});const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0);const d=g.getImageData(0,0,c.width,c.height).data,b=new Uint8Array(d.length/4*3);for(let i=0,j=0;i<d.length;i+=4){b[j++]=d[i];b[j++]=d[i+1];b[j++]=d[i+2]}
 const h=new Int32Array(b.buffer,0,4),nv=h[0],ni=h[1],PS=h[3];const J=[];const jf=new Float32Array(b.buffer,16,120);for(let i=0;i<40;i++)J.push([jf[i*3],jf[i*3+1],jf[i*3+2]]);
 // planar streams back to an interleaved vertex
 let o=16+480;const vb=new Uint8Array(nv*24);for(let k=0;k<24;k++){for(let i=0;i<nv;i++)vb[i*24+k]=b[o+i];o+=nv}const ib=new Uint8Array(ni*4);for(let k=0;k<3;k++){for(let i=0;i<ni;i++)ib[i*4+k]=b[o+i];o+=ni}
 const ix=new Uint32Array(ib.buffer);for(let i=1;i<ni;i++)ix[i]=(ix[i]+ix[i-1])&0xffffff;
 const vao=gl.createVertexArray();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,vb,gl.STATIC_DRAW);const A=(l,s,t,nrm,of,i)=>{gl.enableVertexAttribArray(l);i?gl.vertexAttribIPointer(l,s,t,24,of):gl.vertexAttribPointer(l,s,t,nrm,24,of)};A(0,3,gl.SHORT,true,0);A(1,4,gl.BYTE,true,8);A(2,4,gl.UNSIGNED_BYTE,true,12);A(3,4,gl.UNSIGNED_BYTE,false,16,1);A(4,4,gl.UNSIGNED_BYTE,true,20);
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ix,gl.STATIC_DRAW);gl.bindVertexArray(null);MESH[n]={vao,ni,J,PS}}
// ---- pose tables. weapon position/direction/edge live in chest space (units of a 1.0 rig)
const PK='hx hy hz hyaw hpit hrol sy sp sr np ny wx wy wz dx dy dz ex ey ez om ox oy oz lx ly lz rx ry rz gr gl'.split(' ');
const base=o=>Object.assign({hx:0,hy:0,hz:0,hyaw:0,hpit:0,hrol:0,sy:0,sp:0,sr:0,np:0,ny:0,wx:0,wy:0,wz:0,dx:0,dy:0,dz:1,ex:0,ey:1,ez:0,om:1,ox:0,oy:0,oz:0,lx:0,ly:0,lz:0,rx:0,ry:0,rz:0,gr:.12,gl:-.24},o);
const RDY={
 war:base({hz:-.05,sp:.10,sy:-.12,wx:.10,wy:.30,wz:-.02,dx:.55,dy:.30,dz:.80,ex:.7,ey:.3,ez:-.6,lx:-.07,ly:.10,rx:.06,ry:-.08}),
 mage:base({hz:-.01,sp:.03,wx:.36,wy:.24,wz:-.14,dx:.06,dy:.10,dz:1,om:0,ox:-.30,oy:.20,oz:-.30,gr:0,ly:.05,ry:-.04}),
 gob:base({hz:-.08,sp:.38,np:-.3,wx:.40,wy:.34,wz:-.10,dx:.35,dy:.55,dz:.75,om:0,ox:-.38,oy:.34,oz:-.14,gr:0,lx:-.10,rx:.10,ly:.1,ry:-.06}),
 sha:base({hz:-.05,sp:.32,np:-.25,wx:.40,wy:.30,wz:-.12,dx:.05,dy:.15,dz:1,om:0,ox:-.34,oy:.36,oz:.02,gr:0,lx:-.08,rx:.08}),
 gol:base({hz:-.05,sp:.16,wx:.52,wy:.22,wz:-.50,dz:1,om:0,ox:-.52,oy:.22,oz:-.50,gr:0,lx:-.04,rx:.04}),
 boss:base({hz:-.05,sp:.26,np:-.16,wx:.55,wy:.24,wz:-.42,dz:1,om:0,ox:-.55,oy:.24,oz:-.42,gr:0,lx:-.05,rx:.05})};
// attack clips: [time, pose overrides]; missing keys fall back to the ready pose
const AN={
 slash:{d:.52,h:.20,k:[[.11,{sy:-.95,hyaw:-.25,sp:.12,wx:.26,wy:.14,wz:.10,dx:.75,dy:-.65,dz:.25,ex:-.6,ey:-.7,ez:0,ry:-.18,ly:.18}],[.18,{sy:-.1,sp:.24,hy:.05,wx:.16,wy:.40,wz:-.02,dx:.85,dy:.55,dz:.02,ex:-.5,ey:.85,ez:0,ly:.24,ry:-.2}],[.24,{sy:.65,hyaw:.2,sp:.26,hy:.08,wx:-.04,wy:.42,wz:-.08,dx:-.35,dy:.95,dz:-.05,ex:-.95,ey:-.3,ez:0,ly:.24,ry:-.22}],[.33,{sy:1.0,hyaw:.25,sp:.18,wx:-.18,wy:.26,wz:-.06,dx:-.95,dy:.1,dz:.1,ex:-.1,ey:-1,ez:0,ly:.22,ry:-.2}]]},
 slash2:{d:.5,h:.18,k:[[.08,{sy:.95,hyaw:.2,sp:.12,wx:-.18,wy:.22,wz:.02,dx:-.95,dy:-.25,dz:.2,ex:.2,ey:-1,ez:0}],[.16,{sy:.1,sp:.24,hy:.06,wx:0,wy:.42,wz:-.04,dx:-.65,dy:.75,dz:0,ex:.75,ey:.65,ez:0,ry:.2,ly:-.15}],[.22,{sy:-.6,sp:.22,hy:.08,wx:.12,wy:.42,wz:-.06,dx:.5,dy:.85,dz:0,ex:.85,ey:-.5,ez:0,ry:.24,ly:-.18}],[.31,{sy:-1.0,hyaw:-.2,sp:.14,wx:.24,wy:.2,wz:.02,dx:.95,dy:-.2,dz:.15,ex:-.2,ey:-1,ez:0,ry:.2,ly:-.16}]]},
 over:{d:.78,h:.36,k:[[.2,{hz:.05,sp:-.32,np:.15,wx:.04,wy:.12,wz:.42,dx:.1,dy:-.75,dz:.6,ex:0,ey:-.6,ez:-.75,ly:.2,ry:-.12}],[.3,{hz:.08,sp:-.05,wx:.04,wy:.32,wz:.40,dx:.05,dy:.2,dz:1,ex:0,ey:1,ez:-.2,ly:.3,ry:-.18}],[.37,{hz:-.24,hpit:.25,sp:.62,np:-.4,hy:.12,wx:.04,wy:.44,wz:-.10,dx:0,dy:.95,dz:-.42,ex:0,ey:-.4,ez:-.95,ly:.34,ry:-.26}],[.55,{hz:-.24,hpit:.25,sp:.60,np:-.4,hy:.12,wx:.04,wy:.44,wz:-.10,dx:0,dy:.95,dz:-.40,ex:0,ey:-.4,ez:-.95,ly:.34,ry:-.26}]]},
 leap:{d:.95,h:.52,k:[[.12,{hz:-.26,sp:.5,wx:.12,wy:.24,wz:-.02,dx:.4,dy:-.5,dz:.75,ly:.12,ry:-.16}],[.3,{hz:.05,sp:-.35,hpit:-.1,wx:.04,wy:.12,wz:.44,dx:.05,dy:-.8,dz:.6,ex:0,ey:-.6,ez:-.8,ly:.28,lz:.24,ry:-.30,rz:.32}],[.44,{hz:.05,sp:0,wx:.04,wy:.34,wz:.38,dx:0,dy:.3,dz:.95,ex:0,ey:1,ez:-.3,ly:.30,lz:.2,ry:-.32,rz:.28}],[.53,{hz:-.36,hpit:.3,sp:.75,np:-.5,hy:.14,wx:.04,wy:.44,wz:-.12,dx:0,dy:.9,dz:-.5,ex:0,ey:-.5,ez:-.9,ly:.36,ry:-.34}],[.72,{hz:-.34,hpit:.3,sp:.7,np:-.45,hy:.14,wx:.04,wy:.44,wz:-.12,dx:0,dy:.9,dz:-.48,ex:0,ey:-.5,ez:-.9,ly:.36,ry:-.34}]]},
 spin:{d:.4,loop:1,h:.1,k:[[0,{hz:-.12,sp:.16,wx:.16,wy:.40,wz:-.05,dx:.80,dy:.6,dz:.0,ex:-.6,ey:.8,ez:0,lx:-.12,rx:.12,ly:.08}],[.4,{hz:-.12,sp:.16,wx:.16,wy:.40,wz:-.05,dx:.80,dy:.6,dz:.0,ex:-.6,ey:.8,ez:0,lx:-.12,rx:.12,ly:.08}]]},
 roar:{d:1.0,h:.34,k:[[.16,{hz:-.16,sp:.5,np:.3,wx:.12,wy:.24,wz:-.1,om:0,ox:-.25,oy:.3,oz:-.2}],[.34,{hz:.04,sp:-.34,np:-.45,wx:.46,wy:.02,wz:.34,dx:.35,dy:-.15,dz:.95,om:0,ox:-.56,oy:.02,oz:.26,lx:-.14,rx:.14}],[.74,{hz:.03,sp:-.30,np:-.42,wx:.46,wy:.02,wz:.33,dx:.35,dy:-.15,dz:.95,om:0,ox:-.56,oy:.02,oz:.25,lx:-.14,rx:.14}]]},
 throw:{d:.56,h:.24,k:[[.14,{sy:-.9,sp:-.08,wx:.36,wy:-.08,wz:.34,dx:.3,dy:-.7,dz:.65,om:0,ox:-.2,oy:.46,oz:.1,ly:.2,ry:-.2}],[.24,{sy:.35,sp:.38,hy:.08,wx:.18,wy:.52,wz:.16,dx:.1,dy:.95,dz:.2,om:0,ox:-.42,oy:-.05,oz:-.1,ly:.28,ry:-.26}],[.36,{sy:.6,sp:.42,hy:.08,wx:.02,wy:.42,wz:-.2,dx:-.1,dy:.8,dz:-.5,om:0,ox:-.42,oy:-.12,oz:-.1,ly:.28,ry:-.26}]]},
 punch:{d:.5,h:.2,k:[[.12,{sy:-.7,sp:.1,wx:.3,wy:-.05,wz:0,dx:.6,dy:-.4,dz:.7,om:0,ox:-.3,oy:.3,oz:.05}],[.2,{sy:-.75,sp:.24,hy:.1,wx:.3,wy:-.02,wz:-.02,dx:.6,dy:-.4,dz:.7,om:0,ox:-.12,oy:.62,oz:.05,ly:.3,ry:-.2}],[.32,{sy:-.6,sp:.22,hy:.08,wx:.3,wy:0,wz:-.02,dx:.6,dy:-.4,dz:.7,om:0,ox:-.12,oy:.58,oz:.02,ly:.3,ry:-.2}]]},
 plant:{d:.8,h:.3,k:[[.18,{hz:.03,sp:-.2,wx:.05,wy:.34,wz:.40,dz:1,dx:0,dy:0}],[.3,{hz:-.22,sp:.4,np:-.2,wx:.03,wy:.42,wz:-.06,dz:1,dx:0,dy:.05,ly:.16,ry:-.16}],[.55,{hz:-.2,sp:.36,np:-.2,wx:.03,wy:.42,wz:-.05,dz:1,dx:0,dy:.05,ly:.16,ry:-.16}]]},
 guard:{d:.7,h:.1,k:[[.1,{hz:-.16,sp:.22,wx:.02,wy:.42,wz:.10,dx:-.95,dy:.1,dz:.3,ex:0,ey:1,ez:0,ly:.2,ry:-.2,gl:-.3}],[.5,{hz:-.16,sp:.22,wx:.02,wy:.42,wz:.10,dx:-.95,dy:.1,dz:.3,ex:0,ey:1,ez:0,ly:.2,ry:-.2,gl:-.3}]]},
 dash:{d:.45,h:.05,k:[[.06,{hz:-.16,hpit:.35,sp:.45,np:-.5,wx:.22,wy:.12,wz:-.05,dx:.45,dy:-.75,dz:.35,ly:.3,ry:-.4,rz:.12}],[.34,{hz:-.16,hpit:.35,sp:.45,np:-.5,wx:.22,wy:.12,wz:-.05,dx:.45,dy:-.75,dz:.35,ly:-.36,lz:.12,ry:.3}]]},
 // mage
 cast:{d:.48,h:.18,k:[[.1,{sy:-.45,sp:-.05,wx:.40,wy:.02,wz:.04,dx:.25,dy:-.3,dz:.9,ox:-.26,oy:.34,oz:.05}],[.18,{sy:.35,sp:.22,hy:.05,wx:.22,wy:.52,wz:.02,dx:-.05,dy:.80,dz:.55,ox:-.38,oy:-.05,oz:-.1,ly:.18,ry:-.12}],[.32,{sy:.3,sp:.18,hy:.05,wx:.22,wy:.50,wz:0,dx:-.05,dy:.72,dz:.62,ox:-.38,oy:-.04,oz:-.1,ly:.18,ry:-.12}]]},
 palm:{d:.44,h:.16,k:[[.09,{sy:.5,ox:-.32,oy:.02,oz:.05}],[.16,{sy:-.45,sp:.16,hy:.05,ox:-.10,oy:.56,oz:.10,ly:.18,ry:-.1}],[.3,{sy:-.4,sp:.14,hy:.05,ox:-.10,oy:.54,oz:.10,ly:.18,ry:-.1}]]},
 lift:{d:.95,h:.40,k:[[.2,{hz:-.1,sp:.25,wx:.32,wy:.34,wz:-.2,ox:-.30,oy:.36,oz:-.3}],[.4,{hz:.04,sp:-.22,np:-.3,wx:.36,wy:.24,wz:.38,dx:.05,dy:.05,dz:1,ox:-.38,oy:.2,oz:.50}],[.72,{hz:.04,sp:-.20,np:-.3,wx:.36,wy:.24,wz:.38,dx:.05,dy:.05,dz:1,ox:-.38,oy:.2,oz:.48}]]},
 slam:{d:.72,h:.28,k:[[.16,{hz:.04,sp:-.18,wx:.26,wy:.30,wz:.36,dz:1,ox:-.2,oy:.34,oz:.36}],[.28,{hz:-.18,sp:.32,wx:.20,wy:.44,wz:-.16,dz:1,ox:-.36,oy:.3,oz:-.2,ly:.16,ry:-.12}],[.48,{hz:-.16,sp:.28,wx:.20,wy:.44,wz:-.15,dz:1,ox:-.36,oy:.3,oz:-.2,ly:.16,ry:-.12}]]},
 beam:{d:.3,loop:1,h:.05,k:[[0,{sy:.1,sp:.16,hz:-.06,wx:.20,wy:.50,wz:.04,dx:-.08,dy:.95,dz:.28,om:1,gl:-.30,ly:.2,ry:-.2}],[.3,{sy:.1,sp:.16,hz:-.06,wx:.20,wy:.50,wz:.04,dx:-.08,dy:.95,dz:.28,om:1,gl:-.30,ly:.2,ry:-.2}]]},
 // foes
 chop:{d:.8,h:.42,k:[[.28,{sy:-.6,sp:.05,hz:0,wx:.40,wy:-.05,wz:.42,dx:.2,dy:-.6,dz:.75,ry:-.14,ly:.16}],[.42,{sy:.5,sp:.75,hy:.12,hz:-.14,wx:.14,wy:.56,wz:-.12,dx:-.2,dy:.85,dz:-.4,ly:.3,ry:-.2}],[.56,{sy:.55,sp:.72,hy:.12,hz:-.14,wx:.08,wy:.52,wz:-.18,dx:-.3,dy:.8,dz:-.5,ly:.3,ry:-.2}]]},
 hex:{d:1.0,h:.52,k:[[.36,{sp:.02,np:-.1,wx:.42,wy:.2,wz:.36,dx:.05,dy:-.1,dz:1,ox:-.42,oy:.2,oz:.4}],[.52,{sy:.3,sp:.42,hy:.06,wx:.22,wy:.56,wz:.05,dx:0,dy:.7,dz:.65,ox:-.36,oy:.1,oz:0,ly:.2}],[.7,{sy:.3,sp:.42,hy:.06,wx:.22,wy:.56,wz:.05,dx:0,dy:.7,dz:.65,ox:-.36,oy:.1,oz:0,ly:.2}]]},
 pound:{d:1.35,h:.74,k:[[.45,{hz:.05,sp:-.42,hpit:-.1,wx:.30,wy:.14,wz:.78,ox:-.30,oy:.14,oz:.78,np:.2}],[.62,{hz:.06,sp:-.36,wx:.24,wy:.24,wz:.80,ox:-.24,oy:.24,oz:.80}],[.74,{hz:-.26,hpit:.32,sp:.72,np:-.6,wx:.22,wy:.52,wz:-.44,ox:-.22,oy:.52,oz:-.44,ly:.1,ry:-.1}],[1.0,{hz:-.26,hpit:.32,sp:.70,np:-.6,wx:.22,wy:.52,wz:-.44,ox:-.22,oy:.52,oz:-.44,ly:.1,ry:-.1}]]},
 swipe:{d:1.15,h:.58,k:[[.4,{sy:-1.0,hyaw:-.3,sp:.1,wx:.72,wy:-.10,wz:.10,ox:-.3,oy:.4,oz:-.2,ry:-.16}],[.52,{sy:-.1,sp:.38,wx:.55,wy:.62,wz:-.18,ox:-.5,oy:.1,oz:-.3,ry:.12,ly:-.05}],[.62,{sy:.85,hyaw:.3,sp:.38,wx:.10,wy:.70,wz:-.22,ox:-.6,oy:-.1,oz:-.3,ry:.16,ly:-.08}],[.8,{sy:1.05,hyaw:.3,sp:.32,wx:-.1,wy:.60,wz:-.2,ox:-.6,oy:-.1,oz:-.3,ry:.16,ly:-.08}]]},
 bellow:{d:1.7,h:.55,k:[[.3,{hz:-.14,sp:.55,np:.3,wx:.45,wy:.3,wz:-.5,ox:-.45,oy:.3,oz:-.5}],[.55,{hz:.04,sp:-.32,np:-.35,wx:.78,wy:-.02,wz:-.05,ox:-.78,oy:-.02,oz:-.05,lx:-.08,rx:.08}],[1.25,{hz:.03,sp:-.28,np:-.35,wx:.78,wy:-.02,wz:-.05,ox:-.78,oy:-.02,oz:-.05,lx:-.08,rx:.08}]]},
 flail:{d:.7,loop:1,h:9,k:[[0,{hz:.16,hpit:-.95,sp:-.25,np:.3,wx:.52,wy:.10,wz:.38,dx:.6,dy:.2,dz:.75,om:0,ox:-.55,oy:.05,oz:.45,lx:-.12,ly:.52,lz:.52,rx:.12,ry:.36,rz:.70}],[.35,{hz:.16,hpit:-1.1,sp:-.1,np:.2,wx:.50,wy:.30,wz:.20,dx:.6,dy:.5,dz:.6,om:0,ox:-.55,oy:-.12,oz:.30,lx:-.12,ly:.40,lz:.72,rx:.12,ry:.52,rz:.50}],[.7,{hz:.16,hpit:-.95,sp:-.25,np:.3,wx:.52,wy:.10,wz:.38,dx:.6,dy:.2,dz:.75,om:0,ox:-.55,oy:.05,oz:.45,lx:-.12,ly:.52,lz:.52,rx:.12,ry:.36,rz:.70}]]},
 getup:{d:.55,h:9,k:[[.05,{hz:-.36,hpit:-.5,sp:.3,ly:.30,ry:.2,wz:-.35,oz:-.35}],[.25,{hz:-.34,hpit:.2,sp:.6,np:-.3,ly:.12,ry:-.18,wz:-.3,oz:-.3}]]},
 hurt:{d:.32,h:9,k:[[.07,{sp:-.35,np:.35,hy:-.08,hz:-.06}],[.18,{sp:-.15,np:.1,hy:-.05,hz:-.05}]]}
};
const dirKeys={dx:1,dy:1,dz:1,ex:1,ey:1,ez:1};
function clipPose(an,t,rdy,out){const K=an.k,D=an.d;if(an.loop)t%=D;let a=null,b=null,ta=0,tb=D;for(let i=0;i<K.length;i++){if(K[i][0]<=t){a=K[i];ta=a[0]}else{b=K[i];tb=b[0];break}}let f=cl((t-ta)/Math.max(.001,tb-ta));const fast=tb-ta<.13;f=fast?f*(.55+.45*f):f*f*(3-2*f);const A=a?a[1]:null,B=b?b[1]:null;for(const k of PK){const x=A&&k in A?A[k]:rdy[k],y=B&&k in B?B[k]:rdy[k];out[k]=x+(y-x)*f}return out}
// ---- rig instance
class Rig{constructor(mesh,rdy,sc=1){this.m=MESH[mesh];this.J=this.m.J;this.rk=rdy;this.sc=sc;this.k=this.J[UAR][2]/1.40*1;this.B=new Float32Array(420);this.wM=new Float32Array(12);this.P={...RDY[rdy]};this.ph=0;this.w=[];this.an=null;this.at=0;this.old=null;this.bl=1;this.t=R()*9;this.lean=0;this.rag=null;this.hair=null;this.sk=null;this.gait=0;const J=this.J;this.k={war:1,mage:1,gob:.74,sha:.74,gol:1.25,boss:1.9}[rdy];this.arm=ln(sb(J[FAR],J[UAR]));this.fore=ln(sb(J[HAR],J[FAR]));this.th=ln(sb(J[SHR],J[THR]));this.sh=ln(sb(J[FTR],J[SHR]));this.jw=J.map(a=>a.slice())}
 play(n,sp=1){this.old={...this.P};this.bl=0;this.an=AN[n];this.an_n=n;this.at=0;this.asp=sp}
 stop(){if(this.an){this.old={...this.P};this.bl=0;this.an=null}}
 // u: {x,y,z,a(yaw),vx,vy,gnd}
 update(dt,u){if(this.rag)return this.ragStep(dt,u);this.t+=dt;const J=this.J,rd=RDY[this.rk],P=this.P,k=this.k;let T=this.tmp||(this.tmp={});
  if(this.an){this.at+=dt*this.asp;if(!this.an.loop&&this.at>=this.an.d){this.old={...P};this.bl=0;this.an=null}}
  if(this.an)clipPose(this.an,this.at,rd,T);else for(const q of PK)T[q]=rd[q];
  const br=Math.sin(this.t*1.9);if(!this.an){T.sp+=br*.018;T.wz+=br*.012;T.oz+=br*.012;T.np-=br*.015;T.ny+=Math.sin(this.t*.6)*.12;T.hx+=Math.sin(this.t*.8)*.012}
  this.bl=Math.min(1,this.bl+dt/(this.an?.06:.16));for(const q of PK)P[q]=this.bl<1&&this.old?mix(this.old[q],T[q],this.bl*this.bl*(3-2*this.bl)):T[q];
  // gait driven by distance travelled so feet stay planted
  const ca=Math.cos(u.a),sa=Math.sin(u.a),v=hyp(u.vx,u.vy),lf=(u.vx*ca+u.vy*sa),lr=(u.vx*sa-u.vy*ca);const run=cl(v/(1.2*k*this.sc));this.gait+=(run*(u.gnd?1:0)-this.gait)*Math.min(1,dt*12);const g=this.gait;const Lc=(1.0+.55*cl(v/5))*k*this.sc*1.25,st=.42;this.ph=(this.ph+v*dt/Lc)%1;const bob=Math.sin(this.ph*4*Math.PI+.6);
  let fx=[P.lx,P.ly,P.lz],fy=[P.rx,P.ry,P.rz];if(g>.01){const amp=Lc*st/2/this.sc/k,dl=v>.01?[lr/v,lf/v]:[0,1];const ft=(ph,s)=>{ph%=1;let y,z;if(ph<st){y=1-2*ph/st;z=0}else{const q=(ph-st)/(1-st);y=-Math.cos(q*Math.PI);z=Math.sin(q*Math.PI)**.9*(.20+.10*cl(v/5));}return[s*-.03+dl[0]*y*amp,dl[1]*y*amp,z]};const a=ft(this.ph,-1),b=ft(this.ph+.5,1);fx=lp(fx,a,g);fy=lp(fy,b,g)}
  const sw=Math.sin(this.ph*2*Math.PI)*g,fwd=v>.1?lf/v:0;const acc=this.an?.3:1;
  const Hr=eul(P.hyaw+sw*.14*fwd,P.hpit+g*.10*fwd,P.hrol+sw*.03),hz=P.hz+g*(-.045+bob*.028);if(!u.gnd){fx[2]+=.12;fy[2]+=.20;fy[1]-=.14}
  const hp=[J[HIP][0]+P.hx*k,J[HIP][1]+P.hy*k,J[HIP][2]+hz*k];const Sr=mm(Hr,eul(P.sy*.45-sw*.16*fwd,P.sp*.5+g*.09*fwd*acc,P.sr)),Cr=mm(Hr,eul(P.sy-sw*.30*fwd*acc,P.sp+g*.16*fwd*acc,P.sr)),Nr=mm(Hr,eul(P.sy*.35+P.ny,P.np+P.sp*.45,0));
  const X=this.X||(this.X=[]);const sp=ad(hp,mv(Hr,sb(J[SPI],J[HIP]))),ch=ad(sp,mv(Sr,sb(J[CHE],J[SPI]))),hd=ad(ch,mv(Cr,sb(J[HEAD],J[CHE])));
  X[HIP]=hp;X[SPI]=sp;X[CHE]=ch;X[HEAD]=hd;const M=this.M||(this.M=[]);M[HIP]=Hr;M[SPI]=Sr;M[CHE]=Cr;M[HEAD]=Nr;
  // weapon frame then hands
  const wd=nm(mv(Cr,[P.dx,P.dy,P.dz])),we=mv(Cr,[P.ex,P.ey,P.ez]);const kb=k*(this.wb||1);let wp=ad(ch,mv(Cr,[P.wx*k+(this.rk=='war'||this.rk=='mage'?0:0),P.wy*k,P.wz*k]));if(g>.01&&!this.an){wp=ad(wp,mv(Cr,[0,-sw*.07*k,bob*.015*k]))}
  const shR=ad(ch,mv(Cr,sb(J[UAR],J[CHE]))),shL=ad(ch,mv(Cr,sb(J[UAL],J[CHE])));
  const hr=this.ik(shR,ad(wp,ml(wd,P.gr*kb)),this.arm,this.fore,mv(Cr,[.75,-.75,-.75]),UAR,mv(Cr,[1,0,0]));wp=sb(hr,ml(wd,P.gr*kb));
  const on=ad(wp,ml(wd,P.gl*kb)),of=ad(ch,mv(Cr,[P.ox*k,P.oy*k+(g>.01&&!this.an?sw*.10*k:0),P.oz*k]));this.ik(shL,lp(of,on,P.om),this.arm,this.fore,mv(Cr,[-.75,-.75,-.75]),UAL,mv(Cr,[-1,0,0]));
  const hR=ad(hp,mv(Hr,sb(J[THR],J[HIP]))),hL=ad(hp,mv(Hr,sb(J[THL],J[HIP])));const fR=[J[FTR][0]+fy[0]*k,J[FTR][1]+fy[1]*k,J[FTR][2]+fy[2]*k],fL=[J[FTL][0]+fx[0]*k,J[FTL][1]+fx[1]*k,J[FTL][2]+fx[2]*k];
  // uneven ground under each foot
  if(u.gnd&&u.gf){const W=q=>[u.x+(sa*q[0]+ca*q[1])*this.sc,u.y+(-ca*q[0]+sa*q[1])*this.sc];let a=W(fR),b=W(fL);fR[2]+=cl(u.gf(a[0],a[1])-u.z,-.12,.2)/this.sc;fL[2]+=cl(u.gf(b[0],b[1])-u.z,-.12,.2)/this.sc}
  this.ik(hR,fR,this.th,this.sh,mv(Hr,[.18,1,0]),THR);this.ik(hL,fL,this.th,this.sh,mv(Hr,[-.18,1,0]),THL);
  const tp=(z)=>eul(P.hyaw*.5,cl(z*1.6,0,.7),0);M[FTR]=tp(fy[2]);M[FTL]=tp(fx[2]);
  // to world
  const Wm=[sa,ca,0,-ca,sa,0,0,0,1],sc=this.sc,o=[u.x,u.y,u.z];this.Wm=Wm;this.org=o;const B=this.B;for(let i=0;i<16;i++){this.emit(i,mm(Wm,M[i]),ad(o,ml(mv(Wm,X[i]),sc)))}
  let wx=nm(sb(we,ml(wd,dot(we,wd)))),wy=cr(wd,wx);const Wr=mm(Wm,cols(wx,wy,wd));const wo=ad(o,ml(mv(Wm,wp),sc));this.wR=Wr;this.wO=wo;const ws=sc*kb;for(let r=0;r<3;r++){this.wM[r*4]=Wr[r*3]*ws;this.wM[r*4+1]=Wr[r*3+1]*ws;this.wM[r*4+2]=Wr[r*3+2]*ws;this.wM[r*4+3]=wo[r]}
  this.cloth(dt)}
 wpt(a,b=0){const s=this.sc*this.k*(this.wb||1);return ad(this.wO,mv(this.wR,[b*s,0,a*s]))}
 emit(i,Rm,p){const J=this.J[i],s=this.sc,B=this.B,q=mv(Rm,J);for(let r=0;r<3;r++){const o=(i*3+r)*4;B[o]=Rm[r*3]*s;B[o+1]=Rm[r*3+1]*s;B[o+2]=Rm[r*3+2]*s;B[o+3]=p[r]-q[r]*s}this.jw[i]=p;(this.Rw||(this.Rw=[]))[i]=Rm}
 ik(a,t,l1,l2,pole,b,wrist){let d=sb(t,a),L=ln(d);const mx=(l1+l2)*.997;if(L>mx){t=ad(a,ml(d,mx/L));d=sb(t,a);L=mx}L=Math.max(L,Math.abs(l1-l2)+.02);const dn=nm(d);let p=sb(pole,ml(dn,dot(pole,dn)));p=nm(p);const c=cl((l1*l1+L*L-l2*l2)/(2*l1*L),-1,1),s=Math.sqrt(1-c*c);const e=ad(a,ad(ml(dn,l1*c),ml(p,l1*s)));this.X[b]=a;this.X[b+1]=e;this.X[b+2]=t;const J=this.J,rp=b<THR?[Math.sign(J[b][0])*.75,-.75,-.75]:[Math.sign(J[b][0])*.18,1,0];const F=(d0,p0,d1,p1)=>mm(fr2(d1,p1),mT(fr2(d0,p0)));this.M[b]=F(sb(J[b+1],J[b]),rp,sb(e,a),pole);this.M[b+1]=F(sb(J[b+2],J[b+1]),rp,sb(t,e),pole);this.M[b+2]=this.M[b+1];return t}
 // ---- hair & skirt: verlet chains with inertia, wind and leg/back collision
 cloth(dt){const J=this.J,sc=this.sc,Rh=this.Rw[HIP],Rd=this.Rw[HEAD];const h=Math.min(dt,.034),fr=.965;const wind=[Math.sin(this.t*1.3)*.5+.5,Math.sin(this.t*.9)*.3,0];
  if(this.rk=='war'||this.rk=='mage'){if(!this.hair){this.hair=[1,2,3,4].map(i=>{const p=ad(this.jw[HEAD],ml(mv(Rd,sb(i<4?J[HA0+i]:ad(J[HA0+3],[0,-.01,-.18]),J[HEAD])),sc));return{p,q:p.slice()}});this.hl=[1,2,3,4].map(i=>ln(sb(i<4?J[HA0+i]:ad(J[HA0+3],[0,-.01,-.18]),J[HA0+i-1]))*sc)}
   const root=ad(this.jw[HEAD],ml(mv(Rd,sb(J[HA0],J[HEAD])),sc)),Rc=this.Rw[CHE],back=nm(mv(Rc,[0,-1,0]));const rd0=this.hr0?ml(sb(root,this.hr0),.68):[0,0,0];this.hr0=root;for(const n of this.hair){if(ln(rd0)<1){n.p=ad(n.p,rd0);n.q=ad(n.q,rd0)}const v=ml(sb(n.p,n.q),fr);n.q=n.p;n.p=ad(ad(n.p,v),[wind[0]*.9*h*h,wind[1]*.9*h*h,-9.8*h*h])}
   for(let it=0;it<5;it++){let pr=root;this.hair.forEach((n,i)=>{let d=sb(n.p,pr),l=ln(d)||1e-4;const f=(l-this.hl[i])/l;if(i){n.p=sb(n.p,ml(d,f*.5));this.hair[i-1].p=ad(this.hair[i-1].p,ml(d,f*.5))}else n.p=sb(n.p,ml(d,f));
     // stay outside the back armour
     const c=lp(this.jw[HIP],this.jw[CHE],i==0?1.15:i==1?.75:i==2?.35:.0);const q=dot(sb(n.p,c),back),need=(.205+(i>1?.02:0))*sc;if(q<need)n.p=ad(n.p,ml(back,need-q));const sd=nm(mv(Rc,[1,0,0])),e=dot(sb(n.p,c),sd);if(Math.abs(e)>.16*sc)n.p=sb(n.p,ml(sd,(e-Math.sign(e)*.16*sc)*.6));pr=n.p})}
   let pr=root;for(let i=0;i<4;i++){const rd=sb(i<3?J[HA0+i+1]:ad(J[HA0+3],[0,-.01,-.18]),J[HA0+i]);const Rm=mm(fr2(sb(this.hair[i].p,pr),mv(Rc,[0,-1,.2])),mT(fr2(rd,[0,-1,.2])));this.emit(HA0+i,Rm,pr);pr=this.hair[i].p}}
  if(this.rk!='gol'&&this.rk!='boss'){const long=this.rk=='mage',end=long?.075:this.rk=='gob'||this.rk=='sha'?.40:.50;const K=this.k;if(!this.sk)this.sk=[];
   for(let i=0;i<6;i++){const a0=J[SK0+i*2],a1=J[SK0+i*2+1],o=nm([a0[0],a0[1],0]),a2=[a1[0]+o[0]*.08*K*(long?1.4:.4),a1[1]+o[1]*.08*K*(long?1.4:.4),end];const W=q=>ad(this.jw[HIP],ml(mv(Rh,sb(q,J[HIP])),sc));const w0=W(a0),w1=W(a1),w2=W(a2);let s=this.sk[i];if(!s||hyp(s[0].p[0]-w1[0],s[0].p[1]-w1[1])>1.2)s=this.sk[i]=[{p:w1,q:w1.slice()},{p:w2,q:w2.slice()}];const L=[ln(sb(w1,w0)),ln(sb(w2,w1))],tg=[w1,w2];
    s.forEach((n,j)=>{const v=ml(sb(n.p,n.q),.90);n.q=n.p;n.p=ad(ad(n.p,v),[wind[0]*1.6*h*h,wind[1]*1.6*h*h,-7*h*h]);n.p=lp(n.p,tg[j],j?.10:.22)});
    for(let it=0;it<3;it++){let pr=w0;for(let j=0;j<2;j++){const n=s[j];// legs push the cloth
      for(const[A,B]of[[THR,SHR],[SHR,FTR],[THL,SHL],[SHL,FTL]]){const a=this.jw[A],b=this.jw[B],ab=sb(b,a),t=cl(dot(sb(n.p,a),ab)/dot(ab,ab)),c=ad(a,ml(ab,t));let d=sb(n.p,c);d[2]=0;const l=ln(d),r=(long?.13:.125)*K*sc;if(l<r)n.p=ad(n.p,ml(l>1e-3?d:mv(Rh,o),(r-l)/(l||1)))}
      let d=sb(n.p,pr),l=ln(d)||1e-4;n.p=sb(n.p,ml(d,(l-L[j])/l));pr=n.p}}
    const wo=mv(Rh,o);const R1=mm(fr2(sb(s[0].p,w0),wo),mT(fr2(sb(a1,a0),o))),R2=mm(fr2(sb(s[1].p,s[0].p),wo),mT(fr2(sb(a2,a1),o)));this.emit(SK0+i*2,R1,w0);this.emit(SK0+i*2+1,R2,s[0].p)}}}
 // ---- ragdoll
 die(imp,at){const w=this.jw,ids=[HIP,CHE,HEAD,UAR,FAR,HAR,UAL,FAL,HAL,THR,SHR,FTR,THL,SHL,FTL];const top=ad(w[HEAD],ml(mv(this.Rw[HEAD],[0,0,1]),.16*this.k*this.sc));const N=ids.map((b,i)=>{const p=b==HEAD?top:w[b].slice();return{b,p,q:p.slice(),r:(b==CHE||b==HIP?.14:b==HEAD?.13:.07)*this.k*this.sc}});const h=1/60;for(const n of N){const d=sb(n.p,at),l=ln(d)+.35,f=cl(1.25-l*.42,.45,1.25);n.q=sb(n.p,ml(imp,h*f*(n.b==CHE||n.b==HEAD?1.1:n.b==HIP?1:.85)))}
  const I={};ids.forEach((b,i)=>I[b]=i);const C=[];const c=(a,b,s=1)=>C.push([I[a],I[b],ln(sb(N[I[a]].p,N[I[b]].p)),s]);c(HIP,CHE);c(CHE,HEAD);c(CHE,UAR);c(CHE,UAL);c(UAR,UAL);c(HEAD,UAR,.6);c(HEAD,UAL,.6);c(HIP,THR);c(HIP,THL);c(THR,THL);c(CHE,THR);c(CHE,THL);c(UAR,HIP);c(UAL,HIP);c(UAR,THL);c(UAL,THR);c(UAR,FAR);c(FAR,HAR);c(UAL,FAL);c(FAL,HAL);c(THR,SHR);c(SHR,FTR);c(THL,SHL);c(SHL,FTL);
  this.rag={N,C,I,t:0,wp:{p:this.wO.slice(),R:this.wR}};this.hR0=mm(mT(this.Rw[HEAD]),this.Rw[CHE])}
 ragStep(dt,u){const G=this.rag,N=G.N;G.t+=dt;{const c=N[1],wl=waterAt(c.p[0],c.p[1]);if(!G.wet&&wl>-9&&c.p[2]<wl+.1){G.wet=1;const v=Math.min(1.6,Math.abs(c.p[2]-c.q[2])*60*.16+.5);splash(c.p[0],c.p[1],34,5*v);wave(c.p[0],c.p[1],.55,-.5*v);plume(c.p[0],c.p[1],.7*v);snd('splash',.8)}}const n=2,h=dt/n;for(let s=0;s<n;s++){for(const a of N){let v=sb(a.p,a.q);const wl=waterAt(a.p[0],a.p[1]);const sub=wl>-9?cl((wl-a.p[2])/.2):0;const damp=sub>0?.94:.998;v=ml(v,damp);a.q=a.p;a.p=ad(a.p,[v[0],v[1],v[2]+(-9.8+sub*10.6)*h*h])}
   for(let it=0;it<7;it++){for(const[a,b,L,k]of G.C){const A=N[a],B=N[b],d=sb(B.p,A.p),l=ln(d)||1e-4,f=(l-L)/l*.5*k;A.p=ad(A.p,ml(d,f));B.p=sb(B.p,ml(d,f))}
    // knees and elbows keep a minimum opening
    for(const[a,b,m]of[[THR,FTR,.55],[THL,FTL,.55],[UAR,HAR,.5],[UAL,HAL,.5],[SHR,SHL,0]]){const A=N[G.I[a]],B=N[G.I[b]],L=m?(m*(a==THR||a==THL?this.th+this.sh:this.arm+this.fore)*this.sc):.14*this.k*this.sc,d=sb(B.p,A.p),l=ln(d)||1e-4;if(l<L){const f=(l-L)/l*.5;A.p=ad(A.p,ml(d,f));B.p=sb(B.p,ml(d,f))}}
    for(const a of N){const g=groundAt(a.p[0],a.p[1])+a.r;if(a.p[2]<g){a.p[2]=g;a.q[0]=mix(a.q[0],a.p[0],.28);a.q[1]=mix(a.q[1],a.p[1],.28);if(it==0&&s==0&&a.q[2]-a.p[2]>.04&&u.thud)u.thud(a.p,a.q[2]-a.p[2])}for(const c of nearRocks(a.p[0],a.p[1])){const dx=a.p[0]-c[0],dy=a.p[1]-c[1],l=hyp(dx,dy),r=c[2]+a.r*.6;if(l<r&&a.p[2]<groundAt(c[0],c[1])+c[3]*.9){a.p[0]=c[0]+dx/l*r;a.p[1]=c[1]+dy/l*r}}}}}
  const p=b=>N[G.I[b]].p,X=sb(p(UAR),p(UAL)),up=sb(p(CHE),p(HIP)),y=nm(cr(up,X)),z=nm(up),x=cr(y,z);const tor=cols(x,y,z);const hx=sb(p(THR),p(THL)),hy=nm(cr(up,hx)),H=cols(cr(hy,z),hy,z);
  // rest torso axis isn't exactly vertical, close enough for cloth-heavy bodies
  this.emit(HIP,H,p(HIP));this.emit(SPI,tor,lp(p(HIP),p(CHE),.4));this.emit(CHE,tor,p(CHE));const hu=sb(p(HEAD),p(CHE));const hz=nm(hu),hx2=nm(sb(x,ml(hz,dot(x,hz))));const nb=ad(p(CHE),ml(hz,ln(sb(this.J[HEAD],this.J[CHE]))*this.sc));this.emit(HEAD,cols(hx2,cr(hz,hx2),hz),nb);
  const J=this.J,F=(b,a,c,pole,rp)=>this.emit(b,mm(fr2(sb(c,a),pole),mT(fr2(sb(J[b+1],J[b]),rp))),a);for(const[b,s]of[[UAR,1],[UAL,-1]]){const rp=[s*.75,-.75,-.75],pl=mv(tor,rp);F(b,p(b),p(b+1),pl,rp);F(b+1,p(b+1),p(b+2),pl,rp);this.emit(b+2,this.Rw[b+1],p(b+2))}for(const[b,s]of[[THR,1],[THL,-1]]){const rp=[s*.18,1,0],pl=mv(H,rp);F(b,p(b),p(b+1),pl,rp);F(b+1,p(b+1),p(b+2),pl,rp);this.emit(b+2,this.Rw[b+1],p(b+2))}
  this.t+=dt;this.cloth(dt)}
}
