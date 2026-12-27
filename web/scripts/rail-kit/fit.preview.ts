import buckhead from './buckhead.preview';
import lenox from './lenox.preview';
import lindbergh from './lindbergh.preview';
import { boardingEdges } from './access';
import type { Fixture } from './preview';

// Both controls include the original stations, scale cars and rails.
const fit: Fixture = (params, low, night) => {
  const site = params.get('site');
  if (site !== 'buckhead' && site !== 'lenox' && site !== 'lindbergh') throw Error('Unknown station');
  const study = { buckhead, lenox, lindbergh }[site](
    new URLSearchParams(params.has('before') ? '' : 'access'), low, night);
  const station = study.meshes.find(m => m.userData.parts)!;
  station.userData.edges = boardingEdges(site);
  return study;
};
export default fit;
