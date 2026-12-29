import { Builder } from '../../src/vignette/geom';
import { CAR_WIDTH } from '../../src/vignette/cq400';
import { gap } from './station-panel';

const paving = '#d3c9b6', parapet = '#586975', kerb = '#ede2c8', hedge = '#628165';

// Local section only. The pad owns the platform. Roads, landings and cut
// returns must get separate ground yields before the site can be placed.
export const platforms = {
  lindbergh: { length:189, edges:[[-6,1],[6.3,-1],[6.3,1]] },
} as const;

export function boardingEdges(site: keyof typeof platforms) {
  const { length,edges } = platforms[site];
  return edges.map(([track,side]) => ({
    track, side, x:track+side*(CAR_WIDTH/2+gap), start:-length/2, end:length/2, service:null,
  }));
}

function lens(b: Builder, x:number, y:number, z:number, w:number, d:number) {
  // A projecting diffuser rim catches the eye above the street. Keep
  // the centre inside the opaque housing and face the exposed lip up.
  b.quad([x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],[x-w/2,y,z-d/2],'#ffedc2');
}

export function cutReturns(b: Builder, glow: Builder, left: number, right: number, street: number) {
  for (const edge of [left,right]) {
    const side = Math.sign(edge);
    // Guard the open cut beyond the deck. Step down outside the two
    // switch nodes, before the west main starts its long bend.
    for (const [start,end] of [[-130,-109],[41,130]]) {
      const z = (start+end)/2;
      b.box(.32,1,end-start,edge,street+.5,z,parapet);
      b.box(.46,.14,end-start,edge,street+1.07,z,kerb);
      b.box(2,.65,end-start,edge+side*8,street+.325,z,hedge);
    }
    for (let i=0; i<5; i++) {
      const top = street*(5-i)/6, z = 138+i*16;
      b.box(11,top+.18,16,edge+side*5,(top-.18)/2,z,'#9b9587');
      b.box(1,.24,16,edge,top+.12,z,kerb);
      b.box(9,.4,16,edge+side*5.5,top+.2,z,hedge);
    }
    // Cut walls sit outside the gauge. Continue a maintenance walk
    // down to the NX throat, entirely clear of its crossing rails.
    b.box(2,.15,115,edge-side*1.6,-.105,152,paving);
    for (const z of [102,128,154,180,206]) {
      b.box(.18,4,.18,edge-side*.8,1.97,z,parapet);
      lens(glow,edge-side*1.4,3.98,z,1.96,1.04);
      b.box(1.6,.28,.54,edge-side*1.4,4.1,z,kerb);
    }
  }
}
