import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { RoomCast, discover } from '../index.js';

const here = p => fileURLToPath(new URL(p, import.meta.url));
let server, port, home;

before(async () => {
  server = spawn('python3', [here('fake_server.py')], { stdio: ['ignore', 'pipe', 'inherit'] });
  port = await new Promise(resolve => server.stdout.once('data', d => resolve(Number(String(d).trim()))));
  home = new RoomCast(`127.0.0.1:${port}`, { password: 'segreta è' });
});
after(() => server.kill());

test('discover finds the server without a password', async () => {
  const found = await discover({ port, hosts: ['127.0.0.1'] });
  assert.equal(found.length, 1);
  assert.equal(found[0].password, true);
});

test('reads track and rooms', async () => {
  assert.equal((await home.track()).title, 'Song');
  assert.deepEqual((await home.rooms()).map(r => r.name), ['Kitchen', 'Living room']);
  assert.equal(await home.cover(), null);
});

test('volume and mute by name, keeping the other value', async () => {
  await home.setVolume('living ROOM', 25);
  await home.setMuted('Living room', true);
  const room = (await home.rooms()).find(r => r.name === 'Living room');
  assert.deepEqual([room.volume, room.muted], [25, true]);
});

test('rejects bad volumes and unknown rooms', async () => {
  for (const v of [101, -1, 2.5, NaN, '10']) await assert.rejects(home.setVolume('Kitchen', v), /integer/);
  await assert.rejects(home.setVolume('Garage', 10), /no room/);
});

test('groups are added, replaced and removed one at a time', async () => {
  await home.setGroup('Down', ['Kitchen']);
  await home.setGroup('Up', ['Living room']);
  await home.setGroup('Down', ['Kitchen', 'Living room']);
  assert.deepEqual((await home.groups()).map(g => [g.name, g.rooms.length]), [['Up', 1], ['Down', 2]]);
  await home.removeGroup('Up');
  assert.deepEqual((await home.groups()).map(g => g.name), ['Down']);
});

test('wrong password: clear error and watch stops', async () => {
  const bad = new RoomCast(`127.0.0.1:${port}`, { password: 'no' });
  await assert.rejects(bad.state(), e => e.status === 401);
  let errors = 0;
  const stop = bad.watch(() => assert.fail('no state expected'), { interval: 500, onError: () => errors++ });
  await new Promise(r => setTimeout(r, 1300));
  stop();
  assert.equal(errors, 1);
});

test('watch reports the state once while nothing changes', async () => {
  let calls = 0;
  const stop = home.watch(() => calls++, { interval: 500 });
  await new Promise(r => setTimeout(r, 1300));
  stop();
  assert.equal(calls, 1);
});

test('command line: status', async () => {
  const { stdout } = await promisify(execFile)('node', [here('../bin/roomcast.js'), 'status', '--server', `127.0.0.1:${port}`], { env: { ...process.env, ROOMCAST_PASSWORD: 'segreta è' } });
  assert.match(stdout, /Playing: Song - A/);
  assert.match(stdout, /Kitchen\s+20%/);
});
