// Registers the service worker and switches to a new version, but never while
// a game is running.

let registration = null;
let isIdle = () => false;
let outdated = false; // a new version has taken over, this page is still the old one

export function updateWhenIdle() {
  if (!isIdle()) return;
  if (outdated) location.reload();
  else if (navigator.serviceWorker?.controller) registration?.waiting?.postMessage('activate');
}

export async function startOffline(idle) {
  if (!('serviceWorker' in navigator)) return;
  isIdle = idle;
  // On the first visit the worker takes over a page that is already current.
  let hadWorker = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    outdated = hadWorker;
    hadWorker = true;
    // The switch can come late, when the next game has already begun.
    updateWhenIdle();
  });
  try {
    registration = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
  } catch {
    return; // blocked, for example in private mode: the app just needs a network
  }
  registration.addEventListener('updatefound', () => {
    registration.installing.addEventListener('statechange', updateWhenIdle);
  });
  updateWhenIdle();
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) registration.update().catch(() => {});
  });
}
