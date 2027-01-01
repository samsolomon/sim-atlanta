import { gradedCars } from './buckhead-car';
import { Sphere, type Frustum, type Camera, Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh, type BufferGeometry, type Plane } from 'three';
import { CAR_WIDTH, cq400DistantGeometry, cq400LowGeometry, cq400Material, cq400RunningGear } from '../../vignette/cq400';

// Includes the roof, end bellows and the radial reach of either truck.
const hoodRadius = 14;
type Form = 'full' | 'distant' | 'box';
type Car = { car: Mesh; role: number; line: string; hood?: Plane };

export const wayTriangles = 9216;
export const railTriangles = wayTriangles + 3*14024 + 17*1664 + 32*6*24 + 14024 + 52*2;
// Rush-hour maximum including the hysteresis band (north-rush.test.ts).
export const lowFullSets = 3;
export const lowRailTriangles = wayTriangles + lowFullSets*14024 + (52-lowFullSets)*6*64 + 14024 + 52*2;

export function lowTrainForms(distances: ReadonlyMap<string, number>, previous: ReadonlyMap<string, Form>) {
  // An incumbent keeps its slot until a challenger is over 50 m closer.
  // The outer distance limit always uses the true nearest-car distance.
  const held = (id: string) => Number(previous.get(id) === 'full');
  const order = [...distances].sort(([a,x],[b,y]) =>
    x-y + 50*(held(b)-held(a)) || held(b)-held(a) || a.localeCompare(b));
  const forms = new Map<string, Form>();
  let slots = lowFullSets;
  for (const [id,d] of order) {
    const near = d <= 900 || (d < 1000 && previous.get(id) === 'full');
    const full = near && slots > 0;
    if (full) slots--;
    forms.set(id, full ? 'full' : 'distant');
  }
  return forms;
}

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
  static readonly graded = gradedCars;
  private readonly planesForHood: Plane[] = [];
  private readonly parts = new Map<string,Mesh<InstancedBufferGeometry>>();
  private readonly colour = new Color();
  private readonly local = new Matrix4();
  private readonly cars = new Map<string, Car[]>();
  private readonly bounds = new Sphere(undefined, 12);
  private readonly crossing = new Sphere(undefined, hoodRadius);
  private readonly gear = cq400RunningGear();
  private readonly distant: BufferGeometry;
  private readonly box?: BufferGeometry;
  private readonly fullSets: number;
  private forms = new Map<string, Form>();
  private overflow = false;
  constructor(private root:Mesh,private night:{value:number},private planes:Plane[],private low=false,
    private parked: readonly {matrices:readonly Matrix4[]}[] = []) {
    this.distant = low ? cq400LowGeometry() : cq400DistantGeometry('distant','batch');
    if (!low) this.box = cq400DistantGeometry('box');
    this.fullSets = low ? lowFullSets : 3;
  }
  // The parked-only draw already uses the padded clip program. Adopt the
  // board planes in place before the first scheduled car joins it.
  connectBoard(planes:Plane[]) {
    this.planes=planes;
    for(const m of this.parts.values()) {
      const material=m.material;
      if(!Array.isArray(material)) material.clippingPlanes?.splice(0,planes.length,...planes);
    }
    return this;
  }
  begin() {
    this.cars.clear();
    for (const {geometry} of this.parts.values()) geometry.instanceCount=0;
  }
  private batch(key:string,source:BufferGeometry,count:number,hood?:Plane): InstancedBufferGeometry {
    const found=this.parts.get(key);
    if (found) {
      const g = found.geometry;
      if (g.instanceCount < g.attributes.railFrame.count) return g;
      // A malformed feed can exceed even the physical envelope. Keep
      // drawing into another block without touching an uploaded buffer.
      return this.batch(key + '+', source, count, hood);
    }
    const g=new InstancedBufferGeometry();
    for(const [name,attr] of Object.entries(source.attributes)) g.setAttribute(name,attr);
    g.setAttribute('railFrame',new InstancedBufferAttribute(new Float32Array(count*16),16).setUsage(DynamicDrawUsage));
    g.setAttribute('railService',new InstancedBufferAttribute(new Float32Array(count*4),4).setUsage(DynamicDrawUsage));
    if (source === this.gear) for (const name of ['axleA','axleB'])
      g.setAttribute(name,new InstancedBufferAttribute(new Float32Array(count*9),9).setUsage(DynamicDrawUsage));
    g.instanceCount=0;
    const m=new Mesh(g,cq400Material('#ffffff',{value:0},this.night,hood ? [...this.planes,hood] : this.planes,true));
    m.name='North Line '+key;
    m.frustumCulled=false;
    m.receiveShadow=true;
    m.raycast=()=>{};
    this.root.add(m);
    this.parts.set(key,m);
    return g;
  }
  add(car:Mesh,role:number,line:string,hood?:Plane) {
    car.layers.disableAll();
    for (const part of car.children) part.layers.disableAll();
    // Only a car within its bounding radius of a mouth needs a split
    // batch. Keep the pose for Follow and the selected x-ray under cover.
    if (hood) {
      const distance = hood.distanceToPoint(car.position);
      if (distance < -hoodRadius) return;
      if (distance > hoodRadius) hood = undefined;
      else if (!this.planesForHood.includes(hood)) this.planesForHood.push(hood);
    }
    const id = car.userData.trainId;
    if (!this.cars.has(id)) this.cars.set(id, []);
    this.cars.get(id)!.push({ car, role, line, hood });
  }
  private distantBatchSize() {
    return this.low ? 52*6 : 120 + this.parked.length*6;
  }
  private draw({car,role,line,hood}: Car, form: Form) {
    const batch = (key: string, source: BufferGeometry, count: number) => hood
      ? this.batch(key + '/' + this.planesForHood.indexOf(hood), source, key === 'gear' ? 8 : 4, hood)
      : this.batch(key, source, count);
    const colour=this.colour.set(line);
    const submit=(g:InstancedBufferGeometry,matrix:Matrix4)=>{
      const i=g.instanceCount++;
      matrix.toArray(g.attributes.railFrame.array,16*i);
      g.attributes.railService.setXYZW(i,colour.r,colour.g,colour.b,role);
    };
    car.updateMatrix();
    if (form !== 'full') {
      submit(form === 'box' ? batch(form, this.box!, 192) :
        batch(form, this.distant, this.distantBatchSize()), car.matrix);
      return;
    }
    submit(batch(role?'cab':'middle',car.geometry,this.fullSets*(role?2:4)),car.matrix);
    // articulate installs two pivots followed by the four axles in
    // end-to-end order. Store the first two basis vectors and translation
    // of each rigid axle. Their cross product recovers the third axis.
    for (let i = 0; i < 2 && car.children.length; i++) {
      const g = batch('gear', this.gear, this.fullSets*12);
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
  finish(camera: Camera, view: Frustum, focalPixels: number, selected?: string, night=this.night.value) {
    this.night.value=night;
    const sizes = new Map<string, number>();
    for (const [id,cars] of this.cars) {
      let size = this.low ? Infinity : 0;
      for (const {car} of cars) {
        const p = car.getWorldPosition(this.bounds.center);
        if (this.low) {
          size = Math.min(size, p.distanceTo(camera.position));
        } else if (view.intersectsSphere(this.bounds)) {
          const depth = -p.applyMatrix4(camera.matrixWorldInverse).z;
          size = Math.max(size, CAR_WIDTH * focalPixels / Math.max(1, depth));
        }
      }
      sizes.set(id, size);
    }
    if (!this.overflow && sizes.size > 52) console.warn('North Line exceeds physical envelope', sizes.size);
    this.overflow = sizes.size > 52;
    this.forms = this.low ? lowTrainForms(sizes, this.forms) : trainForms(sizes, this.forms, selected);
    for (const [id,cars] of this.cars) for (const entry of cars) {
      // The Low east return must not pay a draw for a train entering
      // a distant tunnel. These batches receive shadows but cast none.
      if (entry.hood) {
        entry.car.getWorldPosition(this.crossing.center);
        if (!view.intersectsSphere(this.crossing)) continue;
      }
      this.draw(entry, this.forms.get(id)!);
    }
    // Never enter trainForms or occupy a moving slot, even on a clock seek.
    for(const {matrices} of this.parked) for(const [j,pose] of matrices.entries()) {
      this.bounds.center.setFromMatrixPosition(pose).applyMatrix4(this.root.matrixWorld);
      if(!view.intersectsSphere(this.bounds)) continue;
      const g=this.batch('distant',this.distant,this.distantBatchSize());
      const i=g.instanceCount++;
      pose.toArray(g.attributes.railFrame.array,16*i);
      g.attributes.railService.setXYZW(i,0,0,0,j===0 || j===matrices.length-1 ? 2 : 3);
    }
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
    this.distant.dispose();
    this.box?.dispose();
    this.cars.clear();
  }
}
