// Classic worker because the MediaPipe WASM loader uses importScripts.
let detector;
self.onmessage = async ({data}) => {
  try {
    if (data.init) {
      const root=new URL('./vendor/vision/',self.location.href);
      const {FilesetResolver,HandLandmarker}=await import(new URL('vision_bundle.mjs',root));
      const files=await FilesetResolver.forVisionTasks(new URL('wasm',root).href);
      detector=await HandLandmarker.createFromOptions(files,{
        baseOptions:{modelAssetPath:new URL('hand_landmarker.task',root).href},
        canvas:new OffscreenCanvas(1,1),runningMode:'VIDEO',numHands:2
      });
      self.postMessage({ready:true});
    } else {
      const start=performance.now();
      const result=detector.detectForVideo(data.frame,data.at);
      self.postMessage({result,elapsed:performance.now()-start});
    }
  } catch(error) {
    self.postMessage({error:error.message});
  } finally {data.frame?.close();}
};
