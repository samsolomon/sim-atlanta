import * as THREE from 'three';
import { dormantColour } from '../../landscape/dormancy';
import type { PlaceholderAreaData } from '../placeholder-data';
export type CoverStyle = { ground?: Uint8Array; paint?: Uint8Array };

declare const __CITY_STRIP__: boolean;

// Keep the RGB bytes, never the larger JSON strings, through row remounts.
export function decodeStyles(input: Record<string, { ground?: string; paint?: string }>) {
  const decode = (s?: string) => s ? Uint8Array.from(atob(s), c => c.charCodeAt(0)) : undefined;
  const styles: Record<string, CoverStyle> = {};
  for (const [id, style] of Object.entries(input))
    styles[id] = { ground: decode(style.ground), paint: decode(style.paint) };
  return styles;
}

const linear = __CITY_STRIP__ || import.meta.env.MODE === 'test' ? Array.from({length:256},(_,i)=>{
  const v=i/255;
  return Math.round(255*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4));
}) : [];

type CoverArea = Pick<PlaceholderAreaData, 'area' | 'ringN' | 'y'>;
type CoverWeather = readonly [dormant: number, snow: number];
const summer: CoverWeather = [0, 0];
const plain = [110, 120, 86] as const;
const groundChunk = 256;

function groundRange(g: THREE.BufferGeometry, d: CoverArea, normals: boolean, styled: boolean) {
  const { cols, rows } = d.area.ground;
  const grid = cols * rows;
  const rim: { tint: number[]; massStart: number } | undefined = g.userData.rim;
  const massStart = rim?.massStart ?? grid + (2 * cols + 2 * rows - 4) * (normals ? 4 : 1);
  return { grid, rim, massStart, end: grid ? styled ? grid + (rim?.tint.length ?? 0) : massStart : 0 };
}

function paintGround(colors: Uint8Array, from: number, to: number, source: Uint8Array | undefined,
    weather: CoverWeather) {
  const tinted = weather[0] !== 0 || weather[1] !== 0;
  if (!source) {
    const rgb = tinted
      ? dormantColour(plain.map(byte => byte / 255), ...weather).map(value => Math.round(255 * value))
      : plain;
    for (let i = from * 3; i < to * 3; i += 3) colors.set(rgb, i);
    return;
  }
  if (!tinted) {
    for (let i = from * 3; i < to * 3; i++) colors[i] = linear[source[i]];
    return;
  }
  const rgb = [0, 0, 0];
  for (let i = from * 3; i < to * 3; i += 3) {
    for (let channel = 0; channel < 3; channel++) rgb[channel] = linear[source[i + channel]] / 255;
    const today = dormantColour(rgb, ...weather);
    for (let channel = 0; channel < 3; channel++) colors[i + channel] = Math.round(255 * today[channel]);
  }
}

function paintRim(colors: Uint8Array, grid: number, tint: number[]) {
  tint.forEach((source, i) => colors.copyWithin(3 * (grid + i), 3 * source, 3 * source + 3));
}

/** Repaint just the ground range, always from the style bytes or the plain summer colour. */
export function* repaintCoverGround(g: THREE.BufferGeometry, d: CoverArea, normals: boolean,
    style: CoverStyle | undefined, weather: CoverWeather) {
  const source = style?.ground;
  const { grid, rim, end } = groundRange(g, d, normals, !!source);
  if (!end) return;
  const attr = g.getAttribute('color') as THREE.BufferAttribute;
  const colors = attr.array as Uint8Array;
  const groundEnd = source ? grid : end;
  for (let i = 0; i < groundEnd; i += groundChunk) {
    paintGround(colors, i, Math.min(groundEnd, i + groundChunk), source, weather);
    yield;
  }
  if (source && rim) paintRim(colors, grid, rim.tint);
  if (!attr.updateRanges.length) attr.addUpdateRange(0, end * 3);
  attr.needsUpdate = true;
}

export function validateCoverStyle(d: CoverArea, style?: CoverStyle) {
  const grid = d.area.ground.cols * d.area.ground.rows;
  if (grid && style?.ground && style.ground.length !== grid * 3) throw Error('Coverage grid mismatch');
  if (style?.paint && style.paint.length !== d.ringN.length * 6) throw Error('Coverage wall mismatch');
}

// The native geometry stores ground, skirt, rings and deck quads in that order.
// Preserve the indices and draw ranges, including independently hidden areas.
export function paintCover(g: THREE.BufferGeometry, d: CoverArea, normals: boolean,
    style?: CoverStyle, weather: CoverWeather = summer) {
  validateCoverStyle(d, style);
  const colors = new Uint8Array(g.attributes.position.count * 3);
  const source = style?.ground;
  const { grid, rim, massStart, end } = groundRange(g, d, normals, !!source);
  let offset = end * 3;
  const fill = (n: number, rgb: ArrayLike<number>) => {
    if(n<0 || !Number.isInteger(n))throw Error("Invalid cover range");
    while(n--){colors.set(rgb,offset);offset+=3;}
  };
  if (grid && source) {
    paintGround(colors, 0, grid, source, weather);
    if (rim) paintRim(colors, grid, rim.tint);
    fill(massStart - end, [61,53,42]);
  } else if (end) {
    paintGround(colors, 0, end, undefined, weather);
  }
  const walls=style?.paint;
  d.ringN.forEach((n:number,i:number)=>{
    const t=6*i;
    const tall=d.y[i*2+1]-d.y[i*2]>160;
    fill(n*(normals?4:1),walls?.subarray(t,t+3)??(tall?[75,89,98]:[111,80,57]));
    fill(n,walls?.subarray(t+3,t+6)??(tall?[96,99,99]:[62,53,49]));
  });
  fill((colors.length-offset)/3,[55,58,63]);
  const attr = g.getAttribute('color') as THREE.BufferAttribute | undefined;
  if (attr) {
    attr.array.set(colors);
    attr.clearUpdateRanges();
    attr.addUpdateRange(0, colors.length);
    attr.needsUpdate = true;
  } else g.setAttribute('color',new THREE.BufferAttribute(colors,3,true));
}
