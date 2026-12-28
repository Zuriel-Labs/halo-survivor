// Original raster-only workshop. Each cell is an actual transparent bitmap pixel.
// Bake selected V-0025 workshop art to original transparent sprite sheets. No game logic.
const W=160,H=160,CX=80,CY=80,FPS=24;
let STAGES=[];
const style={id:'C',name:'White-Hot Core',life:.35,spread:1.4,wide:8.2,long:9.3,noise:.26,core:1.9,drag:1.0,rate:31,sparks:6,smoke:.75,pal:['#51291f','#aa3d20','#f46c18','#ffb52e','#ffe278','#fffde0']};
function rgba(hex){return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));}
function noise(x,y,z=0){let n=(Math.imul(x+131,374761393)+Math.imul(y+67,668265263)+Math.imul(z+23,1442695041))|0;n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296;}
function phase(t){
 const st=STAGES[0],f=Math.max(0,Math.min(st.dur,t-st.start));
 const sweep=(f%2)<=1?(f%2):2-(f%2);
 return {active:t>=st.start&&t<=st.start+st.dur,angle:Math.PI/2+(2*sweep-1)*Math.PI/4,stage:'sweep'};
}
function plumeFrame(style,t,ctx){
 let s=style,den=new Float32Array(W*H),hot=new Float32Array(W*H),smoke=new Float32Array(W*H),active=phase(t),palette=s.pal.map(rgba),count=0;
 // Advect real raster lobes from prior emission angle: the plume actually bends
 // through the sweep instead of rigidly rotating a flat image.
 for(const st of STAGES){
  let first=Math.max(0,Math.ceil((t-s.life-st.start)*s.rate)),last=Math.min(Math.floor(st.dur*s.rate),Math.floor((t-st.start)*s.rate));
  for(let i=first;i<=last;i++){
   const emit=st.start+i/s.rate,age=t-emit,u=age/s.life;if(u<0||u>1)continue;count++;
   let p=phase(Math.min(emit,st.start+st.dur)),a=p.angle||Math.PI/2;
   let cs=Math.cos(a),sn=Math.sin(a),travel=3.5+55*u,swirl=(noise(i,9,st.rev?2:1)-.5)*s.spread*(2+5*u);
   let drift=Math.sin(i*1.71+u*5.5)*s.spread*u*1.6;if(s.id==='E')drift+=(i%2===0?1:-1)*9.2*Math.pow(u,1.5);
   let x=CX+cs*travel-sn*(swirl+drift),y=CY+sn*travel+cs*(swirl+drift);
   const w=1.35+s.wide*(u**.72)*(.78+.38*noise(i,33)),l=2+s.long*(.30+.70*u)*(.80+.32*noise(i,31));
   const fade=Math.min(1,(1-u)*4.6)*(0.72+.28*noise(i,7));
   let bounds=Math.ceil(Math.max(w,l)*1.6);
   for(let yy=Math.max(0,Math.floor(y-bounds));yy<=Math.min(H-1,Math.ceil(y+bounds));yy++)for(let xx=Math.max(0,Math.floor(x-bounds));xx<=Math.min(W-1,Math.ceil(x+bounds));xx++){
    const dx=xx-x,dy=yy-y,ax=(dx*cs+dy*sn)/l,ay=(-dx*sn+dy*cs)/w;
    // Pixel-scale, time-coherent edge texture and torn tongues.
    const rip=.19*Math.sin(ay*9.2+i*.81)+.13*Math.sin(ax*8.7+i*.6)+s.noise*(noise(xx,yy,Math.floor(emit*18))-.5);
    const q=ax*ax+ay*ay+rip;
    const value=Math.max(0,1.15-q)*fade;
    if(value<=0)continue;const k=yy*W+xx;
    den[k]+=value*.76;hot[k]=Math.max(hot[k],value*s.core*(1-u*.59));
    if(s.smoke&&u>.53)smoke[k]=Math.max(smoke[k],value*s.smoke*(u-.46)*2.2);
   }
  }
 }
 let im=ctx.createImageData(W,H),d=im.data,visible=0;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const k=y*W+x,v=den[k],h=hot[k],n=noise(x,y,Math.floor(t*18));
  if(v<.18){if(smoke[k]>.08){d[k*4]=70;d[k*4+1]=49;d[k*4+2]=41;d[k*4+3]=Math.round(Math.min(130,smoke[k]*180));}continue;}
  // A glowing warm core and irregular cut-out flame lobes. Dark edges are
  // translucent raster pixels; there are no geometric warning outlines.
  let heat=h+.13*Math.min(v,2)+(n-.5)*.23;
  let pi=heat>1.71?5:heat>1.34?4:heat>.93?3:heat>.60?2:heat>.37?1:0;
  if(s.id==='D'&&n>.77&&h>.65)pi=Math.min(5,pi+1);
  if(s.id==='A'&&n<.12&&v<.70)continue;
  if(s.id==='C'&&smoke[k]>.22&&h<.48){const q=k*4;d[q]=82;d[q+1]=59;d[q+2]=51;d[q+3]=Math.round(Math.min(170,v*135));continue;}
  const c=palette[pi],a=Math.round(Math.min(255,Math.max(0,(v-.08)*405)));
  d[k*4]=c[0];d[k*4+1]=c[1];d[k*4+2]=c[2];d[k*4+3]=a;if(a>100)visible++;
 }
 // Independent discrete ember flecks trail from the wave front and evaporate.
 for(const st of STAGES){
  let end=Math.min(st.start+st.dur,t),begin=Math.max(st.start,t-.42);
  for(let i=Math.ceil((begin-st.start)*s.sparks*2);i<=Math.floor((end-st.start)*s.sparks*2);i++){
   let et=st.start+i/(s.sparks*2),age=t-et,u=age/.42;if(u<.08||u>1)continue;
   let a=phase(Math.min(et,st.start+st.dur)).angle,cs=Math.cos(a),sn=Math.sin(a),len=3.5+56*u;
   let side=(noise(i,63,st.rev?1:0)-.5)*(6+22*u)*s.spread/2.4;
   let xx=Math.round(CX+cs*len-sn*side),yy=Math.round(CY+sn*len+cs*side);
   if(xx<0||xx>=W||yy<0||yy>=H)continue;
   let k=(yy*W+xx)*4,c=palette[2+Math.floor(noise(i,82)*3)],alpha=Math.round(210*(1-u));
   if(alpha>15){d[k]=c[0];d[k+1]=c[1];d[k+2]=c[2];d[k+3]=Math.max(d[k+3],alpha);if(s.id==='D'&&xx+1<W){let q=k+4;d[q]=c[0];d[q+1]=c[1];d[q+2]=c[2];d[q+3]=alpha*.66;}}
  }
 }
 ctx.putImageData(im,0,0);return {visible,active:active.active,angle:active.angle,stage:active.stage,emitters:count};
}

// Node baker: raw RGBA frame sequence, converted losslessly by the checked-in Python wrapper.
const fs=require('node:fs');
const dur=+process.argv[2],out=process.argv[3];
if(!Number.isFinite(dur)||dur<1||dur>1.4||!out)throw Error('invalid art bake');
STAGES=[{start:0,dur,rev:false}];
const count=Math.ceil((dur+.42)*FPS)+1;
const frames=Buffer.alloc(W*H*4*count);let frame=0;
const ctx={createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(im){frames.set(im.data,frame*W*H*4)}};
for(frame=0;frame<count;frame++)plumeFrame(style,frame/FPS,ctx);
fs.writeFileSync(out,frames);
console.log(JSON.stringify({duration:dur,count,width:W,height:H,fps:FPS}));
