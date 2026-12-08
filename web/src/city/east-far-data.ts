/**
 * One east row's coloured far form, as the bake writes it (city/placeholder.node.ts): the row's white
 * area (ground grid and building masses, placeholder-data.ts) and a wall and roof colour per mass, in
 * the masses' order. One file per row, so City fetches only the rows it shows.
 *
 * Layout, little-endian: u32 mass count, the colours (6 bytes a mass: wall r g b, roof r g b, linear),
 * padding to 4 bytes, then a placeholder file holding the one area.
 */
import { decodePlaceholder, encodePlaceholder, type PlaceholderAreaData } from './placeholder-data';

export const eastFarFile = (row: string) => `scene/placeholder/far/${row}.bin.gz`;

const pad = (n: number) => (n + 3) & ~3;

export function encodeEastFar(area: PlaceholderAreaData, colors: Uint8Array): Uint8Array {
  if (colors.length !== area.area.buildings * 6) throw Error(`${area.area.id}: ${colors.length} colour bytes for ${area.area.buildings} masses`);
  const body = encodePlaceholder([area]);
  const head = pad(4 + colors.length), out = new Uint8Array(head + body.length);
  new DataView(out.buffer).setUint32(0, area.area.buildings, true);
  out.set(colors, 4);
  out.set(body, head);
  return out;
}

export function decodeEastFar(bytes: ArrayBuffer): { area: PlaceholderAreaData; colors: Uint8Array } {
  const count = new DataView(bytes).getUint32(0, true);
  const area = decodePlaceholder(bytes.slice(pad(4 + count * 6)))[0];
  if (!area || area.area.buildings !== count) throw Error('East far file does not match its colours');
  return { area, colors: new Uint8Array(bytes, 4, count * 6) };
}
