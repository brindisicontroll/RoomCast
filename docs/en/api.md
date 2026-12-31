# API

The RoomCast server's HTTP API, the same one the app and web page use. It is meant for your **home network**: it is unencrypted, do not expose it to the internet.

Base: `http://<server>:8780`

## Finding the server

No address needed: try port 8780 on the local network addresses (`x.y.z.1`–`x.y.z.254`, many at once, with a timeout of about 600 ms) and call `/api/hello`. It is a RoomCast server if the answer contains `roomcast`.

```json
{"roomcast": "0.3.3", "host": "home", "password": true}
```

Always let the user type the address too.

## Authentication

If `password` is `true`, every request (except `/api/hello` and the page) carries the `X-RoomCast-Password` header: the UTF-8 password, base64 encoded. After 8 wrong attempts the address is blocked for 30 seconds: on 401 do not retry in a loop, ask for the password again.

**The password grants full control** (including shutdown and updates): store it securely.

## Endpoints

| Method | Path | Response |
|---|---|---|
| GET | `/api/hello` | version, name, whether a password is needed |
| GET | `/api/state` | status, rooms, track, zones, buffer |
| GET | `/api/cover` | cover art (404 if none) |
| GET | `/api/update` | available update (`?check=1` checks now) |
| POST | `/api/action` | runs a command |

Poll the state about every 2 seconds: there are no push notifications.

## `GET /api/state`

```json
{
  "roomcast": "0.3.3",
  "host": "home",
  "airplayName": "RoomCast",
  "snapcast": "0.31.0",
  "running": true,
  "uptime": 8940,
  "buffer": 500,
  "groups": [{"name": "Living area", "rooms": ["aa:bb:cc:00:00:01"]}],
  "clients": [
    {"id": "aa:bb:cc:00:00:01", "name": "Living room", "host": "raspberrypi", "os": "Raspbian", "connected": true, "volume": 55, "muted": false, "latency": 0}
  ],
  "track": {"title": "August Evenings", "artist": "Luna Parco", "album": "Seafront", "cover": "48213-10293847", "position": 42.5, "duration": 214.0}
}
```

- `clients`: the rooms; `volume` 0–100, `latency` in milliseconds. Show those with `connected: true`.
- `track`: `null` when nothing is playing. `position` and `duration` are in seconds and are 0 if the sender provides no progress.
- `cover`: changes when the artwork changes: fetch `/api/cover` only then.
- `uptime`: seconds, 0 while the audio server is stopped.

### Audio server stopped

`/api/state` still answers 200: check `running` and `error` before showing rooms.

```json
{"running": false, "error": "server audio fermo", "snapcast": "", "uptime": 0, "clients": [], "track": null}
```

`error` is present only when something is wrong (`server audio fermo` = stopped, `server audio non risponde` = not answering). To start it: `{"action": "service", "value": "start"}`. Up to 0.3.6 there is no `error` and `snapcast` is `null`: handle that case too.

## `POST /api/action`

Header `Content-Type: application/json`. Answer `{"ok": true}`.

| `action` | Fields |
|---|---|
| `volume` | `id`, `value` 0-100 |
| `mute` | `id`, `value` true/false |
| `latency` | `id`, `value` -1000…1000 |
| `rename` | `id`, `value` |
| `device` | `id`, `value` (system name) |
| `service` | `value` `start`, `stop`, `restart` |
| `buffer` | `value` 100-5000 |
| `airplayName` | `value` |
| `serverName` | `value` (empty = computer name) |
| `groups` | `value` list of `{name, rooms[]}` |
| `telemetry` | `value` true/false (anonymous count; the state has a `telemetry` field) |
| `update` | installs the server update |

A third-party app that only controls rooms uses `volume` and `mute`. Change volume only when the user chooses to.

```json
{"action": "volume", "id": "aa:bb:cc:00:00:01", "value": 40}
```

## Casting from an app (since 0.3.8)

Your app becomes a source: the user picks the server in the player, as with Spotify Connect, and music plays in the rooms instead of the computer. No AirPlay, no Bluetooth: the app sends audio to the server over the home network.

**1. Is it supported?** `/api/hello` answers `"cast": true`. If the field is missing (servers up to 0.3.7) or `false`, hide the option.

**2. Send the audio** with one request that stays open while playing:

```
POST /api/cast?format=s16le&rate=44100&channels=2
X-RoomCast-Password: <base64>
Content-Type: application/octet-stream
Transfer-Encoding: chunked
```

The body is 16-bit little-endian interleaved PCM (`rate`: 44100, 48000, 88200 or 96000). **Send at playback speed**, in blocks of about 100 ms and at most 200 ms ahead: if you push everything at once, pause and skip react late.

Alternatively, with no `format` and `Content-Type: audio/...` you can send a whole file (MP3, FLAC, AAC, Ogg...). Handy for testing, but you cannot seek.

**3. Title and cover** with `POST /api/action`, **before** opening the stream and on every track change or seek:

```json
{"action": "castInfo", "title": "August Evenings", "artist": "Luna Parco", "album": "Seafront", "position": 0, "duration": 214, "cover": "<base64 JPEG or PNG, up to 300 kB>"}
```

Add `"app": "Your app name"` (or `/api/cast?app=...`) and the rooms show “Playing from …”.

**4. Pause and stop:** `{"action": "castStop"}` and close the request. To resume, or after a seek, open a new one from the right point.

**The response** arrives when the stream ends (if the server stops the cast while you are still writing, you may only see a network error: treat it as `409`): `200` played to the end; `409` stopped (`castStop` or someone else casting: **stop and tell the user**, do not reopen on your own); `401` password; `400` bad audio or format; `503` the server cannot (reason in `error`).

One caster at a time, the latest wins; AirPlay has priority. The very first time the server sets itself up and room audio pauses for about 3 seconds. Room volume is left as it is: **never raise it on your own**. Delay is about the server `buffer` plus the network.

**Working example:** [`cast.py`](https://github.com/brindisicontroll/RoomCast/blob/main/docs/examples/cast.py) does every step (finding the server, password, title, paced stream, stop) with Python's standard library only.

## Radio and Bluetooth (since 0.3.8)

| Request | Effect |
|---|---|
| `GET /api/radio/search?q=deejay` | TuneIn stations: `{"stations": [{"name", "url": "tunein:s114685", "info"}]}` |
| `{"action": "radioPlay", "value": url, "name": name}` | play a found or saved station |
| `{"action": "radioStop"}` | stop |
| `{"action": "stations", "value": [{"name", "url"}]}` | saved list (`tunein:...` or `http(s)://`) |
| `{"action": "bluetooth", "value": true}` | Bluetooth input on or off |
| `{"action": "bluetoothPair"}` | the server is discoverable for 2 minutes |

Bluetooth needs `bluealsa-cli`: present on Debian 13, missing from Ubuntu 24.04's package.

## Errors

| Code | Meaning |
|---|---|
| 400 | invalid command, reason in `error` |
| 401 | missing or wrong password |
| 403 | host not allowed (use an IP or a `.local` name) or POST without JSON |
| 503 | audio server stopped, the command was not run (up to 0.3.6: 400) |

## Example

```bash
curl http://192.168.1.10:8780/api/state -H "X-RoomCast-Password: $(printf '%s' 'the-password' | base64)"
```

## `config.json`

`config.json` keys: `bind`, `port`, `password_hash`, `snapcast_host`, `snapcast_port`, `snapserver_conf`, `service`, `data_dir`.
