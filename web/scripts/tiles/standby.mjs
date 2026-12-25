import {Matrix4,Vector4} from 'three';

// Only scripted targets can enter the study extension. Keep their selection,
// ground sample and orbit target on the same rectangle.
export function stripPoint([left,top,right,bottom],x,z){
  if(z<bottom)return {x:Math.max(left,Math.min(x,right)),z:Math.max(top,z)};
}

// Clip in homogeneous coordinates, before dividing by w. A cell can span the
// entire frame with none of its corners inside, or cross the camera plane.
function area(polygon){
  for(const axis of ['z','x','y'])for(const sign of [-1,1]){
    let a=polygon.at(-1),da=a.w+sign*a[axis];
    const inside=[];
    for(const b of polygon){
      const db=b.w+sign*b[axis];
      if((da<0)!==(db<0))inside.push(a.clone().lerp(b,da/(da-db)));
      if(db>=0)inside.push(b);
      a=b;da=db;
    }
    if(inside.length<3)return 0;
    polygon=inside;
  }
  let a=polygon.at(-1),sum=0;
  for(const b of polygon){
    sum+=(a.x*b.y-a.y*b.x)/(a.w*b.w);
    a=b;
  }
  return Math.max(0,sum/8);
}

// Use the ground prefix of the actual parent mesh. Buildings are appended
// after this prefix and must not buy extra area for an already covered roof.
export function visibleGround(camera,index,parents,includeHidden=false){
  camera.updateMatrixWorld();
  const vp=new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  const visible=[];
  for(const row of index.rows){
    const mesh=parents.get(row.key);
    if(!mesh.visible&&!includeHidden)continue;
    const [x,,right]=row.coverage;
    mesh.updateWorldMatrix(true,false);
    const matrix=new Matrix4().multiplyMatrices(vp,mesh.matrixWorld);
    const pos=mesh.geometry.attributes.position,idx=mesh.geometry.index.array;
    const count=index.shared['far'+(right-x)].layout.idx[2];
    const points=[],codes=[];
    function point(i){
      if(points[i])return points[i];
      const p=new Vector4(pos.getX(i),pos.getY(i),pos.getZ(i),1).applyMatrix4(matrix);
      codes[i]=(p.x< -p.w?1:0)|(p.x>p.w?2:0)|(p.y< -p.w?4:0)|(p.y>p.w?8:0)|
        (p.z< -p.w?16:0)|(p.z>p.w?32:0);
      return points[i]=p;
    }
    let share=0;
    for(let j=0;j<count;j+=3){
      const a=idx[j],b=idx[j+1],c=idx[j+2];
      const u=point(a),v=point(b),w=point(c);
      if(!(codes[a]&codes[b]&codes[c]))share+=area([u,v,w]);
    }
    if(share>0)visible.push({row,share});
  }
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
