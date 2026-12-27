// Keeps the screen on during a game. The system drops the lock whenever the
// app is hidden and sometimes in between, and may grant it only after a tap.
// So this asks again on every tap and on return, until it holds.

let wanted = false;
let lock = null;
let asking = false;

async function sync() {
  if (!wanted) {
    lock?.release();
    lock = null;
  } else if (!asking && !document.hidden && (!lock || lock.released) && navigator.wakeLock) {
    asking = true;
    try {
      lock = await navigator.wakeLock.request('screen');
    } catch { /* refused, for example with a low battery: the next tap asks again */ }
    asking = false;
    if (!wanted) sync();
  }
}

export function keepAwake(on) {
  wanted = on;
  sync();
}

document.addEventListener('visibilitychange', sync);
document.addEventListener('click', sync);
