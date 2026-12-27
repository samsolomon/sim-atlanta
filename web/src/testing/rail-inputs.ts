import { statSync } from 'node:fs';
import { join } from 'node:path';

// A local source-only checkout may omit the staged scene. Release and CI
// must validate the inputs even when the runner has no browser.
export function railInputs(root: string, files: string[], strict = process.env.PIPELINE_TESTS === 'strict') {
  const missing = files.filter(file => {
    const stat = statSync(join(root, file), { throwIfNoEntry: false });
    return !stat?.isFile() || !stat.size;
  });
  if (strict && missing.length) throw Error('Missing or empty rail inputs: ' + missing.join(', ') + '. Run pnpm data.');
  return !missing.length;
}

export function railBrowserInputs(row: string, chrome: string | undefined) {
  const staged = railInputs('public/data', ['ga/timetable.json', 'scene/square-board/' + row + '/context.json']);
  if (!chrome && process.env.PIPELINE_TESTS === 'strict' && process.env.SKIP_BROWSER_TESTS !== '1')
    throw Error('Rail browser checks require Chrome. Set CHROME_BIN.');
  return staged;
}
