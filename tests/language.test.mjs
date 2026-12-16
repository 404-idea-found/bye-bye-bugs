import test from 'node:test';
import assert from 'node:assert/strict';
import {bindTranslations, setLanguage, say, tr} from '../language.js';

test('guide can switch languages repeatedly while preserving distinct English labels',t=>{
  const nodes = [' Cockroach ', 'Cockroaches', 'How to Play'].map(nodeValue=>({nodeValue}));
  let label = 'Audio and effects', saved;
  const root = {querySelectorAll:()=>[{getAttribute:()=>label, setAttribute:(_,next)=>{label=next;}}]};
  globalThis.NodeFilter = {SHOW_TEXT:4};
  globalThis.document = {createTreeWalker:()=>({
    i:0, nextNode(){return this.currentNode = nodes[this.i++];}
  })};
  globalThis.localStorage = {setItem(key,value){saved=[key,value];}};
  t.after(()=>{delete globalThis.NodeFilter; delete globalThis.document; delete globalThis.localStorage;});
  const render = bindTranslations(root);
  for (const id of ['cn','en','cn','en']) {
    setLanguage(id);
    render();
    assert.deepEqual(saved,['bugs.lang',id]);
    assert.equal(label,say('Audio and effects','声音与特效'));
    assert.deepEqual(nodes.map(n=>n.nodeValue),id==='cn' ? [' 蟑螂 ','蟑螂','玩法说明'] : [' Cockroach ','Cockroaches','How to Play']);
    assert.equal(tr('Wide Net'),id==='cn'?'捕虫网':'Wide Net');
  }
});
