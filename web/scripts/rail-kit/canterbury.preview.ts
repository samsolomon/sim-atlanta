import * as THREE from 'three';
import { Builder, compactAttributes } from '../../src/vignette/geom';
import panel from './junction.preview';
import { canterbury } from './junction';
import { gauge, trackPort } from './turnout';
import type { Fixture } from './preview';

// Cuts through the four mapped curves in K3's local x,z frame. End the
// study before the 400 Line spans end. The first cut belongs to K3.
type Cut = [number, number];
const bends: Record<string, Cut[]> = {
  '9250447': [[8.3,-127.8],[7.9,-162.6],[5.1,-196.8],[.5,-231.3],[-6.4,-263.5],[-13.5,-291.5],[-19.5,-310]],
  '9254055': [[2.4,-125.6],[1,-162.6],[-1,-194],[-5.7,-228.1],[-12.4,-262],[-20,-290.5],[-26.3,-310]],
  '197132766': [[-9.4,-159.7],[-12.4,-194.4],[-16.9,-226.2],[-22.7,-255.6],[-30.4,-285.6],[-37.9,-310]],
  '9254401': [[-2.4,-124.7],[-3.8,-159.2],[-6.3,-194.8],[-10.7,-227.4],[-17,-259.6],[-24.2,-286.8],[-31.6,-310]],
};
export const exits = canterbury.flatMap((t,i) =>
  (['north','400'] as const).map((leg,j) => {
    const way = [['9254055','9250447'],['9254401','197132766']][i][j];
    const port = trackPort(t,leg);
    const cuts: Cut[] = [[port.x,port.z], ...bends[way]];
    return { leg, way, port, cuts };
  }));

// Everything is relative to the kit's test bench. The plinth under
// the common tracks and the two North Line curves is removable scenery.
export function approaches(low: boolean, drop = 7) {
  if (!Number.isFinite(drop) || drop < 3) throw Error('No room for pier seats');
  const b = new Builder();
  const parts: Record<string,number> = {};
  function part(key: string, draw: () => void) {
    const start = b.vertices;
    draw();
    parts[key] = (b.vertices-start)/3;
  }
  function sweep(cuts: Cut[], draw: (a: Point, c: Point, length: number) => void) {
    function slope(i: number) {
      return (cuts[i+1][0]-cuts[i][0])/(cuts[i][1]-cuts[i+1][1]);
    }
    const points = cuts.map(([x,z],i) => {
      // The panel port is a transverse cut. Widen subsequent cuts
      // through the bend so the rail spacing stays normal to the track.
      const k = i === 0 ? 1 : Math.hypot(1,(slope(i-1)+slope(Math.min(i,cuts.length-2)))/2);
      return (u: number, y: number) => [x+u*k,y,z];
    });
    for (let i=1;i<cuts.length;i++)
      draw(points[i-1],points[i],Math.hypot(cuts[i][0]-cuts[i-1][0],cuts[i][1]-cuts[i-1][1]));
    return points;
  }
  type Point = (u:number, y:number) => number[];
  for (const {leg,way,cuts} of exits) {
    part(way, () => sweep(cuts,(a,c,length) => {
      b.quad(a(-1.6,0),a(1.6,0),c(1.6,0),c(-1.6,0),low?'#786d5e':'#898375');
      if (!low) {
        const n = Math.round(length);
        const tie = (side:number,t:number) => a(side,.04).map((v,i) => v+(c(side,.04)[i]-v)*t);
        for (let i=0;i<n;i++) {
          const l = (i+.39)/n, r = (i+.61)/n;
          b.quad(tie(-1.28,l),tie(1.28,l),tie(1.28,r),tie(-1.28,r),'#65594f');
        }
      }
      for (const side of [-1,1]) {
        const u = side*gauge/2;
        b.quad(a(u-.045,.07),a(u+.045,.07),c(u+.045,.07),c(u-.045,.07),low?'#c0b7a9':'#d4cebf');
      }
    }));
    if (leg !== '400') continue;
    let ends: Point[] = [];
    part('deck '+way, () => {
      ends = sweep(cuts,(a,c) => {
        b.quad(a(-2.3,-.03),a(2.3,-.03),c(2.3,-.03),c(-2.3,-.03),'#aea99e');
        b.quad(a(-1.25,-1.45),a(1.25,-1.45),c(1.25,-1.45),c(-1.25,-1.45),'#7f7c75');
        for (const side of [-1,1]) {
          const w = side*2.3;
          const face = (u:number,y:number,v:number,h:number,colour:string) =>
            b.quad(a(u,y),c(u,y),c(v,h),a(v,h),colour);
          face(w,-.03,w,-.5,'#bdb8ac');
          face(w,-.5,side*1.25,-1.45,'#97948b');
          face(w,-.03,w,.9,'#b3afa1');
          face(w,.9,w-side*.19,.9,'#ded9c9');
          if (!low) {
            face(w-side*.19,.9,w-side*.19,-.03,'#aaa698');
            face(side*1.72,.23,side*1.99,.23,'#d8d2bf');
            face(side*1.72,.23,side*1.72,-.03,'#82796b');
          }
        }
      });
    });
    part('ends '+way, () => {
      for (const p of [ends[0],ends[ends.length-1]]) {
        b.quad(p(-2.3,-.03),p(2.3,-.03),p(2.3,-.5),p(-2.3,-.5),'#bdb8ac');
        b.quad(p(-2.3,-.5),p(2.3,-.5),p(1.25,-1.45),p(-1.25,-1.45),'#97948b');
      }
    });
    part('piers '+way, () => {
      for (const [x,z] of cuts) {
        b.box(2,drop-2.55,2.2,x,-(drop+2.55)/2,z,'#a7a399');
        b.box(3.2,.6,2.2,x,-2.25,z,'#99958c');
        b.box(4.4,.5,2.4,x,-1.7,z,'#bdb7aa');
      }
    });
  }
  part('points', () => {
    for (const t of canterbury) {
      const x = t.x+t.hand*1.87;
      b.box(.51,.32,1.6,x,.16,t.z,'#514d45');
      b.box(.56,.09,1.66,x,.365,t.z,'#adab9e');
      b.box(1.1,.035,.13,x-t.hand*.8,.025,t.z,'#57534c');
      if (!low) for (const dz of [-.6,.6]) b.box(.4,.025,.13,x,.4225,t.z+dz,'#807864');
    }
  });
  const mesh = new THREE.Mesh(compactAttributes(b.geometry({byteNormals:true})),
    new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));
  mesh.name = 'Canterbury';
  mesh.userData.parts = parts;
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

export function canterburyStudy(drop: number): Fixture {
  return (params, low, night) => {
    const study = panel(new URLSearchParams(),low,night);
    const [track,ground,...cars] = study.meshes;
    ground.geometry.dispose();
    const body = new Builder();
    body.box(110,.2,370,-12,-drop-.1,-131,'#838b71');
    body.box(21,drop-.04,148,0,-(drop+.04)/2,-26.75,'#958b7b');
    body.box(14.85,drop-.04,22.5,-3.075,-(drop+.04)/2,-112,'#958b7b');
    // Neutral study block only. Its top follows the two central tracks
    // until the last transverse cut. No North Line structure assignment.
    const spine: Cut[] = [[0,-123.25],[-1.4,-161],[-3.65,-194.4],[-8.2,-227.75],
      [-14.7,-260.8],[-22.1,-288.6],[-28.95,-310]];
    for (let i=1;i<spine.length;i++) {
      const p = (k:number,s:number,y=-.04) => [spine[k][0]+s*4.35,y,spine[k][1]];
      body.quad(p(i-1,-1),p(i-1,1),p(i,1),p(i,-1),'#958b7b');
      for (const side of [-1,1])
        body.quad(p(i-1,side),p(i,side),p(i,side,-drop),p(i-1,side,-drop),'#958b7b');
      if (i===spine.length-1) body.quad(p(i,-1),p(i,1),p(i,1,-drop),p(i,-1,-drop),'#958b7b');
    }
    ground.geometry = body.geometry();
    ground.position.set(0,0,0);
    if (!Array.isArray(ground.material)) ground.material.dispose();
    ground.material = new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
    const extra = approaches(low,drop);
    extra.visible = !params.has('before');
    return {title:'Canterbury Junction',meshes:[extra,track,ground,...cars]};
  };
}
export default canterburyStudy(7);
