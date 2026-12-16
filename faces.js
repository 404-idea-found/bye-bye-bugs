import {roachToy,mosquitoToy} from './toys.js';
import {say} from './language.js';

let applied = null;
let detector;
const $ = id => document.getElementById(id);

// Only the cropped, downscaled portrait is used in the arena. The source
// canvas lives in this tab, separate from guest and cloud records.
export function bugArt(kind, design = applied) {
  const body = kind === 'roach' ? roachToy() : mosquitoToy();
  if (!design || (design.kind !== 'both' && design.kind !== kind)) return body;
  return '<span class="costume '+kind+'">'+body+
    '<img alt="" draggable="false" class="portrait" src="'+design.image+'"></span>';
}

async function locate(image) {
  if (!detector) {
    detector = (async()=>{
      const {FaceDetector,FilesetResolver} = await import('./vendor/vision/vision_bundle.mjs');
      const files = await FilesetResolver.forVisionTasks(new URL('./vendor/vision/wasm',import.meta.url).href);
      return FaceDetector.createFromOptions(files,{
        baseOptions:{modelAssetPath:new URL('./vendor/vision/blaze_face_short_range.tflite',import.meta.url).href},
        runningMode:'IMAGE',minDetectionConfidence:.48
      });
    })();
  }
  const model = await detector;
  return model.detect(image).detections.map(d=>d.boundingBox);
}

async function decode(file) {
  if (!['image/jpeg','image/png','image/webp'].includes(file.type)) {
    throw Error(say('Choose a JPG, PNG or WebP image.','请选择 JPG、PNG 或 WebP 图片。'));
  }
  if (file.size > 12*1024*1024) throw Error(say('Choose a photo under 12 MB.','请选择 12 MB 以内的照片。'));
  const data = new Uint8Array(await file.slice(0,12).arrayBuffer());
  const magic = String.fromCharCode(...data);
  if (!(magic.startsWith('\xff\xd8\xff') || magic.startsWith('\x89PNG\r\n\x1a\n') ||
      (magic.startsWith('RIFF') && magic.endsWith('WEBP')))) {
    throw Error(say('Cannot read that photo. Try another.','照片无法读取，请换一张。'));
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src=url;
    await img.decode();
    const scale = Math.min(1,1280/Math.max(img.naturalWidth,img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));
    canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
    canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
    return canvas;
  } catch {
    throw Error(say('Cannot read that photo. Try another.','照片无法读取，请换一张。'));
  } finally { URL.revokeObjectURL(url); }
}

export function setupFaces(modal,close) {
  function refresh() {
    $('guideRoach').innerHTML=bugArt('roach');
    $('guideMosquito').innerHTML=bugArt('mosquito');
    $('diySample').innerHTML=bugArt('roach');
  }
  refresh();
  $('customize').onclick=()=>{
    const ranges=[
      ['zoom',say('Zoom','缩放'),1,10,.01],
      ['x',say('Horizontal','左右位置'),0,1,.001],
      ['y',say('Vertical','上下位置'),0,1,.001],
      ['angle',say('Rotate','旋转'),-180,180,1]
    ];
    const choices=[['roach',say('Cockroach','蟑螂')],['mosquito',say('Mosquito','蚊子')],['both',say('Both','两种都用')]];
    modal(say('DIY Your Bugs!','DIY你的虫子！'),`
      <div id="editor">
        <div class="portraits">
          <div class="cropArea">
            <canvas id="crop" width="240" height="240"></canvas>
            <span id="choosePrompt">+<small>JPG · PNG · WebP</small></span>
            <input id="photo" type="file" accept="image/jpeg,image/png,image/webp" aria-label="${say('Choose photo','选择照片')}">
          </div>
          <div id="liveBugs"></div>
        </div>
        <div class="photoButtons"><button id="replace" class="small-button"></button>
          <button id="remove" class="small-button">${say('Remove photo','移除照片')}</button></div>
        <p id="photoStatus" role="status"></p>
        <select id="faces" hidden aria-label="${say('Choose a face','选择人脸')}"></select>
        <div id="species">${choices.map(([value,name])=>'<button data-kind="'+value+'">'+name+'</button>').join('')}</div>
        <div id="sliders">${ranges.map(([id,name,min,max,step])=>'<label>'+name+'<input type="range" id="face-'+id+'" min="'+min+'" max="'+max+'" step="'+step+'"></label>').join('')}</div>
        <p class="privacy-note">${say('Use your own photo or one you have permission to use. Photos are processed on your device.','请使用自己的照片或已获得授权的照片。照片仅在你的设备上处理。')}</p>
        <div class="modal-actions">
          <button id="defaults" class="small-button">${say('Use Default Bugs','恢复默认虫子')}</button>
          <button id="applyFace" class="primary-button">${say('Apply & Continue','应用并继续')}</button>
        </div>
      </div>`);
    const editor=$('editor'), dialog=$('dialog'), photo=$('photo'), canvas=$('crop');
    const status=$('photoStatus'), select=$('faces'), apply=$('applyFace');
    let draft=applied ? {...applied} : {kind:'both'};
    let ticket=0, rendering=0;
    function render() {
      rendering=0;
      const source=draft.source;
      apply.disabled=!source;
      $('sliders').hidden=!source;
      $('remove').hidden=!source;
      $('choosePrompt').hidden=!!source;
      $('replace').textContent=source ? say('Replace photo','更换照片') : say('Choose photo','选择照片');
      const ctx=canvas.getContext('2d');
      ctx.clearRect(0,0,240,240);
      if (source) {
        ctx.save();
        ctx.translate(120,120);
        ctx.rotate(draft.angle*Math.PI/180);
        const scale=240*draft.zoom/Math.min(source.width,source.height);
        ctx.scale(scale,scale);
        ctx.drawImage(source,-draft.x*source.width,-draft.y*source.height);
        ctx.restore();
        draft.image=canvas.toDataURL('image/webp',.90);
      }
      for (const button of editor.querySelectorAll('[data-kind]')) {
        button.setAttribute('aria-pressed',String(button.dataset.kind===draft.kind));
      }
      $('liveBugs').innerHTML=['roach','mosquito'].filter(k=>draft.kind==='both'||draft.kind===k)
        .map(k=>'<div>'+bugArt(k,source?draft:null)+'</div>').join('');
    }
    function setCrop(box) {
      const src=draft.source;
      draft.x=box ? (box.originX+box.width/2)/src.width : .5;
      draft.y=box ? (box.originY+box.height*.48)/src.height : .5;
      draft.zoom=box ? Math.max(1,Math.min(10,Math.min(src.width,src.height)/(1.28*Math.max(box.width,box.height)))) : 1;
      draft.angle=0;
    }
    function controls() {
      for (const [id] of ranges) {
        const slider=$('face-'+id);
        slider.value=draft[id]??0;
        slider.oninput=()=>{
          draft[id]=Number(slider.value);
          draft.adjusted=true;
          if (!rendering) rendering=requestAnimationFrame(render);
        };
      }
      const boxes=draft.boxes??[];
      select.hidden=boxes.length<2;
      select.replaceChildren(...boxes.map((_,i)=>new Option(say('Face ','人脸 ')+(i+1),i)));
      select.value=String(draft.index??0);
      select.onchange=()=>{
        draft.index=Number(select.value);
        setCrop(boxes[draft.index]);controls();
      };
      render();
    }
    photo.onchange=async()=>{
      const file=photo.files[0];
      if(!file)return;
      photo.value='';
      const token=++ticket;
      const current=()=>token===ticket && editor.isConnected && dialog.open;
      status.textContent=say('Opening photo…','正在读取照片…');
      apply.disabled=true;
      try {
        const source=await decode(file);
        if(!current())return;
        draft={kind:draft.kind,source};
        setCrop();controls();
        status.textContent=say('Looking for faces… You can adjust now.','正在查找人脸，也可手动调整。');
        const boxes=await locate(source).catch(()=>null);
        if(!current())return;
        draft.boxes=boxes;
        if(boxes?.length && !draft.adjusted) setCrop(boxes[0]);
        status.textContent=boxes?.length>1 ? say('Choose a face below.','请选择一张脸。') :
          boxes?.length ? say('Fine-tune the crop below.','可在下方微调。') :
          boxes ? say('No face found. Adjust the crop below.','没找到人脸，请手动调整。') :
          say('Auto crop unavailable. Adjust manually.','自动裁剪不可用，请手动调整。');
        controls();
      } catch(error) {
        if(current()){status.textContent=error.message;apply.disabled=!draft.source;}
      }
    };
    $('replace').onclick=()=>photo.click();
    for(const button of editor.querySelectorAll('[data-kind]')) {
      button.onclick=()=>{draft.kind=button.dataset.kind;render();};
    }
    function save(value) {
      applied=value;refresh();close();
    }
    $('defaults').onclick=$('remove').onclick=()=>save(null);
    apply.onclick=()=>{if(draft.source){render();save({...draft});}};
    dialog.addEventListener('close',()=>{
      ticket++;
      cancelAnimationFrame(rendering);
      editor.remove();
      draft={};
    },{once:true});
    controls();
  };
}
