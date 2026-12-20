/*
 * PwaView: offline use, updates and installing, on the page. Uses Pwa for every decision; app.js
 * starts it with PwaView.init({ openMode }), where openMode(mode) opens a mode.
 *
 * - Registers sw.js over https or on localhost. From file:// it does nothing, quietly.
 * - A new version is offered with Reload and Not now. Nothing reloads by itself.
 * - Install app shows where the browser offers installing; on iPhone and iPad it says how.
 * - Opens the mode of the app's shortcut (?mode=...) the page was started with.
 *
 *   PwaView.refresh()   looks again at what is saved for offline use
 */
const PwaView = (function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const el = {
    install: $('install'), installNote: $('installNote'),
    update: $('update'), updateText: $('updateText'), updateReload: $('updateReload'), updateLater: $('updateLater'),
    offline: $('offline'), offlineText: $('offlineText'), offlineProgress: $('offlineProgress'),
    offlineSave: $('offlineSave'), offlineCancel: $('offlineCancel'), offlineNote: $('offlineNote')
  };
  const overHttp = /^https?:$/.test(location.protocol);

  /* navigator.serviceWorker, or null. Reading it can throw where storage is blocked. */
  const workers = (() => {
    try {
      return Pwa.canUseWorker(location, 'serviceWorker' in navigator) ? navigator.serviceWorker : null;
    } catch (e) {
      return null;
    }
  })();

  /* ---------- A new version ---------- */
  let waiting = null;    // the new version, ready to take over
  let reloading = false; // the user clicked Reload
  let lastFocus = null;  // where the user was before reaching the message

  function offerUpdate(worker) {
    waiting = worker;
    el.update.hidden = false;
    el.updateText.textContent = Pwa.TEXT.update; // after showing it, so it is read out
  }

  function registerWorker() {
    if (!workers) return;
    // Relative, so on GitHub Pages it is /password-generator/sw.js, scoped to /password-generator/.
    workers.register('sw.js', { scope: './' }).then((registration) => {
      const offer = (worker) => { if (worker && workers.controller) offerUpdate(worker); }; // not on the first visit
      offer(registration.waiting);
      registration.addEventListener('updatefound', () => {
        const worker = registration.installing;
        if (worker) worker.addEventListener('statechange', () => { if (worker.state === 'installed') offer(worker); });
      });
      // Looks for a new version every hour, and when the user comes back to the page.
      const look = () => registration.update().catch(() => { /* offline */ });
      setInterval(look, 60 * 60 * 1000);
      document.addEventListener('visibilitychange', () => { if (!document.hidden) look(); });
    }).catch(() => { /* no offline use; everything else works */ });

    workers.addEventListener('controllerchange', () => {
      if (reloading) {
        location.reload();
        return;
      }
      waiting = null; // another window took the new version: Reload here only has to reload
      // Files this page loaded before the worker looked after it are kept too.
      const files = Array.from(document.querySelectorAll('script[src^="assets/js/vendor/"]'), (s) => s.getAttribute('src'));
      if (files.length > 0) workers.controller.postMessage({ type: 'extras-used', files });
      refresh();
    });
  }

  document.addEventListener('focusin', (e) => { if (!el.update.contains(e.target)) lastFocus = e.target; });
  el.updateReload.addEventListener('click', () => {
    if (!waiting) {
      location.reload();
      return;
    }
    el.updateReload.disabled = true;
    reloading = true;
    waiting.postMessage({ type: 'skip-waiting' }); // the page reloads once it has taken over
  });
  el.updateLater.addEventListener('click', () => {
    el.update.hidden = true;
    el.updateText.textContent = '';
    if (lastFocus && lastFocus.isConnected) lastFocus.focus();
  });

  /* ---------- Make Check available offline ---------- */
  let saving = null; // the port to the worker while it is saving

  /* Asks the worker, which answers through a port of its own. */
  function ask(type, onAnswer) {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = ({ data }) => onAnswer(data);
    workers.controller.postMessage({ type }, [port2]);
    return port1;
  }

  function refresh() {
    if (!workers || !workers.controller || saving) return;
    ask('extras-state', (state) => {
      if (saving) return;
      el.offline.hidden = false;
      el.offlineText.textContent = Pwa.offlineText(state);
      el.offlineSave.hidden = state.saved >= state.total;
    });
  }

  function endSaving(result) {
    const focused = document.activeElement === el.offlineCancel;
    saving = null;
    el.offlineProgress.hidden = true;
    el.offlineCancel.hidden = true;
    el.offlineSave.hidden = result === 'saved';
    el.offlineNote.textContent = result === 'saved' ? '' : Pwa.TEXT[result];
    if (result === 'saved') el.offlineText.textContent = Pwa.TEXT.saved;
    if (focused) (result === 'saved' ? el.offlineText : el.offlineSave).focus(); // Cancel is gone
    refresh();
  }

  el.offlineSave.addEventListener('click', () => {
    if (!workers || !workers.controller) return;
    el.offlineNote.textContent = '';
    el.offlineProgress.removeAttribute('value');
    el.offlineProgress.hidden = false;
    el.offlineCancel.hidden = false;
    el.offlineCancel.focus();
    el.offlineSave.hidden = true;
    saving = ask('save-extras', ({ saved, total, end }) => {
      if (end) {
        endSaving(end);
        return;
      }
      el.offlineProgress.value = saved / total;
      el.offlineText.textContent = `Saving ${Pwa.sizeText(saved)} of ${Pwa.sizeText(total)}…`;
    });
  });
  el.offlineCancel.addEventListener('click', () => { if (saving) saving.postMessage('cancel'); });

  /* ---------- Install app ---------- */
  let installOffer = null; // the browser's offer; each can be used once
  const isInstalled = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const isIOS = Pwa.isIOS(navigator.userAgent, navigator.platform, navigator.maxTouchPoints);

  function showInstall() {
    el.install.hidden = !overHttp || isInstalled() || !(installOffer || isIOS);
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // the page's own button instead of the browser's message
    installOffer = e;
    showInstall();
  });
  window.addEventListener('appinstalled', () => {
    installOffer = null;
    showInstall();
    el.installNote.textContent = Pwa.TEXT.installed;
  });
  el.install.addEventListener('click', async () => {
    if (!installOffer) {
      el.installNote.textContent = Pwa.TEXT.ios;
      return;
    }
    const offer = installOffer;
    installOffer = null;
    try {
      offer.prompt();
      await offer.userChoice;
    } catch (e) { /* closed */ }
    showInstall();
  });

  /* ---------- The app's shortcuts ---------- */
  function openFromShortcut(openMode) {
    const started = Pwa.launchMode(location.href);
    let first = location.href;
    if (started) {
      openMode(started);
      try {
        history.replaceState(null, '', location.pathname); // so a reload opens the last mode
      } catch (e) { /* not allowed here */ }
    }
    // A shortcut used while the app is open comes here, and the page stays (launch_handler).
    if (!window.launchQueue) return;
    window.launchQueue.setConsumer(({ targetURL }) => {
      const again = targetURL === first; // the launch that started this page, handled above
      first = null;
      const mode = Pwa.launchMode(targetURL);
      if (mode && !again) openMode(mode);
    });
  }

  function init({ openMode }) {
    // Not from file://, where the browser can't load a manifest and would log an error.
    if (overHttp) {
      const link = document.createElement('link');
      link.rel = 'manifest';
      link.href = 'manifest.webmanifest';
      document.head.append(link);
    }
    showInstall();
    openFromShortcut(openMode);
    registerWorker();
    refresh();
  }

  return Object.freeze({ init, refresh });
})();
