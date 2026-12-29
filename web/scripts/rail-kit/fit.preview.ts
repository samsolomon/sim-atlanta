import lindbergh from './lindbergh.preview';
import { boardingEdges } from './access';
import type { Fixture } from './preview';

// Lindbergh's lab study with its cut returns and scale cars. Buckhead and
// Lenox are drawn by City's builder and checked with it.
const fit: Fixture = (params, low, night) => {
  if (params.get('site') !== 'lindbergh') throw Error('Unknown station');
  const study = lindbergh(new URLSearchParams(params.has('before') ? '' : 'access'), low, night);
  const station = study.meshes.find(m => m.userData.parts)!;
  station.userData.edges = boardingEdges('lindbergh');
  return study;
};
export default fit;
