import {Box3,Frustum,Matrix4,Vector3,Vector4} from 'three';

// Keep the live camera selection, ground sample and orbit target on
// the same rectangle.
export function stripPoint([left,top,right,bottom],x,z){
  if(z<bottom)return {x:Math.max(left,Math.min(x,right)),z:Math.max(top,z)};
}

// Clip in homogeneous coordinates, before dividing by w. A cell can span the
// entire frame with none of its corners inside, or cross the camera plane.
// Synchronous scratch only. Never retain a projected point over an await.
const triangle=[],other=[],pool=[],worldBox=new Box3();
export function area(u,v,w,cuts=pool){
  triangle[0]=u;triangle[1]=v;triangle[2]=w;
  let polygon=triangle,n=0,len=3;
  for(let plane=0;plane<6;plane++){
    const sign=(plane&1)?1:-1;
    let a=polygon[len-1],da=a.w+sign*(plane<2?a.z:plane<4?a.x:a.y);
    const inside=polygon===triangle?other:triangle;
    let out=0;
    for(let i=0;i<len;i++){
      const b=polygon[i];
      const db=b.w+sign*(plane<2?b.z:plane<4?b.x:b.y);
      if((da<0)!==(db<0)){
        const t=da/(da-db);
        cuts[n]??=new Vector4();
        inside[out++]=cuts[n++].set(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t,
          a.z+(b.z-a.z)*t,a.w+(b.w-a.w)*t);
      }
      if(db>=0)inside[out++]=b;
      a=b;da=db;
    }
    if(out<3)return 0;
    len=out;
    polygon=inside;
  }
  let a=polygon[len-1],sum=0;
  for(let i=0;i<len;i++){
    const b=polygon[i];
    sum+=(a.x*b.y-a.y*b.x)/(a.w*b.w);
    a=b;
  }
  return Math.max(0,sum/8);
}

const boxes=new WeakMap(),frustum=new Frustum(),corner=new Vector3();
const points=[],codes=[],matrix=new Matrix4(),vp=new Matrix4();
export function prepareGround(parents){
  for(const m of parents)while(points.length<m.geometry.attributes.position.count){points.push(null);codes.push(-1);}
  return points.length;
}
function point(raw,i,scale){
  if(codes[i]>=0)return points[i];
  const p=points[i]??=new Vector4(),k=i*3;
  p.set(raw[k]/scale,raw[k+1]/scale,raw[k+2]/scale,1).applyMatrix4(matrix);
  codes[i]=(p.x< -p.w?1:0)|(p.x>p.w?2:0)|(p.y< -p.w?4:0)|(p.y>p.w?8:0)|
    (p.z< -p.w?16:0)|(p.z>p.w?32:0);
  return p;
}
function bounds(mesh,pos,idx,count){
  let box=boxes.get(mesh);
  if(!box){
    box=new Box3();
    for(let j=0;j<count;j++)box.expandByPoint(corner.fromBufferAttribute(pos,idx[j]));
    box.prefix=count;boxes.set(mesh,box);
  }
  return box;
}

// Use the ground prefix of the actual parent mesh. Buildings are appended
// after this prefix and must not buy extra area for an already covered roof.
export function visibleGround(camera,index,parents,includeHidden=false,membership=false){
  camera.updateMatrixWorld();
  frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  const visible=[];
  let mask=0;
  for(let i=0;i<index.rows.length;i++){
    const row=index.rows[i];
    const mesh=parents.get(row.key);
    if(!mesh.visible&&!includeHidden)continue;
    mesh.updateWorldMatrix(true,false);
    matrix.multiplyMatrices(vp,mesh.matrixWorld);
    const pos=mesh.geometry.attributes.position,idx=mesh.geometry.index.array;
    const count=boxes.get(mesh)?.prefix??index.shared[row.key]?.layout.idx[2]??index.shared[row.far??'far'+(row.coverage[2]-row.coverage[0])].layout.idx[2];
    if(!frustum.intersectsBox(worldBox.copy(bounds(mesh,pos,idx,count)).applyMatrix4(mesh.matrixWorld)))continue;
    const raw=pos.array,scale=pos.normalized&&raw instanceof Uint16Array?65535:1;
    codes.fill(-1,0,pos.count);
    let share=0;
    for(let j=0;j<count;j+=3){
      const a=idx[j],b=idx[j+1],c=idx[j+2];
      const u=point(raw,a,scale),v=point(raw,b,scale),w=point(raw,c,scale);
      if(!(codes[a]|codes[b]|codes[c])){
        share+=Math.max(0,((w.x*u.y-w.y*u.x)/(w.w*u.w)+(u.x*v.y-u.y*v.x)/(u.w*v.w)+(v.x*w.y-v.y*w.x)/(v.w*w.w))/8);
      }else if(!(codes[a]&codes[b]&codes[c]))share+=area(u,v,w);
      if(membership&&share>0){mask+=2**i;break;}
    }
    if(!membership&&share>0)visible.push({row,share});
  }
  if(membership)return mask; // 36 bits, beyond bitwise operators
  return visible.sort((a,b)=>b.share-a.share||a.row.key.localeCompare(b.row.key));
}

// Standbys are independently reclaimable, including their private index.
// No soft reservation may evict a sharper form or enter its rejection log.
export function standbyTicket(ledger,key,request,indexBytes,share,dispose){
  const {cost,resident}=request;
  const charge=c=>({...c,bytes:c.bytes+2*indexBytes});
  const peak=charge(cost),total=ledger.total([{cost:peak}]);
  if(total.bytes>ledger.cap.bytes-2*1024**2||total.triangles>ledger.cap.triangles||
     total.draws>Math.min(220,ledger.cap.draws))return;
  const id='standby/'+key;
  const controller=new AbortController();
  const token=ledger.reserve({id,cost:peak,standby:true,groundShare:share,backed:()=>true,
    dispose(){controller.abort();dispose();}});
  if(!token)return;
  // Retain the full construction charge immediately so even in-flight
  // work can be preempted synchronously. Downgrade only after publication.
  ledger.retain(token);
  return {signal:controller.signal,
    published:false,
    publish(){token.cost=charge(resident);this.published=true;},
    release(){if(ledger.held.get(id)===token)ledger.release(id);}
  };
}

// Never wake from our own optional tickets. One actual release (or
// construction downgrade) can give the current view one more fill.
export function onSpaceReturned(ledger,refill){
  for(const op of ['retain','cancel','release']){
    const original=ledger[op].bind(ledger);
    ledger[op]=(arg,...rest)=>{
      const t=op==='release'?ledger.held.get(arg):arg;
      const watch=t&&!t.standby&&(op==='release'||ledger.pending.has(t));
      const before=t?.cost;
      const result=original(arg,...rest);
      if(watch&&(op!=='retain'||(result&&['bytes','triangles','draws'].some(k=>t.cost[k]<before[k]))))refill();
      return result;
    };
  }
}
