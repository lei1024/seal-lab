import {canvas,clamp} from './art.js?v=5.1';
export const mounts={
  silk:{name:'素绫',bg:'#e9e3d4',rail:'#a49b84',rule:'#aba28b',ink:'#544e42',tag:'素绫装裱'},
  charcoal:{name:'玄墨',bg:'#252c2b',rail:'#666f66',rule:'#768277',ink:'#ded8c9',tag:'玄墨装裱'},
  tea:{name:'茶绫',bg:'#b3a187',rail:'#72624e',rule:'#806e57',ink:'#382e24',tag:'茶绫装裱'}
};
export function findStampPosition(ctx, size,shape,existing=0){
 const {width:w,height:h}=ctx.canvas, img=ctx.getImageData(0,0,w,h).data;
 const sx=size*(shape==='long'?1.18:1)/2,sy=size*(shape==='long'?.77:1)/2;
 // Favor bottom-left and bottom-right in turn, without obscuring existing ink.
 const candidates=[];
 for(const y of (w>h?[.74,.84,.61,.48,.35,.24]:[.78,.86,.68,.91,.59,.48,.37,.26]))for(const x of (w>h?(existing%2?[.18,.82,.32,.68,.5]:[.82,.18,.68,.32,.5]):existing%2?[.73,.25,.5]:[.25,.73,.5])){
  if(x*w-sx<12||x*w+sx>w-12||y*h-sy<12||y*h+sy>h-12)continue;
  let filled=0,total=0;
  for(let py=Math.round(y*h-sy-3);py<=y*h+sy+3;py+=4)for(let px=Math.round(x*w-sx-3);px<=x*w+sx+3;px+=4){
   if(px<0||px>=w||py<0||py>=h)continue;total++;filled+=img[(py*w+px)*4+3]/255;
  }
  candidates.push({x:x*w,y:y*h,score:filled/Math.max(1,total)*5+Math.abs(.78-y)*.2+(x===.5?.045:0)});
 }
 candidates.sort((a,b)=>a.score-b.score);
 return candidates[0]||{x:clamp(w*.25,sx+12,w-sx-12),y:clamp(h*.78,sy+12,h-sy-12)}
}
function silkTexture(ctx,w,h,tone){
 ctx.fillStyle=tone.bg;ctx.fillRect(0,0,w,h);
 // Fine woven linen, rendered directly at output resolution.
 ctx.globalAlpha=.13;
 for(let x=0;x<w;x+=3){ctx.strokeStyle=x%9===0?'#fff':'#000';ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke()}
 for(let y=0;y<h;y+=4){ctx.strokeStyle=y%8===0?'#fff':'#000';ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke()}
 ctx.globalAlpha=1;
}
export function mountArtwork(paper,ink,{mount='silk',title='',signature='',date='',label=true}={},scale=1){
 const tone=mounts[mount]||mounts.silk,pw=paper.width,ph=paper.height,wide=pw>ph,w=wide?2140:960,h=wide?960:2140,c=canvas(w*scale,h*scale),g=c.getContext('2d');g.scale(scale,scale);
 silkTexture(g,w,h,tone);
 const margin=(w-pw)/2,top=wide?150:220;
 g.fillStyle=tone.rail;g.fillRect(0,wide?42:66,w,wide?8:12);g.fillRect(0,h-(wide?42:80),w,wide?8:14);
 g.shadowColor='#211b1840';g.shadowBlur=16;g.shadowOffsetY=8;g.fillStyle='#f2ead8';g.fillRect(margin-11,top-11,pw+22,ph+22);g.shadowColor='transparent';
 g.strokeStyle=tone.rule;g.lineWidth=2;g.strokeRect(margin-14,top-14,pw+28,ph+28);
 g.drawImage(paper,margin,top,pw,ph);g.globalCompositeOperation='multiply';g.drawImage(ink,margin,top,pw,ph);g.globalCompositeOperation='source-over';
 if(label){g.textAlign='center';g.fillStyle=tone.ink;g.font='400 38px "Kaiti SC","STKaiti","Noto Serif SC",serif';g.fillText(title.trim().slice(0,30)||'无题',w/2,wide?112:153,w-120);
  g.font='400 20px "PingFang SC",serif';g.globalAlpha=.82;g.fillText([signature.trim().slice(0,30),date].filter(Boolean).join('  ·  '),w/2,wide?840:1930,w-120);
  g.globalAlpha=.65;g.font='400 16px Georgia,serif';g.fillText('SEAL LAB  /  '+tone.tag,w/2,wide?883:1980);g.globalAlpha=1
 }
 return c
}
