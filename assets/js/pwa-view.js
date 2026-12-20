/*
 * PwaView: offline use and updates, on the page. Uses Pwa for every decision; app.js
 * starts it with PwaView.init().
 *
 * - Registers sw.js over https or on localhost. From file:// it does nothing, quietly.
 * - A new version is offered with Reload and Not now. Nothing reloads by itself.
 *
 *   PwaView.refresh()   looks again at what is saved for offline use
 */
const PwaView = (function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const el = {
    update: $('update'), updateText: $('updateText'), updateReload: $('updateReload'), updateLater: $('updateLater'),
    offline: $('offline'), offlineText: $('offlineText'), offlineProgress: $('offlineProgress'),
    offlineSave: $('offlineSave'), offlineCancel: $('offlineCancel'), offlineNote: $('offlineNote')
  };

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

  function init() {
    registerWorker();
    refresh();
  }

  return Object.freeze({ init, refresh });
})();
