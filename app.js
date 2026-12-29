import {canvas,clamp,hash,setLandscapeImage,paperTexture,stoneTexture,makeSeal,impression,paintMark,paintMeter,setGlyphData,getCharacters} from './art.js?v=5.1';
import {LandscapeSound} from './soundscape.js?v=5.1';
import {findStampPosition,mountArtwork,mounts} from './composition.js?v=5.1';
import {initialBrushState,brushPendingFrom,drawBrushTo,paintBrush,paintRestingTip} from './brush.js?v=5.1';

const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const paper=$('#paper'),paperLayer=$('#paper-texture'),drawing=$('#drawing'),draw=drawing.getContext('2d'),seal=$('#seal'),phrase=$('#phrase'),preview=$('#stamp-preview'),ghost=$('#ghost');
const base=drawing,baseCtx=draw,wet=$('#wet-ink'),wetCtx=wet.getContext('2d'),tip=$('#brush-tip'),tipCtx=tip.getContext('2d');
let W=640,H=1600;const KEY='lei-seal-lab-v1';
const dimensions=p=>p.format==='wide'?[1600,640]:[640,1600];
const phrases=['鱼鸟','云山','山水','自得','见山','听雨','风月','清欢','闲云','白露','知足','山川','自在','且慢','不争','心安','春风','天地','松风','一念','云深不知处','山高水长','万物有灵','乐在其中','自在如风','行云流水'];
const seed=()=>Math.floor(Math.random()*0x7fffffff);
const sheet=(kind='landscape',format='wide')=>({id:crypto.randomUUID?.()||String(Date.now())+Math.random(),kind,format,seed:seed(),actions:[]});
const defaults=()=>({version:1,scenic:true,volume:.34,pigment:'pine',widthScale:1,guide:false,phrase:'鱼鸟',shape:'square',relief:false,material:0,paste:1,brush:1,stampSize:120,active:0,sheets:[sheet()]});
function restore(){
 try{let s=JSON.parse(localStorage.getItem(KEY));if(s?.version===1&&Array.isArray(s.sheets)&&s.sheets.length&&s.sheets.every(p=>Array.isArray(p.actions)&&['plain','red','aged','mist','landscape','grid'].includes(p.kind))){return {...defaults(),...s,active:clamp(s.active,0,s.sheets.length-1)}}}catch{}return defaults()
}
let state=restore(),currentStroke=null,brushState=null,strokePointer=null,strokeRect=null,paperPointers=new Map(),twoFinger=null,press=null,raf=0,saveTimer,toastTimer,fontLoaded=false,stampSeed=89,historyTimer=0,fontRefreshPending=false;
const getSheet=()=>state.sheets[state.active];
const sound=new LandscapeSound();sound.setVolume(state.volume??.34);
let scenicLoaded=false;
const paperNames={landscape:'烟雨 · 山水笺',plain:'素宣 · 生纸',red:'洒金 · 红笺',aged:'古笺 · 茶色',mist:'山岚 · 淡青',grid:'米格 · 临帖'};
const inkNames={pine:'松烟',indigo:'花青',tea:'赭墨',cinnabar:'朱砂'};
function renderTools(){
 $('#paper-name').textContent=paperNames[getSheet().kind]||paperNames.plain;
 $$('[data-format]').forEach(b=>setSelected(b,b.dataset.format===(getSheet().format||'vertical')));document.body.classList.toggle('scenic',state.scenic!==false);$('#scenic-mode').setAttribute('aria-pressed',String(state.scenic!==false));
 $('#ink-name').textContent=inkNames[state.pigment]||inkNames.pine;
 $$('[data-ink]').forEach(b=>setSelected(b,b.dataset.ink===state.pigment));
 $$('[data-nib]').forEach(b=>setSelected(b,Number(b.dataset.nib)===state.widthScale));
 $('#composition-grid').hidden=!state.guide;$('#guide').setAttribute('aria-pressed',String(state.guide));
 $('#studio-status').textContent=getSheet().actions.length?'第 '+(state.active+1)+' 纸 · '+getSheet().actions.length+' 笔印':'一纸一印，任意挥洒';
}
function save(){clearTimeout(saveTimer);saveTimer=setTimeout(()=>{if(currentStroke){save();return}try{localStorage.setItem(KEY,JSON.stringify(state))}catch{toast('浏览器存储已满，可下载当前作品。')}},450)}
window.addEventListener('pagehide',()=>{if(currentStroke)commitStroke();try{localStorage.setItem(KEY,JSON.stringify(state))}catch{}})
function toast(t){clearTimeout(toastTimer);$('#toast').textContent=t;$('#toast').classList.add('show');toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),1800)}
function spec(extra={}){return {text:state.phrase||'印',shape:state.shape,relief:state.relief,material:state.material,ink:state.paste,seed:stampSeed,...extra}}
function renderSeal(){
 const s=makeSeal(spec());seal.width=s.width;seal.height=s.height;seal.getContext('2d').drawImage(s,0,0);seal.dataset.shape=state.shape;$('.shape-row').classList.toggle('red-letter',state.relief);
 $$('.shape-row [data-shape]').forEach(b=>setSelected(b,b.dataset.shape===state.shape));$$('[data-stone]').forEach(b=>setSelected(b,Number(b.dataset.stone)===state.material));
 $('#relief').setAttribute('aria-pressed',String(state.relief));$('#relief').title=state.relief?'切换阴刻（白文）':'切换阳刻（朱文）';
}
function setSelected(b,v){b.classList.toggle('selected',v);b.setAttribute('aria-pressed',String(v))}
let sealRAF=0;
function updateSeal(){cancelAnimationFrame(sealRAF);sealRAF=requestAnimationFrame(renderSeal)}
function meters(){paintMeter($('#brush-ink canvas'),state.brush,false);paintMeter($('#paste canvas'),state.paste,true)}
function renderPaper(){const p=getSheet(),g=paperLayer.getContext('2d');g.clearRect(0,0,W,H);g.drawImage(paperTexture(p.kind,p.seed,W,H),0,0,W,H);$$('[data-paper]').forEach(b=>setSelected(b,b.dataset.paper===p.kind))}
const cachedMarks=new Map();
function drawAction(ctx,action){if(action.kind==='stroke')paintBrush(ctx,action);else if(action.kind==='mark'){
 // Cache composited marks by unique seed to keep long drawing sessions smooth.
 const key=[action.seed,action.text,action.shape,action.relief,action.ink,action.size,action.angle].join('|');
 if(!cachedMarks.has(key)){const c=canvas(Math.ceil(action.size*1.3),Math.ceil(action.size*1.3));paintMark(c.getContext('2d'),{...action,x:c.width/2,y:c.height/2});cachedMarks.set(key,c);if(cachedMarks.size>120)cachedMarks.delete(cachedMarks.keys().next().value)}
 const c=cachedMarks.get(key);ctx.drawImage(c,action.x-c.width/2,action.y-c.height/2)
}}
function buildBase(){baseCtx.clearRect(0,0,W,H);for(const a of getSheet().actions)drawAction(baseCtx,a)}
function clearLive(){cancelAnimationFrame(raf);raf=0;wetCtx.clearRect(0,0,W,H);tipCtx.clearRect(0,0,W,H);brushState=null}
function renderCurrent(){
 if(raf)return;
 raf=requestAnimationFrame(now=>{
  raf=0;const s=currentStroke;if(!s)return;
  tipCtx.clearRect(0,0,W,H);
  if(s.points.length===1){
   const held=now-s.points[0].t;paintRestingTip(tipCtx,s,held);
   if(held<310)renderCurrent();return
  }
  const stableEnd=brushPendingFrom(s.points)-1;
  if(stableEnd>=0)drawBrushTo(wetCtx,s,brushState,stableEnd);
  // The last small part remains speculative and follows the physical pointer
  // immediately; only that tail is redrawn, not any previously committed ink.
  const tmp={...brushState};drawBrushTo(tipCtx,s,tmp,s.points.length-1);
  const dwell=now-s.points.at(-1).t;if(dwell>100)paintRestingTip(tipCtx,s,dwell,tmp.length);if(dwell<310)renderCurrent();
 })
}
const thumbs=new WeakMap();
function updateHistory(){
 const container=$('#sheets');container.replaceChildren();
 if(state.sheets.length===1&&!getSheet().actions.length)return;
 state.sheets.forEach((p,i)=>{
  if(!p.actions.length&&i!==state.active)return;
  const b=document.createElement('button');const [pw,ph]=dimensions(p),wide=pw>ph,tw=wide?150:60,th=wide?60:150;b.className='sheet-thumb'+(wide?' thumb-wide':'')+(i===state.active?' active':'');b.title='第 '+(i+1)+' 张宣纸';b.setAttribute('aria-label',b.title);b.setAttribute('aria-current',String(i===state.active));
  const c=canvas(tw,th),g=c.getContext('2d'),key=p.kind+':'+p.seed+':'+p.actions.length+':'+(p.actions.at(-1)?.seed??0)+':'+fontLoaded+':'+scenicLoaded+':'+pw;
  const existing=thumbs.get(p);
  if(existing?.key===key)g.drawImage(existing.canvas,0,0);else{
   g.drawImage(i===state.active?paperLayer:paperTexture(p.kind,p.seed,pw,ph),0,0,tw,th);
   if(i===state.active)g.drawImage(base,0,0,tw,th);else{g.save();g.scale(tw/pw,th/ph);for(const a of p.actions)drawAction(g,a);g.restore()}
   const copy=canvas(tw,th);copy.getContext('2d').drawImage(c,0,0);thumbs.set(p,{key,canvas:copy})
  }
  b.append(c);b.addEventListener('click',()=>{if(i!==state.active&&!flight){if(currentStroke)commitStroke();state.active=i;selectSheet(false)}});container.append(b)
 })
}
function scheduleHistory(){
 renderTools();clearTimeout(historyTimer);historyTimer=setTimeout(()=>{if(currentStroke){scheduleHistory();return}updateHistory()},170)
}
function selectSheet(animate=true){currentStroke=null;strokePointer=null;paperPointers.clear();twoFinger=null;clearLive();[W,H]=dimensions(getSheet());document.body.classList.toggle('wide-paper',W>H);for(const layer of [paperLayer,base,wet,tip]){if(layer.width!==W||layer.height!==H){layer.width=W;layer.height=H}}renderPaper();buildBase();scheduleHistory();meters();save();if(animate){paper.classList.remove('fresh');void paper.offsetWidth;paper.classList.add('fresh')}}
function newSheet(kind=getSheet().kind,format=getSheet().format||'vertical'){if(flight){toast('等待印石归位');return}if(currentStroke&&!twoFinger)commitStroke();if(!getSheet().actions.length){getSheet().kind=kind;getSheet().format=format;getSheet().seed=seed();selectSheet();return}
 state.sheets.push(sheet(kind,format));state.active=state.sheets.length-1;selectSheet()
}
function addAction(a){getSheet().actions.push(a);drawAction(baseCtx,a);scheduleHistory();save()}
function undo(){if(currentStroke)commitStroke();if(!getSheet().actions.length){toast('这张纸还是空白的');return}getSheet().actions.pop();buildBase();scheduleHistory();save()}
function coords(x,y,b=paper.getBoundingClientRect()){return {x:(x-b.x)/b.width*W,y:(y-b.y)/b.height*H}}
function onPaper(x,y){const r=paper.getBoundingClientRect();return x>=r.x&&x<=r.right&&y>=r.y&&y<=r.bottom}
function point(e,release=false){
 const a=coords(e.clientX,e.clientY,strokeRect),last=currentStroke?.points.at(-1),force=e.pointerType==='mouse'?.58:(release||e.pressure===0?(last?.pressure??.5):e.pressure);
 return {x:clamp(a.x,-64,W+64),y:clamp(a.y,-64,H+64),t:e.timeStamp,pressure:force}
}
function appendSample(e,release=false){if(!currentStroke)return;const a=point(e,release),l=currentStroke.points.at(-1);
 if(a.t<l.t-.01)return;
 if(Math.hypot(a.x-l.x,a.y-l.y)>.15||Math.abs(a.pressure-l.pressure)>.04){currentStroke.points.push(a)}
}
function commitStroke(){
 const s=currentStroke;if(!s)return;
 currentStroke=null;strokePointer=null;cancelAnimationFrame(raf);raf=0;
 s.finished=true;s.duration=Math.max(0,performance.now()-s.points[0].t);s.endDwell=Math.max(0,performance.now()-s.points.at(-1).t);
 if(s.points.length===1){paintBrush(baseCtx,s)}else{drawBrushTo(wetCtx,s,brushState,s.points.length-1,{finished:true,held:s.duration});baseCtx.drawImage(wet,0,0)}
 const length=brushState?.length||0;state.brush=clamp(state.brush-length*(s.widthScale||1)/5600-.012-Math.min(s.duration,350)*.000025,.035,1);
 getSheet().actions.push(s);clearLive();scheduleHistory();meters();save();
 if(fontRefreshPending){fontRefreshPending=false;setTimeout(()=>{if(currentStroke){fontRefreshPending=true;return}renderSeal();buildBase();scheduleHistory()},180)}
}
paper.addEventListener('pointerdown',e=>{
 if(e.pointerType==='mouse'&&e.button!==0)return;e.preventDefault();
 if(currentStroke&&paperPointers.size===0)commitStroke();
 try{paper.setPointerCapture(e.pointerId)}catch{/* Window fallback handles release. */}
 paperPointers.set(e.pointerId,{x:e.clientX,y:e.clientY,startY:e.clientY});
 if(paperPointers.size>=2){currentStroke=null;strokePointer=null;clearLive();twoFinger={start:[...paperPointers.values()].reduce((a,p)=>a+p.y,0)/paperPointers.size,switched:false};return}
 strokeRect=paper.getBoundingClientRect();strokePointer=e.pointerId;brushState=initialBrushState();currentStroke={kind:'stroke',points:[point(e)],ink:state.brush,pigment:state.pigment,widthScale:state.widthScale,seed:seed(),finished:false};renderCurrent()
});
function movePaper(e){
 if(!paperPointers.has(e.pointerId))return;const p=paperPointers.get(e.pointerId);p.x=e.clientX;p.y=e.clientY;
 if(twoFinger){const y=[...paperPointers.values()].reduce((a,p)=>a+p.y,0)/paperPointers.size;if(!twoFinger.switched&&paperPointers.size>=2&&y-twoFinger.start>65){twoFinger.switched=true;currentStroke=null;newSheet();toast('新的一张宣纸')}return}
 if(!currentStroke||e.pointerId!==strokePointer)return;
 let samples=[];try{samples=e.getCoalescedEvents?.()??[]}catch{/* Other browsers omit the API. */}
 // Always include the dispatched event; Chromium may return an empty list
 // for eligible events, while other engines may not implement coalescing.
 for(const v of samples)appendSample(v);
 appendSample(e);renderCurrent()
}
paper.addEventListener('pointermove',movePaper);
function finishStroke(e,cancel=false){
 if(!paperPointers.has(e.pointerId))return;
 paperPointers.delete(e.pointerId);
 if(twoFinger){if(!paperPointers.size)twoFinger=null;return}
 if(e.pointerId!==strokePointer||!currentStroke)return;
 if(!cancel)appendSample(e,true); // Include even a fast down/up with no move.
 // An interrupted pointer capture must retain the part already written.
 commitStroke()
}
paper.addEventListener('pointerup',e=>finishStroke(e));paper.addEventListener('pointercancel',e=>finishStroke(e,true));
paper.addEventListener('lostpointercapture',e=>finishStroke(e,true));
window.addEventListener('pointerup',e=>finishStroke(e));window.addEventListener('pointercancel',e=>finishStroke(e,true));
window.addEventListener('blur',()=>{if(currentStroke)commitStroke();paperPointers.clear();twoFinger=null});
// A single movable stone travels from its resting place to the sheet, flips
// to its reverse, compresses at contact, transfers ink, then lifts and returns.
let flight=null,dragRAF=0;
const reduceMotion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const mixPose=(a,b,t)=>Object.fromEntries(Object.keys(a).map(k=>[k,a[k]+(b[k]-a[k])*t]));
const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
const easeOut=t=>1-Math.pow(1-t,3);
function putStamp(target,x,y,size,captured){
 const [width,height]=dimensions(target);const mark={kind:'mark',...captured,seed:seed(),x:clamp(x,0,width),y:clamp(y,0,height),size,angle:(Math.random()-.5)*.024};
 if(state.sheets.includes(target)){
  if(getSheet()===target)addAction(mark);else{target.actions.push(mark);scheduleHistory();save()}
 }
 state.paste=clamp(state.paste-.13,.075,1);stampSeed=seed();meters();save();
}
const backs=new Map();
function makeMovingStone(){
 const r=seal.getBoundingClientRect(),pose={x:r.x+r.width/2,y:r.y+r.height/2,scale:1,back:0,angle:0,shadow:1,squash:1};
 const face=canvas(seal.width,seal.height),front=face.getContext('2d');front.drawImage(seal,0,0);face.className='flight-front';
 const key=state.material+':'+state.shape;
 if(!backs.has(key))backs.set(key,makeSeal(spec(),true));
 const back=canvas(backs.get(key).width,backs.get(key).height);back.getContext('2d').drawImage(backs.get(key),0,0);back.className='flight-back';
 ghost.replaceChildren(back,face);ghost.hidden=false;ghost.style.left='0';ghost.style.top='0';ghost.style.width=r.width+'px';ghost.style.height=r.height+'px';
 seal.classList.add('dragging');seal.classList.remove('press');
 flight={home:{...pose,scale:seal.clientWidth/r.width},pose:{...pose},front:face,back,w:r.width,h:r.height,captured:spec(),phase:'lift',dragging:false,raf:0};
 setPose(flight,pose);return flight;
}
function setPose(f,p){
 if(flight!==f)return;f.pose=p;const sh=Math.max(0,p.shadow),shadowY=2+sh*8,blur=3+sh*6;
 ghost.style.transform='translate3d('+p.x+'px,'+p.y+'px,0) translate(-50%,-50%) rotate('+p.angle+'deg) scale('+p.scale+','+(p.scale*p.squash)+')';
 ghost.style.filter='drop-shadow('+sh*3+'px '+shadowY+'px '+blur+'px rgba(41,31,16,'+(.18+sh*.12)+'))';
 f.front.style.opacity=String(1-p.back);f.back.style.opacity=String(p.back);
 ghost.dataset.phase=f.phase;
}
function animatePose(f,to,ms,curve=ease){
 return new Promise(resolve=>{
  if(flight!==f){resolve(false);return}
  cancelAnimationFrame(f.raf);const from={...f.pose},target={...from,...to},start=performance.now();
  const frame=now=>{if(flight!==f){resolve(false);return}let t=clamp((now-start)/ms,0,1);setPose(f,mixPose(from,target,curve(t)));if(t<1)f.raf=requestAnimationFrame(frame);else resolve(true)};
  f.raf=requestAnimationFrame(frame)
 })
}
function finishFlight(f){
 if(flight!==f)return;cancelAnimationFrame(f.raf);cancelAnimationFrame(dragRAF);dragRAF=0;flight=null;ghost.hidden=true;ghost.replaceChildren();delete ghost.dataset.phase;preview.hidden=true;preview.replaceChildren();paper.classList.remove('stamp-target');seal.classList.remove('dragging','press');seal.style.outline='';if(currentStroke){fontRefreshPending=true}else renderSeal()
}
function paperPreview(x,y,size,showInk=false){
 const r=paper.getBoundingClientRect(),px=size*r.width/W,rect=state.shape==='long'?[1.18,.77]:[1,1];
 preview.hidden=!onPaper(x,y);preview.style.left=(x-r.left)+'px';preview.style.top=(y-r.top)+'px';preview.style.width=px*rect[0]+'px';preview.style.height=px*rect[1]+'px';preview.style.borderRadius=state.shape==='round'?'50%':'2px';
 if(showInk&&!preview.firstChild){const image=impression(spec({seed:stampSeed}));image.style.opacity='.36';preview.append(image)}else if(!showInk)preview.replaceChildren();
}
function targetPose(f,x,y,size){
 const r=paper.getBoundingClientRect(),w=size*r.width/W*(f.captured.shape==='long'?1.18:1);
 return {x,y,scale:w/f.w,back:1,angle:0,shadow:1.3,squash:1}
}
async function returnStone(f){
 if(flight!==f)return;
 f.phase='return';
 // The lift occurs before the visible face comes back into view.
 await animatePose(f,{...f.home,scale:f.home.scale*1.025,back:0,shadow:1.13,squash:1,angle:0},290,ease);
 await animatePose(f,{...f.home,scale:f.home.scale,back:0,shadow:1,squash:1,angle:0},85,easeOut);
 finishFlight(f)
}
async function landStone(f,x,y,size,target,local,fromDrag=false){
 if(flight!==f)return;
 f.dragging=false;cancelAnimationFrame(dragRAF);dragRAF=0;preview.hidden=true;preview.replaceChildren();paper.classList.remove('stamp-target');
 const landing=targetPose(f,x,y,size);
 f.phase='travel';await animatePose(f,{...landing,scale:landing.scale*1.04,angle:-1.7,shadow:1.6},fromDrag?100:270,ease);
 if(flight!==f)return;
 f.phase='contact';await animatePose(f,{...landing,scale:landing.scale*.97,shadow:.09,squash:.975,angle:0},96,easeOut);
 if(flight!==f)return;
 // Ink is transferred only after the stone meets the paper, once.
 putStamp(target,local.x,local.y,size,f.captured);
 f.phase='lift';await animatePose(f,{...landing,scale:landing.scale*1.07,shadow:1.55,squash:1,angle:1},95,easeOut);
 returnStone(f)
}
function defaultStamp(){
 if(flight)return;
 const target=getSheet(),n=target.actions.filter(a=>a.kind==='mark').length,{x,y}=findStampPosition(baseCtx,state.stampSize,state.shape,n);
 if(reduceMotion()){putStamp(target,x,y,state.stampSize,spec());renderSeal();return}
 const p=paper.getBoundingClientRect(),f=makeMovingStone();
 landStone(f,p.left+x/W*p.width,p.top+y/H*p.height,state.stampSize,target,{x,y})
}
function animateStamp(){seal.classList.add('press');setTimeout(()=>seal.classList.remove('press'),220)}
function updateDrag(f,x,y,size){
 f.dragging=true;f.phase='drag';f.target=targetPose(f,x,y,size);
 f.target.angle=clamp((x-f.pose.x)*.06,-7,7);paper.classList.toggle('stamp-target',onPaper(x,y));paperPreview(x,y,size);
 if(dragRAF)return;
 let last=performance.now();
 const frame=now=>{dragRAF=0;if(flight!==f||!f.dragging)return;let t=1-Math.exp(-Math.min(40,now-last)/32);last=now;
  const next=mixPose(f.pose,f.target,t);setPose(f,next);if(Math.abs(next.x-f.target.x)+Math.abs(next.y-f.target.y)+Math.abs(next.back-f.target.back)*45>.12)dragRAF=requestAnimationFrame(frame)
 };dragRAF=requestAnimationFrame(frame)
}
function clearPress(){clearTimeout(press?.timer);press=null;seal.style.outline='';seal.classList.remove('press');preview.hidden=true;preview.replaceChildren()}
seal.addEventListener('pointerdown',e=>{
 if(flight||press||e.pointerType==='mouse'&&e.button!==0)return;e.preventDefault();try{seal.setPointerCapture(e.pointerId)}catch{}
 press={id:e.pointerId,x:e.clientX,y:e.clientY,size:state.stampSize,drag:false,hold:false,timer:0};
 seal.classList.add('press');press.timer=setTimeout(()=>{if(!press||press.drag)return;press.hold=true;seal.style.outline='1px dashed #ca213b';const r=paper.getBoundingClientRect();paperPreview(r.left+r.width*.235,r.top+r.height*.737,press.size,true);toast('上下拖动调整印章大小')},460)
});
seal.addEventListener('pointermove',e=>{
 if(!press||press.id!==e.pointerId)return;const dx=e.clientX-press.x,dy=e.clientY-press.y;
 if(press.hold&&!press.drag&&!onPaper(e.clientX,e.clientY)){press.size=clamp(state.stampSize-dy*2.3,52,360);const r=paper.getBoundingClientRect();paperPreview(r.left+r.width*.235,r.top+r.height*.737,press.size,true);return}
 if(Math.hypot(dx,dy)>8||press.drag){press.drag=true;clearTimeout(press.timer);const f=flight||makeMovingStone();updateDrag(f,e.clientX,e.clientY,press.size)}
});
function releaseSeal(e,cancel=false){
 if(!press||press.id!==e.pointerId)return;const p=press;clearPress();
 if(p.hold)state.stampSize=p.size;
 if(p.drag){const f=flight;const target=getSheet();if(!cancel&&onPaper(e.clientX,e.clientY)){const point=coords(e.clientX,e.clientY);if(reduceMotion()){putStamp(target,point.x,point.y,p.size,f.captured);finishFlight(f)}else landStone(f,e.clientX,e.clientY,p.size,target,point,true)}
  else{f.dragging=false;cancelAnimationFrame(dragRAF);dragRAF=0;paper.classList.remove('stamp-target');returnStone(f)}}
 else if(!cancel)defaultStamp();else if(flight)finishFlight(flight)
}
seal.addEventListener('pointerup',e=>releaseSeal(e));
seal.addEventListener('pointercancel',e=>releaseSeal(e,true));seal.addEventListener('lostpointercapture',e=>releaseSeal(e,true));
window.addEventListener('pointerup',e=>releaseSeal(e));window.addEventListener('pointercancel',e=>releaseSeal(e,true));
seal.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();defaultStamp()}});
seal.addEventListener('wheel',e=>{e.preventDefault();state.stampSize=clamp(state.stampSize+(e.deltaY<0?12:-12),52,360);toast('印章大小 '+Math.round(state.stampSize/Math.min(W,H)*100)+'% 短边');save()},{passive:false});
$$('[data-paper]').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.paper!==getSheet().kind)newSheet(b.dataset.paper,b.dataset.paper==='landscape'?'wide':(getSheet().format||'vertical'))}));
function switchFormat(format){
 if(format===(getSheet().format||'vertical'))return;
 if(flight){toast('正在落印，请待印石归位');return}
 const kind=format==='wide'?'landscape':getSheet().kind==='landscape'?'mist':getSheet().kind;
 const old=getSheet(),previous=old.actions.length;
 newSheet(kind,format);
 // Create no destructive edit to the earlier page; it remains in the history.
 if(getSheet().format===format)toast((format==='wide'?'已展开横卷':'已展开竖轴')+(previous?' · 旧作已保留':''));
}
$$('[data-format]').forEach(b=>b.addEventListener('click',()=>switchFormat(b.dataset.format)))
$$('[data-shape]').forEach(b=>b.addEventListener('click',()=>{state.shape=b.dataset.shape;stampSeed=seed();renderSeal();save()}))
$$('[data-stone]').forEach(b=>b.addEventListener('click',()=>{state.material=Number(b.dataset.stone);renderSeal();save()}))
$('#relief').addEventListener('click',()=>{state.relief=!state.relief;stampSeed=seed();renderSeal();save()})
$('#random').addEventListener('click',()=>{let choices=phrases.filter(x=>x!==state.phrase);state.phrase=choices[Math.floor(Math.random()*choices.length)];phrase.value=state.phrase;renderSeal();save()})
phrase.value=state.phrase;
let composing=false;phrase.addEventListener('compositionstart',()=>composing=true);phrase.addEventListener('compositionend',()=>{composing=false;updatePhrase()});phrase.addEventListener('input',()=>{if(!composing)updatePhrase()});
function updatePhrase(){state.phrase=getCharacters(phrase.value).join('');updateSeal();save()}
$('#brush-ink').addEventListener('click',()=>{state.brush=1;meters();save();toast('墨已蘸满')})
$('#paste').addEventListener('click',()=>{state.paste=1;stampSeed=seed();renderSeal();meters();save();animateStamp();toast('印泥已蘸满')})
$$('[data-ink]').forEach(b=>b.addEventListener('click',()=>{state.pigment=b.dataset.ink;state.brush=1;renderTools();meters();save()}))
$$('[data-nib]').forEach(b=>b.addEventListener('click',()=>{state.widthScale=Number(b.dataset.nib);renderTools();save()}))
$('#guide').addEventListener('click',()=>{state.guide=!state.guide;renderTools();save()})
$('#scenic-mode').addEventListener('click',()=>{state.scenic=state.scenic===false;renderTools();save()});
$('#sound-volume').value=String(Math.round(sound.volume*100));
function soundUI(){const running=sound.running;$('#sound-toggle').setAttribute('aria-pressed',String(running));$('#sound-toggle').setAttribute('aria-label',running?'暂停山水音乐':'开启山水音乐');$('#sound-toggle span').textContent=running?'山水音 · 开':'山水音';$('#sound-dock').hidden=!running;}
$('#sound-toggle').addEventListener('click',async()=>{const b=$('#sound-toggle');b.disabled=true;try{if(sound.running)sound.stop();else await sound.start();soundUI()}catch(e){toast(e.message||'无法启动音乐')}finally{b.disabled=false}});
$('#sound-volume').addEventListener('input',e=>{sound.setVolume(Number(e.target.value)/100);state.volume=sound.volume;save()});document.addEventListener('visibilitychange',()=>{if(document.hidden&&sound.running){sound.stop();soundUI()}});window.addEventListener('pagehide',()=>sound.stop());
$('#focus-mode').addEventListener('click',()=>{if(flight){toast('等待印石归位');return}if(currentStroke)commitStroke();const active=document.body.classList.toggle('focus-paper');$('#focus-mode').setAttribute('aria-pressed',String(active));$('#focus-mode span').textContent=active?'收纸':'展纸';$('#focus-mode').setAttribute('aria-label',active?'返回工作台':'展纸书写')})
$('#new').addEventListener('click',()=>newSheet())
$('#undo').addEventListener('click',undo)
$('#download').addEventListener('click',()=>{const c=canvas(W,H),g=c.getContext('2d');g.drawImage(paperLayer,0,0);g.globalCompositeOperation='multiply';g.drawImage(base,0,0);c.toBlob(blob=>{if(!blob)return;const a=document.createElement('a');a.download='seal-lab-'+new Date().toISOString().slice(0,10)+'.png';a.href=URL.createObjectURL(blob);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)},'image/png')})
let mountChoice='silk',mountRaf=0;
function workSettings(){return {mount:mountChoice,title:$('#work-title').value,signature:$('#work-signature').value,date:new Date().toLocaleDateString('zh-CN'),label:$('#work-label').checked}}
function mountedPreview(){cancelAnimationFrame(mountRaf);mountRaf=requestAnimationFrame(()=>{const mounted=mountArtwork(paperLayer,base,workSettings(),.5),dst=$('#mounted');dst.width=mounted.width;dst.height=mounted.height;dst.getContext('2d').drawImage(mounted,0,0);$$('[data-mount]').forEach(b=>{b.classList.toggle('chosen',b.dataset.mount===mountChoice);b.setAttribute('aria-pressed',String(b.dataset.mount===mountChoice))})})}
$('#gallery').addEventListener('click',()=>{if(currentStroke)commitStroke();if(flight){toast('等待印石归位后装裱');return}const p=getSheet(),settings=p.mount||{};mountChoice=mounts[settings.mount]?settings.mount:'silk';$('#work-title').value=settings.title||'';$('#work-signature').value=settings.signature||'';$('#work-label').checked=settings.label!==false;$('#mount-dialog').classList.toggle('mount-wide',W>H);$('#mount-heading').textContent=W>H?'装裱一幅长卷':'装裱一幅作品';$('#mount-dimensions').textContent=W>H?'4280 × 1920 PNG':'1920 × 4280 PNG';$('#mount-dialog').showModal();mountedPreview()})
$('#close-mount').addEventListener('click',()=>$('#mount-dialog').close());
$('#mount-dialog').addEventListener('close',()=>{getSheet().mount=workSettings();save()});
$$('[data-mount]').forEach(b=>b.addEventListener('click',()=>{mountChoice=b.dataset.mount;mountedPreview()}));
for(const id of ['work-title','work-signature','work-label'])$('#'+id).addEventListener('input',mountedPreview);
$('#save-mounted').addEventListener('click',()=>{const button=$('#save-mounted');button.disabled=true;const caption=button.innerHTML;button.textContent='正在绘制高清作品…';const detail=canvas(W*2,H*2),g=detail.getContext('2d');g.scale(2,2);for(const a of getSheet().actions)drawAction(g,a);const c=mountArtwork(paperLayer,detail,workSettings(),2);c.toBlob(blob=>{button.disabled=false;button.innerHTML=caption;if(!blob){toast('导出失败，请重试');return}const a=document.createElement('a');a.download='印间-'+($('#work-title').value.trim()||'无题')+'.png';a.href=URL.createObjectURL(blob);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);toast('装裱作品已导出')},'image/png')});
$('#help').addEventListener('click',()=>$('#instructions').showModal());$('#close-help').addEventListener('click',()=>$('#instructions').close())
window.addEventListener('keydown',e=>{if(e.target instanceof HTMLInputElement||$('#instructions').open||$('#mount-dialog').open)return;if(e.key.toLowerCase()==='n'){newSheet();e.preventDefault()}if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&['h','v'].includes(e.key.toLowerCase())){switchFormat(e.key.toLowerCase()==='h'?'wide':'vertical');e.preventDefault()}if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'){undo();e.preventDefault()}})
function drawSwatches(){
 for(const b of $$('[data-paper]')){
  const c=b.querySelector('canvas'),g=c.getContext('2d'),kind=b.dataset.paper,tone={plain:'#f4efe1',red:'#b52b21',aged:'#e9d8b5',mist:'#edefe5',landscape:'#e7e8dc',grid:'#f4efe1'}[kind];
  g.fillStyle=tone;g.fillRect(0,0,c.width,c.height);
  for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){g.fillStyle=hash(x,y,32)<.5?'rgba(60,46,29,.06)':'rgba(255,255,255,.12)';g.fillRect(x,y,1,1)}
  if(kind==='red'){g.fillStyle='#d8ad63';for(let i=0;i<21;i++)g.fillRect(Math.floor(hash(i,1,3)*24),Math.floor(hash(i,3,5)*24),.7,.7)}
  if(kind==='mist'||kind==='landscape'){g.fillStyle='#9cafaa66';g.beginPath();g.moveTo(0,24);g.lineTo(0,16);g.quadraticCurveTo(10,10,24,18);g.lineTo(24,24);g.fill()}
  if(kind==='grid'){g.strokeStyle='#c04f3e88';g.lineWidth=.6;g.strokeRect(3,3,18,18);g.beginPath();g.moveTo(3,3);g.lineTo(21,21);g.moveTo(21,3);g.lineTo(3,21);g.moveTo(12,3);g.lineTo(12,21);g.moveTo(3,12);g.lineTo(21,12);g.stroke()}
 }
 for(const b of $$('[data-stone]')){const c=b.querySelector('canvas');c.getContext('2d').drawImage(stoneTexture(Number(b.dataset.stone),220,220),0,0,48,48)}
}
drawSwatches();selectSheet(false);renderSeal();
const landscape=new Image();landscape.onload=()=>{setLandscapeImage(landscape);scenicLoaded=true;drawSwatches();if(getSheet().kind==='landscape'){renderPaper();scheduleHistory()}else scheduleHistory()};
landscape.src='assets/river-mists.webp?v=5.1';
Promise.all([document.fonts.load('30px ChongXi','魚鳥山水'),fetch('assets/STCharacters.txt').then(r=>{if(!r.ok)throw Error('dictionary');return r.text()}),fetch('assets/glyph-codes.json').then(r=>{if(!r.ok)throw Error('coverage');return r.json()})]).then(([,map,codes])=>{setGlyphData(map,codes);fontLoaded=true;cachedMarks.clear();if(currentStroke){fontRefreshPending=true;return}renderSeal();buildBase();scheduleHistory()}).catch(()=>toast('篆书暂未加载，当前使用系统字体。'));
