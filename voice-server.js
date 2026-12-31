'use strict';

/**
 * Nova Chat — group voice chat signaling hub (server side).
 *
 * Framework-agnostic, zero dependencies. This module does NOT know anything
 * about Nova Chat's HTTP server, sessions, SSE client registry or database.
 * The host app injects two adapter hooks:
 *
 *   sendToUser(userId, payload)
 *     Deliver one JSON payload to that user's live connection(s).
 *     For Nova Chat this means writing to the user's SSE response(s)
 *     in the exact same format as every other /api/events message.
 *     Payloads produced here are always shaped { voice: { type, ... } }.
 *
 *   isMember(chatId, userId) -> boolean | Promise<boolean>
 *     Return true only if the user is allowed to be in that chat
 *     (for group voice chat: a member of the group). Called on join.
 *
 * HTTP endpoints the host app should expose (all authenticated, JSON body):
 *
 *   POST /api/voice/join    { chatId }
 *     -> 200 { peers: [{id, name}], iceServers, maxPeers }
 *     -> 403 if isMember() is false, 409 if the room is full.
 *     Existing peers receive SSE { voice: { type: 'peer-joined', chatId, peer } }.
 *
 *   POST /api/voice/leave   { chatId }
 *     -> 200 { ok: true }
 *     Remaining peers receive SSE { voice: { type: 'peer-left', chatId, peerId } }.
 *
 *   POST /api/voice/signal  { chatId, to, signal }
 *     signal = { type: 'description', description }   (WebRTC offer/answer)
 *            | { type: 'candidate', candidate }       (ICE candidate)
 *     -> 200 { ok: true }; routed only if BOTH users are in the room.
 *     Target receives SSE { voice: { type: 'signal', chatId, from, signal } }.
 *
 * Also call hub.disconnect(userId) when a user's last SSE connection closes,
 * so crashed/closed tabs do not leave ghost participants in a room.
 */

const DEFAULT_MAX_PEERS = 8;
const MAX_SIGNAL_BYTES = 64 * 1024;

const DEFAULT_ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

/**
 * Build an iceServers array from environment variables.
 * TURN is strongly recommended: without it, voice chat often fails on
 * mobile data / strict NATs even though it works on home Wi-Fi.
 *
 *   TURN_URL=turn:turn.example.com:3478        (comma-separated for several)
 *   TURN_USERNAME=...
 *   TURN_CREDENTIAL=...
 *   STUN_URL=stun:stun.example.com:3478        (optional override)
 */
function iceServersFromEnv(env = process.env) {
  const servers = [];
  const stun = (env.STUN_URL || '').split(',').map(s => s.trim()).filter(Boolean);
  servers.push({ urls: stun.length ? stun : DEFAULT_ICE_SERVERS.map(s => s.urls) });

  const turn = (env.TURN_URL || '').split(',').map(s => s.trim()).filter(Boolean);
  if (turn.length) {
    servers.push({
      urls: turn,
      username: env.TURN_USERNAME || undefined,
      credential: env.TURN_CREDENTIAL || undefined,
    });
  }
  return servers;
}

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

const key = id => String(id);

function createVoiceHub(options = {}) {
  const {
    sendToUser,
    isMember,
    maxPeers = DEFAULT_MAX_PEERS,
    iceServers = DEFAULT_ICE_SERVERS,
  } = options;

  if (typeof sendToUser !== 'function') {
    throw new TypeError('createVoiceHub: sendToUser(userId, payload) hook is required');
  }
  if (typeof isMember !== 'function') {
    throw new TypeError('createVoiceHub: isMember(chatId, userId) hook is required');
  }
  if (!Number.isInteger(maxPeers) || maxPeers < 2) {
    throw new TypeError('createVoiceHub: maxPeers must be an integer >= 2');
  }

  // rooms: Map<chatKey, Map<userKey, { id, name, joinedAt }>>
  const rooms = new Map();

  function roomPeers(room, exceptUserKey) {
    return [...room.entries()]
      .filter(([userKey]) => userKey !== exceptUserKey)
      .map(([, peer]) => ({ id: peer.id, name: peer.name }));
  }

  function notify(room, exceptUserKey, payload) {
    for (const [userKey, peer] of room) {
      if (userKey === exceptUserKey) continue;
      try {
        sendToUser(peer.id, payload);
      } catch {
        // A dead SSE socket must never break signaling for everyone else.
        // The host app is expected to call disconnect() when it notices.
      }
    }
  }

  /**
   * Add a user to a chat's voice room.
   * user: { id, name } (a bare id is also accepted).
   * Resolves to { peers, iceServers, maxPeers } where peers are the OTHER
   * participants already in the room. Re-joining is idempotent (e.g. after
   * a page refresh) and does not re-notify the room.
   */
  async function join(chatId, user) {
    if (chatId === undefined || chatId === null || chatId === '') {
      throw httpError(400, 'chatId is required');
    }
    const peer = (user && typeof user === 'object')
      ? { id: user.id, name: user.name || '' }
      : { id: user, name: '' };
    if (peer.id === undefined || peer.id === null || peer.id === '') {
      throw httpError(400, 'user id is required');
    }

    if (!(await isMember(chatId, peer.id))) {
      throw httpError(403, 'not a member of this chat');
    }

    const chatKey = key(chatId);
    const userKey = key(peer.id);
    let room = rooms.get(chatKey);
    if (!room) {
      room = new Map();
      rooms.set(chatKey, room);
    }

    const alreadyIn = room.has(userKey);
    if (!alreadyIn && room.size >= maxPeers) {
      if (room.size === 0) rooms.delete(chatKey);
      throw httpError(409, 'voice chat is full');
    }

    room.set(userKey, { id: peer.id, name: peer.name, joinedAt: Date.now() });

    if (!alreadyIn) {
      notify(room, userKey, {
        voice: {
          type: 'peer-joined',
          chatId,
          peer: { id: peer.id, name: peer.name },
        },
      });
    }

    return { peers: roomPeers(room, userKey), iceServers, maxPeers };
  }

  /** Remove a user from one room. Returns true if they were in it. */
  function leave(chatId, userId) {
    const chatKey = key(chatId);
    const userKey = key(userId);
    const room = rooms.get(chatKey);
    if (!room || !room.has(userKey)) return false;

    room.delete(userKey);
    notify(room, userKey, {
      voice: { type: 'peer-left', chatId, peerId: userId },
    });
    if (room.size === 0) rooms.delete(chatKey);
    return true;
  }

  /** Remove a user from every room (logout / last SSE connection closed). */
  function disconnect(userId) {
    const userKey = key(userId);
    let removed = 0;
    for (const [chatKey, room] of rooms) {
      const peer = room.get(userKey);
      if (!peer) continue;
      room.delete(userKey);
      removed += 1;
      // chatId is reported back in its stored form; peers only compare it
      // loosely (String) on the client, so the map key is safe to send.
      notify(room, userKey, {
        voice: { type: 'peer-left', chatId: chatKey, peerId: peer.id },
      });
      if (room.size === 0) rooms.delete(chatKey);
    }
    return removed;
  }

  /**
   * Route one WebRTC signal between two users of the same room.
   * Returns true if delivered. Throws 403 if either side is not in the
   * room (this is what stops signaling to arbitrary users), 400 for a
   * malformed/oversized signal.
   */
  function signal(chatId, fromUserId, toUserId, payload) {
    if (!payload || typeof payload !== 'object'
        || (payload.type !== 'description' && payload.type !== 'candidate')) {
      throw httpError(400, 'invalid signal');
    }
    let size = 0;
    try {
      size = JSON.stringify(payload).length;
    } catch {
      throw httpError(400, 'invalid signal');
    }
    if (size > MAX_SIGNAL_BYTES) throw httpError(413, 'signal too large');

    const room = rooms.get(key(chatId));
    const from = room && room.get(key(fromUserId));
    const to = room && room.get(key(toUserId));
    if (!from || !to) {
      throw httpError(403, 'both users must be in the voice chat');
    }

    sendToUser(to.id, {
      voice: { type: 'signal', chatId, from: from.id, signal: payload },
    });
    return true;
  }

  function peers(chatId) {
    const room = rooms.get(key(chatId));
    return room ? roomPeers(room, null) : [];
  }

  function isInRoom(chatId, userId) {
    const room = rooms.get(key(chatId));
    return Boolean(room && room.has(key(userId)));
  }

  return {
    join,
    leave,
    disconnect,
    signal,
    peers,
    isInRoom,
    get maxPeers() { return maxPeers; },
    get roomCount() { return rooms.size; },
  };
}

module.exports = { createVoiceHub, iceServersFromEnv, DEFAULT_MAX_PEERS };
