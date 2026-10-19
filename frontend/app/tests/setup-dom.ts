// jsdom has no ResizeObserver, which Headless UI's Combobox uses to close its list when the input
// moves. Nothing moves or resizes in jsdom, so an observer that never calls back is enough.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
