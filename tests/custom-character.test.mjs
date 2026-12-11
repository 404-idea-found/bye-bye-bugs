import test from 'node:test';
import assert from 'node:assert/strict';
import {removeEdgeBackground,validatePhoto,MAX_PHOTO_BYTES} from '../custom-character.js';

test('automatic extraction removes an edge-connected plain background and keeps the subject',()=>{
  const width=7,height=7,data=new Uint8ClampedArray(width*height*4);
  for(let pixel=0;pixel<width*height;pixel++)data.set([245,245,245,255],pixel*4);
  for(let y=2;y<=4;y++)for(let x=2;x<=4;x++)data.set([220,35,55,255],(y*width+x)*4);
  const cut=removeEdgeBackground({data,width,height},28);
  assert.equal(cut.data[3],0);
  assert.equal(cut.data[((3*width+3)*4)+3],255);
});

test('photo validation accepts local web formats and rejects large or unknown files',()=>{
  assert.equal(validatePhoto({type:'image/webp',size:1024}),true);
  assert.throws(()=>validatePhoto({type:'image/gif',size:1024}),/JPG/);
  assert.throws(()=>validatePhoto({type:'image/png',size:MAX_PHOTO_BYTES+1}),/12 MB/);
});
