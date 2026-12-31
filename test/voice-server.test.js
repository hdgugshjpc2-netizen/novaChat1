'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createVoiceHub, iceServersFromEnv } = require('../voice-server');

// Test harness: record every payload the hub tries to deliver, and treat
// chat 100 as a group whose members are users 1..20 (user 999 is not).
function makeHub(overrides = {}) {
  const sent = []; // { to, payload }
  const hub = createVoiceHub({
    sendToUser: (to, payload) => sent.push({ to, payload }),
    isMember: async (chatId, userId) =>
      String(chatId) === '100' && Number(userId) >= 1 && Number(userId) <= 20,
    ...overrides,
  });
  return { hub, sent };
}

const user = id => ({ id, name: 'user-' + id });

test('join returns existing peers and notifies them', async () => {
  const { hub, sent } = makeHub();

  const first = await hub.join(100, user(1));
  assert.deepEqual(first.peers, []);
  assert.equal(first.maxPeers, 8);
  assert.ok(Array.isArray(first.iceServers) && first.iceServers.length > 0);
  assert.deepEqual(sent, []); // nobody to notify yet

  const second = await hub.join(100, user(2));
  assert.deepEqual(second.peers, [{ id: 1, name: 'user-1' }]);
  assert.deepEqual(sent, [{
    to: 1,
    payload: {
      voice: { type: 'peer-joined', chatId: 100, peer: { id: 2, name: 'user-2' } },
    },
  }]);
  assert.equal(hub.isInRoom(100, 2), true);
  assert.equal(hub.peers(100).length, 2);
});

test('re-join is idempotent and does not re-notify', async () => {
  const { hub, sent } = makeHub();
  await hub.join(100, user(1));
  await hub.join(100, user(2));
  sent.length = 0;

  const again = await hub.join(100, user(2));
  assert.deepEqual(again.peers, [{ id: 1, name: 'user-1' }]);
  assert.deepEqual(sent, []);
  assert.equal(hub.peers(100).length, 2);
});

test('non-member is rejected with 403', async () => {
  const { hub, sent } = makeHub();
  await assert.rejects(
    hub.join(100, user(999)),
    err => err.status === 403,
  );
  await assert.rejects(
    hub.join(555, user(1)), // not a member of that chat either
    err => err.status === 403,
  );
  assert.equal(hub.roomCount, 0);
  assert.deepEqual(sent, []);
});

test('room is capped at maxPeers (8 by default)', async () => {
  const { hub } = makeHub();
  for (let id = 1; id <= 8; id += 1) await hub.join(100, user(id));
  await assert.rejects(
    hub.join(100, user(9)),
    err => err.status === 409,
  );
  assert.equal(hub.peers(100).length, 8);

  // A seat frees up after someone leaves.
  hub.leave(100, 8);
  const joined = await hub.join(100, user(9));
  assert.equal(joined.peers.length, 7);
});

test('signal is routed only between members of the same room', async () => {
  const { hub, sent } = makeHub();
  await hub.join(100, user(1));
  await hub.join(100, user(2));
  sent.length = 0;

  const offer = { type: 'description', description: { type: 'offer', sdp: '...' } };
  assert.equal(hub.signal(100, 1, 2, offer), true);
  assert.deepEqual(sent, [{
    to: 2,
    payload: { voice: { type: 'signal', chatId: 100, from: 1, signal: offer } },
  }]);

  // User 3 is a group member but NOT in the voice room: no signaling
  // to or from them.
  assert.throws(
    () => hub.signal(100, 1, 3, offer),
    err => err.status === 403,
  );
  assert.throws(
    () => hub.signal(100, 3, 1, offer),
    err => err.status === 403,
  );
  // Wrong room entirely.
  assert.throws(
    () => hub.signal(200, 1, 2, offer),
    err => err.status === 403,
  );
  assert.equal(sent.length, 1); // nothing extra was delivered
});

test('malformed signals are rejected', async () => {
  const { hub } = makeHub();
  await hub.join(100, user(1));
  await hub.join(100, user(2));
  assert.throws(() => hub.signal(100, 1, 2, null), err => err.status === 400);
  assert.throws(
    () => hub.signal(100, 1, 2, { type: 'chat-message', text: 'hi' }),
    err => err.status === 400,
  );
  assert.throws(
    () => hub.signal(100, 1, 2, {
      type: 'candidate',
      candidate: { candidate: 'x'.repeat(70 * 1024) },
    }),
    err => err.status === 413,
  );
});

test('leave notifies the room and cleans up empty rooms', async () => {
  const { hub, sent } = makeHub();
  await hub.join(100, user(1));
  await hub.join(100, user(2));
  sent.length = 0;

  assert.equal(hub.leave(100, 2), true);
  assert.deepEqual(sent, [{
    to: 1,
    payload: { voice: { type: 'peer-left', chatId: 100, peerId: 2 } },
  }]);
  assert.equal(hub.leave(100, 2), false); // already gone
  assert.equal(hub.peers(100).length, 1);

  assert.equal(hub.leave(100, 1), true);
  assert.equal(hub.roomCount, 0);
});

test('disconnect removes the user from every room and notifies peers', async () => {
  const sent = [];
  const hub = createVoiceHub({
    sendToUser: (to, payload) => sent.push({ to, payload }),
    isMember: async () => true,
  });
  await hub.join('a', user(1));
  await hub.join('a', user(2));
  await hub.join('b', user(1));
  await hub.join('b', user(3));
  sent.length = 0;

  assert.equal(hub.disconnect(1), 2);
  assert.equal(hub.isInRoom('a', 1), false);
  assert.equal(hub.isInRoom('b', 1), false);
  const leftNotices = sent.filter(s => s.payload.voice.type === 'peer-left');
  assert.deepEqual(leftNotices.map(s => s.to).sort(), [2, 3]);
  assert.equal(hub.disconnect(1), 0); // second call is a no-op
});

test('a broken sendToUser does not break join for everyone else', async () => {
  const hub = createVoiceHub({
    sendToUser: () => { throw new Error('dead socket'); },
    isMember: async () => true,
  });
  await hub.join(100, user(1));
  const result = await hub.join(100, user(2)); // must not throw
  assert.equal(result.peers.length, 1);
});

test('iceServersFromEnv includes TURN only when configured', () => {
  const noTurn = iceServersFromEnv({});
  assert.equal(noTurn.length, 1);
  assert.ok(JSON.stringify(noTurn).includes('stun:'));

  const withTurn = iceServersFromEnv({
    TURN_URL: 'turn:turn.example.com:3478, turns:turn.example.com:5349',
    TURN_USERNAME: 'nova',
    TURN_CREDENTIAL: 'secret',
  });
  assert.equal(withTurn.length, 2);
  assert.deepEqual(withTurn[1].urls, [
    'turn:turn.example.com:3478',
    'turns:turn.example.com:5349',
  ]);
  assert.equal(withTurn[1].username, 'nova');
  assert.equal(withTurn[1].credential, 'secret');
});

test('createVoiceHub requires both adapter hooks', () => {
  assert.throws(() => createVoiceHub({}), TypeError);
  assert.throws(() => createVoiceHub({ sendToUser: () => {} }), TypeError);
  assert.throws(() => createVoiceHub({ isMember: async () => true }), TypeError);
});
