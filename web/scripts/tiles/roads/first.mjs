// Run against the standalone study server. Fresh process per sample to isolate the post-GC heap.
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {open,sleep} from '../cdp.mjs';

const dir=process.argv[2];
mkdirSync(dir,{recursive:true});
const views={stack:[['stack',35,54,0]],
  afc:[['north',210,69,30],['south',48,78,241],['peachtree',215,53,30]]};
for(const tier of ['low','high'])for(const [site,cameras] of Object.entries(views)){
  for(const mode of ['paint','legacy','source','packed']){
    const browser=await open();
    try{
      const {send,evaluate}=browser;
      await send('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});

      const url='http://127.0.0.1:5487/scripts/tiles/roads/?'+new URLSearchParams({site,tier,placement:mode,finish:'batch'});
      await send('Page.navigate',{url});
      await sleep(500);
      for(let i=0;i<100;i++){
        if(await evaluate('location.href==='+JSON.stringify(url)+'&&typeof roadLedger==="function"'))break;
        if(i===99)throw Error(url+' '+browser.logs.slice(-6).join('\n'));
        await sleep(150);
      }
      await sleep(800);
      const frames=[];
      for(const [view,a,t,front] of cameras)for(const night of [false,true]){
        const frame=await evaluate('roadRender('+[night,false,a,t,front,JSON.stringify(view)]+')');
        frames.push({view,...frame});
        if(mode==='legacy')continue;
        const img=await send('Page.captureScreenshot',{format:'png'});
        writeFileSync(join(dir,[view,tier,night?'night':'day',mode].join('-')+'.png'),Buffer.from(img.data,'base64'));
      }
      await send('HeapProfiler.collectGarbage');
      const heap=await send('Runtime.getHeapUsage');
      console.log(JSON.stringify({site,tier,mode,ledger:await evaluate('roadLedger()'),heap,frames}));
    }finally{await browser.close();}
  }
}
