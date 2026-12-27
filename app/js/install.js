// Finds out whether and how the app can be installed from here.

let prompt = null;     // Chrome's offer to install, kept until our button is tapped
let installed = false; // just now, from this page

const standalone = () =>
  navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

// Safari 27 moved Share into the page menu, the three lines in the address bar.
const shareIsInPageMenu = () => Number(navigator.userAgent.match(/ Version\/(\d+)/)?.[1]) >= 27;

// 'button': the browser installs when asked to. 'safari', 'ios' and 'menu': only
// the user can do it, so they need to be told how. null: installed, or not possible.
// Chrome makes no offer if the app is installed already, so nothing shows then.
export function installWay() {
  if (installed || standalone()) return null;
  if (prompt) return 'button';
  if (navigator.standalone === false) return shareIsInPageMenu() ? 'safari' : 'ios';
  return /Android/.test(navigator.userAgent) && !('onbeforeinstallprompt' in window) ? 'menu' : null;
}

export function onInstallChange(callback) {
  addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault(); // no bar of the browser's own on top of ours
    prompt = event;
    callback();
  });
  addEventListener('appinstalled', () => {
    installed = true;
    callback();
  });
}

// Resolves to true if the user agreed. An offer can be used only once.
export async function install() {
  const offer = prompt;
  prompt = null;
  offer.prompt();
  return (await offer.userChoice).outcome === 'accepted';
}
