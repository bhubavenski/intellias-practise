// jsdom has no IndexedDB, where the post editor keeps the file chosen as a draft's cover.
import 'fake-indexeddb/auto';
import { clear } from 'idb-keyval';
import { afterEach } from 'vitest';

afterEach(() => clear());

// jsdom has no ResizeObserver, which Headless UI's Combobox uses to close its list when the input
// moves. Nothing moves or resizes in jsdom, so an observer that never calls back is enough.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

// jsdom lays nothing out, so it has none of the geometry that the post editor (ProseMirror) asks
// for to find the cursor and place its menus. Nothing has a size, so an empty answer is right. A
// test file that runs in Node's environment instead has no DOM to patch.
if (typeof document !== 'undefined') {
  document.elementFromPoint ??= () => null;
  Range.prototype.getClientRects ??= () => document.createElement('div').getClientRects();
  Range.prototype.getBoundingClientRect ??= () => new DOMRect();
}
