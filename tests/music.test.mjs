import test from 'node:test';
import assert from 'node:assert/strict';
import {makeMusic} from '../music.js';

test('BGM waits for entry, pauses and resumes, and respects independent controls',t=>{
  globalThis.document={hidden:false};
  t.after(()=>delete globalThis.document);
  const calls=[];
  const track={play:async()=>{calls.push('play');},pause(){calls.push('pause');}};
  const music=makeMusic(track,()=>assert.fail('unexpected playback rejection'));
  const prefs={volume:.6,musicVolume:.5,bgm:true,mute:false};
  music.sync(prefs);
  assert.equal(calls.length,0);
  music.enter(prefs);
  music.enter(prefs);
  assert.equal(track.volume,.3);
  assert.equal(track.loop,true);
  music.sync({...prefs,effects:false});
  assert.deepEqual(calls,['play']);
  music.pause(prefs);music.resume(prefs);
  music.sync(prefs,true);music.sync(prefs,false);
  music.sync({...prefs,bgm:false});
  music.sync({...prefs,mute:true});
  music.sync(prefs);music.leave(prefs);
  assert.deepEqual(calls,['play','pause','play','pause','play','pause','play','pause']);
});
