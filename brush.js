// Continuous brush: streamed pointer samples, curved centre line, pressure and
// direction-aware bristles. Dry gaps are transparent, never white erasures.
import {clamp,hash} from './art.js?v=5.1';
const mix=(a,b,t)=>a+(b-a)*t;
const distance=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y);
function cat(a,b,c,d,t){return .5*(2*b+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t)}
export const initialBrushState=()=>({at:0,x:0,y:0,nx:0,ny:1,width:0,velocity:0,length:0,ready:false});
function pressure(p){return clamp(p.pressure??.55,.09,1)}
export const INKS={pine:[19,16,12],indigo:[30,55,66],tea:[72,45,26],cinnabar:[144,41,32]};
function widthFor(p,speed,held=0,scale=1){
 // A mouse has no true pressure sensor. Dwell and velocity provide its
 // virtual pressure; genuine pen/touch pressure is preserved.
 const force=pressure(p),slow=1/(1+speed*.96),dwell=clamp(held/290,0,1);
 return clamp((8+force*30)*(.29+.71*slow)+dwell*(5+force*4),3.6,38)*scale;
}
function dryFor(ink,length,speed,force){
 const speedDry=clamp((speed-.34)/1.72,0,1);
 // A fast flick separates the bristles even on a freshly dipped brush.
 return clamp((.73-clamp(ink-length/4200,.03,1))*1.62+speedDry*.77-force*.13,0,.86);
}
function inkColor(ctx,ink,speed=0,dry=0,pigment='pine'){
 const speedWash=clamp((speed-.3)/2.4,0,1),wash=clamp(speedWash*.62+(1-ink)*.25+dry*.16,0,1);
 const base=INKS[pigment]||INKS.pine;const [r,g,b]=base.map((v,i)=>Math.round(v+wash*[72,68,60][i]));ctx.fillStyle='rgb('+r+','+g+','+b+')';ctx.globalAlpha=.99-wash*.18
}
function dot(ctx,p,r,ink,seed,pigment,speed=0){
 const dry=dryFor(ink,0,speed,pressure(p));inkColor(ctx,ink,pigment?speed:0,pigment?dry:0,pigment);ctx.beginPath();
 if(dry<.25){ctx.ellipse(p.x,p.y,r*(speed>.25?.72:.88),r,-.33,0,Math.PI*2)}
 else{
  // Even a dry resting brush leaves a dotted bundle of real bristles.
  for(let j=0;j<23;j++){const o=(j/22*2-1),h=Math.sqrt(Math.max(0,1-o*o));if(hash(j,seed,9)>dry*.57||j%6===0){ctx.ellipse(p.x+o*r*.9,p.y+Math.sin(j*2.3)*r*.18,Math.max(.45,r/31),Math.max(.8,r*h*.62),-.34,0,Math.PI*2);ctx.closePath()}}
 }
 ctx.fill();ctx.globalAlpha=1;
}
function quad(ctx,ax,ay,anx,any,awL,awR,bx,by,bnx,bny,bwL,bwR){
 const l=Math.max(.001,Math.hypot(bx-ax,by-ay)),dx=(bx-ax)/l*.62,dy=(by-ay)/l*.62;
 // Slightly overlap adjacent segments so antialiasing never creates
 // transverse white seams; only the longitudinal bristle gaps remain.
 ctx.moveTo(ax-dx+anx*awL,ay-dy+any*awL);ctx.lineTo(ax-dx+anx*awR,ay-dy+any*awR);
 ctx.lineTo(bx+dx+bnx*bwR,by+dy+bny*bwR);ctx.lineTo(bx+dx+bnx*bwL,by+dy+bny*bwL);ctx.closePath();
}
function strandPatch(ctx,st,next,ink,seed,dry,pigment){
 inkColor(ctx,ink,next.velocity,dry,pigment);ctx.beginPath();
 const a=st.width,b=next.width,nx=next.nx,ny=next.ny;
 if(dry<.18){
  // Continuous filled ribbon with a subtly irregular, organic edge.
  const k=1-0.017*hash(Math.floor(next.length/5),seed,12);
  quad(ctx,st.x,st.y,st.nx,st.ny,-a,a,next.x,next.y,nx,ny,-b*k,b*k);
 }else{
  // Separate bristle tracks curve with the pen. Their openings widen as
  // moisture decreases, revealing the actual paper underneath.
  const count=15,step=2/count;
  for(let j=0;j<count;j++){
   const f=-1+(j+.5)*step,grain=hash(j,seed,22),flow=hash(j,Math.floor(next.length/29),seed+73),flow2=hash(j,Math.floor(next.length/70),seed+9);
   const permanent=j%4===1||j===7,keep=permanent||flow*.6+flow2*.4>dry*.36;
   if(!keep)continue;
   const wiggle1=Math.sin(st.length*.023+j*2.7+seed%31)*.017;
   const wiggle2=Math.sin(next.length*.023+j*2.7+seed%31)*.017;
   const gap=clamp(1-dry*(.56+.24*grain),.27,.98),half=step*gap*(permanent?.72+.32*grain:.47+.30*grain);
   const edge=1-Math.pow(Math.abs(f),7)*.15;
   quad(ctx,st.x,st.y,st.nx,st.ny,(f+wiggle1-half)*a*edge,(f+wiggle1+half)*a*edge,next.x,next.y,nx,ny,(f+wiggle2-half)*b*edge,(f+wiggle2+half)*b*edge)
  }
 }
 ctx.fill();ctx.globalAlpha=1;
}
export function brushPendingFrom(points,tailLength=56){
 if(points.length<3)return 1;
 let total=0,i=points.length-1;
 while(i>1&&total<tailLength){total+=distance(points[i-1],points[i]);i--}
 // One lookahead sample is kept uncommitted for the cubic join.
 return Math.min(points.length-1,i+1)
}
function init(ctx,st,stroke,held=0){
 const p=stroke.points[0];if(!p||st.ready)return;
 const next=stroke.widthScale!==undefined?stroke.points[1]:null,speed=next?distance(p,next)/clamp(next.t-p.t,2,320):0;
 // A moving entry is a tapered contact, not a large disconnected ink ball.
 // Stationary touches still retain their dwell-dependent bloom.
 const entry=next?clamp(.77+held/470,.77,1):1;
 st.x=p.x;st.y=p.y;st.width=widthFor(p,speed*.85,held,stroke.widthScale||1)*entry;st.velocity=speed*.65;st.ready=true;st.at=0;
 if(next){const l=Math.max(.001,distance(p,next));st.nx=-(next.y-p.y)/l;st.ny=(next.x-p.x)/l}
 dot(ctx,p,st.width,stroke.ink,stroke.seed,stroke.pigment,speed)
}
// Draw exactly the requested range, preserving the renderer's cursor. The
// state can be cheaply copied to paint a speculative tail without mutating it.
export function drawBrushTo(ctx,stroke,st,end,{finished=false,held=0}={}){
 const ps=stroke.points;if(!ps.length)return st;
 const firstDwell=ps.length>1?clamp(ps[1].t-ps[0].t-30,0,290):held;
 init(ctx,st,stroke,firstDwell);
 const last=Math.min(end,ps.length-1);
 for(let i=st.at+1;i<=last;i++){
  const a=ps[Math.max(0,i-2)],b=ps[i-1],c=ps[i],d=ps[Math.min(ps.length-1,i+1)];
  const dist=distance(b,c),dt=clamp(c.t-b.t,2,320);
  if(dist<.12){st.at=i;continue}
  const targetSpeed=dist/dt,steps=Math.max(1,Math.ceil(dist/3.8));
  if(c.t-b.t>125&&dist<85){dot(ctx,b,widthFor(b,0,c.t-b.t,stroke.widthScale||1),clamp(stroke.ink-st.length/4200,.035,1),stroke.seed,stroke.pigment)}
  for(let k=1;k<=steps;k++){
   const t=k/steps,x=cat(a.x,b.x,c.x,d.x,t),y=cat(a.y,b.y,c.y,d.y,t),dx=x-st.x,dy=y-st.y,l=Math.hypot(dx,dy);
   if(l<.001)continue;
   const tx=dx/l,ty=dy/l;let nx=-ty,ny=tx;
   if(nx*st.nx+ny*st.ny<-.25){nx=-nx;ny=-ny}
   if(st.length<.01){st.nx=nx;st.ny=ny}
   const speed=mix(st.velocity,targetSpeed,.36),force=mix(pressure(b),pressure(c),t),p={pressure:force};
   let desired=widthFor(p,speed,dt>90?dt-60:0,stroke.widthScale||1);
   if(finished){
    let remaining=dist*(1-t);
    for(let j=i+1;j<ps.length&&remaining<60;j++)remaining+=distance(ps[j-1],ps[j]);
    const release=stroke.endDwell>100?0:clamp((speed-.09)*.65,0,.93);
    desired*=mix(1-release,1,clamp(remaining/42,0,1));
   }
   const width=mix(st.width,desired,.39),length=st.length+l,ink=clamp(stroke.ink-length/4200,.04,1),dry=dryFor(stroke.ink,length,speed,force);
   const next={x,y,nx,ny,width,velocity:speed,length,ready:true,at:i};
   strandPatch(ctx,st,next,ink,stroke.seed,dry,stroke.pigment);
   Object.assign(st,next)
  }
  st.at=i;
 }
 if(finished&&ps.length>1&&stroke.endDwell>100){const lastPoint=ps.at(-1);dot(ctx,lastPoint,widthFor(lastPoint,0,stroke.endDwell,stroke.widthScale||1),clamp(stroke.ink-st.length/4200,.035,1),stroke.seed,stroke.pigment)}
 if(finished&&ps.length===1&&held>0){
  // A stationary held-down tip blooms instead of disappearing.
  dot(ctx,ps[0],widthFor(ps[0],0,held,stroke.widthScale||1),stroke.ink,stroke.seed,stroke.pigment);
 }
 return st
}
export function paintBrush(ctx,stroke){
 const st=initialBrushState();
 let duration=Math.max(0,stroke.duration??((stroke.points.at(-1)?.t-stroke.points[0]?.t)||0));
 drawBrushTo(ctx,stroke,st,stroke.points.length-1,{finished:true,held:duration});
}
export function paintRestingTip(ctx,stroke,held,length=0){
 const p=stroke.points.at(-1);if(!p)return;
 dot(ctx,p,widthFor(p,0,held,stroke.widthScale||1),clamp(stroke.ink-length/4200,.035,1),stroke.seed,stroke.pigment)
}
