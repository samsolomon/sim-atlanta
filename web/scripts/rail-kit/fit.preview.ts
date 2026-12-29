import buckhead from './buckhead.preview';
import lenox from './lenox.preview';
import lindbergh from './lindbergh.preview';
import { boardingEdges } from './access';
import type { Fixture } from './preview';

// Lindbergh's lab study with its cut returns and scale cars. Buckhead and
// Lenox open the same study as kit=buckhead and kit=lenox.
const fit: Fixture = (params, low, night) => {
  const site = params.get('site');
  if (site === 'buckhead' || site === 'lenox') return (site === 'buckhead' ? buckhead : lenox)(params, low, night);
  if (site !== 'lindbergh') throw Error('Unknown station');
  const study = lindbergh(new URLSearchParams(params.has('before') ? '' : 'access'), low, night);
  const station = study.meshes.find(m => m.userData.parts)!;
  station.userData.edges = boardingEdges('lindbergh');
  return study;
};
export default fit;
