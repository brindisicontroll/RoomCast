# API

API HTTP del server RoomCast, la stessa usata dall'app e dalla pagina web. È pensata per la **rete di casa**: viaggia in chiaro, non esporla su internet.

Base: `http://<server>:8780`

## Trovare il server

Non serve conoscere l'indirizzo: si prova la porta 8780 sugli indirizzi della rete locale (`x.y.z.1`–`x.y.z.254`, molti insieme, con un'attesa di circa 600 ms) e si chiama `/api/hello`. È un server RoomCast se la risposta contiene `roomcast`.

```json
{"roomcast": "0.3.3", "host": "casa", "password": true}
```

Lascia sempre anche la possibilità di scrivere l'indirizzo a mano.

## Accesso

Se `password` è `true`, ogni richiesta (tranne `/api/hello` e la pagina) porta l'intestazione `X-RoomCast-Password`: la password in UTF-8, codificata in base64. Dopo 8 tentativi sbagliati l'indirizzo viene bloccato per 30 secondi: se ricevi 401 non riprovare in ciclo, chiedi di nuovo la password.

**La password dà il controllo completo** (anche spegnimento e aggiornamenti): salvala in modo protetto.

## Richieste

| Metodo | Percorso | Risposta |
|---|---|---|
| GET | `/api/hello` | versione, nome, se serve la password |
| GET | `/api/state` | stato, stanze, brano, gruppi, buffer |
| GET | `/api/cover` | copertina del brano (404 se assente) |
| GET | `/api/update` | aggiornamento disponibile (`?check=1` ricontrolla subito) |
| POST | `/api/action` | esegue un comando |

Aggiorna lo stato ogni 2 secondi circa: non ci sono notifiche push.

## `GET /api/state`

```json
{
  "roomcast": "0.3.3",
  "host": "casa",
  "airplayName": "RoomCast",
  "snapcast": "0.31.0",
  "running": true,
  "uptime": 8940,
  "buffer": 500,
  "groups": [{"name": "Zona giorno", "rooms": ["aa:bb:cc:00:00:01"]}],
  "clients": [
    {"id": "aa:bb:cc:00:00:01", "name": "Salotto", "host": "raspberrypi", "os": "Raspbian", "connected": true, "volume": 55, "muted": false, "latency": 0}
  ],
  "track": {"title": "Sere d'agosto", "artist": "Luna Parco", "album": "Lungomare", "cover": "48213-10293847", "position": 42.5, "duration": 214.0}
}
```

- `clients`: le stanze; `volume` 0–100, `latency` in millisecondi. Mostra quelle con `connected: true`.
- `track`: `null` se non suona niente. `position` e `duration` sono in secondi e valgono 0 se chi trasmette non manda l'avanzamento.
- `cover`: cambia quando cambia la copertina: richiama `/api/cover` solo allora.
- `uptime`: secondi, 0 se il server audio è fermo.

### Server audio fermo

`/api/state` risponde comunque 200: controlla `running` e `error` prima di mostrare le stanze.

```json
{"running": false, "error": "server audio fermo", "snapcast": "", "uptime": 0, "clients": [], "track": null}
```

`error` c'è solo quando qualcosa non va (`server audio fermo` o `server audio non risponde`). Per riavviare: `{"action": "service", "value": "start"}`. Fino alla 0.3.6 `error` non c'è e `snapcast` vale `null`: gestisci anche quel caso.

## `POST /api/action`

Intestazione `Content-Type: application/json`. Risposta `{"ok": true}`.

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
| `telemetry` | `value` true/false (conteggio anonimo; lo stato ha il campo `telemetry`) |
| `update` | installa l'aggiornamento del server |

Un'app di terzi che regola solo le stanze usa `volume` e `mute`. Il volume si cambia solo quando lo sceglie l'utente.

```json
{"action": "volume", "id": "aa:bb:cc:00:00:01", "value": 40}
```

## Errori

| Codice | Significato |
|---|---|
| 400 | comando non valido, il motivo è in `error` |
| 401 | password mancante o sbagliata |
| 403 | indirizzo non consentito (usa IP o nome `.local`) oppure POST senza JSON |
| 503 | server audio fermo, il comando non è stato eseguito (fino alla 0.3.6: 400) |

## Esempio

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
