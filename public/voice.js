'use strict';

/**
 * Nova Chat — group voice chat (client).
 *
 * Vanilla JS, no dependencies. WebRTC mesh: every participant connects
 * directly to every other participant, which is fine up to the server-side
 * cap of 8 people and needs no media server.
 *
 * Load AFTER nothing in particular, but call NovaVoice.init(...) once the
 * app knows who is logged in (e.g. at the end of boot() in app.js):
 *
 *   NovaVoice.init({
 *     api,                          // app.js api(url, data) helper
 *     getMe: () => me,              // current user object (has .id, .name)
 *     getCurrentChat: () => current,// current chat id (or chat object)
 *     toast,                        // app.js toast(message) helper
 *   });
 *
 * Then, in app.js:
 *   - events.onmessage:  if (d.voice) { NovaVoice.handleEvent(d); return; }
 *   - chat header (drawMain), for group chats only:
 *       header.append(NovaVoice.createButton(chat));
 *     (or your own button calling NovaVoice.toggle(chat.id))
 *   - when the open chat changes: NovaVoice.handleChatSwitch(chatId);
 *   - in signedOut(): NovaVoice.leave();
 *
 * Server endpoints used: POST /api/voice/join | /leave | /signal
 * (see voice-server.js). Signaling arrives over the existing SSE stream
 * as { voice: { type: 'peer-joined' | 'peer-left' | 'signal', ... } }.
 */
(function (global) {
  const TEXT = {
    title: 'گفت‌وگوی صوتی',
    you: 'شما',
    people: n => n + ' نفر',
    mute: 'قطع میکروفون',
    unmute: 'وصل میکروفون',
    leave: 'خروج',
    joinBtn: '🎙 گفت‌وگوی صوتی',
    leaveBtn: '🎙 خروج از ویس‌چت',
    joined: 'به گفت‌وگوی صوتی وصل شدی 🎙',
    left: 'از گفت‌وگوی صوتی خارج شدی',
    micDenied: 'دسترسی به میکروفون داده نشد؛ از تنظیمات مرورگر اجازه بده 🎤',
    unsupported: 'مرورگرت گفت‌وگوی صوتی را پشتیبانی نمی‌کند',
    full: 'گفت‌وگوی صوتی پر است (حداکثر ۸ نفر)',
    failed: 'اتصال به گفت‌وگوی صوتی نشد، دوباره تلاش کن',
  };

  let config = null;          // { api, getMe, getCurrentChat, toast }
  let activeChatId = null;    // chatId of the room we are in, or null
  let localStream = null;     // microphone MediaStream
  let muted = false;
  let joining = false;        // guards double-taps while join is in flight
  // peers: Map<userKey, { id, name, pc, audio, polite, makingOffer, ignoreOffer }>
  const peers = new Map();
  let overlay = null;         // participant bar DOM element
  let overlayList = null;
  let overlayCount = null;
  let muteBtn = null;

  const key = id => String(id);
  const me = () => (config && config.getMe ? config.getMe() : null);
  const toast = msg => {
    if (config && typeof config.toast === 'function') config.toast(msg);
    else if (typeof console !== 'undefined') console.warn('[NovaVoice]', msg);
  };

  function init(options) {
    config = options || {};
    if (typeof config.api !== 'function') {
      throw new Error('NovaVoice.init: { api } is required');
    }
    // Best-effort goodbye when the tab closes, so we do not linger as a
    // ghost participant. sendBeacon survives page unload; the server also
    // cleans up on SSE disconnect, this just makes it instant.
    if (typeof window !== 'undefined' && !init._beaconBound) {
      init._beaconBound = true;
      window.addEventListener('beforeunload', () => {
        if (activeChatId === null || !navigator.sendBeacon) return;
        const body = new Blob(
          [JSON.stringify({ chatId: activeChatId })],
          { type: 'application/json' },
        );
        navigator.sendBeacon('/api/voice/leave', body);
      });
    }
  }

  function isActive(chatId) {
    return activeChatId !== null
      && (chatId === undefined || key(chatId) === key(activeChatId));
  }

  /** Header button for a group chat; label follows join/leave state. */
  function createButton(chat) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'voice-join-btn';
    const render = () => {
      btn.textContent = isActive(chat.id) ? TEXT.leaveBtn : TEXT.joinBtn;
    };
    render();
    btn.addEventListener('click', () => { toggle(chat.id).then(render, render); });
    btn._novaVoiceRender = render;
    return btn;
  }

  function refreshButtons() {
    if (typeof document === 'undefined') return;
    document.querySelectorAll('.voice-join-btn').forEach(b => {
      if (b._novaVoiceRender) b._novaVoiceRender();
    });
  }

  async function toggle(chatId) {
    if (isActive(chatId)) return leave();
    return join(chatId);
  }

  async function join(chatId) {
    if (!config) throw new Error('NovaVoice.init() was not called');
    if (joining) return;
    if (typeof RTCPeerConnection === 'undefined'
        || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      toast(TEXT.unsupported);
      return;
    }
    joining = true;
    try {
      if (activeChatId !== null) await leave(); // one room at a time

      try {
        localStream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
          video: false,
        });
      } catch {
        toast(TEXT.micDenied);
        return;
      }
      muted = false;

      let result;
      try {
        result = await config.api('/voice/join', { chatId });
      } catch (err) {
        stopLocalStream();
        toast(err && err.status === 409 ? TEXT.full : (err && err.message) || TEXT.failed);
        return;
      }

      activeChatId = chatId;
      join._iceServers = result.iceServers || undefined;
      showOverlay();
      // Connect to everyone who was already in the room. People who join
      // after us arrive via 'peer-joined' SSE events instead.
      for (const peer of result.peers || []) ensurePeer(peer);
      updateOverlay();
      refreshButtons();
      toast(TEXT.joined);
    } finally {
      joining = false;
    }
  }

  async function leave() {
    if (activeChatId === null) {
      stopLocalStream();
      return;
    }
    const chatId = activeChatId;
    activeChatId = null; // first, so late events are ignored
    for (const peer of peers.values()) closePeer(peer);
    peers.clear();
    stopLocalStream();
    hideOverlay();
    refreshButtons();
    try {
      await config.api('/voice/leave', { chatId });
    } catch {
      // Already logged out / offline: the server cleans up on disconnect.
    }
    toast(TEXT.left);
  }

  /** Call when the open conversation changes; leaving the group ends voice. */
  function handleChatSwitch(chatId) {
    if (activeChatId !== null && key(chatId) !== key(activeChatId)) {
      leave().catch(() => {});
    }
  }

  function setMuted(value) {
    muted = Boolean(value);
    if (localStream) {
      localStream.getAudioTracks().forEach(t => { t.enabled = !muted; });
    }
    if (muteBtn) muteBtn.textContent = muted ? TEXT.unmute : TEXT.mute;
    updateOverlay();
  }

  function stopLocalStream() {
    if (localStream) {
      localStream.getTracks().forEach(t => t.stop());
      localStream = null;
    }
  }

  // --- WebRTC peer management (perfect negotiation) -----------------------
  // Both sides may try to offer at the same time when two people join
  // together. The "polite" side (deterministically chosen by user id)
  // rolls its own offer back and answers instead, so joins never deadlock.

  function ensurePeer(peerInfo) {
    const userKey = key(peerInfo.id);
    const existing = peers.get(userKey);
    if (existing) {
      if (peerInfo.name) existing.name = peerInfo.name;
      return existing;
    }
    const myId = me() && me().id;
    const pc = new RTCPeerConnection(
      join._iceServers ? { iceServers: join._iceServers } : undefined,
    );
    const peer = {
      id: peerInfo.id,
      name: peerInfo.name || '',
      pc,
      audio: null,
      polite: key(myId) > userKey,
      makingOffer: false,
      ignoreOffer: false,
    };
    peers.set(userKey, peer);

    if (localStream) {
      localStream.getTracks().forEach(track => pc.addTrack(track, localStream));
    }

    pc.onnegotiationneeded = async () => {
      try {
        peer.makingOffer = true;
        await pc.setLocalDescription();
        sendSignal(peer.id, { type: 'description', description: pc.localDescription });
      } catch (err) {
        console.warn('[NovaVoice] negotiation failed', err);
      } finally {
        peer.makingOffer = false;
      }
    };

    pc.onicecandidate = event => {
      if (event.candidate) {
        sendSignal(peer.id, { type: 'candidate', candidate: event.candidate });
      }
    };

    pc.ontrack = event => {
      if (!peer.audio) {
        peer.audio = document.createElement('audio');
        peer.audio.autoplay = true;
        peer.audio.playsInline = true;
        peer.audio.style.display = 'none';
        document.body.append(peer.audio);
      }
      peer.audio.srcObject = event.streams[0];
      peer.audio.play().catch(() => {
        // Autoplay policies: joining was a user gesture, so this is rare;
        // the next tap anywhere lets playback start.
      });
    };

    pc.oniceconnectionstatechange = () => {
      if ((pc.iceConnectionState === 'failed' || pc.iceConnectionState === 'disconnected')
          && typeof pc.restartIce === 'function' && isActive()) {
        pc.restartIce();
      }
    };

    updateOverlay();
    return peer;
  }

  function closePeer(peer) {
    try { peer.pc.close(); } catch { /* already closed */ }
    if (peer.audio) {
      peer.audio.srcObject = null;
      peer.audio.remove();
      peer.audio = null;
    }
  }

  function removePeer(userId) {
    const peer = peers.get(key(userId));
    if (!peer) return;
    closePeer(peer);
    peers.delete(key(userId));
    updateOverlay();
  }

  function sendSignal(to, signal) {
    if (activeChatId === null) return;
    config.api('/voice/signal', { chatId: activeChatId, to, signal })
      .catch(err => console.warn('[NovaVoice] signal failed', err));
  }

  async function handleSignal(from, signal) {
    const peer = ensurePeer({ id: from });
    const pc = peer.pc;
    try {
      if (signal.type === 'description') {
        const description = signal.description;
        const offerCollision = description.type === 'offer'
          && (peer.makingOffer || pc.signalingState !== 'stable');
        peer.ignoreOffer = !peer.polite && offerCollision;
        if (peer.ignoreOffer) return;
        if (offerCollision) {
          // Polite side: roll back our pending offer, then answer theirs.
          await pc.setLocalDescription({ type: 'rollback' });
        }
        await pc.setRemoteDescription(description);
        if (description.type === 'offer') {
          await pc.setLocalDescription();
          sendSignal(peer.id, { type: 'description', description: pc.localDescription });
        }
      } else if (signal.type === 'candidate' && signal.candidate) {
        try {
          await pc.addIceCandidate(signal.candidate);
        } catch (err) {
          if (!peer.ignoreOffer) console.warn('[NovaVoice] ICE failed', err);
        }
      }
    } catch (err) {
      console.warn('[NovaVoice] signal handling failed', err);
    }
  }

  /** Route one SSE payload from app.js events.onmessage. */
  function handleEvent(data) {
    const voice = data && data.voice;
    if (!voice || activeChatId === null) return;
    if (key(voice.chatId) !== key(activeChatId)) return;
    if (voice.type === 'peer-joined' && voice.peer) {
      ensurePeer(voice.peer);
      updateOverlay();
    } else if (voice.type === 'peer-left') {
      removePeer(voice.peerId);
    } else if (voice.type === 'signal' && voice.signal) {
      handleSignal(voice.from, voice.signal);
    }
  }

  // --- Participant overlay (Persian, RTL) ---------------------------------

  function showOverlay() {
    if (overlay || typeof document === 'undefined') return;
    overlay = document.createElement('div');
    overlay.className = 'voice-bar';
    overlay.dir = 'rtl';
    overlay.style.cssText = [
      'position:fixed', 'left:12px', 'right:12px', 'bottom:12px', 'z-index:9999',
      'display:flex', 'align-items:center', 'gap:10px', 'flex-wrap:wrap',
      'padding:10px 14px', 'border-radius:16px',
      'background:rgba(20,16,40,.92)', 'color:#fff',
      'box-shadow:0 8px 30px rgba(0,0,0,.45)',
      'font:inherit',
    ].join(';');

    const title = document.createElement('strong');
    title.textContent = '🎙 ' + TEXT.title;
    overlayCount = document.createElement('span');
    overlayList = document.createElement('span');
    overlayList.style.cssText = 'opacity:.85;flex:1;min-width:120px';

    muteBtn = document.createElement('button');
    muteBtn.type = 'button';
    muteBtn.textContent = TEXT.mute;
    muteBtn.addEventListener('click', () => setMuted(!muted));

    const leaveBtn = document.createElement('button');
    leaveBtn.type = 'button';
    leaveBtn.textContent = TEXT.leave;
    leaveBtn.addEventListener('click', () => { leave().catch(() => {}); });

    overlay.append(title, overlayCount, overlayList, muteBtn, leaveBtn);
    document.body.append(overlay);
  }

  function hideOverlay() {
    if (overlay) overlay.remove();
    overlay = overlayList = overlayCount = muteBtn = null;
  }

  function updateOverlay() {
    if (!overlay) return;
    const myName = (me() && me().name) || TEXT.you;
    const names = [myName + ' (' + TEXT.you + (muted ? ' 🔇' : '') + ')'];
    for (const peer of peers.values()) names.push(peer.name || ('#' + peer.id));
    overlayCount.textContent = TEXT.people(names.length);
    overlayList.textContent = names.join('، ');
  }

  global.NovaVoice = {
    init,
    toggle,
    join,
    leave,
    handleEvent,
    handleChatSwitch,
    createButton,
    isActive,
    setMuted,
    get muted() { return muted; },
    get participantCount() {
      return activeChatId === null ? 0 : peers.size + 1;
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
