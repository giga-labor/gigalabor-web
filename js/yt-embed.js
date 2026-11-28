/**
 * yt-embed.js - Riproduttore YouTube "a richiesta".
 * Ogni <a class="yt-embed" data-yt-id="ID" href="https://www.youtube.com/watch?v=ID">
 * resta un normale link (funziona anche senza JavaScript). Al clic viene
 * sostituito da un iframe youtube-nocookie.com: prima del clic il sito non
 * contatta YouTube.
 *
 * Mentre un video suona, la musica di sottofondo del sito viene messa in pausa
 * (js/app.js, __glAudioHost.hold) e riprende quando il video finisce o va in pausa.
 * Lo stato del video arriva dal player via postMessage (enablejsapi=1).
 */
(function () {
  'use strict';

  var YT_ORIGIN = 'https://www.youtube-nocookie.com';
  var players = [];      /* { frame, playing } */

  /* il sottofondo vive nel documento ospite (pagina o riquadro di navigazione continua) */
  function audioHost() {
    try {
      return window.__glAudioHost || (window.parent !== window && window.parent.__glAudioHost) || null;
    } catch (e) { return null; }
  }

  function syncAudio() {
    var host = audioHost();
    if (!host || !host.hold) return;
    host.hold(players.some(function (p) { return p.playing; }));
  }

  function load(el) {
    var id = el.getAttribute('data-yt-id');
    if (!id || !/^[A-Za-z0-9_-]{11}$/.test(id)) return;
    var frame = document.createElement('iframe');
    frame.src = YT_ORIGIN + '/embed/' + id + '?autoplay=1&rel=0&enablejsapi=1&origin=' + encodeURIComponent(location.origin);
    frame.title = el.getAttribute('data-yt-title') || 'YouTube';
    frame.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen';
    frame.allowFullscreen = true;
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    /* chiede al player di inviare gli eventi di stato */
    frame.addEventListener('load', function () {
      try { frame.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: id, channel: 'widget' }), YT_ORIGIN); } catch (e) {}
    });
    var box = document.createElement('div');
    box.className = el.className.replace('yt-embed--thumb', '').trim();
    box.setAttribute('data-yt-id', id);
    box.style.cursor = 'auto';
    box.appendChild(frame);
    el.replaceWith(box);
    frame.focus();
    /* parte in automatico: da subito il sottofondo tace; lo stato reale arriva poi dal player */
    players.push({ frame: frame, playing: true });
    syncAudio();
  }

  document.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('a.yt-embed[data-yt-id]') : null;
    if (!el || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
    e.preventDefault();
    load(el);
  });

  /* stato del player: 1 = in riproduzione, 0 = finito, 2 = in pausa */
  window.addEventListener('message', function (e) {
    if (e.origin !== YT_ORIGIN || typeof e.data !== 'string') return;
    var msg;
    try { msg = JSON.parse(e.data); } catch (err) { return; }
    var state = null;
    if (msg.event === 'onStateChange') state = msg.info;
    else if (msg.event === 'infoDelivery' && msg.info && typeof msg.info.playerState === 'number') state = msg.info.playerState;
    if (state === null) return;
    players.forEach(function (p) {
      if (p.frame.contentWindow !== e.source) return;
      if (state === 1) p.playing = true;
      else if (state === 0 || state === 2) p.playing = false;
    });
    syncAudio();
  });

  /* cambiando pagina nel riquadro il video sparisce: il sottofondo deve poter tornare */
  window.addEventListener('pagehide', function () {
    players.length = 0;
    syncAudio();
  });
})();
