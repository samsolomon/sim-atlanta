declare module 'virtual:roads' {
  const fixture: {ways: Record<string, unknown>; patches: Record<string, import('./adapter').Patch>};
  export default fixture;
}
