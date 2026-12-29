// All surface textures are synthesized from seeded noise and strokes.
export function rng(seed=1) { let s=seed>>>0; return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296} }
export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function hash(x,y,s=0){let h=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(s,2246822519)|0;h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295}
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=t=>t*t*(3-2*t);
export function noise(x,y,s=0){let a=Math.floor(x),b=Math.floor(y),u=smooth(x-a),v=smooth(y-b);return mix(mix(hash(a,b,s),hash(a+1,b,s),u),mix(hash(a,b+1,s),hash(a+1,b+1,s),u),v)}
export function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
export function rounded(ctx,x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r)}
export function outline(ctx,shape,x,y,w,h,r=18){ctx.beginPath();if(shape==='round')ctx.ellipse(x+w/2,y+h/2,w/2,h/2,0,0,Math.PI*2);else ctx.roundRect(x,y,w,h,Math.min(r,w/5,h/5))}
const paperCache=new Map();
let landscapeImage=null;
export function setLandscapeImage(img){landscapeImage=img;for(const k of paperCache.keys())if(k.startsWith('landscape:'))paperCache.delete(k)}
export function paperTexture(kind,seed=82,w=640,h=1600){
 const key=kind+":"+seed+":"+w+":"+h;if(paperCache.has(key))return paperCache.get(key);
 const c=canvas(w,h),ctx=c.getContext('2d'),d=ctx.createImageData(w,h),a=d.data;
 const red=kind==='red',aged=kind==='aged',mist=kind==='mist'||kind==='landscape',random=rng(seed);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=(y*w+x)*4,p=noise(x/180,y/210,seed),q=noise(x/48,y/74,seed+7),r=noise(x/13,y/20,seed+17),grain=hash(x,y,seed)-.5;
  const direction=Math.sin((x+y*.32+noise(x/80,y/80,seed+4)*11)/1.6)*.8;
  let n=(p-.5)*9+(q-.5)*6+(r-.5)*3+grain*4+direction*1.7;
  if(red){a[i]=clamp(181+n*2.6,0,255);a[i+1]=clamp(43+n*1.25,0,255);a[i+2]=clamp(33+n*1.2,0,255)}
  else{const t=aged?[233,216,181]:mist?[237,239,229]:[244,239,225],edge=aged?Math.pow(Math.max(Math.abs(x/w-.5),Math.abs(y/h-.5))*2,4)*8:0;a[i]=clamp(t[0]+n-edge,0,255);a[i+1]=clamp(t[1]+n-edge*1.3,0,255);a[i+2]=clamp(t[2]+n*1.3-edge*1.8,0,255)}
  a[i+3]=255
 }
 ctx.putImageData(d,0,0);
 // Dense short pulp strands, sparse long natural fibres.
 ctx.lineCap='round';
 for(let i=0;i<36000;i++){let x=random()*w,y=random()*h,l=2+random()*14,theta=-.65+random()*2.5;ctx.strokeStyle=red?(random()<.5?'rgba(252,213,173,.055)':'rgba(75,10,7,.055)'):(random()<.55?'rgba(255,255,250,.31)':'rgba(150,135,103,.095)');ctx.lineWidth=.3+random()*.8;ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+Math.cos(theta)*l*.4,y+Math.sin(theta)*l*.4,x+Math.cos(theta)*l,y+Math.sin(theta)*l);ctx.stroke()}
 for(let i=0;i<92;i++){let x=random()*w,y=random()*h,l=15+random()*84,theta=random()*Math.PI*2;ctx.strokeStyle=red?'rgba(245,206,133,.18)':'rgba(151,136,104,.115)';ctx.lineWidth=.4+random()*.65;ctx.beginPath();ctx.moveTo(x,y);ctx.bezierCurveTo(x+Math.cos(theta+.9)*l*.32,y+Math.sin(theta+.9)*l*.32,x+Math.cos(theta-.6)*l*.7,y+Math.sin(theta-.6)*l*.7,x+Math.cos(theta)*l,y+Math.sin(theta)*l);ctx.stroke()}
 if(red){for(let i=0;i<3400;i++){const x=random()*w,y=random()*h,size=.25+Math.pow(random(),6)*2.4;ctx.fillStyle=['#d8af62','#e8c471','#b98a48','#f8d594'][i%4];ctx.globalAlpha=.19+random()*.65;ctx.beginPath();ctx.ellipse(x,y,size,size*(.35+random()*.8),random()*3,0,Math.PI*2);ctx.fill()}ctx.globalAlpha=1}
 if(mist){
  // Faint, original ink wash: layered unbroken ridges low on the sheet,
  // softened into the paper. Writing remains the subject.
  const mistRnd=rng(seed+441);
  for(let layer=0;layer<4;layer++){
   const base=h*(.84+layer*.041),amp=(80+layer*19)*Math.min(1,h/1600);
   const ridge=x=>base-amp*(.33+.51*noise(x/(166-layer*19),layer*4,seed+layer*44)+.15*noise(x/40,layer*8,seed+layer*19)+.05*noise(x/9,layer*5,seed+layer*22));
   const grad=ctx.createLinearGradient(0,base-amp-25,0,base+105);
   grad.addColorStop(0,'rgba(85,106,106,'+(.07+layer*.018)+')');grad.addColorStop(.48,'rgba(102,122,116,'+(.058+layer*.016)+')');grad.addColorStop(1,'rgba(102,122,116,0)');
   ctx.fillStyle=grad;ctx.beginPath();ctx.moveTo(0,h);ctx.lineTo(0,ridge(0));for(let x=0;x<=w;x+=3)ctx.lineTo(x,ridge(x));ctx.lineTo(w,h);ctx.closePath();ctx.fill();
   ctx.save();ctx.lineCap='round';
   // Broken dry marks follow the ridgeline, with different sizes and gaps.
   for(let i=0;i<270;i++){let x=mistRnd()*w,y=ridge(x)+mistRnd()*45,spread=2+mistRnd()*16;ctx.strokeStyle='rgba(79,105,100,'+(.006+mistRnd()*.022)+')';ctx.lineWidth=.6+mistRnd()*2;ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+spread*.28,y+spread*.9,x+spread*.5,y+spread*1.6);ctx.stroke()}
   ctx.restore();
  }
 }
 if(aged){for(let i=0;i<55;i++){const x=random()*w,y=random()*h,r=2+random()*9;const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba(139,95,42,.07)');g.addColorStop(1,'rgba(139,95,42,0)');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2)}}
 if(kind==='landscape'&&landscapeImage){
  const r=Math.max(w/landscapeImage.naturalWidth,h/landscapeImage.naturalHeight),dw=landscapeImage.naturalWidth*r,dh=landscapeImage.naturalHeight*r;
  ctx.globalAlpha=.90;ctx.drawImage(landscapeImage,(w-dw)/2,(h-dh)/2,dw,dh);ctx.globalAlpha=1;
  // Art remains pale and writable even after high-contrast display conversion.
  ctx.fillStyle='rgba(248,244,229,.12)';ctx.fillRect(0,0,w,h);
 }
 if(kind==='grid'){
  const cols=w>h?5:2,rows=w>h?2:5,cell=(w===640&&h===1600?288:Math.min(w/cols,h/rows)-32),margin=(w-cols*cell)/2,top=(h-rows*cell)/2;ctx.lineWidth=1.25;ctx.strokeStyle='rgba(193,64,47,.48)';ctx.strokeRect(margin,top,cell*cols,cell*rows);
  for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){let x=margin+cell*col,y=top+cell*row;
   ctx.setLineDash([]);ctx.strokeStyle='rgba(193,64,47,.38)';ctx.strokeRect(x,y,cell,cell);
   ctx.setLineDash([5,6]);ctx.strokeStyle='rgba(192,66,48,.41)';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+cell,y+cell);ctx.moveTo(x+cell,y);ctx.lineTo(x,y+cell);ctx.moveTo(x+cell/2,y);ctx.lineTo(x+cell/2,y+cell);ctx.moveTo(x,y+cell/2);ctx.lineTo(x+cell,y+cell/2);ctx.stroke()
  }ctx.setLineDash([])
 }
 paperCache.set(key,c);if(paperCache.size>12)paperCache.delete(paperCache.keys().next().value);return c
}
const stoneColors=[
 [[168,181,152],[223,218,184],[143,157,128],[162,111,62],[211,192,139]],
 [[193,139,64],[250,224,151],[173,100,39],[114,60,26],[232,179,86]],
 [[208,201,182],[244,238,216],[171,163,149],[146,34,30],[195,75,56]],
 [[224,212,202],[249,238,218],[194,180,173],[178,102,99],[218,158,146]]
];
const stoneCache=new Map();
export function stoneTexture(material,w=512,h=512){
 const key=[material,w,h].join(':');if(stoneCache.has(key))return stoneCache.get(key);
 const c=canvas(w,h),g=c.getContext('2d'),data=g.createImageData(w,h),p=stoneColors[material],seed=49+material*113
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=(y*w+x)*4,u=x/w*5,v=y/h*5;
  let warp=noise(u*.65,v*.8,seed+10),warp2=noise(u*.9+5,v*.9,seed+19);
  let a=noise(u+warp*1.8,v+warp2*1.8,seed),b=noise(u*2.9+warp,v*3.1,seed+1),q=noise(u*.75,v*.7,seed+3),k=noise(u*5+warp,v*5+warp2,seed+11);
  let v1=a*.65+b*.23+k*.12,crust=clamp((q*.7+b*.3-.56)*8,0,1),veil=clamp((v1-.32)*2,0,1);
  const vein=Math.pow(Math.max(0,1-Math.abs(Math.sin((q*7+b*1.3)*Math.PI))/.17),2)*.12;
  const grit=(hash(x,y,seed)-.5)*11+(k-.5)*8;
  for(let ch=0;ch<3;ch++){let v2=mix(mix(p[2][ch],p[0][ch],veil),p[1][ch],Math.max(0,a-.42)*1.45);let spot=mix(p[3][ch],p[4][ch],clamp((b-.23)*1.8,0,1));data.data[i+ch]=clamp(mix(v2,spot,crust*.87)+vein*33+grit,0,255)}
  data.data[i+3]=255
 }g.putImageData(data,0,0);stoneCache.set(key,c);return c
}
export function faceDimensions(shape,base=512){return shape==='long'?[Math.round(base*1.18),Math.round(base*.77)]:[base,base]}
let traditional=new Map();
let coverage=null;
let fontReady=false;
export function setGlyphData(text,codes){traditional=new Map(text.split('\n').filter(x=>x&&!x.startsWith('#')).map(line=>{const [a,b]=line.split('\t');return [a,b?.split(' ')[0]||a]}));coverage=new Set(codes);fontReady=true}
export function glyph(c){const t=traditional.get(c)||c;return !coverage||coverage.has(t.codePointAt(0))?t:coverage.has(c.codePointAt(0))?c:t}
export function getCharacters(str){return Array.from(str.trim()).filter(c=>!/[\s\p{P}]/u.test(c)).slice(0,8)}
function layoutChars(chars,w,h,shape){
 const n=chars.length||1,margin=shape==='round'?.095:.085,x0=w*margin,y0=h*margin,ww=w-2*x0,hh=h-2*y0;
 let cols,rows;if(n===1){cols=rows=1}else if(n===2){cols=2;rows=1}else if(shape==='long'){cols=n>4?Math.ceil(n/2):n;rows=n>4?2:1}else{cols=Math.ceil(Math.sqrt(n));rows=Math.ceil(n/cols)}
 const slotW=ww/cols,slotH=hh/rows;
 return chars.map((c,i)=>{const col=cols-1-Math.floor(i/rows),row=i%rows;return {c,x:x0+col*slotW,y:y0+row*slotH,w:slotW,h:slotH}})
}
export function glyphMask(text,shape,w,h,mirror=false){
 const c=canvas(w,h),g=c.getContext('2d');g.fillStyle='#fff';
 if(mirror){g.translate(w,0);g.scale(-1,1)}
 const chars=getCharacters(text||'印');if(!chars.length)chars.push('印');
 for(const b of layoutChars(chars,w,h,shape)){
  const char=glyph(b.c),fam=fontReady&&coverage?.has(char.codePointAt(0))?'ChongXi':'"Kaiti SC","KaiTi",serif';
  g.font='400 200px '+fam;g.textBaseline='alphabetic';const m=g.measureText(char);
  const mw=Math.max(1,m.actualBoundingBoxLeft+m.actualBoundingBoxRight),mh=Math.max(1,m.actualBoundingBoxAscent+m.actualBoundingBoxDescent);
  const padX=shape==='round'?.83:.85,padY=shape==='round'?.84:.91,sx=b.w*padX/mw,sy=b.h*padY/mh;
  g.save();g.translate(b.x+b.w/2,b.y+b.h/2);g.scale(sx,sy);g.fillText(char,(m.actualBoundingBoxLeft-m.actualBoundingBoxRight)/2,(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2);g.restore();
 }
 // Thin the rendered glyph silhouette slightly to suggest the narrow groove
 // of a hand-carved seal. The distributed font itself is unmodified.
 const thin=canvas(w,h),tg=thin.getContext('2d');tg.drawImage(c,0,0);
 tg.globalCompositeOperation='destination-in';const inset=Math.max(1,Math.round(Math.min(w,h)*.0035));
 for(const [x,y] of [[inset,0],[-inset,0],[0,inset],[0,-inset]])tg.drawImage(c,x,y);
 tg.globalCompositeOperation='source-over';return thin
}
export function inkMask(text,shape,relief,w,h,mirror=false){
 const m=canvas(w,h),g=m.getContext('2d'),r=Math.min(w,h)*.029,k=Math.min(w,h)*.035;
 outline(g,shape,k,k,w-2*k,h-2*k,r);g.fillStyle='#fff';
 if(!relief){g.fill();g.globalCompositeOperation='destination-out';g.drawImage(glyphMask(text,shape,w,h,mirror),0,0)}
 else{g.lineWidth=Math.min(w,h)*.03;g.stroke();g.drawImage(glyphMask(text,shape,w,h,mirror),0,0)}
 g.globalCompositeOperation='source-over';return m
}
export function impression(spec){
 const [w,h]=faceDimensions(spec.shape,360),m=inkMask(spec.text,spec.shape,spec.relief,w,h),g=m.getContext('2d'),d=g.getImageData(0,0,w,h),r=rng(spec.seed),level=clamp(spec.ink,.12,1);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  let i=(y*w+x)*4;if(!d.data[i+3])continue;
  const grain=hash(x,y,spec.seed),cloud=noise(x/16,y/18,spec.seed+8),skip=grain<.027+(1-level)*.23 || cloud<.13+(1-level)*.12;
  d.data[i]=173+grain*31+cloud*20;d.data[i+1]=12+grain*19;d.data[i+2]=25+grain*15;d.data[i+3]*=skip?.05:Math.min(1,.4+level*.65)*(.72+grain*.25)
 }g.putImageData(d,0,0);
 g.globalCompositeOperation='destination-out';for(let i=0;i<280;i++){g.globalAlpha=.25+r()*.5;g.fillStyle='#000';g.fillRect(r()*w,r()*h,.5+r()*2.1,.5+r()*2.1)}g.globalAlpha=1;g.globalCompositeOperation='source-over';return m
}
export function makeSeal(spec,back=false){
 const [w,h]=faceDimensions(spec.shape,512),c=canvas(w,h),g=c.getContext('2d'),tex=stoneTexture(spec.material,w,h);
 if(back){
  g.save();outline(g,spec.shape,1,1,w-2,h-2,27);g.clip();g.drawImage(tex,0,0);const light=g.createLinearGradient(0,0,w,h);light.addColorStop(0,'rgba(255,250,224,.25)');light.addColorStop(.5,'rgba(255,255,255,0)');light.addColorStop(1,'rgba(55,40,19,.16)');g.fillStyle=light;g.fillRect(0,0,w,h);g.restore();
  outline(g,spec.shape,4,4,w-8,h-8,23);g.strokeStyle='rgba(245,237,207,.25)';g.lineWidth=6;g.stroke();return c
 }
 const data=tex.getContext('2d').getImageData(0,0,w,h),out=g.createImageData(w,h),alpha=inkMask(spec.text,spec.shape,spec.relief,w,h,true).getContext('2d').getImageData(0,0,w,h).data;
 const outer=canvas(w,h),o=outer.getContext('2d');outline(o,spec.shape,1,1,w-2,h-2,27);o.fill();const oa=o.getImageData(0,0,w,h).data;
 const ink=clamp(spec.ink,0,1),seed=spec.seed||90;const src=data.data,a=out.data;
 const get=(x,y)=>alpha[(clamp(y,0,h-1)*w+clamp(x,0,w-1))*4+3]/255;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=(y*w+x)*4,edge=oa[i+3];if(!edge)continue;
  const inside=spec.shape==='round'?Math.min(w,h)/2-Math.hypot(x-w/2,y-h/2):Math.min(x,y,w-x-1,h-y-1);
  const grain=hash(x,y,seed),micro=noise(x/6,y/6,seed),cloud=noise(x/26,y/26,seed+12),p=back?0:get(x,y);
  const chip=grain<.006+(1-ink)*.021||micro<.034+(1-ink)*.18||noise(x/2.9,y/2.9,seed+67)>.91;
  const red=p*(chip?.05:clamp(ink*1.42,0,1));
  // Directional bevel light around glyph edges, rough red paste and polished stone rim.
  const grad=get(x+3,y+3)-get(x-3,y-3),grad2=get(x+1,y+1)-get(x-1,y-1);
  const rim=inside<10?(x+y<w*.6+h*.6? 19:-17)*(1-inside/10):0;
  const shading=back?rim:(rim+grad*37+grad2*29*(1-red));
  const light=(grain-.5)*9+(cloud-.5)*9;
  a[i]=clamp(mix(src[i],202+light*1.5,red)+shading,0,255);
  a[i+1]=clamp(mix(src[i+1],17+light*.7,red)+shading*.88,0,255);
  a[i+2]=clamp(mix(src[i+2],32+light*.7,red)+shading*.68,0,255);
  a[i+3]=edge;
 }g.putImageData(out,0,0);
 const gloss=g.createLinearGradient(0,0,w,h);gloss.addColorStop(0,'rgba(255,255,239,.17)');gloss.addColorStop(.54,'rgba(255,255,255,0)');gloss.addColorStop(1,'rgba(59,34,17,.11)');
 g.save();outline(g,spec.shape,1,1,w-2,h-2,27);g.clip();g.fillStyle=gloss;g.fillRect(0,0,w,h);g.restore();return c
}
export function paintMark(ctx,mark){
 const c=impression(mark),w=mark.size*(mark.shape==='long'?1.18:1),h=mark.size*(mark.shape==='long'?.77:1);
 ctx.save();ctx.translate(mark.x,mark.y);ctx.rotate(mark.angle||0);ctx.drawImage(c,-w/2,-h/2,w,h);ctx.restore()
}
export function paintMeter(element,amount,red=false){
 const g=element.getContext('2d'),w=element.width,h=element.height,r=rng(red?79:121);g.clearRect(0,0,w,h);g.lineCap='round';
 const length=red?w:h,thick=red?h:w;
 for(let i=0;i<300;i++){
  let u=r(),v=r(),start=length*(.02+u*.09),end=length*(.86+r()*.1);let opacity=.09+r()*.62;
  g.strokeStyle=red?'rgba(198,17,33,'+opacity+')':'rgba(28,23,18,'+opacity+')';
  if((red?u:1-u)>amount+.13){g.strokeStyle='rgba(104,96,82,.04)'}
  g.lineWidth=.25+r()*1.8;g.beginPath();
  if(red){let l=end*Math.max(.02,amount)*(0.7+r()*.3),y=h*(.22+v*.56);g.moveTo(start,y);g.lineTo(l,y+(r()-.5)*2)}
  else{let x=w*(.2+v*.6),l=end*Math.max(.02,amount)*(0.7+r()*.3);g.moveTo(x,h-start);g.lineTo(x+(r()-.5)*1.5,h-l)}
  g.stroke()
 }
}
