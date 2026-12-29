import * as T from 'three';
import {CAR_LENGTH,CAR_GAP,cq400Consist,cq400Geometry,cq400Material} from '../../../src/vignette/cq400';
import {tunnelLevel} from '../../../src/city/ghosts';
import {channel,createFinancialCenter,point} from '../../../src/models/landmarks/financial-center';
import type {Finish} from '../../../src/models/landmarks/financial-center/facade';
import afc from '../../../../pipeline/prototypes/ga400/afc.json';

/** The lab view: the building with its rail approaches, and one train going through. */
export function financialCenter(scene:T.Scene,tier:'high'|'low'='high',finish:Finish='grid'){
  const {shellTriangles,approachTriangles,...rest}=createFinancialCenter({tier,finish,approaches:true});
  const {setNight}=rest,floor=afc.floor;
  scene.add(rest.building);
  const {at,grade,end}=channel(afc.channels[1]);
  function plane(s:number,sign:number){
    const p=point(at(s),0);
    return new T.Plane().setFromNormalAndCoplanarPoint(point(at(s+sign),0).sub(p).normalize(),p);
  }
  const planes=[plane(4,1),plane(end-4,-1)];
  const night={value:0};
  const cars=cq400Consist(1).map(({spec,flip},i)=>{
    const mouth=planes[0].clone().negate();
    const body=new T.Mesh(cq400Geometry(spec,'#3289df'),cq400Material('#3289df',{value:i===0?1:i===3?-1:0},night,[mouth]));
    const outline=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(3.1,3.65,CAR_LENGTH).translate(0,2.05,0)),
      new T.LineBasicMaterial({color:0x67caff,transparent:true,depthTest:false,depthWrite:false,clippingPlanes:planes}));
    outline.renderOrder=100;
    scene.add(body,outline);
    return (front:number)=>{
      const s=front-CAR_LENGTH/2-i*(CAR_LENGTH+CAR_GAP);
      // Fit both CQ400 pivots so a short tangent at a corner cannot
      // swing the nose into a jamb. The rear pair is reversed.
      const back=flip?7:7.75,ahead=flip?7.75:7;
      const tread=(d:number)=>point(at(d),grade(d)+.58);
      const q=tread(s+ahead),p=tread(s-back).lerp(q,back/(back+ahead));
      body.position.copy(p);
      body.lookAt(q);
      if(flip)body.rotateY(Math.PI);
      mouth.copy(planes[s<end/2?0:1]).negate();
      body.visible=s<5+CAR_LENGTH/2||s>end-5-CAR_LENGTH/2;
      outline.position.copy(p);
      outline.quaternion.copy(body.quaternion);
      const code=tunnelLevel(grade(s)-floor);
      outline.material.opacity=1-(code-8)*.045;
      return code;
    };
  });
  return Object.assign((front:number,dark:boolean)=>{
    night.value=Number(dark);
    setNight(Number(dark));
    return {front,shellTriangles,approachTriangles,codes:cars.map(move=>move(front))};
  },rest);
}
