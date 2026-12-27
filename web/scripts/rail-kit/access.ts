import { Builder } from '../../src/vignette/geom';
import { CAR_WIDTH } from '../../src/vignette/cq400';
import { gap } from './station-panel';
import type { MedianSite } from './station-forms';

const paving = '#d3c9b6', parapet = '#586975', kerb = '#ede2c8', hedge = '#628165';

// Local section only. The pad owns the platform. Roads, landings and cut
// returns must get separate ground yields before the site can be placed.
export const platforms = {
  buckhead: { length:160, edges:[[-5.8,1],[6.1,-1]] },
  lenox: { length:174, edges:[[-6.8,1],[7.4,-1]] },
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

export function walks(b: Builder, light: Builder, site: MedianSite) {
  const { deck } = site;
  for (const sign of [-1,1]) {
    const {landing,landingY:y,roadY} = sign < 0 ? site.west : site.east;
    const x = (offset: number) => sign*(landing+offset);
    b.box(17,y-roadY-.48,83,x(9.5),(y-.48+roadY)/2,-103,'#82946c');
    // Wrap the original 5 x 9 landing, leaving a clear through path.
    for (const dir of [-1,1]) {
      const z = -103 + dir*23;
      b.box(5,.48,37,x(3.5),y-.24,z,paving);
      b.box(.34,1.15,37,x(1.17),y+.575,z,parapet);
      b.box(.43,.12,37,x(1.17),y+1.18,z,kerb);
      b.box(.18,4,.18,x(4.8),y+2,z,parapet);
      b.box(1.6,.28,.58,x(4.2),y+4,z,parapet);
      lens(light,x(4.2),y+3.88,z,1.96,1.04);
      b.box(1,.55,29,x(5.5),y+.275,z,hedge);
    }
    b.box(12,.48,6,x(12),y-.24,-103,paving);
    // The south doors face across the road. Continue each apron to
    // the existing sidewalk, stopping short of the traffic lanes.
    const z = sign < 0 ? 162 : 202;
    const depth = sign < 0 ? 6 : 2;
    b.box(14,.06,depth,0,deck+.03,z,paving);
    for (const side of [-1,1]) {
      b.box(.36,1.04,depth,side*6.8,deck+.58,z,parapet);
      const width = (side < 0 ? site.west : site.east).landing;
      const px = side*(width-5);
      b.box(.24,5,.24,px,deck+2.52,183+sign*14,parapet);
      b.box(.66,.32,2.5,px,deck+5,183+sign*13,parapet);
      lens(light,px,deck+4.86,183+sign*13,1.12,2.86);
      b.box(width,.09,.35,side*width/2,deck+.065,183+sign*13.25,kerb);
    }
  }
}

export function forecourts(b: Builder, lights: Builder, y: number, east: number) {
  const shift = east-18;
  // A single promenade on the east side of the cover. The southern
  // pavilion lies beyond the platform. Never drop a shaft onto the rails.
  b.box(9,.52,205,22.5+shift,y-.26,77,paving);
  for (const [a,c] of [[-25.5,-1],[9,160],[170,179.5]])
    b.box(1,.15,c-a,26.5+shift,y+.075,(a+c)/2,kerb);
  b.box(4,.52,205,38+shift,y-.26,77,paving);
  b.box(9,.48,205,31.5+shift,y-.32,77,'#777676');
  for (const z of [-12,149]) {
    b.box(2+shift,.04,11,17+shift/2,y+.02,z+17,paving);
    b.box(10+shift,.24,11,21+shift/2,y+.12,z+6,hedge);
    b.box(7,.24,6,21.5+shift,y+.12,z+25.5,hedge);
    // Lateral covered approach, with an open bay for the promenade.
    lights.box(12.5+shift,.2,.26,20.5+shift/2,y+3.08,z+17.1,'#fff0cb');
    b.box(13+shift,.42,4,20.5+shift/2,y+3.31,z+15,'#b5ad9e');
    for (const x of [17,25+shift]) {
      b.box(.58,3.1,.58,x,y+1.55,z+16.6,parapet);
      b.box(1.3,.32,3.9,x,y+2.94,z+15,kerb);
    }
    for (const dz of [12,14,16,18,20]) b.box(8,.02,.6,31.5+shift,y-.07,z+dz,kerb);
  }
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
