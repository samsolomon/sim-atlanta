import {setTimeout as sleep} from 'node:timers/promises';
export async function exercise(row,send,ev,until,plain,begin){
 const mark=name=>ev('q.mark('+JSON.stringify(name)+')');
 const touch=(type,points)=>send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],i)=>({id:i+1,x,y}))});
 async function gesture(from,to,n,ms){
   await touch('touchStart',from);
   try{
     for(let i=1;i<=n;i++){
       await sleep(ms);
       await touch('touchMove',from.map((p,k)=>p.map((v,j)=>v+(to[k][j]-v)*i/n)));
     }
   }finally{await touch('touchEnd',[])}
 }
 async function settle(name){
   await sleep(350);
   await until(name,'(q.current||q.s.finished!=null&&!q.l.pending.size)&&q.d.areas().size>=10',90000);
   await ev('Promise.resolve(q.s?.filling).then(()=>true)');
   await sleep(450);
   await ev('q.point();true');
 }
 const view=(...p)=>ev('q.view('+p.join(',')+')');
 await view(900,-6000,-90,53,540);
 await until('warm R16','q.near()&&q.d.areas().size>=10&&(q.current||!q.l.pending.size)',90000);
 await ev('q.readyHeap=q.memory();q.ready??=performance.now();q.held=q.near();true');
 if(['join','follow'].includes(row)){
   await view(1000,-6400,180,53,1600);
   await until('join starting pose','q.near()&&Math.abs(q.pose().z+6400)<1&&Math.abs(q.pose().x-1000)<1');
 }else if(row==='south'){
   await view(1000,-7500,180,53,1600);
   await until('southern run starts on far backing','(q.current||(!q.near()&&q.d.eastFar.shows("r16")))&&(q.current||Math.abs(q.pose().z+7500)<1)');
 }else await view(200,-9300,270,53,row==='pinch'?2100:1600);
 await settle('start');await begin();
 if(row==='join'){
   await mark('out');
   await gesture([[192,570]],[[192,69.4]],45,100);
   await until('turnaround at -6850','q.current||Math.abs(q.pose().z+6850)<1',12000);
   await settle('turnaround');await sleep(1000);
   await mark('back');
   await gesture([[192,168]],[[192,668.6]],45,100);
   await until('return to -6400','q.current||Math.abs(q.pose().z+6400)<1',12000);
   await ev('q.mark("return")');
   const end=Date.now()+65000;
   while(Date.now()<end&&!await ev('q.near()'))await sleep(150);
   // A late R16 is a diagnostic. Do not extend its deadline by waiting on its pending ticket.
   await sleep(350);await ev('q.point();true');
 }else{
   await ev('q.mark("follow");q.follow()');
   await until('one minute of simulated fixes','!!q.followEnd',100000);
   await until('train under camera','q.c.follow.active&&Math.abs(q.pose().z+'+(row==='south'?6000:7900)+')<3',10000);
   await mark('trainStop');await settle('train');
   await mark('takeover');
   await gesture([[130,346]],[[250,346]],16,55);
   await until('manual takeover','!q.c.follow.active',5000);await settle('takeover');
 }
}
