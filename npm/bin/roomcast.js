#!/usr/bin/env node
import { RoomCast, RoomCastError, discover } from '../index.js';

const HELP = `roomcast - control a RoomCast server

  roomcast find                      look for servers on this network
  roomcast status                    what is playing and the rooms
  roomcast volume <room> <0-100>
  roomcast mute <room>
  roomcast unmute <room>
  roomcast groups
  roomcast group <name> <room>...    create or replace a group
  roomcast ungroup <name>

  --server <address>   or ROOMCAST_SERVER; searched on the network if missing
  ROOMCAST_PASSWORD    the server password (never pass it as an argument)`;

// room names come from other devices: no terminal control characters
const clean = v => String(v ?? '').replace(/[\u0000-\u001f\u007f-\u009f]/g, '');

async function connect(address) {
  const password = process.env.ROOMCAST_PASSWORD;
  if (address) return new RoomCast(address, { password });
  const found = await discover();
  if (found.length === 1) {
    // the password goes only to an address the user chose
    if (found[0].password) throw new RoomCastError(`found ${found[0].url}: run again with --server ${found[0].url}`);
    return new RoomCast(found[0].url);
  }
  throw new RoomCastError(found.length ? `several servers, choose one with --server:\n${found.map(s => '  ' + s.url).join('\n')}` : 'no server found, use --server');
}

async function main(args) {
  let address = process.env.ROOMCAST_SERVER;
  const at = args.indexOf('--server');
  if (at >= 0) address = args.splice(at, 2)[1];
  const [command, ...rest] = args;

  if (!command || command === 'help' || command === '--help' || command === '-h') return console.log(HELP);
  if (command === 'find') {
    const found = await discover();
    for (const s of found) console.log(`${s.url}  ${clean(s.host)}  v${clean(s.version)}${s.password ? '  (password)' : ''}`);
    if (!found.length) { console.log('no server found'); process.exitCode = 1; }
    return;
  }

  const need = { status: 0, volume: 2, mute: 1, unmute: 1, groups: 0, group: 2, ungroup: 1 }[command];
  if (need === undefined || rest.length < need) { console.error(HELP); process.exitCode = 2; return; }
  const server = await connect(address);

  if (command === 'status') {
    const s = await server.state();
    const t = s.track;
    console.log(`${clean(s.host)} (RoomCast ${clean(s.roomcast)})`);
    console.log(t ? `Playing: ${clean(t.title)} - ${clean(t.artist)}` : 'Nothing playing');
    for (const r of s.clients.filter(c => c.connected)) console.log(`  ${clean(r.name).padEnd(24)} ${String(r.volume).padStart(3)}%${r.muted ? '  muted' : ''}`);
  } else if (command === 'volume') {
    await server.setVolume(rest[0], /^\d+$/.test(rest[1]) ? Number(rest[1]) : NaN);
  } else if (command === 'mute' || command === 'unmute') {
    await server.setMuted(rest[0], command === 'mute');
  } else if (command === 'groups') {
    const state = await server.state();
    const name = id => clean(state.clients.find(c => c.id === id)?.name ?? id);
    for (const g of state.groups) console.log(`${clean(g.name)}: ${g.rooms.map(name).join(', ')}`);
  } else if (command === 'group') {
    await server.setGroup(rest[0], rest.slice(1));
  } else {
    await server.removeGroup(rest[0]);
  }
}

main(process.argv.slice(2)).catch(e => {
  console.error(e instanceof RoomCastError ? e.message : e);
  process.exitCode = 1;
});
