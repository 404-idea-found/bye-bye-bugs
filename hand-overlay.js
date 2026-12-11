// The pinch point stays aligned with game coordinates while the displayed joints are scaled inwards.
const bones=[[0,1,2,3,4],[0,5,6,7,8],[5,9,10,11,12],[9,13,14,15,16],[0,17,18,19,20],[13,17]];
export function createHandOverlay(layer, mode) {
  const canvas=document.createElement('canvas');
  canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
  layer.append(canvas);
  const ctx=canvas.getContext('2d'),hands=new Map();
  let raf=0;
  function paint(){
    raf=0;
    const w=layer.clientWidth,h=layer.clientHeight,ratio=Math.min(2,devicePixelRatio||1);
    if(!w||!h)return;
    if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
      canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
    }
    ctx.setTransform(ratio,0,0,ratio,0,0);
    ctx.clearRect(0,0,w,h);
    for(const {pose,popped} of hands.values()){
      const x=pose.x*w,y=pose.y*h;
      const extent=Math.max(1,...pose.points.map(p=>Math.hypot(p.x*w-x,p.y*h-y)));
      const scale=Math.min(1,Math.min(85,Math.min(w,h)*.155)/extent);
      const accent=popped?'#ffcbf1':pose.focus?'#c4ffee':'#d8fbff';
      if(mode()!=='camera'){
        const points=pose.points.map(p=>[x+(p.x*w-x)*scale,y+(p.y*h-y)*scale]);
        ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();
        for(const branch of bones){
          ctx.moveTo(...points[branch[0]]);
          for(const i of branch.slice(1))ctx.lineTo(...points[i]);
        }
        ctx.lineWidth=3;ctx.strokeStyle='#313767a8';ctx.stroke();
        ctx.lineWidth=1.45;ctx.strokeStyle=accent;ctx.stroke();
        ctx.beginPath();
        for(const [px,py] of points){ctx.moveTo(px+1.65,py);ctx.arc(px,py,1.65,0,Math.PI*2);}
        ctx.fillStyle=accent;ctx.fill();
      }
      ctx.beginPath();ctx.arc(x,y,popped?8:pose.focus?8:5,0,Math.PI*2);
      ctx.lineWidth=2.6;ctx.strokeStyle='#313767b0';ctx.stroke();
      ctx.lineWidth=1.2;ctx.strokeStyle=accent;ctx.stroke();
    }
  }
  function schedule(){if(!raf)raf=requestAnimationFrame(paint);}
  return {update(id,pose,popped){hands.set(id,{pose,popped});schedule();},lost(id){hands.delete(id);schedule();},redraw:schedule,close(){cancelAnimationFrame(raf);canvas.remove();hands.clear();}};
}
