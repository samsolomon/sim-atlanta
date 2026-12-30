import { DoubleSide, Float32BufferAttribute, Group, Mesh, MeshLambertMaterial } from 'three';
import { patchFacades } from '../../materials/facade';
import { Builder, compactAttributes } from '../../vignette/geom';

/** One City facade draw. Leave roofs and masonry plain unless the builder marks a wall or pane. */
export function atlanticFacade(name: string, night: { value: number }) {
  const body = new Builder();
  const styles: number[] = [], bases: number[] = [];
  function mark(start: number, style: number, base: (y: number) => number = () => 0) {
    while (styles.length < start) { styles.push(-1); bases.push(0); }
    for (let i = start; i < body.vertices; i++) {
      styles.push(style);
      bases.push(base(body.pos[3 * i + 1]));
    }
  }
  function finish() {
    mark(body.vertices, -1);
    const geometry = body.geometry({ byteNormals: true });
    geometry.setAttribute('aStyle', new Float32BufferAttribute(styles, 1));
    geometry.setAttribute('aBase', new Float32BufferAttribute(bases, 1));
    const material = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
    patchFacades(material, night);
    const mesh = new Mesh(compactAttributes(geometry), material);
    mesh.castShadow = mesh.receiveShadow = true;
    const group = new Group();
    group.name = name;
    group.add(mesh);
    return group;
  }
  return { body, mark, finish };
}
