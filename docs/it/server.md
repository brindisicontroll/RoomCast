# Installare il server

Il server è il computer che riceve AirPlay e manda l'audio alle stanze. Deve restare acceso.

## Cosa serve
- Raspberry Pi 3 o superiore, oppure un PC/VM/container con Debian o Ubuntu
- Rete di casa (meglio via cavo)
- Circa 200 MB liberi

| Piattaforma | Stato |
|---|---|
| Debian 13 x86-64 | ✅ provata |
| Ubuntu 24.04 | provato in un container |
| Raspberry Pi OS | stesso script, non ancora provato |
| macOS | 🧪 sperimentale: installazione provata su macOS 26, mai usato su un Mac vero |
| Windows con WSL2 | 🧪 sperimentale, mai eseguita |

## Linux e Raspberry Pi
Scarica `roomcast-server-<versione>.tar.gz` dalla pagina dei rilasci, poi:

```bash
tar -xzf roomcast-server-*.tar.gz
cd roomcast-server
sudo ./install.sh
```

Lo script chiede:
1. **Nome AirPlay**: quello che vedrai sull'iPhone.
2. **Accesso**: `1` con password (almeno 8 caratteri), `2` libero nella rete di casa.

Alla fine mostra l'indirizzo della pagina web, `http://<ip-del-server>:8780`.

### Se hai già Snapcast
Lo script se ne accorge e chiede se tenere la tua configurazione: rispondendo sì aggiunge solo pagina web e API, senza modificare `snapserver.conf` e senza riavviare Snapcast. La porta di controllo 1705 resta com'era.

### Installazione senza domande
```bash
sudo ROOMCAST_NAME="Casa" ROOMCAST_MODE=open ./install.sh
```

| Variabile | Valori |
|---|---|
| `ROOMCAST_NAME` | nome AirPlay |
| `ROOMCAST_MODE` | `password` oppure `open` |
| `ROOMCAST_PASSWORD` | la password (attenzione: resta nella cronologia della shell) |
| `ROOMCAST_SNAPCAST` | `keep` tiene la configurazione, `new` la riscrive |

## Cambiare password o tipo di accesso
Rilancia `sudo ./install.sh` e, quando chiede della configurazione esistente, tienila.

## Aggiornare
Scarica il nuovo pacchetto e rilancia `sudo ./install.sh`.

## Rimuovere
```bash
sudo ./install.sh --uninstall
```
Se lo script aveva riscritto la configurazione Snapcast, ripristina quella di prima. Snapcast resta installato.

## macOS (sperimentale)
Serve [Homebrew](https://brew.sh). Esegui `./install-macos.sh` e segui le due righe di avvio che stampa. Non si avvia da solo al riavvio.

## Windows con WSL2 (sperimentale)
Snapcast non ha un server per Windows: gira in un Debian dentro WSL2. Serve Windows 11.

```powershell
powershell -ExecutionPolicy Bypass -File .\install-windows-wsl.ps1
```

## File e porte
| Percorso | Contenuto |
|---|---|
| `/opt/roomcast/` | programma e pagina web |
| `/etc/roomcast/config.json` | configurazione |
| `/var/lib/roomcast/` | gruppi e nomi dei dispositivi |
| `/etc/snapserver.conf.before-roomcast` | copia della configurazione originale |

| Porta | Uso |
|---|---|
| 8780/TCP | pagina web e API |
| 1704/TCP | audio verso le stanze |
| 1705/TCP | controllo Snapcast |
| 5000/TCP, 6001-6011/UDP | AirPlay |
| 5353/UDP | scoperta AirPlay (mDNS) |

## Bluetooth di un'altra macchina (container)

In un container il Bluetooth è quello dell'host. Se il D-Bus di sistema dell'host è montato nel container, in `/etc/roomcast/config.json` si può scrivere:

```json
"bluetooth_dbus": "unix:path=/percorso/system_bus_socket",
"bluetooth_takeover": ["mio-ricevitore.service"]
```

`bluetooth_takeover` è facoltativo: elenca i ricevitori Bluetooth già presenti, che RoomCast ferma quando accendi il suo Bluetooth e riavvia quando lo spegni.
