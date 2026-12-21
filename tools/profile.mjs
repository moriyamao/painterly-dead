import {chromium} from 'playwright';
const [label='after',port='5183',duration='4']=process.argv.slice(2);
const browser=await chromium.launch({channel:'msedge',args:['--enable-precise-memory-info','--ignore-gpu-blocklist']});
try {
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  page.on('pageerror',console.error);
  page.on('console',m=>{if(['error','warning'].includes(m.type()))console.log(m.text().slice(0,200))});
  await page.route('**/src/main.ts*',async route=>{
   const res=await route.fetch();
   await route.fulfill({response:res,body:await res.text()+'\nwindow.sceneTest={renderer,game,painter};'});
  });
  await page.goto('http://localhost:'+port+'/?test&preset=low');
  await page.waitForFunction(()=>window.sceneTest!==undefined);
  for(const tier of ['low','medium','high']){
  console.log(await page.evaluate(async ({tier,seconds})=>{
   const {game:g,painter:p,renderer:r}=window.sceneTest;
   __perf.setPreset(tier);
   const n=30;
   if(g.zombies.length!==n||!g.profiled){
   for(const z of g.zombies)g.scene.remove(z.group);
   g.zombies.length=0;g.profiled=true;
   g.teleportPlayer(-10,0,20);g.lookAt(-10,0,1.5);
   for(let i=0;i<n;i++)g.spawnZombie(i%2?'runner':'walker',-12.5+i%6,15-Math.floor(i/6)*1.6);
   g.phase='playing'; document.querySelector('#title').style.display='none';g.update(1/60);g.player.syncCamera(0);g.batch?.sync(g.zombies);
   }
   r.info.autoReset=false;
   // Time the same two renderer calls in both revisions, without synchronous readback.
   const gl=r.getContext(),timer=gl.getExtension('EXT_disjoint_timer_query_webgl2');
   const original=r.render;
   let queries=[],active=false;
   if(timer)r.render=function(...args){
     if(!active)return original.apply(this,args);
     const q=gl.createQuery();
     gl.beginQuery(timer.TIME_ELAPSED_EXT,q);
     original.apply(this,args);
     gl.endQuery(timer.TIME_ELAPSED_EXT);
     queries.push(q);
   };
   const tick=()=>new Promise(requestAnimationFrame);
   function draw(){r.info.reset();g.batch?.sync(g.zombies);p.render(g.scene,g.player.camera,performance.now()/1000,0)}
   for(let i=0;i<8;i++){await tick();draw()}
   const start=await tick(),heap=performance.memory?.usedJSHeapSize;
   let now=start,frames=0,slow=0,scene=0,paint=0,samples=0;
   do{
   active=timer && !queries.length;
   draw();frames++;
   if(queries.length===2 && !active && gl.getQueryParameter(queries[1],gl.QUERY_RESULT_AVAILABLE)){
     if(!gl.getParameter(timer.GPU_DISJOINT_EXT)){
       scene+=gl.getQueryParameter(queries[0],gl.QUERY_RESULT)/1e6;
       paint+=gl.getQueryParameter(queries[1],gl.QUERY_RESULT)/1e6;
       samples++;
     }
     for(const q of queries)gl.deleteQuery(q);
     queries=[];
   }
   const last=now;now=await tick();if(now-last>33.34)slow++;
   }while(now-start<seconds*1000);
   r.render=original;
   for(const q of queries)gl.deleteQuery(q);
   draw();
   // If queries are disabled, estimate throughput with batches bracketed by
   // synchronous reads. This includes submission and synchronization overhead.
   const endHeap = performance.memory?.usedJSHeapSize;
   const estimate = [];
   if (!samples) {
     const pixel = new Uint8Array(4);
     const flush = () => gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
     for (const world of [true,false]) {
       const times = [];
       r.render = function(scene,camera) {
         if ((scene === g.scene) === world) original.call(this,scene,camera);
       };
       for (let j=0;j<5;j++) {
         flush();
         const t0=performance.now();
         for (let k=0;k<12;k++) p.render(g.scene,g.player.camera,1,0);
         flush();
         times.push((performance.now()-t0)/12);
       }
       estimate.push(times.sort((a,b)=>a-b)[2]);
     }
     r.render=original;
     draw();
   }
   return {estimate,tier,gpu:__perf.gpu,n,frames,slow,ms:(now-start)/frames,fps:frames*1000/(now-start),...r.info.render,textures:r.info.memory.textures,heap,delta:endHeap-heap,samples,scene:scene/samples,paint:paint/samples};
  },{tier,seconds:+duration}));
  await page.screenshot({path:label+'-'+tier+'.png'});
  }
}finally{await browser.close()}
