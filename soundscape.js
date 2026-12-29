// Original procedural soundscape: sparse plucked strings, breath tones,
// filtered flowing-water / wind-like texture. No recording or sampled music.
const midi=n=>440*Math.pow(2,(n-69)/12);
const scale=[50,52,55,57,59,62,64,67,69,71];
const random=(a,b)=>a+Math.random()*(b-a);
export class LandscapeSound {
 constructor(){
  this.ctx=null;this.master=null;this.running=false;this.volume=.34;this.timer=null;this.notes=[];this.lastIndex=4;this.next=0;this.phrase=0;this.analyser=null
 }
 init(){
  if(this.ctx)return;
  const AC=window.AudioContext||window.webkitAudioContext;if(!AC)throw Error('此浏览器不支持环境音乐');
  const ctx=this.ctx=new AC();this.master=ctx.createGain();this.master.gain.value=0;
  this.analyser=ctx.createAnalyser();this.analyser.fftSize=1024;this.master.connect(this.analyser);const limiter=ctx.createDynamicsCompressor();limiter.threshold.value=-18;limiter.ratio.value=3;this.analyser.connect(limiter);limiter.connect(ctx.destination);
  this.dry=ctx.createGain();this.dry.gain.value=.67;this.dry.connect(this.master);
  const wet=ctx.createConvolver(),len=Math.floor(ctx.sampleRate*2.7),impulse=ctx.createBuffer(2,len,ctx.sampleRate);
  for(let ch=0;ch<2;ch++){const a=impulse.getChannelData(ch);for(let i=0;i<len;i++)a[i]=(Math.random()*2-1)*Math.pow(1-i/len,3.8)*.25}
  wet.buffer=impulse;this.space=ctx.createGain();this.space.gain.value=.14;wet.connect(this.space);this.space.connect(this.master);this.reverb=wet;
  const buffer=ctx.createBuffer(1,ctx.sampleRate*5,ctx.sampleRate),a=buffer.getChannelData(0);
  let b=0;for(let i=0;i<a.length;i++){b=(b*.991+(Math.random()-.5)*.013);a[i]=b*3.7}
  const breeze=ctx.createBufferSource();breeze.buffer=buffer;breeze.loop=true;
  const low=ctx.createBiquadFilter();low.type='bandpass';low.frequency.value=430;low.Q.value=.22;
  const bg=ctx.createGain();bg.gain.value=.18;breeze.connect(low);low.connect(bg);bg.connect(this.master);breeze.start();
  const drift=ctx.createOscillator(),slow=ctx.createGain();drift.frequency.value=.064;slow.gain.value=.045;drift.connect(slow);slow.connect(bg.gain);drift.start();
 }
 route(node,pan){
  const ctx=this.ctx;const stereo=ctx.createStereoPanner?.();if(stereo){stereo.pan.value=pan;node.connect(stereo);stereo.connect(this.dry);stereo.connect(this.reverb);return stereo}else{node.connect(this.dry);node.connect(this.reverb);return null}
 }
 tone(note,t,amp=.075,flute=false){
  const ctx=this.ctx,f=midi(note),envelope=ctx.createGain(),duration=flute?random(2.6,4.5):random(2.3,3.9);
  envelope.gain.setValueAtTime(.0001,t);envelope.gain.exponentialRampToValueAtTime(amp,t+(flute?.5:.014));envelope.gain.exponentialRampToValueAtTime(.0001,t+duration);
  const stereo=this.route(envelope,random(-.32,.32));
  const parts=flute?[[1,.77],[2,.115],[3,.065],[4,.022]]:[[1,.59],[2,.23],[3,.11],[4,.075],[5,.035],[7,.015]];
  let remaining=parts.length;for(const [harmonic,a] of parts){const osc=ctx.createOscillator(),gain=ctx.createGain();osc.type='sine';osc.frequency.setValueAtTime(f*harmonic*(1+(harmonic>1?harmonic*.0006:0)),t);if(flute)osc.frequency.setTargetAtTime(f*harmonic,t+.16,.3);
   gain.gain.setValueAtTime(a,t);gain.gain.exponentialRampToValueAtTime(Math.max(.0001,a*(flute?.48:.035)),t+duration*(flute?.9:.55));
   osc.connect(gain);gain.connect(envelope);osc.start(t);osc.stop(t+duration+.06);this.notes.push(osc);osc.onended=()=>{osc.disconnect();gain.disconnect();this.notes=this.notes.filter(x=>x!==osc);if(--remaining===0){envelope.disconnect();stereo?.disconnect()}}
  }
 }
 schedule(){
  if(!this.running||this.ctx.state!=='running')return;
  const now=this.ctx.currentTime;
  if(this.next<now+.04)this.next=now+.09;
  while(this.next<now+1.0){
   const step=[-2,-1,0,1,1,2][Math.floor(Math.random()*6)];
   this.lastIndex=Math.max(0,Math.min(scale.length-1,this.lastIndex+step));if(this.phrase%7===6)this.lastIndex=2+Math.floor(Math.random()*4);
   const note=scale[this.lastIndex];this.tone(note,this.next,random(.04,.078));
   if(this.phrase%5===0)this.tone(scale[Math.max(0,this.lastIndex-3)]-12,this.next+random(.17,.65),.036);
   if(this.phrase%7===3)this.tone(note+12,this.next+.32,.028,true);
   this.phrase++;this.next+=random(1.15,2.75)+(this.phrase%6===0?random(1.5,3):0)
  }
 }
 async start(){
  this.init();await this.ctx.resume();this.running=true;this.next=this.ctx.currentTime+.12;this.master.gain.setTargetAtTime(this.volume,this.ctx.currentTime,.16);this.schedule();clearInterval(this.timer);this.timer=setInterval(()=>this.schedule(),250)
 }
 stop(){
  this.running=false;clearInterval(this.timer);this.timer=null;
  if(this.ctx){const t=this.ctx.currentTime;this.master.gain.setTargetAtTime(0,t,.07);for(const osc of this.notes)try{osc.stop(t+.18)}catch{};setTimeout(()=>{if(!this.running&&this.ctx?.state==='running')this.ctx.suspend()},260)}
 }
 setVolume(value){this.volume=Math.max(0,Math.min(1,value));if(this.running&&this.ctx)this.master.gain.setTargetAtTime(this.volume,this.ctx.currentTime,.1)}
}
