import { BoxGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, PerspectiveCamera, Scene, type WebGLRenderer } from "three";
import { expect, it } from "vitest";
import { cullRowBatches, cullRowMesh } from "./brookwood-cull";

it('culls only an entirely off-camera row and restores its range for picking and shadows', () => {
  const row = new Mesh(new BoxGeometry(2800, 120, 800), new MeshLambertMaterial());
  row.position.set(400, 0, -3700);
  row.updateMatrixWorld();
  row.geometry.setDrawRange(3, 30);
  cullRowBatches(row,new Group());
  const camera = new PerspectiveCamera(22, 384 / 692, 20, 40000);
  camera.position.set(830, 70, -3220);
  const draw = (z: number, count: number) => {
    camera.lookAt(640, 0, z);
    camera.updateMatrixWorld();
    const args = [{} as WebGLRenderer, new Scene(), camera, row.geometry, row.material, new Group()] as const;
    row.onBeforeRender(...args);
    expect(row.geometry.drawRange).toEqual({ start: 3, count });
    row.onAfterRender(...args);
    expect(row.geometry.drawRange).toEqual({ start: 3, count: 30 });
  };
  draw(-3150, -1);
  draw(-3500, 30);
  draw(-3300, 30); // The view clips the front edge.
});

it('keeps ink and follows season changes and ground swaps in the row behind 20th', () => {
  const camera = new PerspectiveCamera(22,384/692,1,40000);
  camera.position.set(-279,4,-4592);
  camera.lookAt(-341,-47.55,-4465);
  camera.updateMatrixWorld();
  const ground = new Mesh(new BoxGeometry(2800,120,800).translate(400,0,-5300), new MeshLambertMaterial());
  const tree = new InstancedMesh(new BoxGeometry(),new MeshLambertMaterial(),1);
  tree.setMatrixAt(0,new Matrix4().makeTranslation(-341,0,-5300));
  tree.userData.perf = 'trees';
  let ink = 0;
  tree.onBeforeRender = () => { ink++; };
  cullRowBatches(ground,new Group().add(tree));
  const draw = (mesh: typeof ground | typeof tree, visible: boolean) => {
    const args = [{} as WebGLRenderer,new Scene(),camera,mesh.geometry,mesh.material,new Group()] as const;
    mesh.onBeforeRender(...args);
    expect(mesh.geometry.drawRange.count).toBe(visible ? Infinity : -1);
    mesh.onAfterRender(...args);
    expect(mesh.geometry.drawRange.count).toBe(Infinity);
  };
  draw(ground,false);
  draw(tree,false);
  tree.setMatrixAt(0,new Matrix4().makeTranslation(-341,-47,-4465));
  tree.instanceMatrix.needsUpdate = true;
  ground.geometry = new BoxGeometry(2800,120,800).translate(400,0,-4500);
  draw(ground,true);
  draw(tree,true);
  tree.count = 0;
  draw(tree,false);
  tree.count = 1;
  draw(tree,true);
  expect(ink).toBe(4);
});

it('skips South behind the camera and brings back every batch immediately on a turn', () => {
  const batch = () => new Mesh(new BoxGeometry(2800,120,800).translate(400,0,-4500), new MeshLambertMaterial());
  const board = batch(), buildings = batch(), yard = batch(), other = batch();
  const skirt = batch();
  board.add(skirt);
  skirt.geometry.setDrawRange(3, 24);
  buildings.userData.building = true;
  buildings.castShadow = true;
  const yards = new Group().add(yard);
  yards.userData.perf = 'landscape';
  cullRowBatches(board, new Group().add(buildings, yards, other));
  const camera = new PerspectiveCamera(22,384/692,1,40000);
  camera.position.set(1000,320,-6000);
  for (const north of [true,false,true]) {
    camera.lookAt(1000,0,north ? -6400 : -4500);
    camera.updateMatrixWorld();
    for (const mesh of [board,skirt,buildings,yard,other]) {
      const count = mesh === skirt ? 24 : Infinity;
      const args = [{} as WebGLRenderer,new Scene(),camera,mesh.geometry,mesh.material,new Group()] as const;
      mesh.onBeforeRender(...args);
      expect(mesh.geometry.drawRange.count).toBe(north && mesh !== other ? -1 : count);
      mesh.onAfterRender(...args);
      expect(mesh.geometry.drawRange.count).toBe(count);
      expect(mesh.visible).toBe(true);
    }
    expect(buildings.castShadow).toBe(true);
  }
});

it('rejects the northern band above the top edge and restores it when the camera tilts up', () => {
  const board = new Mesh(new BoxGeometry(2800, 80, 800).translate(400, 0, -3000), new MeshLambertMaterial());
  const camera = new PerspectiveCamera(22,384/692,1,40000);
  const scene = new Scene();
  board.geometry.setDrawRange(6,24);
  cullRowBatches(board, new Group());
  const args = [{} as WebGLRenderer, scene, camera, board.geometry, board.material, new Group()] as const;
  for (const [tilt,count] of [[55,-1],[80,24],[55,-1]]) {
    const a = tilt*Math.PI/180;
    camera.position.set(400,300*Math.cos(a),-640+300*Math.sin(a));
    camera.lookAt(400,0,-640);
    camera.updateMatrixWorld();
    board.onBeforeRender(...args);
    expect(board.geometry.drawRange.count).toBe(count);
    board.onAfterRender(...args);
    expect(board.geometry.drawRange).toEqual({start:6,count:24});
  }
});

it('keeps the first building hook when the Atlantic deck has already installed it', () => {
  const mesh = new Mesh(new BoxGeometry(),new MeshLambertMaterial());
  mesh.userData.building = true;
  cullRowMesh(mesh);
  const before = mesh.onBeforeRender, after = mesh.onAfterRender;
  cullRowBatches(new Mesh(),new Group().add(mesh));
  expect(mesh.onBeforeRender).toBe(before);
  expect(mesh.onAfterRender).toBe(after);
});
