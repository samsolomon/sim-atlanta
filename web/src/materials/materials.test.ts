import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { MeshLambertMaterial, ShaderLib } from 'three';
import { describe, expect, it } from 'vitest';
import { Builder } from '../vignette/geom';
import { localLandmarkShell } from '../city/landmark-shell';
import type { VBuilding } from '../vignette/world';
import { STRIP_TEXTURE_BUDGET, BUILDING_TEXTURE_BUDGET, bucketBytes, LIBRARY_TEXTURE_BUDGET, TEXTURE_SOURCES } from './budget';
import { applySurfaces, catalogue, patchSurfaceShader, SURFACE_GLSL, SURFACE_KINDS, SurfacePainter, surfaces } from '.';

const SRC = join(__dirname, '..');
function sources(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? sources(path) : /\.ts$/.test(name) && !/\.test\.ts$/.test(name) ? [path] : [];
  });
}
const MAKES_TEXTURE = /new (THREE\.)?(DataTexture|CanvasTexture|CompressedTexture|Data3DTexture|DataArrayTexture|VideoTexture|DepthTexture|FramebufferTexture|CubeTexture|Texture|WebGL(Cube|3D|Array)?RenderTarget)\(|TextureLoader|KTX2Loader/;

describe('texture budget', () => {
  const makers = sources(SRC).filter(path => MAKES_TEXTURE.test(readFileSync(path, 'utf8'))).map(path => relative(SRC, path));

  it('lists every file that constructs a texture', () => {
    expect(makers.filter(path => !TEXTURE_SOURCES[path])).toEqual([]);
  });

  it('has no stale entries', () => {
    expect(Object.keys(TEXTURE_SOURCES).filter(path => !makers.includes(path))).toEqual([]);
  });

  it('keeps the library within its budget (it is procedural: 0 bytes)', () => {
    expect(makers.filter(path => path.startsWith('materials/')).every(path => TEXTURE_SOURCES[path].bucket === 'library')).toBe(true);
    expect(bucketBytes('library')).toBeLessThanOrEqual(LIBRARY_TEXTURE_BUDGET);
  });

  it('bounds both banks and the shared candidate atlas separately', () => {
    expect(bucketBytes('strip')).toBe(7_077_888 + 4*(7_077_888 + 1_398_102));
    expect(bucketBytes('strip')).toBeLessThanOrEqual(STRIP_TEXTURE_BUDGET);
  });

  it('keeps landmark textures within the building budget', () => {
    expect(bucketBytes('building')).toBeLessThanOrEqual(BUILDING_TEXTURE_BUDGET);
  });
});

describe('library', () => {
  it('gives every catalogue material a known kind and a hex colour', () => {
    for (const s of catalogue()) {
      expect(SURFACE_KINDS[s.data[0]]).toBe(s.kind);
      expect(s.kind).not.toBe('none');
      expect(s.colour).toMatch(/^#[0-9a-f]{6}$/);
      expect(s.data.every(Number.isFinite)).toBe(true);
    }
  });

  it('covers every kind the shader draws', () => {
    expect(new Set(catalogue().map(s => s.kind))).toEqual(new Set(SURFACE_KINDS.slice(1)));
  });

  it('draws painted brick with joints in its own colour and half the contrast', () => {
    expect(surfaces.brick({ colour: 'painted' }).data).toEqual([1, 0, .5, -1]);
    expect(surfaces.brick({ bond: 'flemish' }).data).toEqual([1, 1, 1, 1]);
  });
});

describe('SurfacePainter', () => {
  it('tags painted vertices, leaves the rest flat, and lets the innermost paint win', () => {
    const b = new Builder(), painter = new SurfacePainter(b), copper = surfaces.agedCopper(), stucco = surfaces.stucco();
    b.tri([0, 0, 0], [1, 0, 0], [0, 1, 0], '#fff');
    painter.paint(stucco, () => {
      b.tri([0, 0, 0], [1, 0, 0], [0, 1, 0], '#fff');
      painter.paint(copper, () => b.tri([0, 0, 0], [1, 0, 0], [0, 1, 0], '#fff'));
    });
    const a = painter.attribute();
    const kindAt = (i: number) => a.getX(i);
    expect([0, 3, 6].map(kindAt)).toEqual([0, stucco.data[0], copper.data[0]]);
    expect(painter.painted).toBe(true);
  });
});

describe('shader patch', () => {
  const lambert = () => ({ vertexShader: '#include <common>\n#include <begin_vertex>', fragmentShader: '#include <common>\n#include <color_fragment>' });

  it('adds the metal highlight after the lights, without a define of its own', () => {
    const shader = { vertexShader: ShaderLib.lambert.vertexShader, fragmentShader: ShaderLib.lambert.fragmentShader };
    patchSurfaceShader(shader, 'high');
    const at = shader.fragmentShader.indexOf('sfHalf');
    expect(at).toBeGreaterThan(shader.fragmentShader.indexOf('#include <lights_fragment_end>'));
    expect(at).toBeLessThan(shader.fragmentShader.indexOf('vec3 outgoingLight'));
    expect(shader.fragmentShader).toContain(`== ${SURFACE_KINDS.indexOf('metal')}.)`);
  });

  it('compiles the fine detail out of the low tier', () => {
    const high = lambert(), low = lambert();
    patchSurfaceShader(high, 'high');
    patchSurfaceShader(low, 'low');
    expect(high.fragmentShader).not.toContain('#define SURFACE_LOW');
    expect(low.fragmentShader).toContain('#define SURFACE_LOW');
    expect(high.fragmentShader).toContain('surfaceColour(vSurface');
    expect(high.vertexShader).toContain('vSurfacePos = position');
  });

  it('keeps an existing hook and keys programs by tier', () => {
    const m = new MeshLambertMaterial();
    let ran = 0;
    m.onBeforeCompile = () => { ran++; };
    m.customProgramCacheKey = () => 'mine';
    applySurfaces(m, { tier: 'low' });
    const shader = { ...lambert(), uniforms: {} } as never;
    m.onBeforeCompile(shader, null as never);
    expect(ran).toBe(1);
    expect(m.customProgramCacheKey()).toBe('mine|surfaces-low');
  });

  it("keys a hook-only material by its own hook, and never patches twice", () => {
    const a = new MeshLambertMaterial(), b = new MeshLambertMaterial();
    a.onBeforeCompile = shader => { shader.fragmentShader += '// a'; };
    b.onBeforeCompile = shader => { shader.fragmentShader += '// b'; };
    applySurfaces(a); applySurfaces(b);
    expect(a.customProgramCacheKey()).not.toBe(b.customProgramCacheKey());
    const hook = a.onBeforeCompile;
    applySurfaces(a);
    expect(a.onBeforeCompile).toBe(hook);
  });

  it('takes no derivatives inside the detail branches', () => {
    // fwidth is undefined in non-uniform control flow; only the frame footprint may use it.
    expect(SURFACE_GLSL.match(/fwidth\(/g)).toHaveLength(1);
  });
});

describe('landmark shells', () => {
  const site: VBuilding = { id: 'x', rings: [[[-10, -10], [10, -10], [10, 10], [-10, 10]]] } as unknown as VBuilding;
  const shell = () => localLandmarkShell([site], site, 'test', [0, 0], [1, 0], [[0, 0]], 0, 0)!;

  it('leave unpainted landmarks exactly as before', () => {
    const s = shell();
    s.prism(s.ring, 0, 10, '#a65e45', '#7f7b74');
    const mesh = s.finish().group.children[0] as unknown as { geometry: { attributes: Record<string, unknown> }; material: MeshLambertMaterial };
    expect(mesh.geometry.attributes.aSurface).toBeUndefined();
    expect(mesh.material.onBeforeCompile).toBe(MeshLambertMaterial.prototype.onBeforeCompile);
  });

  it('paint walls and roofs separately through prism', () => {
    const s = shell(), brick = surfaces.brick();
    s.prism(s.ring, 0, 10, '#a65e45', '#7f7b74', { wall: brick });
    const mesh = s.finish().group.children[0] as unknown as { geometry: { attributes: { aSurface: { getX(i: number): number; count: number } } } };
    const a = mesh.geometry.attributes.aSurface;
    expect(a.getX(0)).toBe(brick.data[0]); // first wall vertex
    expect(a.getX(a.count - 1)).toBe(0); // last roof vertex stays flat
  });

  it('keep window glass flat inside a painted wall', () => {
    const s = shell(), brick = surfaces.brick();
    s.paint(brick, () => {
      s.prism(s.ring, 0, 10, '#a65e45', '#7f7b74');
      s.facade([-10, -10], [10, -10], 1, 9, 3, 2.5, .5, .6, ['#334455'], 0);
    });
    const mesh = s.finish().group.children[0] as unknown as { geometry: { attributes: { aSurface: { getX(i: number): number; count: number } } } };
    const a = mesh.geometry.attributes.aSurface;
    expect(a.getX(0)).toBe(brick.data[0]);
    expect(a.getX(a.count - 1)).toBe(0); // the last window pane
  });

  it('paint glass on lit and unlit panes without mixing up the two meshes', () => {
    const s = shell(), glass = surfaces.curtainGlass();
    s.prism(s.ring, 0, 10, '#826e68', '#817d78');
    s.facade([-10, -10], [10, -10], 1, 9, 4, 2.5, .9, .8, ['#5a525c'], .5, glass);
    const [body, lamps] = s.finish().group.children as unknown as { geometry: { attributes: { aSurface?: { getX(i: number): number; count: number } } } }[];
    expect(body.geometry.attributes.aSurface!.getX(0)).toBe(0); // the unpainted wall
    expect(body.geometry.attributes.aSurface!.getX(body.geometry.attributes.aSurface!.count - 1)).toBe(glass.data[0]);
    expect(lamps.geometry.attributes.aSurface!.getX(0)).toBe(glass.data[0]);
  });
});
