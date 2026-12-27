// Run from web. Serve only content-addressed packets and this local proof.
import {createServer} from 'vite';
import {readFileSync,existsSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {open,sleep} from '../cdp.mjs';

const [kit,out,dir]=process.argv.slice(2);
mkdirSync(dir,{recursive:true});
const vite=await createServer({configFile:false,define:{__CITY_STRIP__:false},publicDir:false,server:{host:'127.0.0.1',port:5673,strictPort:true},
  plugins:[{name:'one-approach',configureServer(server){
    server.middlewares.use((req,res,next)=>{
      const key=req.url.slice(1);
      if(!key){
        res.setHeader('Content-Type','text/html');
        return res.end('<style>body{margin:0}</style><script type=module src="/scripts/tiles/roads/proof-view.mjs"></script>');
      }
      if(!/^(proof\.json|[0-9a-f]{64})$/.test(key))return next();
      res.end(readFileSync(existsSync(join(out,key))?join(out,key):join(kit,'serve/strip',key)));
    });
  }}]});
try{
  await vite.listen();
  const browser=await open();
  try{
    const {send,evaluate}=browser;
    await send('Emulation.setDeviceMetricsOverride',{width:960,height:600,deviceScaleFactor:1,mobile:false});
    await send('Page.navigate',{url:'http://127.0.0.1:5673/'});
    for(let i=0;i<100;i++){
      await sleep(150);
      if(await evaluate('typeof window.proof==="function"'))break;
      if(i===99)throw Error(browser.logs.slice(-6).join('\n'));
    }
    for(const tier of ['high','low'])for(const side of ['before','after']){
      for(const level of ['detail','local','overview','fallback','overview','local','detail','vertex','cover','vertex']){
        const frames=level==='detail'?
          ['north','south'].flatMap(dir=>[150,40,1287].flatMap(d=>[false,true].map(n=>[dir,d,n])))
            .concat([['span',105,false],['swap',650,false]]):[['swap',650,false]];
        for(const [name,d,night] of frames){
          const id=[tier,side,level,name,d,night?'night':'day'].join('-');
          const info=await evaluate('proof('+JSON.stringify({tier,side,level,name,d,night})+')');
          const img=Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64');
          const file=join(dir,id+'.png');
          if(existsSync(file)&&!readFileSync(file).equals(img))throw Error('Changed on return '+id);
          writeFileSync(file,img);
          console.log(id,JSON.stringify(info));
        }
      }
    }
  }finally{await browser.close();}
}finally{await vite.close();}
