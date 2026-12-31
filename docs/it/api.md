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

## Trasmettere da un'app (dalla 0.3.8)

L'app diventa una sorgente: l'utente sceglie il server nel player, come con Spotify Connect, e la musica esce nelle stanze invece che dal computer. Niente AirPlay né Bluetooth: l'app manda l'audio al server sulla rete di casa.

**1. Si può?** `/api/hello` risponde con `"cast": true`. Se il campo manca (server fino alla 0.3.7) o è `false`, non mostrare la voce.

**2. Manda l'audio** con un'unica richiesta che resta aperta finché suona:

```
POST /api/cast?format=s16le&rate=44100&channels=2
X-RoomCast-Password: <base64>
Content-Type: application/octet-stream
Transfer-Encoding: chunked
```

Il corpo è PCM a 16 bit little-endian, stereo interleaved (`rate`: 44100, 48000, 88200 o 96000). **Manda al passo della musica**, a blocchi di circa 100 ms con al massimo 200 ms di anticipo: se spingi tutto subito, pausa e salto reagiscono in ritardo.

In alternativa senza `format` e con `Content-Type: audio/...` puoi mandare un file intero (MP3, FLAC, AAC, Ogg...): lo legge il server. Comodo per prove, ma non permette di saltare dentro il brano.

**3. Titolo e copertina** con `POST /api/action`, **prima** di aprire il flusso e a ogni cambio di brano o salto:

```json
{"action": "castInfo", "title": "Sere d'agosto", "artist": "Luna Parco", "album": "Lungomare", "position": 0, "duration": 214, "cover": "<JPEG o PNG in base64, fino a 300 kB>"}
```

Con `"app": "Nome della tua app"` (anche nell'indirizzo: `/api/cast?app=...`) le stanze mostrano «In riproduzione da …». Compaiono in tutte le app e nella pagina web. Senza `cover` resta quella di prima; con `"cover": ""` si toglie.

**4. Pausa e stop:** `{"action": "castStop"}` e chiudi la richiesta. Per riprendere, o dopo un salto, ne apri una nuova dal punto giusto.

**La risposta** arriva quando il flusso finisce (se il server ferma la trasmissione mentre stai ancora scrivendo, puoi vedere solo un errore di rete: trattalo come `409`): `200` se è andata fino in fondo; `409` se è stata fermata (`castStop` o un altro che trasmette: **smetti e avvisa l'utente**, non riaprire da solo); `401` password; `400` audio o formato non validi; `503` il server non può (il motivo è in `error`).

Regole: trasmette uno alla volta e l'ultimo arrivato prende il posto; AirPlay ha la precedenza. La primissima volta il server si prepara e l'audio delle stanze si interrompe per circa 3 secondi. Il volume resta quello delle stanze: **non alzarlo da solo**. Il ritardo è circa il `buffer` del server più la rete, quindi per i video serve compensarlo.

`/api/state` ha `"cast": {"active": true, "unavailable": null}`.

**Esempio pronto:** [`cast.py`](https://github.com/brindisicontroll/RoomCast/blob/main/docs/examples/cast.py) fa tutti i passaggi (ricerca del server, password, titolo, flusso al passo, stop) con la sola libreria di Python.

## Radio e Bluetooth (dalla 0.3.8)

| Richiesta | Cosa fa |
|---|---|
| `GET /api/radio/search?q=deejay` | stazioni TuneIn: `{"stations": [{"name", "url": "tunein:s114685", "info"}]}` |
| `{"action": "radioPlay", "value": url, "name": nome}` | suona una stazione trovata o salvata |
| `{"action": "radioStop"}` | ferma |
| `{"action": "stations", "value": [{"name", "url"}]}` | elenco salvato (`tunein:...` o `http(s)://`) |
| `{"action": "bluetooth", "value": true}` | accende o spegne l'ingresso Bluetooth |
| `{"action": "bluetoothPair"}` | il server si fa trovare per 2 minuti |

Il Bluetooth serve `bluealsa-cli`: c'è su Debian 13, non nel pacchetto di Ubuntu 24.04.

Lo stato ha `radio` (`unavailable`, `playing`, `stations`) e `bluetooth` (`unavailable`, `enabled`, `device`, `pairing` in secondi).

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
