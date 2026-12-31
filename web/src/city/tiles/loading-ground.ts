import { BufferGeometry, Float32BufferAttribute, LineSegments, type MeshLambertMaterial } from 'three';
import { WHITE_ALBEDO, WHITE_MODEL } from '../white-model';
import type { Box } from './packets';
import { cost, type Selection } from './selection';

// Paper uses the plinth itself. Its 100 m rules use the same Lambert
// program as the plinth, with upward normals and no extra triangles.
export function loadingGround(material: MeshLambertMaterial, mask: Box, ledger: Selection) {
  const [left, top, right, seam] = mask;
  const lines = (right-left + seam-top)/100 + 2;
  const bytes = lines * 2 * 3 * 4 * 2; // two endpoints, position and normal
  if (!ledger.charge('paper',cost(2*bytes,0,1))) return;
  const positions: number[] = [], normals: number[] = [];
  for (let x=left; x<=right; x+=100) positions.push(x,0,top,x,0,seam);
  for (let z=top; z<=seam; z+=100) positions.push(left,0,z,right,0,z);
  for (let i=0; i<positions.length; i+=3) normals.push(0,1,0);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
  geometry.setAttribute('normal',new Float32BufferAttribute(normals,3));
  const ink = material.clone();
  ink.color.setHex(WHITE_MODEL).multiplyScalar(WHITE_ALBEDO * .77);
  material.color.setHex(WHITE_MODEL).multiplyScalar(WHITE_ALBEDO);
  material.polygonOffset = true;
  material.polygonOffsetFactor = material.polygonOffsetUnits = 1;
  const grid = new LineSegments(geometry,ink);
  grid.position.y = 6; // local plinth top
  grid.receiveShadow = true;
  material.addEventListener('dispose', () => {
    grid.removeFromParent();
    geometry.dispose();
    ink.dispose();
    ledger.release('paper');
  });
  return grid;
}
