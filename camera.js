const clamp = n => Math.min(1, Math.max(0, n));
const root = new URL('./vendor/vision/', import.meta.url);

export function measure(points, aspect = 1) {
  const distance = (a, b) => Math.hypot((a.x-b.x)*aspect, a.y-b.y, ((a.z||0)-(b.z||0))*aspect);
  const palm = Math.max(.015, distance(points[0], points[9]), distance(points[5], points[17]));
  // Normalize finger extension to the wrist–PIP distance. The second
  // largest ratio requires three fingers to bend, tolerating one outlier.
  const extension = [8,12,16,20].map(i =>
    distance(points[0],points[i]) / Math.max(.001, distance(points[0],points[i-2]))
  ).sort((a,b)=>a-b);
  return {
    folded: extension.filter(value => value < .97).length,
    extension: extension[2],
    spread: extension[1],
    x: 1-(points[0].x+points[9].x*2)/3, y:(points[0].y+points[9].y*2)/3,
    pinch: Math.hypot((points[4].x-points[8].x)*aspect,points[4].y-points[8].y,
      ((points[4].z||0)-(points[8].z||0))*aspect*.4)/palm
  };
}

export function mapCover(hand, sourceRatio, viewportRatio) {
  const sx = Math.max(1,sourceRatio/viewportRatio);
  const sy = Math.max(1,viewportRatio/sourceRatio);
  return {...hand,x:clamp((hand.x-.5)*sx+.5),y:clamp((hand.y-.5)*sy+.5)};
}

// Replayable boundary shared by live inference and deterministic landmark fixtures.
export function mapLandmarks(result, aspect, viewportRatio) {
  return result.landmarks.map((points,index)=>({
    ...mapCover(measure(points,aspect),aspect,viewportRatio),
    aim:mapCover({x:1-(points[4].x+points[8].x)/2,y:(points[4].y+points[8].y)/2},aspect,viewportRatio),
    points:points.map(point=>mapCover({x:1-point.x,y:point.y},aspect,viewportRatio)),
    label:result.handedness?.[index]?.[0]?.categoryName
  }));
}

export function createTracker(cb, sensitivity=.5) {
  let bias=(clamp(sensitivity)-.5)*.20;
  let closeAt=.47,openAt=.59;
  let tracks = [], sequence = 0;
  const reset = () => { for (const t of tracks) cb.lost(t.id); tracks=[]; };
  function update(hands, now) {
    const options=[];
    for (const t of tracks) {
      for (const h of hands) {
        const dist=Math.hypot(t.x-h.x,t.y-h.y);
        if (dist>.38 || now-t.time>420) continue;
        const cost=dist+(t.label && h.label && t.label!==h.label ? .45 : 0);
        options.push({t,h,cost});
      }
    }
    const paired=new Map(), used=new Set();
    for (const {t,h} of options.sort((a,b)=>a.cost-b.cost)) {
      if (!used.has(t) && !paired.has(h)) {used.add(t);paired.set(h,t);}
    }
    for (const t of tracks) if (!used.has(t)) cb.lost(t.id);
    tracks=hands.map(h=>{
      const old=paired.get(h);
      const t=old || {id:'hand-'+ ++sequence,armed:false,flashUntil:0,pendingUntil:-Infinity};
      // Damp tiny fingertip tremors, follow deliberate sweeps without extra lag.
      const raw=h.aim??h;
      let aim=raw;
      if(h.aim && old?.aim && now-old.time<100){
        const dx=raw.x-old.aim.x, dy=raw.y-old.aim.y;
        const weight=Math.min(1,.32+Math.hypot(dx,dy)*21);
        aim={x:old.aim.x+dx*weight,y:old.aim.y+dy*weight};
      }
      const close=closeAt+bias, open=openAt+bias;
      const grip = h.extension == null ? h.folded >= 3 : h.extension <= 1.075 + bias;
      const fingersOpen = h.spread == null ? (h.folded ?? 0) <= 1 : h.spread >= 1.21 + bias * .5;
      const released = fingersOpen && h.pinch >= open;
      if (old && now-old.time>180 && h.points) {
        t.armed=false;
        t.anchor=null;
        t.pendingUntil=-Infinity;
      }
      if(released){
        t.armed=true;
        t.pendingUntil=-Infinity;
      }
      const delayed=!!old && now-old.time>180;
      // A closing hand pulls the fingertip midpoint toward the wrist even if
      // the palm never moved. Preserve only a recently highlighted aim.
      const anchor=t.anchor;
      if (anchor && (now-anchor.at>180 || Math.hypot(h.x-anchor.x,h.y-anchor.y)>.05)) {
        t.anchor=null;
      }
      if (t.anchor && !released && (grip || h.folded>=2 || h.pinch<=close || h.extension < 1.21)) {
        aim=anchor.aim;
      }
      t.aim=aim;
      const focus=Boolean(cb.move(t.id,aim.x,aim.y));
      if (released) t.anchor=focus && h.aim ? {aim,x:h.x,y:h.y,at:now} : null;
      if(!delayed && t.armed && (grip || h.pinch<=close)){
        t.armed=false;
        t.pendingUntil=now+115;
        t.closure=aim;
      }
      if (t.closure && Math.hypot(aim.x-t.closure.x,aim.y-t.closure.y)>.055) t.pendingUntil=-Infinity;
      if(!delayed && !released && now<=t.pendingUntil && cb.pinch?.(t.id,aim.x,aim.y)===true){
        t.pendingUntil=-Infinity;
        t.flashUntil=now+140;
      }
      cb.pose?.(t.id,{...h,...aim,focus},now<t.flashUntil);
      return Object.assign(t,{x:h.x,y:h.y,time:now,label:h.label});
    });
  }
  return {update,reset,setSensitivity(value){bias=(clamp(value)-.5)*.20;},
    calibrateRange(open,closed){
      const gap=open-closed;
      if(gap<.16)return false;
      closeAt=closed+.55*gap;
      openAt=closed+.80*gap;
      return true;
    }
  };
}

async function workerDetector(signal) {
  const worker=new Worker(new URL('./camera-worker.js',import.meta.url));
  let pending;
  const close=()=>{worker.terminate();pending?.reject(Error('Camera worker stopped'));pending=null;signal?.removeEventListener('abort',close);};
  signal?.addEventListener('abort',close,{once:true});
  function request(data,transfer=[]) {
    return new Promise((resolve,reject)=>{
      pending={resolve,reject};worker.postMessage(data,transfer);
    });
  }
  worker.onmessage=({data})=>{
    if(data.error) pending?.reject(Error(data.error));
    else pending?.resolve(data);
    pending=null;
  };
  worker.onerror=e=>{pending?.reject(Error(e.message));pending=null;};
  try {
    await request({init:true});
    return {engine:'worker',close,async detectForVideo(video,at){
      const frame=typeof VideoFrame==='function' ? new VideoFrame(video,{timestamp:Math.round(at*1000)}) : await createImageBitmap(video);
      if(signal?.aborted){frame.close();throw Error('Camera stopped');}
      const reply=await request({frame,at},[frame]);
      return {...reply.result,inferenceMs:reply.elapsed};
    }};
  } catch(error){close();throw error;}
}

export async function startCamera(video, cb, {signal,deviceId,sensitivity=.5}={}) {
  if (!navigator.mediaDevices?.getUserMedia) throw Error('Camera play needs localhost or HTTPS.');
  let detector, stream, raf, stopped=false, frameTime=-1, last=0;
  let metaFrame, latestFrame, lastRatio;
  let calibration=null;
  function calibrate(){
    tracker.reset();
    calibration={step:0,samples:[],elapsed:0,at:0};
    cb.status('Calibration: open your hand and spread your fingers.');
  }
  const tracker=createTracker(cb,sensitivity);
  function stop() {
    stopped=true; cancelAnimationFrame(raf);
    if(metaFrame!==undefined)video.cancelVideoFrameCallback(metaFrame); tracker.reset();
    stream?.getTracks().forEach(track=>track.stop());
    if (video.srcObject===stream) video.srcObject=null;
    detector?.close();detector=null;
    signal?.removeEventListener('abort',stop);
    window.removeEventListener('pagehide',stop);
  }
  function active() { if(stopped || signal?.aborted) throw new DOMException('Camera session ended','AbortError'); }
  signal?.addEventListener('abort',stop,{once:true});
  window.addEventListener('pagehide',stop,{once:true});
  try {
    active();
    cb.status('Allow camera access to play with your hands.');
    stream=await navigator.mediaDevices.getUserMedia({video:{...(deviceId ? {deviceId:{exact:deviceId}} : {facingMode:'user'}),width:{ideal:640},height:{ideal:480}},audio:false});
    active();
    video.muted=true; video.playsInline=true;video.srcObject=stream;
    await video.play();active();
    cb.status('Preparing local hand tracking…');
    try {
      if (!globalThis.OffscreenCanvas || !globalThis.createImageBitmap) throw Error('Worker frames unavailable');
      detector=await workerDetector(signal);
    } catch {
      active();
      const {FilesetResolver,HandLandmarker}=await import(new URL('vision_bundle.mjs',root));
      const files=await FilesetResolver.forVisionTasks(new URL('wasm',root).href);
      active();
      detector=await HandLandmarker.createFromOptions(files,{
        baseOptions:{modelAssetPath:new URL('hand_landmarker.task',root).href},
        runningMode:'VIDEO',numHands:2
      });
    }
    active();
    stream.getVideoTracks()[0].addEventListener('ended',()=>{stop();cb.stopped?.();cb.status('Camera disconnected. Mouse and touch are ready.');},{once:true});
    cb.status('Camera on. Aim with an open hand, then close it to catch!');
    function schedule(){
      if(stopped)return;
      if(video.requestVideoFrameCallback){
        metaFrame=video.requestVideoFrameCallback((time,meta)=>{
          schedule();
          latestFrame=meta;
          if(!busy) tick(time);
        });
      }else raf=requestAnimationFrame(tick);
    }
    let busy=false;
    async function tick(now) {
      if (stopped || busy) return;
      busy=true;
      try {
        if (video.readyState>=2 && video.currentTime!==frameTime && (latestFrame || now-last>=28)) {
          frameTime=video.currentTime;last=now;
          const start=performance.now(), source=latestFrame;
          latestFrame=null;
          const result=await detector.detectForVideo(video,now);
          const completed=performance.now();
          if(stopped)return;
          if (completed-start>180 || (source && completed-source.presentationTime>205)) {
            tracker.reset();
            busy=false;
            if(!video.requestVideoFrameCallback) schedule();
            return;
          }
          const aspect=video.videoWidth/video.videoHeight;
          const rect=video.getBoundingClientRect();
          const target=rect.width && rect.height ? rect.width/rect.height : aspect;
          const detected=mapLandmarks(result,aspect,target);
          if (lastRatio && Math.abs(target-lastRatio)>.05) tracker.reset();
          lastRatio=target;
          if(calibration){
            const c=calibration;
            if(detected.length===1){
              c.samples.push(detected[0].pinch);
              if(c.at)c.elapsed+=Math.min(100,now-c.at);
              c.at=now;
              if(c.elapsed>1600){
                c.samples.sort((a,b)=>a-b);
                const median=c.samples[Math.floor(c.samples.length/2)];
                if(c.step===0){
                  calibration={step:1,open:median,samples:[],elapsed:0,at:0};
                  cb.status('Calibration: gently close your whole hand.');
                }else{
                  if(tracker.calibrateRange(c.open,median))cb.status('Hand calibrated. Ready to play!');
                  else cb.status('Using the default range. Try calibration again any time.');
                  calibration=null;
                }
              }
            }else c.at=0;
          }else tracker.update(detected,now);
          const done=performance.now();
          cb.timing?.(done-now, {inference:result.inferenceMs??completed-start,
            gesture:done-completed,
            frameAge:source?.captureTime!==undefined ? done-source.captureTime : null,
            presentationAge:source ? done-source.presentationTime : null
          });
          if(cb.renderTiming)requestAnimationFrame(()=>{if(!stopped)cb.renderTiming(performance.now()-done);});
        }
        busy=false;
        if (!video.requestVideoFrameCallback) schedule();
        else if (latestFrame && video.currentTime!==frameTime) tick(performance.now());
      } catch {if(stopped)return;stop();cb.stopped?.();cb.status('Hand tracking stopped. Mouse and touch are ready.');}
    }
    schedule();
    stop.engine=detector.engine||'main';stop.calibrate=calibrate;stop.setSensitivity=tracker.setSensitivity;return stop;
  } catch(error) {stop();throw error;}
}

