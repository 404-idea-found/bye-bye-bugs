// A voice combines a short pressure impulse with one or more material-specific layers.
// Layer fields are delay, duration, gain, start frequency, end frequency and texture.
import {calls} from './feedback.js';
const voices = {
  crunch:[[0,.045,.54,0,0,'air'],[.015,.057,.37,0,0,'cloth'],[.029,.038,.4,0,0,'air'],[.05,.03,.27,0,0,'air'],[.02,.165,.55,245,54,'wobble'],[.061,.08,.22,630,154]],
  smack:[[0,.04,.55,0,0,'air'],[0,.073,.49,366,83],[.018,.086,.32,520,138,'wobble'],[.042,.038,.18,910,328]],
  bubble:[[0,.065,.44,830,165],[.008,.088,.23,1840,590,'air']],
  jelly:[[0,.15,.44,236,81],[.014,.12,.32,438,139,'wobble'],[.003,.058,.19,0,0,'cloth']],
  grumpy:[[0,.106,.46,177,75],[0,.09,.30,0,0,'cloth'],[.034,.09,.13,323,182,'wobble']],
  cloud:[[0,.19,.52,0,0,'cloth'],[.008,.14,.19,189,106]],
  fruit:[[0,.085,.44,542,133],[.003,.068,.33,0,0,'air'],[.028,.041,.16,744,230]],
  star:[[0,.14,.36,680,335],[.034,.14,.20,1010,810],[.078,.14,.12,1320,1150]],
  balloon:[[0,.075,.33,255,74],[.012,.20,.34,595,282,'wobble'],[.005,.13,.23,0,0,'air']],
  mega:[[0,.24,.45,177,60],[0,.18,.31,0,0,'cloth'],[.03,.13,.26,540,250,'wobble'],[.11,.13,.18,741,570],[.19,.15,.14,988,872]],
  contact:[[0,.08,.35,172,80],[.005,.075,.21,365,210,'wobble'],[0,.048,.20,0,0,'cloth']],
  squeeze:[[0,.13,.23,238,362,'wobble'],[.018,.125,.17,0,0,'cloth']],
  slap:[[0,.085,.56,219,70],[.003,.092,.53,0,0,'air'],[.026,.084,.18,124,68]],
  throw:[[0,.275,.55,0,0,'swoosh'],[.035,.16,.13,466,254,'wobble']],
  bounce:[[0,.125,.39,297,115,'wobble'],[.009,.09,.11,0,0,'cloth']],
  chain:[[0,.073,.30,480,220],[.042,.09,.22,702,414],[.084,.10,.17,945,686]],
  combo:[[0,.16,.31,520,380],[.078,.22,.20,780,640]],
  // Soft wooden pickups under the voice. Keep the capture transients clear.
  cheer:[[0,.075,.12,460,645],[.052,.115,.105,782,768]],
  gold:[[0,.09,.115,525,509],[.069,.11,.10,659,650],[.14,.14,.086,787,778],[.21,.18,.073,1047,1040]],
  arrival:[[0,.21,.22,392,420],[.096,.23,.20,523,550],[.169,.31,.16,784,798]],
  finish:[[0,.25,.24,523,508],[.13,.32,.19,659,645],[.24,.38,.16,784,771]]
};
export const families = Object.keys(voices).slice(2,10);
export function synthesize(name,rate=24000){
  const layers=voices[name];
  const duration=Math.max(...layers.map(([delay,length])=>delay+length));
  const data=new Float32Array(Math.ceil(rate*duration));
  for(const [delay,length,gain,start,end,texture] of layers){
    const offset=Math.round(delay*rate);
    let phase=0,seed=43,slow=0,fast=0;
    for(let i=0;i<Math.min(data.length-offset,Math.ceil(length*rate));i++){
      const seconds=i/rate,progress=seconds/length;
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const noise=seed/2147483648-1;
      slow+=.10*(noise-slow);fast+=.39*(noise-fast);
      const frequency=start?start*Math.pow(end/start,progress):0;
      phase+=2*Math.PI*frequency/rate;
      let sample=Math.sin(phase)+.09*Math.sin(phase*2);
      if(texture==='wobble')sample=Math.sin(phase+.52*Math.sin(seconds*106))* .85+.22*Math.sin(phase*.51);
      if(texture==='cloth')sample=slow*2.25;
      if(texture==='air')sample=(fast-slow)*2.55+(start?Math.sin(phase)*.42:0);
      if(texture==='swoosh')sample=(fast-slow)*2.4*Math.sin(Math.PI*progress)**1.6;
      const envelope=Math.min(1,seconds/.0035)*(1-progress)**2.65;
      data[offset+i]+=sample*gain*envelope;
    }
  }
  for(let i=0;i<data.length;i++)data[i]=Math.tanh(data[i]*1.29)*.8;
  return data;
}
export function makeAudio(settings){
  let ctx,bus,limiter,speaker; const buffers=new Map(), playing=new Set();
  function unlock(){
    if(!ctx){ const Audio=window.AudioContext||window.webkitAudioContext; if(!Audio)return;
      ctx=new Audio();bus=ctx.createGain();limiter=ctx.createDynamicsCompressor();
      bus.connect(limiter);limiter.connect(ctx.destination);
      if(ctx.decodeAudioData) for(const name of calls) {
        fetch(new URL('./sounds/'+name+'.wav?v=take6',import.meta.url))
          .then(response=>response.arrayBuffer()).then(bytes=>ctx.decodeAudioData(bytes))
          .then(buf=>buffers.set(name,buf)).catch(()=>{});
      }
      sync();
    }
    if(ctx.state==='suspended')ctx.resume().catch(()=>{});
  }
  function sync(){
    if (!ctx) return;
    const s=settings();
    const level=s.mute || s.effects===false ? 0 : s.volume*(s.sfx??1);
    bus.gain.setTargetAtTime(level,ctx.currentTime,.006);
    if(!level) silence();
  }
  function silence(){
    for(const src of playing) src.stop();
    playing.clear();
    speaker=null;
  }
  function announce(name){
    if (!ctx || ctx.state!=='running' || !buffers.has(name)) return;
    // Follow the visible caption immediately, even after a combo reset.
    speaker?.stop();
    speaker = play(name,1,.5,true);
    if (speaker) play(name==='legendary' ? 'gold' : 'cheer');
  }
  function play(name,pitch=1,position=.5,spoken=false){
    const s=settings();if(!ctx||s.mute||s.effects===false||!s.volume||!s.sfx||(!spoken && playing.size>=11)||ctx.state!=='running')return;
    if(!buffers.has(name)){const wave=synthesize(name);const buf=ctx.createBuffer(1,wave.length,24000);
      buf.copyToChannel(wave,0);buffers.set(name,buf);}
    sync();
    const src=ctx.createBufferSource(),gain=ctx.createGain();gain.gain.value=spoken ? .91 : .58/Math.sqrt(1+playing.size*.48);
    src.buffer=buffers.get(name);src.playbackRate.value=spoken ? 1 : pitch*(.93+.14*Math.random());
    const pan=ctx.createStereoPanner?.();
    src.connect(gain);if(pan){pan.pan.value=Math.max(-.75,Math.min(.75,(position-.5)*1.5));gain.connect(pan);pan.connect(bus);}else gain.connect(bus);playing.add(src);src.onended=()=>{if(speaker===src) speaker=null;playing.delete(src);src.disconnect();gain.disconnect();pan?.disconnect()};src.start();
    return src;
  }
  return {unlock,play,silence,announce,sync};
}
