// Standalone browser check. Run node web/scripts/tiles/traffic-clipping.mjs under the Studio lock.
import {createServer} from 'vite';
import {open,sleep} from './cdp.mjs';
import {fileURLToPath} from 'node:url';
let browser,server;
process.once('SIGTERM',async()=>{await browser?.close();await server?.close();process.exit(124)});
try{
  server = await createServer({
    root: fileURLToPath(new URL('../../',import.meta.url)),
    configFile: false,
    define: { __CITY_STRIP__: 'true' },
    server: { host:'127.0.0.1', port:0, open:false },
    plugins: [{
      name: 'clip-probe',
      configureServer(s) {
        s.middlewares.use((req,res,next)=>{
          if (req.url !== '/clip') return next();
          res.setHeader('Content-Type','text/html');
          res.end('<body style="margin:0"></body>');
        });
      },
      resolveId(id) { if (id === '/clip-three.js') return fileURLToPath(new URL('clip-three.js',import.meta.url)); },
      load(id) { if (id.endsWith('/clip-three.js')) return "export * from 'three'"; },
    }],
  });
  await server.listen();
  browser=await open();
  await browser.send('Page.navigate',{url:server.resolvedUrls.local[0]+'clip'});await sleep(550);
  const probe = async () => {
    window.__CITY_STRIP__=true;window.__CITY_STRIP_TEST__=true;
    const {MidtownArterialTraffic}=await import('/src/city/midtown-arterial-traffic.ts');
    const {Line}=await import('/src/vignette/geom.ts');
    const T=await import('/clip-three.js');
    const line=new Line([[0,-8000],[1000,-8000]]);
    const course={line,roads:[{cls:'primary',pts:line.pts,name:'fixture'}],speedMps:10,truckShare:0,dailyFlow:450};
    const hourly={weekday:Array(24).fill(.08),weekend:Array(24).fill(.08)};
    const plane=new T.Plane(new T.Vector3(0,0,1),6500);
    const street={seed:1,ratio:1,courses:[course],revision:()=>0,height:()=>4,target:()=>({x:500,z:-8000})};
    const clippingPlanes=[plane,...[1,2,3].map(()=>new T.Plane(new T.Vector3(1,0,0),5000))];
    const layer=new MidtownArterialTraffic({quality:'high',hourly,street,clippingPlanes},[]);
    layer.slots[0].phase=500;layer.update(Date.UTC(2026,0,1),0);
    const scene=new T.Scene(),renderer=new T.WebGLRenderer({preserveDrawingBuffer:true});
    renderer.setSize(400,240);renderer.localClippingEnabled=true;document.body.append(renderer.domElement);
    scene.add(layer.group,new T.HemisphereLight(0xffffff,0xeeeeee,2));
    const camera=new T.PerspectiveCamera(38,400/240,.1,80);
    const mesh=layer.group.children.find(m=>m.count);
    // Move the same body across the edge, then move the host clipping plane past it.
    const snap=(z,edge,x=500)=>{
       plane.constant=edge;mesh.instanceMatrix.array[12]=x;mesh.instanceMatrix.array[14]=z;mesh.instanceMatrix.needsUpdate=true;
       camera.position.set(x+3,7,z+9);camera.lookAt(x,4.8,z);
       renderer.render(scene,camera);
       const gl=renderer.getContext(),pixels=new Uint8Array(400*240*4);gl.readPixels(0,0,400,240,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
       let n=0;for(let i=0;i<pixels.length;i+=4)if(pixels[i]||pixels[i+1]||pixels[i+2])n++;return n;
    };
    const pixels=[snap(-6000,6500),snap(-6000,5000),snap(-8000,9000),snap(-8000,6500),
      snap(-11300,6500),snap(-11306,6500),snap(-8000,6500,3500),snap(-8000,6500,3506)];
    // A joined car on the south side must survive the host plane too.
    const opacity=mesh.geometry.getAttribute('tripOpacity');
    opacity.setX(0,-1);opacity.needsUpdate=true;
    const open=snap(-6450,6500),covered=snap(-6450,5700);
    if (open<100 || covered!==open) throw Error('South approach clipped: '+[open,covered]);
    const {RoadTraffic}=await import('/src/city/road-traffic.ts');
    const signals=[{key:'probe',axis:0,s:500}];
    const opts={quality:'high',hourly,clippingPlanes,roadHeight:()=>4,city:{bounds:{minX:-1000,maxX:3500,minZ:-6500,maxZ:800}},fleet:'midtown'};
    const hostCourse={...course,line:new Line([[0,-6000],[1000,-6000]]),signals,fadeEndM:12};
    const host=new RoadTraffic(opts,[hostCourse],12,1,'host');
    scene.add(host.group);host.update(Date.UTC(2026,0,1),1);
    renderer.compile(scene,camera);
    const before=renderer.info.programs.length;
    const pair=new RoadTraffic({...opts,street:{...street,courses:[{...course,signals}]}},[hostCourse],12,1,'pair');
    scene.add(pair.group);pair.update(Date.UTC(2026,0,1),1);
    renderer.compile(scene,camera);
    const {HeadlightPools}=await import('/src/city/headlight-pools.ts');
    const {slotsFor,dressSlots}=await import('/src/city/road-traffic.ts');
    // Submit an actual pool quad from a single flat freeway trip. The
    // incoming trip beyond each cut can illuminate the board from outside.
    const pools=new HeadlightPools(1);
    pools.setNight(1);
    const count=(x,z,dx,dz)=>{
      const line=new Line([[x-dx*500,z-dz*500],[x+dx*500,z+dz*500]]);
      const lane={...course,line,height:()=>4};
      const slots=slotsFor([lane],1,1,1,'high');
      const {variantCounts:variants}=dressSlots(slots,{fleet:'connector',quality:'high'},new Set());
      const through={fleet:{courses:[lane],slots,variants,bounds:{minX:-1000,minZ:-11320,maxX:3520,maxZ:1500}},cars:1,
        spans:new Map([[lane,[{from:0,to:line.length,drawn:()=>true,open:true}]]])};
      const cars=new RoadTraffic({...opts,through},[],0,1,'through');
      cars.lights=pools;
      pools.setEye(new T.Vector3(x,20,z));
      pools.begin();
      cars.slots[0].phase=500;
      cars.update(Date.UTC(2026,0,1),1);
      pools.end();
      const n=cars.visibleCars===1 ? pools.mesh.count : -1;
      cars.dispose();
      return n;
    };
    const counts=[count(3470,-7720,1,0),count(3498,-7720,1,0),count(3508,-7720,-1,0),
      count(2200,-11270,0,-1),count(2200,-11299,0,-1),count(2200,-11308,0,1),
      count(3499,-7720,0,1),count(2200,-11299,1,0)];
    pools.dispose();
    return [...pixels,before,renderer.info.programs.length,pair.heads.length,counts];
  };
  const result=await browser.evaluate('('+probe.toString()+')()');
  console.log(result,browser.logs.slice(-6));
  const [host,clipped,street,kept,north,outN,east,outE,before,after,heads,counts] = result;
  if (counts.join()!=='1,0,0,1,0,0,0,0') throw Error('Wrong freeway headlight pool clipping: '+counts);
  if (outN || outE || ![north,east].every(n=>n>0 && n<kept)) throw Error('Wrong freeway edge clipping');
  if (before !== after || heads !== 2) throw Error('Signal shader variants changed');
  if (host < 100 || clipped !== 0 || street !== kept || kept < 100) throw Error('Wrong host clipping');

}finally{await browser?.close();await server?.close()}
