// Start the local server before running. Uses a synthetic camera with no hands.
const {chromium}=require(process.env.PLAYWRIGHT_PATH || 'playwright');
function summarize(samples){
  const ordered=samples.slice().sort((a,b)=>a-b);
  return {count:ordered.length,median:ordered[ordered.length>>1]??null,p95:ordered[Math.floor(ordered.length*.95)]??null};
}
(async()=>{
  const browser=await chromium.launch({
    executablePath:process.env.CHROME_PATH||undefined,
    args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-angle=swiftshader','--enable-unsafe-swiftshader']
  });
  try{
    const page=await browser.newPage();
    await page.goto(process.env.GAME_URL||'http://127.0.0.1:4173/');
    const {engine,results}=await page.evaluate(async()=>{
      const {startCamera}=await import('./camera.js');
      const video=document.createElement('video');document.body.append(video);
      const results={pipeline:[],inference:[],captureAge:[],nextRaf:[],rafGap:[]};
      let raf,last;
      function frame(t){if(last)results.rafGap.push(t-last);last=t;raf=requestAnimationFrame(frame);}
      const noop=()=>{};
      const stop=await startCamera(video,{
        move:noop,down:noop,up:noop,squeeze:noop,lost:noop,status:noop,
        timing(ms,meta){results.pipeline.push(ms);if(meta){results.inference.push(meta.inference);if(meta.frameAge!=null)results.captureAge.push(meta.frameAge);}},
        renderTiming(ms){results.nextRaf.push(ms);}
      });
      raf=requestAnimationFrame(frame);
      try{await new Promise(r=>setTimeout(r,6000));return {engine:stop.engine||'main',results};}
      finally{cancelAnimationFrame(raf);stop();video.remove();}
    });
    console.log(engine,Object.fromEntries(Object.entries(results).map(([k,samples])=>[k,summarize(samples)])));
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
