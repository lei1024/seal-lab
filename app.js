import {canvas,clamp,rng,paperTexture,stoneTexture,faceDimensions,makeSeal,paintStroke,paintMark,paintMeter,setGlyphData,getCharacters,glyph} from './art.js';

const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const paper=$('#paper'),paperLayer=$('#paper-texture'),drawing=$('#drawing'),draw=drawing.getContext('2d'),seal=$('#seal'),phrase=$('#phrase'),preview=$('#stamp-preview'),ghost=$('#ghost');
const base=canvas(640,1600),baseCtx=base.getContext('2d');
const W=640,H=1600,KEY='lei-seal-lab-v1';
const phrases=['鱼鸟','云山','山水','自得','见山','听雨','风月','清欢','闲云','白露','知足','山川','自在','且慢','不争','心安','春风','天地','松风','一念','云深不知处','山高水长','万物有灵','乐在其中','自在如风','行云流水'];
const seed=()=>Math.floor(Math.random()*0x7fffffff);
const sheet=(kind='plain')=>({id:crypto.randomUUID?.()||String(Date.now())+Math.random(),kind,seed:seed(),actions:[]});
const defaults=()=>({version:1,phrase:'鱼鸟',shape:'square',relief:false,material:0,paste:1,brush:1,stampSize:120,active:0,sheets:[sheet()]});
function restore(){
 try{let s=JSON.parse(localStorage.getItem(KEY));if(s?.version===1&&Array.isArray(s.sheets)&&s.sheets.length&&s.sheets.every(p=>Array.isArray(p.actions)&&['plain','red','grid'].includes(p.kind))){return {...defaults(),...s,active:clamp(s.active,0,s.sheets.length-1)}}}catch{}return defaults()
}
let state=restore(),currentStroke=null,paperPointers=new Map(),twoFinger=null,press=null,raf=0,saveTimer,toastTimer,fontLoaded=false,stampSeed=89;
const getSheet=()=>state.sheets[state.active];
function save(){clearTimeout(saveTimer);saveTimer=setTimeout(()=>{try{localStorage.setItem(KEY,JSON.stringify(state))}catch{toast('浏览器存储已满，可下载当前作品。')}},350)}
window.addEventListener('pagehide',()=>{try{localStorage.setItem(KEY,JSON.stringify(state))}catch{}})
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
function renderPaper(){const p=getSheet(),g=paperLayer.getContext('2d');g.clearRect(0,0,W,H);g.drawImage(paperTexture(p.kind,p.seed),0,0,W,H);$$('[data-paper]').forEach(b=>setSelected(b,b.dataset.paper===p.kind))}
const cachedMarks=new Map();
function drawAction(ctx,action){if(action.kind==='stroke')paintStroke(ctx,action);else if(action.kind==='mark'){
 // Cache composited marks by unique seed to keep long drawing sessions smooth.
 const key=[action.seed,action.text,action.shape,action.relief,action.ink,action.size,action.angle].join('|');
 if(!cachedMarks.has(key)){const c=canvas(Math.ceil(action.size*1.3),Math.ceil(action.size*1.3));paintMark(c.getContext('2d'),{...action,x:c.width/2,y:c.height/2});cachedMarks.set(key,c);if(cachedMarks.size>120)cachedMarks.delete(cachedMarks.keys().next().value)}
 const c=cachedMarks.get(key);ctx.drawImage(c,action.x-c.width/2,action.y-c.height/2)
}}
function buildBase(){baseCtx.clearRect(0,0,W,H);for(const a of getSheet().actions)drawAction(baseCtx,a);draw.clearRect(0,0,W,H);draw.drawImage(base,0,0)}
function renderCurrent(){cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{draw.clearRect(0,0,W,H);draw.drawImage(base,0,0);if(currentStroke)paintStroke(draw,currentStroke)})}
function updateHistory(){
 const container=$('#sheets');container.replaceChildren();
 const visible=state.sheets.length>1||getSheet().actions.length>0;
 if(!visible)return;
 state.sheets.forEach((p,i)=>{
  if(!p.actions.length&&i!==state.active)return;
  const b=document.createElement('button');b.className='sheet-thumb'+(i===state.active?' active':'');b.title='第 '+(i+1)+' 张宣纸';b.setAttribute('aria-label',b.title);b.setAttribute('aria-current',String(i===state.active));const c=canvas(60,150);const g=c.getContext('2d');g.drawImage(paperTexture(p.kind,p.seed),0,0,60,150);
  if(i===state.active){g.drawImage(base,0,0,60,150)}else{g.save();g.scale(60/W,150/H);for(const a of p.actions)drawAction(g,a);g.restore()}
  b.append(c);b.addEventListener('click',()=>{if(i!==state.active){state.active=i;selectSheet(false)}});container.append(b)
 })
}
function selectSheet(animate=true){currentStroke=null;paperPointers.clear();twoFinger=null;renderPaper();buildBase();updateHistory();meters();save();if(animate){paper.classList.remove('fresh');void paper.offsetWidth;paper.classList.add('fresh')}}
function newSheet(kind=getSheet().kind){if(!getSheet().actions.length){getSheet().kind=kind;getSheet().seed=seed();selectSheet();return}
 state.sheets.push(sheet(kind));if(state.sheets.length>15)state.sheets.shift();state.active=state.sheets.length-1;selectSheet()
}
function addAction(a){getSheet().actions.push(a);drawAction(baseCtx,a);draw.clearRect(0,0,W,H);draw.drawImage(base,0,0);updateHistory();save()}
function undo(){if(!getSheet().actions.length){toast('这张纸还是空白的');return}getSheet().actions.pop();buildBase();updateHistory();save()}
function coords(x,y){const b=paper.getBoundingClientRect();return {x:(x-b.x)/b.width*W,y:(y-b.y)/b.height*H}}
function onPaper(x,y){const r=paper.getBoundingClientRect();return x>=r.x&&x<=r.right&&y>=r.y&&y<=r.bottom}
function point(e){return {...coords(e.clientX,e.clientY),t:Math.round(e.timeStamp),pressure:e.pointerType==='mouse'?.6:(e.pressure||.5)}}
paper.addEventListener('pointerdown',e=>{
 if(e.button!==0&&e.pointerType==='mouse')return;e.preventDefault();paper.setPointerCapture(e.pointerId);paperPointers.set(e.pointerId,{x:e.clientX,y:e.clientY,startY:e.clientY});
 if(paperPointers.size>=2){currentStroke=null;twoFinger={start:[...paperPointers.values()].reduce((a,p)=>a+p.y,0)/paperPointers.size,switched:false};renderCurrent();return}
 currentStroke={kind:'stroke',points:[point(e)],ink:state.brush,seed:seed(),finished:false};renderCurrent()
});
paper.addEventListener('pointermove',e=>{
 if(!paperPointers.has(e.pointerId))return;const p=paperPointers.get(e.pointerId);p.x=e.clientX;p.y=e.clientY;
 if(twoFinger){const y=[...paperPointers.values()].reduce((a,p)=>a+p.y,0)/paperPointers.size;if(!twoFinger.switched&&paperPointers.size>=2&&y-twoFinger.start>65){twoFinger.switched=true;currentStroke=null;newSheet();toast('新的一张宣纸')}return}
 if(!currentStroke)return;const evs=e.getCoalescedEvents?.()||[e];for(const evt of evs){const a=point(evt),l=currentStroke.points.at(-1);if(Math.hypot(a.x-l.x,a.y-l.y)>.6&&currentStroke.points.length<2000)currentStroke.points.push(a)}renderCurrent()
});
function finishStroke(e,cancel=false){
 if(!paperPointers.has(e.pointerId))return;paperPointers.delete(e.pointerId);
 if(twoFinger){if(!paperPointers.size)twoFinger=null;currentStroke=null;renderCurrent();return}
 if(currentStroke){let s=currentStroke;currentStroke=null;if(!cancel){s.finished=true;let length=s.points.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p.x-s.points[i].x,p.y-s.points[i].y),0);state.brush=clamp(state.brush-length/4900-.015,.05,1);addAction(s);meters()}else renderCurrent()}
}
paper.addEventListener('pointerup',e=>finishStroke(e));paper.addEventListener('pointercancel',e=>finishStroke(e,true));
paper.addEventListener('lostpointercapture',e=>{if(paperPointers.has(e.pointerId))finishStroke(e,true)});
function stampAt(x,y,size=state.stampSize){
 if(!fontLoaded)toast('小篆字形正在加载，稍后可再次落印');
 const mark={kind:'mark',...spec({seed:seed()}),x:clamp(x,0,W),y:clamp(y,0,H),size,angle:(Math.random()-.5)*.027};
 addAction(mark);state.paste=clamp(state.paste-.13,.075,1);stampSeed=seed();meters();updateSeal();save()
}
function defaultStamp(){const n=getSheet().actions.filter(a=>a.kind==='mark').length,x=W*.235+(n%3)*W*.06,y=H*.737-(n%5)*H*.038;
 const p=paper.getBoundingClientRect(),r=seal.getBoundingClientRect();const float=makeSeal(spec(),true),size=state.stampSize*p.width/W;
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches){const el=document.createElement('div');el.style.cssText='position:fixed;pointer-events:none;z-index:9;filter:drop-shadow(4px 7px 4px #21160a40);transform-origin:center;';float.style.cssText='width:100%;height:100%;display:block';el.append(float);document.body.append(el);
 const long=state.shape==='long',w=size*(long?1.18:1),h=size*(long?.77:1);el.style.width=w+'px';el.style.height=h+'px';el.style.left=p.left+x/W*p.width-w/2+'px';el.style.top=p.top+y/H*p.height-h/2+'px';
 const dx=r.x+r.width/2-(p.left+x/W*p.width),dy=r.y+r.height/2-(p.top+y/H*p.height),scale=r.width/w;
 const a=el.animate([{transform:'translate('+dx+'px,'+dy+'px) scale('+scale+') rotate(-4deg)',opacity:.2},{transform:'translate(0,0) scale(1.12)',opacity:1,offset:.55},{transform:'translate(0,0) scale(.95)',opacity:1,offset:.76},{transform:'translate(0,-3px) scale(1.06)',opacity:0}],{duration:390,easing:'cubic-bezier(.2,.8,.2,1)'});a.finished.finally(()=>el.remove()).catch(()=>el.remove())}
 stampAt(x,y,state.stampSize);animateStamp()
}
function animateStamp(){seal.classList.add('press');setTimeout(()=>seal.classList.remove('press'),220)}
function setGhost(x,y,size,dragging=true){
 const r=paper.getBoundingClientRect(),px=size*r.width/W;const ratio=state.shape==='long'?[1.18,.77]:[1,1];
 ghost.hidden=false;ghost.style.left=x+'px';ghost.style.top=y+'px';ghost.style.width=px*ratio[0]+'px';ghost.style.height=px*ratio[1]+'px';
 if(!ghost.firstChild)ghost.append(makeSeal(spec(),true));
 if(onPaper(x,y)){const b=paper.getBoundingClientRect();preview.hidden=false;preview.style.left=(x-b.x)+'px';preview.style.top=(y-b.y)+'px';preview.style.width=px*ratio[0]+'px';preview.style.height=px*ratio[1]+'px';preview.style.borderRadius=state.shape==='round'?'50%':'2px'}else preview.hidden=true;
}
function clearDrag(){ghost.hidden=true;preview.hidden=true;ghost.replaceChildren();seal.classList.remove('dragging','press');seal.style.outline='';clearTimeout(press?.timer);press=null}
seal.addEventListener('pointerdown',e=>{
 if(e.pointerType==='mouse'&&e.button!==0)return;e.preventDefault();seal.setPointerCapture(e.pointerId);
 press={id:e.pointerId,x:e.clientX,y:e.clientY,size:state.stampSize,drag:false,hold:false,timer:0};
 seal.classList.add('press');press.timer=setTimeout(()=>{if(!press||press.drag)return;press.hold=true;seal.style.outline='1px dashed #ca213b';const r=paper.getBoundingClientRect(),p={x:r.left+r.width*.235,y:r.top+r.height*.737};setGhost(p.x,p.y,press.size,false);ghost.hidden=true;toast('上下拖动调整印章大小')},480)
})
seal.addEventListener('pointermove',e=>{
 if(!press||press.id!==e.pointerId)return;const dx=e.clientX-press.x,dy=e.clientY-press.y;
 if(press.hold&&!press.drag&&!onPaper(e.clientX,e.clientY)){press.size=clamp(state.stampSize-dy*2.3,52,360);const r=paper.getBoundingClientRect();setGhost(r.left+r.width*.235,r.top+r.height*.737,press.size,false);ghost.hidden=true;return}
 if(Math.hypot(dx,dy)>8||press.drag){press.drag=true;clearTimeout(press.timer);seal.classList.add('dragging');setGhost(e.clientX,e.clientY,press.size)}
})
seal.addEventListener('pointerup',e=>{
 if(!press||press.id!==e.pointerId)return;const p=press;clearDrag();
 if(p.hold)state.stampSize=p.size;
 if(p.drag){if(onPaper(e.clientX,e.clientY)){const a=coords(e.clientX,e.clientY);stampAt(a.x,a.y,p.size);animateStamp()}}
 else if(p.hold){defaultStamp();save()}else defaultStamp()
})
seal.addEventListener('pointercancel',clearDrag);
seal.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();defaultStamp()}})
seal.addEventListener('wheel',e=>{e.preventDefault();state.stampSize=clamp(state.stampSize+(e.deltaY<0?12:-12),52,360);toast('印章大小 '+Math.round(state.stampSize/W*100)+'% 纸宽');save()},{passive:false})
$$('[data-paper]').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.paper!==getSheet().kind)newSheet(b.dataset.paper)}))
$$('[data-shape]').forEach(b=>b.addEventListener('click',()=>{state.shape=b.dataset.shape;stampSeed=seed();renderSeal();save()}))
$$('[data-stone]').forEach(b=>b.addEventListener('click',()=>{state.material=Number(b.dataset.stone);renderSeal();save()}))
$('#relief').addEventListener('click',()=>{state.relief=!state.relief;stampSeed=seed();renderSeal();save()})
$('#random').addEventListener('click',()=>{let choices=phrases.filter(x=>x!==state.phrase);state.phrase=choices[Math.floor(Math.random()*choices.length)];phrase.value=state.phrase;renderSeal();save()})
phrase.value=state.phrase;
let composing=false;phrase.addEventListener('compositionstart',()=>composing=true);phrase.addEventListener('compositionend',()=>{composing=false;updatePhrase()});phrase.addEventListener('input',()=>{if(!composing)updatePhrase()});
function updatePhrase(){state.phrase=getCharacters(phrase.value).join('');updateSeal();save()}
$('#brush-ink').addEventListener('click',()=>{state.brush=1;meters();save();toast('墨已蘸满')})
$('#paste').addEventListener('click',()=>{state.paste=1;stampSeed=seed();renderSeal();meters();save();animateStamp();toast('印泥已蘸满')})
$('#new').addEventListener('click',()=>newSheet())
$('#undo').addEventListener('click',undo)
$('#download').addEventListener('click',()=>{const c=canvas(W,H),g=c.getContext('2d');g.drawImage(paperLayer,0,0);g.globalCompositeOperation='multiply';g.drawImage(base,0,0);c.toBlob(blob=>{if(!blob)return;const a=document.createElement('a');a.download='seal-lab-'+new Date().toISOString().slice(0,10)+'.png';a.href=URL.createObjectURL(blob);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)},'image/png')})
$('#help').addEventListener('click',()=>$('#instructions').showModal());$('#close-help').addEventListener('click',()=>$('#instructions').close())
window.addEventListener('keydown',e=>{if(e.target instanceof HTMLInputElement||$('#instructions').open)return;if(e.key.toLowerCase()==='n'){newSheet();e.preventDefault()}if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'){undo();e.preventDefault()}})
function drawSwatches(){
 for(const b of $$('[data-paper]')){const c=b.querySelector('canvas'),g=c.getContext('2d'),tex=paperTexture(b.dataset.paper,99);if(b.dataset.paper==='grid')g.drawImage(tex,32,80,288,288,0,0,c.width,c.height);else g.drawImage(tex,100,240,440,440,0,0,c.width,c.height)}
 for(const b of $$('[data-stone]')){const c=b.querySelector('canvas');c.getContext('2d').drawImage(stoneTexture(Number(b.dataset.stone),220,220),0,0,48,48)}
}
drawSwatches();selectSheet(false);renderSeal();
Promise.all([document.fonts.load('30px ChongXi','魚鳥山水'),fetch('assets/STCharacters.txt').then(r=>{if(!r.ok)throw Error('dictionary');return r.text()}),fetch('assets/glyph-codes.json').then(r=>{if(!r.ok)throw Error('coverage');return r.json()})]).then(([,map,codes])=>{setGlyphData(map,codes);fontLoaded=true;cachedMarks.clear();renderSeal();buildBase();updateHistory()}).catch(()=>toast('篆书暂未加载，当前使用系统字体。'));
