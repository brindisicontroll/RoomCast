# API

Base: `http://<server>:8780`. Con la password attiva, ogni richiesta (tranne `/api/hello` e la pagina) porta l'intestazione `X-RoomCast-Password` con la password in UTF-8 codificata in base64.

| Metodo | Percorso | Risposta |
|---|---|---|
| GET | `/api/hello` | versione, nome host, se serve la password |
| GET | `/api/state` | stato, stanze, brano, gruppi, buffer |
| GET | `/api/cover` | copertina (404 se assente) |
| POST | `/api/action` | esegue un comando |

Le POST richiedono `Content-Type: application/json`.

| `action` | Campi |
|---|---|
| `volume` | `id`, `value` 0-100 |
| `mute` | `id`, `value` true/false |
| `latency` | `id`, `value` -1000…1000 |
| `rename` | `id`, `value` |
| `device` | `id`, `value` (nome del sistema) |
| `service` | `value` `start`, `stop`, `restart` |
| `buffer` | `value` 100-5000 |
| `airplayName` | `value` |
| `serverName` | `value` (vuoto = nome del computer) |
| `groups` | `value` lista di `{name, rooms[]}` |

```bash
curl http://192.168.1.10:8780/api/state -H "X-RoomCast-Password: $(printf '%s' 'la-password' | base64)"
```

## `config.json`
| Chiave | Predefinito |
|---|---|
| `bind`, `port` | `0.0.0.0`, `8780` |
| `password_hash` | vuoto (accesso libero) |
| `snapcast_host`, `snapcast_port` | `127.0.0.1`, `1705` |
| `snapserver_conf` | `/etc/snapserver.conf` |
| `service` | `snapserver` |
| `data_dir` | `/var/lib/roomcast` |
