import test from 'node:test';
import assert from 'node:assert/strict';
import {makeAudio} from '../audio.js';
import {calls, crossed, celebrate} from '../feedback.js';

async function studio(t) {
  const oldWindow = globalThis.window;
  t.after(()=>{globalThis.window=oldWindow;});
  const played=[], active=new Set();
  const node=()=>({connect(){},disconnect(){},gain:{setTargetAtTime(){}}});
  const clock = {
    state:'running', currentTime:0, createGain:node, createDynamicsCompressor:node,
    decodeAudioData:async name=>({name}),
    createBuffer:()=>({copyToChannel(){}}),
    createBufferSource:()=>({
      ...node(),playbackRate:{},
      start(){
        if (!this.buffer.name) return;
        assert.equal(active.size,0,'two voices overlapped');
        active.add(this);
        played.push(this.buffer.name);
      },
      stop(){active.delete(this);this.onended?.();}
    })
  };
  globalThis.window={AudioContext:class {constructor(){return clock;}}};
  t.mock.method(globalThis,'fetch',async url=>({arrayBuffer:async()=>url.pathname.split('/').at(-1).split('.')[0]}));
  const prefs={volume:1,sfx:1};
  const audio=makeAudio(()=>prefs);
  audio.unlock();
  await new Promise(resolve=>setImmediate(resolve));
  const end=()=>{for(const voice of active)voice.stop();};
  const say=(seconds,name)=>{clock.currentTime=seconds;audio.announce(name);};
  return {audio,prefs,played,end,say};
}

test('every milestone plays without a cooldown, including repeats in one round',async t=>{
  const {played,end,say}=await studio(t);
  for (const start of [0,3]) {
    calls.forEach((name,i)=>{say(start+i*.18,name);end();});
  }
  assert.deepEqual(played,[...calls,...calls]);
});

test('new calls replace active voices immediately without overlap',async t=>{
  const {played,say}=await studio(t);
  say(0,'nice');say(.1,'amazing');say(.2,'fire');
  say(.3,'insane');say(.4,'legendary');say(.5,'nice');
  assert.deepEqual(played,['nice','amazing','fire','insane','legendary','nice']);
});

test('muted calls are dropped and do not block the next milestone',async t=>{
  const {audio,prefs,played,say}=await studio(t);
  prefs.mute=true;
  say(0,'nice');say(.1,'legendary');
  prefs.mute=false;
  audio.sync();
  assert.deepEqual(played,[]);
  say(.2,'nice');audio.silence();say(.3,'nice');
  assert.deepEqual(played,['nice','nice']);
});

test('large batches choose the highest threshold, reduced motion omits flying pieces',t=>{
  assert.equal(calls[crossed(3,16)],'fire');
  assert.equal(calls[crossed(14,54)],'legendary');
  assert.equal(crossed(35,49),-1);
  const oldDocument=globalThis.document;
  t.after(()=>{globalThis.document=oldDocument;});
  const make=()=>({children:[],style:{setProperty(){}},setAttribute(){},append(el){this.children.push(el);}});
  globalThis.document={createElement:make};
  const layer=make();
  const amount=(i,reduced)=>celebrate(layer,i,{intensity:1,reduced}).el.children.length;
  const counts=calls.map((_,i)=>amount(i,false));
  assert.ok(counts.slice(1).every((n,i)=>n>counts[i]));
  assert.equal(amount(3,true),1);
  assert.equal(amount(5,true),2); // word and stationary crown
});
