/**
 * The board manifest (docs/streaming-plan.md §7): one record per board City can mount. Built from
 * square-board/sections.ts's tables and written to scene/boards.json by `pnpm data:bake`
 * (scripts/boards.bake.ts); boards.contract.test.ts holds the two together and holds every file
 * the records name. Per-board build code stays in code, keyed by id.
 *
 * Nothing reads the file yet. Reading it, so that a board registers by data alone, needs
 * `bounds`, `neighbors` and the rest of sections.ts's tables to load asynchronously: about thirty
 * modules read them as constants at import. That waits for the first board with no code of its own.
 */
import type { BoardRecord } from '../../model/types';
import { eastPlaceholderFile, placeholderFile, southPlaceholderFile } from '../placeholder-data';
import { bounds, isEastRow, isSouthRow, isWhiteRow, midtownRows, neighbors, type Board } from '../../square-board/sections';

export type { BoardRect, BoardRecord, BoardsFile } from '../../model/types';
/** A board's manifest record. */
export type BoardEntry = BoardRecord;

/** The data files a board loads (the same paths City's loaders and the bake read). */
export function boardFiles(id: string): BoardRecord['files'] {
  const [dir, context] = id === 'downtown' ? ['scene/downtown', 'vignette.json']
    : id === 'king' ? ['scene/king-memorial', 'context.json']
    : id === 'auburn' ? ['scene/sweet-auburn', 'context.json']
    : [`scene/square-board/${id}`, 'context.json'];
  return { ground: `${dir}/ground.json`, context: `${dir}/${context}` };
}

/** Today's boards, from the tables City already uses. */
export function boardsFromSections(): BoardEntry[] {
  return (Object.keys(bounds) as Board[]).map(id => {
    const row = (midtownRows as Board[]).includes(id) || isWhiteRow(id);
    const section = id.startsWith('north-') ? 'north' : id.startsWith('south-') ? 'south' : id;
    return {
      id, bounds: { ...bounds[id] }, neighbors: [...neighbors[id]], section,
      ...(row ? { parent: neighbors[id][0] } : {}),
      floor: id === 'r16' || isWhiteRow(id) ? 'white' : 'far',
      ...(id === 'downtown' ? { pinned: true } : {}),
      files: boardFiles(id),
      placeholder: id === 'downtown' ? null : isSouthRow(id) ? southPlaceholderFile : isEastRow(id) ? eastPlaceholderFile : placeholderFile,
    };
  });
}
