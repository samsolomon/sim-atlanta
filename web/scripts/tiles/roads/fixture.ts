import study from '../../../../pipeline/prototypes/ga400/study.json';
import type {Patch} from './adapter';

// Frozen offline inputs for CI. The standalone lab may load a regenerated copy.
export default study as unknown as {ways: Record<string, unknown>; patches: Record<string, Patch>};
