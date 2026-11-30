/**
 * The board manifest (docs/streaming-plan.md §7): one record per board City can mount. Through
 * increment 4's first step it is built from square-board/sections.ts's tables, so nothing in the
 * data changes; the pipeline writes the same records to scene/boards.json once a new board ships.
 * Per-board build code stays in code, keyed by id.
 */
import { bounds, isSouthRow, midtownRows, neighbors, type Board } from '../../square-board/sections';

export interface BoardRect { minX: number; maxX: number; minZ: number; maxZ: number }

export interface BoardEntry {
  /** Stable id, e.g. 'brookwood-station'. */
  id: string;
  bounds: BoardRect;
  /** Joining neighbours, in skirt order (a join's index is its position here). */
  neighbors: string[];
  /** The load unit: the north and south sections each load a band and a corner together. */
  section: string;
  /** The board its seam layers stand on: it unmounts first (a row on the row before it). */
  parent?: string;
  /** far: always mounted today; white: loads when wanted, unmounts to white (R16, new rows). */
  floor: 'far' | 'white';
  /** Built at boot and every seam's anchor: never unmounts. */
  pinned?: boolean;
  /** Whether the white placeholder file covers it (downtown builds its white at runtime). */
  placeholder: boolean;
}

/** Today's boards, from the tables City already uses. */
export function boardsFromSections(): BoardEntry[] {
  return (Object.keys(bounds) as Board[]).map(id => {
    const row = (midtownRows as Board[]).includes(id) || isSouthRow(id);
    const section = id.startsWith('north-') ? 'north' : id.startsWith('south-') ? 'south' : id;
    return {
      id, bounds: { ...bounds[id] }, neighbors: [...neighbors[id]], section,
      parent: row ? neighbors[id][0] : undefined,
      floor: id === 'r16' || isSouthRow(id) ? 'white' : 'far',
      pinned: id === 'downtown' || undefined,
      // South rows have no white masses until they are baked.
      placeholder: id !== 'downtown' && !isSouthRow(id),
    };
  });
}
