/** Headless mounts skip pixels but still need numeric opacity and chainable gradients. */
export function stubGroundContext() {
  const ctx: object = new Proxy(function () {}, {
    get: (_, key) => key === 'globalAlpha' ? 1 : ctx,
    apply: () => ctx,
  });
  return ctx;
}
