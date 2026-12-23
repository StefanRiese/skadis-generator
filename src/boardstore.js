// What the generator and the board designer hand to each other in the browser.
const LAYOUT = "skadis-board", QUEUE = "skadis-board-queue", EDIT = "skadis-board-edit", PREVIOUS = "skadis-board-previous";

const read = (storage, key) => { try { return storage().getItem(key); } catch { return null; } };
const write = (storage, key, v) => {
  try {
    if (v === null) storage().removeItem(key); else storage().setItem(key, v);
    return true;
  } catch { return false; } // storage full or blocked
};
const local = () => localStorage, session = () => sessionStorage;
const parse = (s) => { try { return JSON.parse(s); } catch { return null; } };

export const readLayout = () => read(local, LAYOUT);
export const saveLayout = (text) => write(local, LAYOUT, text);
/** The own layout, set aside when a shared link was opened. */
export const readPrevious = () => read(local, PREVIOUS);
export const savePrevious = (text) => write(local, PREVIOUS, text);

/** Designs sent from the generator: [{ kind, q, name, replace? }], replace = index of the part to update. */
export function sendDesign(design) {
  const list = parse(read(local, QUEUE));
  return write(local, QUEUE, JSON.stringify([...(Array.isArray(list) ? list : []), design]));
}
export function takeDesigns() {
  const list = parse(read(local, QUEUE));
  write(local, QUEUE, null);
  return Array.isArray(list) ? list : [];
}

/** The part being edited in the generator (this tab only): { index, name } or null. */
export const readEdit = () => parse(read(session, EDIT));
export const saveEdit = (e) => write(session, EDIT, e ? JSON.stringify(e) : null);
