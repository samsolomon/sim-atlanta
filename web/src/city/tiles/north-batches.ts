import { Sphere, type Frustum, type Camera, Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh, type BufferGeometry, type Plane } from 'three';
import { CAR_WIDTH, cq400DistantGeometry, cq400Material, cq400RunningGear } from '../../vignette/cq400';

type Form = 'full' | 'distant' | 'box';
type Car = { car: Mesh; role: number; line: string };

export const wayTriangles = 9216;
export const railTriangles = wayTriangles + 3*14024 + 17*1664 + 32*6*24 + 14024 + 52*2;

// Width is the largest on-screen nominal car width of the consist. Keep
// an existing large owner through a close pass. A selection is the one
// exception, displacing the smallest such owner if necessary.
export function trainForms(widths: ReadonlyMap<string, number>, previous: ReadonlyMap<string, Form>, selected?: string) {
  const priority = (id: string, width: number) => id === selected ? 3 :
    previous.get(id) === 'full' && width >= 6.5 ? 2 :
    width >= (previous.has(id) ? 8 : 6.5) ? 1 : 0;
  const order = [...widths].sort(([a,x],[b,y]) => priority(b,y)-priority(a,x) || y-x);
  const forms = new Map<string, Form>();
  order.forEach(([id,w],i) => forms.set(id, i < 3 && priority(id,w) ? 'full' : i < 20 ? 'distant' : 'box'));
  return forms;
}

// Standard Mesh + instanced geometry deliberately keeps the already
// compiled CQ400 program. Bodies remain the authoritative pick/follow
// poses. Their bogies and axles each keep their own articulated matrix.
export class NorthBatches {
  private readonly parts = new Map<string,Mesh<InstancedBufferGeometry>>();
  private readonly colour = new Color();
  private readonly local = new Matrix4();
  private readonly cars = new Map<string, Car[]>();
  private readonly bounds = new Sphere(undefined, 12);
  private readonly gear = cq400RunningGear();
  private readonly simple = { distant: cq400DistantGeometry('distant','batch'), box: cq400DistantGeometry('box') };
  private forms = new Map<string, Form>();
  private overflow = false;
  constructor(private root:Mesh,private night:{value:number},private planes:Plane[]) {}
  begin() {
    this.cars.clear();
    for (const {geometry} of this.parts.values()) geometry.instanceCount=0;
  }
  private batch(key:string,source:BufferGeometry,count:number): InstancedBufferGeometry {
    const found=this.parts.get(key);
    if (found) {
      const g = found.geometry;
      if (g.instanceCount < g.attributes.railFrame.count) return g;
      // A malformed feed can exceed even the physical envelope. Keep
      // drawing into another block without touching an uploaded buffer.
      return this.batch(key + '+', source, count);
    }
    const g=new InstancedBufferGeometry();
    for(const [name,attr] of Object.entries(source.attributes)) g.setAttribute(name,attr);
    g.setAttribute('railFrame',new InstancedBufferAttribute(new Float32Array(count*16),16).setUsage(DynamicDrawUsage));
    g.setAttribute('railService',new InstancedBufferAttribute(new Float32Array(count*4),4).setUsage(DynamicDrawUsage));
    if (source === this.gear) for (const name of ['axleA','axleB'])
      g.setAttribute(name,new InstancedBufferAttribute(new Float32Array(count*9),9).setUsage(DynamicDrawUsage));
    g.instanceCount=0;
    const m=new Mesh(g,cq400Material('#ffffff',{value:0},this.night,this.planes,true));
    m.name='North Line '+key;
    m.frustumCulled=false;
    m.receiveShadow=true;
    m.raycast=()=>{};
    this.root.add(m);
    this.parts.set(key,m);
    return g;
  }
  add(car:Mesh,role:number,line:string) {
    car.layers.disableAll();
    for (const part of car.children) part.layers.disableAll();
    const id = car.userData.trainId;
    if (!this.cars.has(id)) this.cars.set(id, []);
    this.cars.get(id)!.push({ car, role, line });
  }
  private draw({car,role,line}: Car, form: Form) {
    const colour=this.colour.set(line);
    const submit=(g:InstancedBufferGeometry,matrix:Matrix4)=>{
      const i=g.instanceCount++;
      matrix.toArray(g.attributes.railFrame.array,16*i);
      g.attributes.railService.setXYZW(i,colour.r,colour.g,colour.b,role);
    };
    car.updateMatrix();
    if (form !== 'full') {
      submit(this.batch(form, this.simple[form], form === 'distant' ? 120 : 192), car.matrix);
      return;
    }
    submit(this.batch(role?'cab':'middle',car.geometry,role?6:12),car.matrix);
    // articulate installs two pivots followed by the four axles in
    // end-to-end order. Store the first two basis vectors and translation
    // of each rigid axle. Their cross product recovers the third axis.
    for (let i = 0; i < 2 && car.children.length; i++) {
      const g = this.batch('gear', this.gear, 36);
      const bogie = car.children[i];
      bogie.updateMatrix();
      for (let j=0; j<2; j++) {
        const axle = car.children[2+i*2+j];
        axle.updateMatrix();
        const e = this.local.multiplyMatrices(car.matrix, axle.matrix).elements;
        const a = g.attributes[j ? 'axleB' : 'axleA'].array;
        let k = g.instanceCount*9;
        for (const offset of [0,4,12]) for (let c=0; c<3; c++) a[k++] = e[offset+c];
      }
      submit(g,this.local.multiplyMatrices(car.matrix,bogie.matrix));
    }
  }
  finish(camera: Camera, view: Frustum, focalPixels: number, selected?: string) {
    const widths = new Map<string, number>();
    for (const [id,cars] of this.cars) {
      let width = 0;
      for (const {car} of cars) {
        const p = car.getWorldPosition(this.bounds.center);
        if (view.intersectsSphere(this.bounds)) {
          const depth = -p.applyMatrix4(camera.matrixWorldInverse).z;
          width = Math.max(width, CAR_WIDTH * focalPixels / Math.max(1, depth));
        }
      }
      widths.set(id, width);
    }
    if (!this.overflow && widths.size > 52) console.warn('North Line exceeds physical envelope', widths.size);
    this.overflow = widths.size > 52;
    this.forms = trainForms(widths, this.forms, selected);
    for (const [id,cars] of this.cars) for (const car of cars) this.draw(car, this.forms.get(id)!);
    for (const m of this.parts.values()) {
      m.visible=m.geometry.instanceCount>0;
      for (const a of Object.values(m.geometry.attributes))
        if (a instanceof InstancedBufferAttribute) a.needsUpdate=true;
    }
  }
  dispose() {
    for (const m of this.parts.values()) {
      m.removeFromParent();
      m.geometry.dispose();
      if(!Array.isArray(m.material)) m.material.dispose();
    }
    this.parts.clear();
    this.gear.dispose();
    this.simple.distant.dispose();
    this.simple.box.dispose();
    this.cars.clear();
  }
}
