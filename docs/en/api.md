# API

Base URL `http://<server>:8780`. With a password set, send `X-RoomCast-Password: base64(utf-8 password)` on every request except `/api/hello` and the page.

| Method | Path | Returns |
|---|---|---|
| GET | `/api/hello` | version, host name, whether a password is needed |
| GET | `/api/state` | status, rooms, track, zones, buffer |
| GET | `/api/cover` | cover art (404 if none) |
| POST | `/api/action` | runs a command (`Content-Type: application/json`) |

| `action` | Fields |
|---|---|
| `volume` | `id`, `value` 0-100 |
| `mute` | `id`, `value` bool |
| `latency` | `id`, `value` -1000…1000 |
| `rename` / `device` | `id`, `value` |
| `service` | `value` `start`/`stop`/`restart` |
| `buffer` | `value` 100-5000 |
| `airplayName` | `value` |
| `serverName` | `value` (empty = host name) |
| `groups` | `value` list of `{name, rooms[]}` |

`config.json` keys: `bind`, `port`, `password_hash`, `snapcast_host`, `snapcast_port`, `snapserver_conf`, `service`, `data_dir`.
