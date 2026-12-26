// Client for the RoomCast server HTTP API. No dependencies, Node 18+.
import { networkInterfaces } from 'node:os';

export const PORT = 8780;

export class RoomCastError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.name = 'RoomCastError';
    this.status = status;
  }
}

const PRIVATE = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/;

/** Every address of the local /24 networks (private IPv4 only). */
function localHosts() {
  const hosts = new Set(['127.0.0.1']);
  for (const list of Object.values(networkInterfaces())) {
    for (const net of list || []) {
      if (net.internal || net.family !== 'IPv4' || !PRIVATE.test(net.address)) continue;
      const base = net.address.slice(0, net.address.lastIndexOf('.') + 1);
      for (let i = 1; i < 255; i++) hosts.add(base + i);
    }
  }
  return [...hosts];
}

async function hello(url, timeout) {
  try {
    const res = await fetch(`${url}/api/hello`, { signal: AbortSignal.timeout(timeout), redirect: 'error' });
    const body = await res.json();
    if (!res.ok || typeof body.roomcast !== 'string') return null;
    return { url, host: String(body.host ?? ''), version: body.roomcast, password: Boolean(body.password) };
  } catch {
    return null;
  }
}

/** Looks for RoomCast servers on the local network. No password is ever sent while searching. */
export async function discover({ port = PORT, timeout = 600, hosts = localHosts() } = {}) {
  const found = [];
  let next = 0;
  const worker = async () => {
    while (next < hosts.length) {
      const server = await hello(`http://${hosts[next++]}:${port}`, timeout);
      if (server) found.push(server);
    }
  };
  await Promise.all(Array.from({ length: 64 }, worker));
  // the same server may answer on 127.0.0.1 and on its network address: keep the network one
  const local = found.filter(s => s.url.includes('//127.'));
  return found.filter(s => !local.includes(s) || !found.some(o => !local.includes(o) && o.host === s.host));
}

const normalize = address => {
  const url = new URL(/^https?:\/\//i.test(address) ? address : `http://${address}`);
  if (!url.port && url.protocol === 'http:') url.port = String(PORT);
  return url.origin;
};

export class RoomCast {
  #password;

  /** @param address "192.168.1.10", "casa.local:8780" or a full URL */
  constructor(address, { password, timeout = 5000 } = {}) {
    this.url = normalize(address);
    this.timeout = timeout;
    this.#password = password;
  }

  async #request(path, body) {
    const headers = {};
    if (this.#password) headers['X-RoomCast-Password'] = Buffer.from(this.#password, 'utf8').toString('base64');
    if (body) headers['Content-Type'] = 'application/json';
    let res;
    try {
      res = await fetch(this.url + path, {
        method: body ? 'POST' : 'GET', headers, body: body && JSON.stringify(body),
        redirect: 'error', signal: AbortSignal.timeout(this.timeout),
      });
    } catch (cause) {
      throw new RoomCastError(`cannot reach ${this.url} (${cause.cause?.code || cause.name})`);
    }
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new RoomCastError(res.status === 401 ? 'wrong or missing password' : data.error || `HTTP ${res.status}`, res.status);
    }
    return res;
  }

  async #json(path, body) { return (await this.#request(path, body)).json(); }
  #action(action, fields) { return this.#json('/api/action', { action, ...fields }); }

  hello() { return this.#json('/api/hello'); }
  state() { return this.#json('/api/state'); }

  /** Connected rooms; pass { all: true } to include the offline ones. */
  async rooms({ all = false } = {}) {
    const { clients } = await this.state();
    return all ? clients : clients.filter(c => c.connected);
  }

  /** What is playing, or null. */
  async track() { return (await this.state()).track; }

  /** Cover art of the current track: { data: Uint8Array, type } or null. */
  async cover() {
    try {
      const res = await this.#request('/api/cover');
      return { data: new Uint8Array(await res.arrayBuffer()), type: res.headers.get('content-type') };
    } catch (e) {
      if (e.status === 404) return null;
      throw e;
    }
  }

  /** Accepts a room id or its name (not case sensitive). */
  async #roomId(room) {
    const rooms = await this.rooms({ all: true });
    const byId = rooms.find(r => r.id === room);
    if (byId) return byId.id;
    const byName = rooms.filter(r => r.name.toLowerCase() === String(room).toLowerCase());
    const online = byName.filter(r => r.connected);
    const match = online.length ? online : byName;
    if (match.length === 1) return match[0].id;
    throw new RoomCastError(match.length ? `more than one room is called "${room}": use its id` : `no room called "${room}"`);
  }

  /** Volume 0-100. Set it only to a value the user chose. */
  async setVolume(room, volume) {
    if (!Number.isInteger(volume) || volume < 0 || volume > 100) throw new RoomCastError('volume must be an integer from 0 to 100');
    await this.#action('volume', { id: await this.#roomId(room), value: volume });
  }

  async setMuted(room, muted) { await this.#action('mute', { id: await this.#roomId(room), value: Boolean(muted) }); }

  /** Delay correction in milliseconds, -1000 to 1000. */
  async setLatency(room, ms) { await this.#action('latency', { id: await this.#roomId(room), value: ms }); }

  async renameRoom(room, name) { await this.#action('rename', { id: await this.#roomId(room), value: name }); }

  async groups() { return (await this.state()).groups; }

  /** Creates or replaces one group; the other groups are kept. */
  async setGroup(name, rooms) {
    const ids = await Promise.all(rooms.map(r => this.#roomId(r)));
    const groups = (await this.groups()).filter(g => g.name !== name);
    if (groups.length >= 12) throw new RoomCastError('a server keeps at most 12 groups');
    await this.#action('groups', { value: [...groups, { name, rooms: ids }] });
  }

  async removeGroup(name) {
    const groups = await this.groups();
    if (!groups.some(g => g.name === name)) throw new RoomCastError(`no group called "${name}"`);
    await this.#action('groups', { value: groups.filter(g => g.name !== name) });
  }

  /**
   * Calls onState every time the state changes (the server has no push, so it is polled).
   * Returns a function that stops watching. A wrong password stops it, to avoid being locked out.
   */
  watch(onState, { interval = 2000, onError = () => {} } = {}) {
    let timer, last, stopped = false;
    const tick = async () => {
      try {
        const state = await this.state();
        const key = JSON.stringify({ ...state, uptime: 0, track: state.track && { ...state.track, position: 0 } });
        if (!stopped && key !== last) { last = key; onState(state); }
      } catch (e) {
        if (e.status === 401) stopped = true;
        onError(e);
      }
      if (!stopped) timer = setTimeout(tick, Math.max(500, interval));
    };
    tick();
    return () => { stopped = true; clearTimeout(timer); };
  }
}
