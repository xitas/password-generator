/*
 * Pwa: the offline and installed app, as plain decisions. Pure: no DOM; pwa-view.js does the rest.
 *
 *   Pwa.canUseWorker(location, supported)           over https, or http on this computer
 *   Pwa.isIOS(userAgent, platform, maxTouchPoints)  where installing is Share, Add to Home Screen
 *   Pwa.launchMode(address)                         the mode a shortcut of the app opens, or null
 *   Pwa.sizeText(bytes)                             "1.9 MB", "57 KB"
 *   Pwa.offlineText({ saved, total })               what Make Check available offline does
 *   Pwa.TEXT                                        the fixed messages
 */
const Pwa = (function () {
  'use strict';

  const TEXT = Object.freeze({
    update: 'A new version is available. Reloading clears the passwords shown. Your settings stay.',
    ios: 'Tap Share, then Add to Home Screen.',
    installed: 'Password Generator is installed.',
    noCheck: 'You\'re offline, and Check isn\'t saved on this device yet. Connect to the internet and it will load.',
    noQr: 'You\'re offline, and QR codes aren\'t saved on this device yet. Connect to the internet and try again.',
    saved: 'Check and QR codes work offline on this device.',
    cancelled: 'Cancelled. Files that were already complete stay saved.',
    failed: 'Not everything could be saved. Check your connection and try again.'
  });
  const LOCAL = ['localhost', '127.0.0.1', '[::1]'];
  const LAUNCH_MODES = ['password', 'passphrase', 'check']; // the shortcuts in manifest.webmanifest

  function canUseWorker({ protocol, hostname }, supported) {
    return Boolean(supported) && (protocol === 'https:' || (protocol === 'http:' && LOCAL.includes(hostname)));
  }

  /* Also iPads, which call themselves Macs but have a touch screen. */
  function isIOS(userAgent, platform, maxTouchPoints) {
    return /iPhone|iPad|iPod/.test(userAgent) || (platform === 'MacIntel' && maxTouchPoints > 1);
  }

  /* Only the name of a mode is ever read from the address. */
  function launchMode(address) {
    try {
      const mode = new URL(address).searchParams.get('mode');
      return LAUNCH_MODES.includes(mode) ? mode : null;
    } catch (e) {
      return null;
    }
  }

  const sizeText = (bytes) => (bytes >= 100000 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.ceil(bytes / 1000)} KB`);

  function offlineText({ saved, total }) {
    if (saved >= total) return TEXT.saved;
    const all = `Saves Check's word lists and the QR code maker on this device: ${sizeText(total)}`;
    return saved === 0 ? `${all}.` : `${all}, of which ${sizeText(saved)} is already saved.`;
  }

  return Object.freeze({ TEXT, LAUNCH_MODES, canUseWorker, isIOS, launchMode, sizeText, offlineText });
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Pwa;
