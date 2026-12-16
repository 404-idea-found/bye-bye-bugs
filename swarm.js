import {mosquitoToy, roachToy} from './toys.js';

// Rasterize each original sprite once, then reuse it across the entire wave.
const sprites = [roachToy(0), mosquitoToy(), roachToy(1), mosquitoToy()].map(markup=>{
  const image = new Image();
  const svg = markup.slice(markup.indexOf('<svg'), markup.indexOf('</svg>')+6)
    .replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="260" height="260" ');
  image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
  return image;
});

export function sweep(change, reduced, done) {
  const skip=()=>{change();done();};
  if (reduced || !sprites.every(image=>image.naturalWidth)) return skip();
  const canvas=document.createElement('canvas');
  canvas.className='bug-wave';
  canvas.setAttribute('aria-hidden','true');
  const ctx=canvas.getContext('2d');
  if(!ctx) return skip();
  const w=innerWidth, h=innerHeight, ratio=Math.min(1.5,devicePixelRatio);
  canvas.width=w*ratio; canvas.height=h*ratio;
  ctx.scale(ratio,ratio);
  const size=Math.max(106,Math.min(250,Math.max(w,h)/6.7));
  const swarm=[];
  for(let y=-size*.25,row=0;y<h+size;y+=size*.66,row++){
    for(let x=-size*.3;x<w+size*.6;x+=size*.64){
      swarm.push({x:x+size*(row%2*.32+Math.random()*.16),y:y+Math.random()*size*.21,
        sprite:sprites[Math.floor(Math.random()*4)],phase:Math.random()*6,scale:.83+Math.random()*.36});
    }
  }
  document.body.append(canvas);
  const start=performance.now();
  let changed=false;
  function frame(now){
    const t=Math.min(1,(now-start)/1050);
    if(t>=.5 && !changed) { changed=true; change(); }
    if(t>=1 || !canvas.isConnected) { canvas.remove();done();return; }
    const offset=(w+size*1.7)*Math.pow(t*2-1,3);
    ctx.clearRect(0,0,w,h);
    ctx.fillStyle='#fff0c9';
    ctx.fillRect(offset,0,w,h);
    for(const bug of swarm){
      const wobble=t*24+bug.phase;
      const x=bug.x+offset+Math.sin(wobble)*size*.045;
      if(x < -size || x>w+size) continue;
      ctx.save();
      ctx.translate(x,bug.y+Math.cos(wobble)*size*.045);
      ctx.rotate(1.45+.4*Math.sin(wobble)+.12*(bug.phase-3));
      const d=size*bug.scale;
      ctx.drawImage(bug.sprite,-d/2,-d/2,d,d);
      ctx.restore();
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
