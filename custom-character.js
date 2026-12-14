const SIZE=512;
export const MAX_PHOTO_BYTES=12*1024*1024;
export const PHOTO_TYPES=['image/jpeg','image/png','image/webp'];

const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const distance=(data,index,color)=>Math.hypot(data[index]-color[0],data[index+1]-color[1],data[index+2]-color[2]);

export function validatePhoto(file){
  if(!file||!PHOTO_TYPES.includes(file.type))throw Error('请选择 JPG、PNG 或 WebP 图片。');
  if(file.size>MAX_PHOTO_BYTES)throw Error('图片不能超过 12 MB。');
  return true;
}

// A deliberately small, dependency-free foreground extractor. It removes only
// edge-connected pixels that resemble one of the four corners, so the browser
// never has to send the photo to a server or download an ML model.
export function removeEdgeBackground(imageData,tolerance=38){
  const {width,height}=imageData,source=imageData.data;
  const data=new Uint8ClampedArray(source),removed=new Uint8Array(width*height);
  const queue=new Int32Array(width*height);let head=0,tail=0;
  const cornerPoints=[[1,1],[width-2,1],[1,height-2],[width-2,height-2]];
  const palette=cornerPoints.map(([cx,cy])=>{
    const color=[0,0,0];let count=0;
    for(let y=Math.max(0,cy-1);y<=Math.min(height-1,cy+1);y++)for(let x=Math.max(0,cx-1);x<=Math.min(width-1,cx+1);x++){
      const i=(y*width+x)*4;color[0]+=source[i];color[1]+=source[i+1];color[2]+=source[i+2];count++;
    }
    return color.map(channel=>channel/count);
  });
  const limit=clamp(Number(tolerance)||38,12,92)*1.75;
  const resemblesBackground=pixel=>{
    const i=pixel*4;
    if(source[i+3]<12)return true;
    return palette.some(color=>distance(source,i,color)<=limit);
  };
  const enqueue=pixel=>{if(!removed[pixel]&&resemblesBackground(pixel)){removed[pixel]=1;queue[tail++]=pixel;}};
  for(let x=0;x<width;x++){enqueue(x);enqueue((height-1)*width+x);}
  for(let y=1;y<height-1;y++){enqueue(y*width);enqueue(y*width+width-1);}
  while(head<tail){
    const pixel=queue[head++],x=pixel%width,y=(pixel/width)|0;
    if(x)enqueue(pixel-1);if(x<width-1)enqueue(pixel+1);
    if(y)enqueue(pixel-width);if(y<height-1)enqueue(pixel+width);
  }
  for(let pixel=0;pixel<removed.length;pixel++)if(removed[pixel])data[pixel*4+3]=0;
  // Feather the first foreground row to avoid a harsh, pixelated cut line.
  for(let pixel=0;pixel<removed.length;pixel++){
    if(removed[pixel])continue;
    const x=pixel%width,y=(pixel/width)|0;
    const adjacent=(x&&removed[pixel-1])||(x<width-1&&removed[pixel+1])||(y&&removed[pixel-width])||(y<height-1&&removed[pixel+width]);
    if(adjacent)data[pixel*4+3]=Math.min(data[pixel*4+3],150);
  }
  return {data,width,height};
}

function canvas(){const element=document.createElement('canvas');element.width=element.height=SIZE;return element;}
function roundedRect(ctx,x,y,width,height,radius){
  const r=Math.min(radius,width/2,height/2);ctx.beginPath();
  if(ctx.roundRect)ctx.roundRect(x,y,width,height,r);
  else{ctx.moveTo(x+r,y);ctx.arcTo(x+width,y,x+width,y+height,r);ctx.arcTo(x+width,y+height,x,y+height,r);ctx.arcTo(x,y+height,x,y,r);ctx.arcTo(x,y,x+width,y,r);ctx.closePath();}
}
function drawCrop(image,target,{zoom=1,x=0,y=0}={}){
  const ctx=target.getContext('2d',{willReadFrequently:true});ctx.clearRect(0,0,SIZE,SIZE);
  const base=Math.max(SIZE/image.width,SIZE/image.height),scale=base*clamp(zoom,1,2.6);
  const width=image.width*scale,height=image.height*scale;
  const maxX=Math.max(0,(width-SIZE)/2),maxY=Math.max(0,(height-SIZE)/2);
  const left=(SIZE-width)/2+(clamp(x,-100,100)/100)*maxX;
  const top=(SIZE-height)/2+(clamp(y,-100,100)/100)*maxY;
  ctx.drawImage(image,left,top,width,height);
}

export function makeSticker(crop,{automatic=true,tolerance=38}={}){
  const source=canvas(),sourceContext=source.getContext('2d',{willReadFrequently:true});
  if(automatic){
    const image=crop.getContext('2d',{willReadFrequently:true}).getImageData(0,0,SIZE,SIZE);
    const cut=removeEdgeBackground(image,tolerance);
    sourceContext.putImageData(new ImageData(cut.data,SIZE,SIZE),0,0);
  }else{
    sourceContext.save();roundedRect(sourceContext,8,8,SIZE-16,SIZE-16,74);sourceContext.clip();sourceContext.drawImage(crop,8,8,SIZE-16,SIZE-16);sourceContext.restore();
  }
  const output=canvas(),ctx=output.getContext('2d'),margin=25,drawSize=SIZE-margin*2;
  const outline=canvas(),outlineContext=outline.getContext('2d');
  for(let angle=0;angle<Math.PI*2;angle+=Math.PI/16){
    const dx=Math.cos(angle)*12,dy=Math.sin(angle)*12;
    outlineContext.drawImage(source,margin+dx,margin+dy,drawSize,drawSize);
  }
  outlineContext.globalCompositeOperation='source-in';outlineContext.fillStyle='#fff';outlineContext.fillRect(0,0,SIZE,SIZE);
  ctx.save();ctx.shadowColor='rgba(21,25,57,.28)';ctx.shadowBlur=13;ctx.shadowOffsetY=9;ctx.drawImage(outline,0,0);ctx.restore();
  ctx.drawImage(source,margin,margin,drawSize,drawSize);
  return output.toDataURL('image/png');
}

async function decode(file){
  if(globalThis.createImageBitmap)return createImageBitmap(file,{imageOrientation:'from-image'});
  const url=URL.createObjectURL(file);
  try{return await new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>reject(Error('无法读取这张图片。'));image.src=url;});}
  finally{URL.revokeObjectURL(url);}
}

export function mountCustomCharacterEditor(root,{initial,onSave,onStatus=()=>{}}){
  root.innerHTML=`<div class="custom-editor">
    <p class="custom-privacy">照片只在当前浏览器标签页处理，不会上传或保存到服务器。</p>
    <label class="custom-upload">选择照片<input type="file" accept="image/jpeg,image/png,image/webp"></label>
    <div class="custom-workspace"><div><canvas width="512" height="512" aria-label="裁剪区域"></canvas><small>手动裁剪：拖动下方控制项</small></div><div><img class="custom-preview" alt="自定义角色预览"><small>游戏贴纸预览</small></div></div>
    <div class="custom-controls">
      <label>角色名称<input data-control="name" maxlength="30" value="My Character"></label>
      <label>缩放<input data-control="zoom" type="range" min="1" max="2.6" step=".02" value="1"></label>
      <label>左右位置<input data-control="x" type="range" min="-100" max="100" value="0"></label>
      <label>上下位置<input data-control="y" type="range" min="-100" max="100" value="0"></label>
      <label>抠图强度<input data-control="tolerance" type="range" min="12" max="92" value="38"></label>
      <label>自动去背景<input data-control="automatic" type="checkbox" checked></label>
    </div>
    <p class="custom-hint">自动抠图最适合主体居中、背景较简单的照片。复杂背景时可调整强度，或关闭自动抠图，改用手动裁剪的圆角贴纸。</p>
    <div class="custom-actions"><button type="button" data-action="cancel">取消</button><button type="button" data-action="save" disabled>使用这个角色</button></div>
  </div>`;
  const crop=root.querySelector('canvas'),preview=root.querySelector('.custom-preview'),file=root.querySelector('input[type=file]');
  const get=name=>root.querySelector(`[data-control=${name}]`);let image,current=initial?.image||'',timer,disposed=false;
  get('name').value=initial?.name||'My Character';
  if(current){preview.src=current;root.querySelector('[data-action=save]').disabled=false;}
  const options=()=>({zoom:+get('zoom').value,x:+get('x').value,y:+get('y').value,automatic:get('automatic').checked,tolerance:+get('tolerance').value});
  const render=()=>{if(!image||disposed)return;drawCrop(image,crop,options());current=makeSticker(crop,options());preview.src=current;root.querySelector('[data-action=save]').disabled=false;};
  const schedule=()=>{clearTimeout(timer);timer=setTimeout(render,70);};
  for(const name of ['zoom','x','y','tolerance']){get(name).addEventListener('input',()=>{if(image)drawCrop(image,crop,options());});get(name).addEventListener('change',schedule);}
  get('automatic').addEventListener('change',schedule);
  file.addEventListener('change',async()=>{
    try{
      validatePhoto(file.files[0]);onStatus('正在本地处理照片…');image?.close?.();image=await decode(file.files[0]);
      if(image.width*image.height>40_000_000){image.close?.();image=null;throw Error('图片像素过大，请选择 4000 万像素以内的照片。');}
      render();onStatus('贴纸预览已生成。');
    }
    catch(error){onStatus(error.message);file.value='';}
  });
  root.querySelector('[data-action=cancel]').onclick=()=>root.closest('dialog')?.close();
  root.querySelector('[data-action=save]').onclick=()=>{
    const name=get('name').value.trim().replace(/[<>]/g,'').slice(0,30)||'My Character';
    if(current)onSave({name,image:current});
  };
  return ()=>{disposed=true;clearTimeout(timer);image?.close?.();};
}
