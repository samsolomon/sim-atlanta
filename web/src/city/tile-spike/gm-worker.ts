/** Tile spike (throwaway): paint a ground map in a Worker with City's own painter (§6 row "ground map paints in a Worker"). */
import { groundMap } from '../../terrain/ground-map';
const loadedAt = performance.now();
(globalThis as unknown as { document: unknown }).document = { createElement: () => new OffscreenCanvas(1, 1) };
const scope = self as unknown as { onmessage: ((ev: MessageEvent) => void) | null; postMessage(m: unknown, t?: Transferable[]): void };
scope.onmessage = async (ev: MessageEvent<{ data: never; quality: never }>) => {
  try {
    const t1 = performance.now();
    const t0 = t1 - loadedAt; // time since the module loaded, not an import cost
    const tex = groundMap(ev.data.data, ev.data.quality);
    const canvas = tex.image as OffscreenCanvas;
    const t2 = performance.now();
    const bmp = canvas.transferToImageBitmap();
    scope.postMessage({ ok: true, importMs: Math.round(loadedAt), paintMs: Math.round(t2 - t1), w: bmp.width, h: bmp.height, bmp }, [bmp]);
  } catch (e) {
    scope.postMessage({ ok: false, error: String((e as Error)?.stack ?? e).slice(0, 400) });
  }
};
