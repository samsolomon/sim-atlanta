/**
 * Texture memory, by source file. Every file under web/src that constructs a texture or a
 * render target must be listed here with its estimated GPU bytes (width x height x 4, plus a
 * third for mipmaps), and materials.test.ts fails when a file that is not listed makes one or a
 * budget is exceeded.
 *
 * The bytes are declared, not re-measured by the test: they were measured in the City (high
 * tier, Studio, 2026-11-23) by walking the scene's materials. A listed file that grows its
 * textures must update its entry; re-measure with the scene walk in docs/materials.md. Nothing in the stack uses GPU-compressed formats yet: three 0.180 ships the KTX2 /
 * Basis loader and transcoder, but every texture here is generated at runtime, so the library
 * stays procedural (0 bytes) instead.
 */
export type TextureBucket = 'library' | 'building' | 'other' | 'strip';

export interface TextureSource { bytes: number; bucket: TextureBucket; note: string }

// The freight shader draws the Low autorack ribs analytically in model space (zero texture bytes).

/** The library's own atlases. It has none: every material is a shader pattern. */
export const LIBRARY_TEXTURE_BUDGET = 1 << 20;
/** Landmark facades, lettering and signs together. */
export const BUILDING_TEXTURE_BUDGET = 40 << 20;

// Candidate only. One 1152-square atlas and two banks of four child slots
// during replacement. Each bank has two 1152 and two 512 maps, with mips.
export const STRIP_TEXTURE_BUDGET = 40_981_848;
export const TEXTURE_SOURCES: Record<string, TextureSource> = {
  'city/tiles/atlas.ts': { bytes: 7_077_888 + 2 * (2*7_077_888 + 2*1_398_102), bucket: 'strip', note: 'candidate cover and child banks' },
  'city/brookwood.ts': { bytes: 14_905_388, bucket: 'building', note: 'painted masonry canvases at 64 px/m, map + emissive; candidate for the library' },
  'city/johnson-burgee.ts': { bytes: 6_248_448, bucket: 'building', note: 'granite window atlases: One Atlantic 864x540 and 191 Peachtree 216x552, map + emissive' },
  'city/georgia-aquarium.ts': { bytes: 3_495_252, bucket: 'building', note: '4 bands 1024x160' },
  'city/world-of-coca-cola.ts': { bytes: 1_747_627, bucket: 'building', note: '1024x320' },
  'city/fulton-government-center.ts': { bytes: 1_638_399, bucket: 'building', note: '3 x 1024x100' },
  'city/rhodes-haverty.ts': { bytes: 1_048_576, bucket: 'building', note: '256x768' },
  'city/auburn-signs.ts': { bytes: 1_048_576, bucket: 'building', note: '2 signs x 256x192, map + glow' },
  'city/midtown-skyline-symphony.ts': { bytes: 983_040, bucket: 'building', note: '1180 curtain wall 384x240, map + emissive' },
  'city/westin.ts': { bytes: 699_050, bucket: 'building', note: '256x256, map + emissive' },
  'city/peachtree-center.ts': { bytes: 699_050, bucket: 'building', note: '256x256 shared by three towers, map + emissive' },
  'city/citizens-trust.ts': { bytes: 699_051, bucket: 'building', note: '1536x64 and 512x64 lettering' },
  'city/georgia-power.ts': { bytes: 349_525, bucket: 'building', note: '128x128 glazing + 512x64 lettering' },
  'city/football-hall.ts': { bytes: 283_989, bucket: 'building', note: '512x104' },
  'city/one-park-tower.ts': { bytes: 262_144, bucket: 'building', note: '512x96' },
  'city/altitude-apartments.ts': { bytes: 218_453, bucket: 'building', note: '512x80' },
  'city/truist-plaza.ts': { bytes: 174_762, bucket: 'building', note: '128x128, map + emissive' },
  'city/equitable.ts': { bytes: 174_763, bucket: 'building', note: '512x64 lettering' },
  'city/candler.ts': { bytes: 147_456, bucket: 'building', note: '384x72' },
  'city/grady.ts': { bytes: 136_533, bucket: 'building', note: '320x80 lettering' },
  'city/hilton-atlanta.ts': { bytes: 131_072, bucket: 'building', note: '256x96 lettering' },
  'city/ritz-carlton-atlanta.ts': { bytes: 131_072, bucket: 'building', note: '512x48' },
  'city/skyline-reflection.ts': { bytes: 131_072, bucket: 'building', note: '128x64 panoramas borrowed by mirrored glass' },
  'city/midtown-marta-vents.ts': { bytes: 2_663_648, bucket: 'other', note: 'Electric Saturation mural' },
  'city/figure-looks.ts': { bytes: 1_536, bucket: 'other', note: 'street figure palette' },
  'city/east-far.ts': { bytes: 18_200_000, bucket: 'other', note: 'the east strip far map, one 850x4000 RGBA8 canvas plus mipmaps on High, 425x2000 on Low (?east=1)' },
  'city/half-far-ground.ts': { bytes: 89_478_484, bucket: 'other', note: 'High camera trial only, one replacement upload at a time, at most Downtown 4096x4096 RGBA8 with mips' },
  'terrain/ground-map.ts': { bytes: 420_000_000, bucket: 'other', note: 'terrain ground maps, up to 5735x1639 and 4096x4096 (routed to the terrain owner)' },
  'terrain/transport.ts': { bytes: 43_692, bucket: 'other', note: 'freight track 128x16' },
  'trees/foliage-kit.ts': { bytes: 9 * 1_398_100, bucket: 'other', note: '9 leaf shapes x 512x512 RGBA8 plus mipmaps; eastern redbud adds cordate.' },
  'trees/ginkgo-variants.ts': { bytes: 0, bucket: 'other', note: 'leaf atlas (lab and opt-in variants)' },
  'vignette/ink.ts': { bytes: 4, bucket: 'other', note: '1x1 empty mask' },
  'city/glass.ts': { bytes: 5_184_000, bucket: 'other', note: 'in-canvas glass blur: two quarter-res half-float targets (720x450 at 2880x1800), High only' },
  'vignette/traffic.ts': { bytes: 0, bucket: 'other', note: 'headlight beam, East Portal only' },
  'vignette/world.ts': { bytes: 7_920, bucket: 'other', note: 'S5 ground spill map (55x36 RGBA, no mips; World.spillSteps); East Portal canvases' },
  // Screen-sized render targets: post-processing, not materials. Bytes scale with the viewport.
  'city/city.ts': { bytes: 0, bucket: 'other', note: 'HalfFloat scene target + depth texture, screen-sized' },
  'core/prewarm.ts': { bytes: 128, bucket: 'other', note: '4x4 HalfFloat scratch target the shader prewarm draws never-drawn objects into' },
  'city/white-model.ts': { bytes: 0, bucket: 'other', note: 'one screen-sized target for the white-buildings-on-map still, disposed after one read (A2c Map to City)' },
  'vignette/main.ts': { bytes: 0, bucket: 'other', note: 'East Portal render target, screen-sized' },
  'models/main.ts': { bytes: 0, bucket: 'other', note: 'model lab render targets, screen-sized' },
};

export function bucketBytes(bucket: TextureBucket) {
  return Object.values(TEXTURE_SOURCES).filter(s => s.bucket === bucket).reduce((sum, s) => sum + s.bytes, 0);
}
