export const state = { user: null, profile: null, view: "home", mode: "login", listingId: null, listing: null };

let renderFn = () => {};
let refreshFn = () => {};
export function setHooks(r, f) { renderFn = r; refreshFn = f; }
export function rerender() { renderFn(); }
export function refreshApp() { return refreshFn(); }
