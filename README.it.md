<p align="center"><img src="docs/screenshots/banner-it.png" alt="RoomCast: la stessa musica in ogni stanza" width="100%"></p>

<p align="center">
  <a href="../../releases/latest"><img alt="Scarica per Windows" src="https://img.shields.io/badge/⬇%20Scarica-Windows-E0AC4C?style=for-the-badge&labelColor=181B21"></a>
  <a href="#il-server-con-un-comando"><img alt="Installa il server" src="https://img.shields.io/badge/Server-Raspberry%20Pi%20%2F%20Linux-22262E?style=for-the-badge&labelColor=181B21"></a>
  <a href="https://discord.gg/CVdWTMRxrd"><img alt="Community Discord" src="https://img.shields.io/badge/Discord-Community-5865F2?style=for-the-badge&logo=discord&logoColor=white&labelColor=181B21"></a>
  <a href="https://ko-fi.com/brindisicontroll"><img alt="Offrimi un caffè" src="https://img.shields.io/badge/%E2%98%95%20Ko--fi-Offrimi%20un%20caff%C3%A8-FF5E5B?style=for-the-badge&labelColor=181B21"></a>
</p>

<p align="center">RoomCast è un progetto di <a href="https://easysolutions.brindisicontroll.eu/roomcast"><b>brindisicontroll × EasySolutions</b></a></p>

<p align="center"><a href="README.md">English</a> · <b>Italiano</b></p>

**RoomCast trasforma i computer e le casse che hai già in un impianto multiroom sincronizzato.**
Premi AirPlay su iPhone o Mac e la musica suona in tutte le stanze insieme. Niente abbonamenti, cloud o account: resta tutto nella tua rete.

Il server può suonare anche la radio (TuneIn), ricevere l'audio da un'app e, in via sperimentale, via Bluetooth. La radio e la sua ricerca usano internet.

Si basa su [Snapcast](https://github.com/snapcast/snapcast) e [Shairport Sync](https://github.com/mikebrady/shairport-sync), e aggiunge quello che mancava: un installer, un'app comoda e un telecomando web.

## Cosa fa

| | |
|---|---|
| 🔎 **Trova il server da sola** | Nessun indirizzo da scrivere |
| 🎚️ **Tutte le stanze a colpo d'occhio** | Volume, muto, nome, e un volume di gruppo che mantiene le proporzioni |
| 🏠 **Zone** | Raggruppa le stanze: «Zona giorno», «Zona notte» |
| 🎵 **Brano in riproduzione** | Titolo, artista e copertina, con avviso al cambio brano |
| ⏱️ **Sincronia** | Buffer e ritardo per stanza, per togliere l'eco |
| ⌨️ **Scorciatoie globali** | `Ctrl+Alt+↑` `↓` `M` `R` |
| 🌍 **Italiano e inglese** | Segue la lingua del sistema |
| 🔒 **Accesso a tua scelta** | Con password, o libero nella rete di casa |

<p align="center">
  <img src="docs/screenshots/home-it.png" width="49%" alt="Stanze">
  <img src="docs/screenshots/server-it.png" width="49%" alt="Server">
</p>
<p align="center">
  <img src="docs/screenshots/welcome-it.png" width="49%" alt="Primo avvio">
  <img src="docs/screenshots/settings-it.png" width="49%" alt="Impostazioni">
</p>

<sub>Le schermate usano dati di esempio.</sub>

## Prima di iniziare

1. **Stessa rete:** server, stanze e dispositivi (iPhone, Mac, telefono, PC) sullo stesso router, via Wi-Fi o cavo.
2. **Stessa subnet:** gli indirizzi devono iniziare allo stesso modo, per esempio tutti `192.168.1.x`. Un dispositivo su `192.168.2.x` non trova un server su `192.168.1.x`.
3. **Attenzione a:** rete ospiti, ripetitori che creano una rete separata, VPN attive.

L'indirizzo di un telefono si legge nelle impostazioni Wi-Fi, toccando la rete a cui è collegato. *AirPlay* è la funzione di iPhone e Mac che manda l'audio a un altro dispositivo.

## Se non trovo il server

1. Controlla rete e subnet (vedi sopra).
2. Spegni VPN e rete ospiti, poi riprova.
3. Apri `http://<indirizzo-del-server>:8780` nel browser. Se si apre, scrivi quell'indirizzo a mano nell'app.
4. Se non si apre, controlla che il server sia acceso: `systemctl status roomcast`.
5. Se c'è un firewall, lascia aperte le porte 8780, 1704 e 1705 nella rete di casa.

Altri casi nella [guida ai problemi](docs/it/problemi.md).

## Il server con un comando

Su Raspberry Pi, Debian o Ubuntu:

```bash
curl -fsSL https://roomcast.brindisicontroll.eu/apt/setup.sh | sudo bash
sudo roomcast-setup
```

Aggiunge l'archivio apt firmato di RoomCast e installa il pacchetto `roomcast`. La configurazione chiede se **aggiornare da solo** ogni notte; a mano è `sudo apt update && sudo apt install --only-upgrade roomcast`, e `sudo apt remove roomcast` lo rimuove.

Senza apt, dall'archivio:

```bash
tar -xzf roomcast-server-*.tar.gz    # dalla pagina Rilasci
cd roomcast-server
sudo ./install.sh
```

Se hai già Snapcast configurato, può tenerlo com'è e aggiungere solo RoomCast. Altrimenti chiede il nome AirPlay; in ogni caso chiede se proteggere il server con una password, poi mostra l'indirizzo della pagina web. `sudo ./install.sh --uninstall` lo rimuove e ripristina la configurazione Snapcast di prima.

| Piattaforma server | Stato |
|---|---|
| Debian 13 (x86-64) | ✅ Provato |
| Ubuntu 24.04 | ✅ Provato in un container |
| Raspberry Pi OS | Stesso script, non ancora provato |
| macOS (`install-macos.sh`) | 🧪 Sperimentale: installazione provata su macOS 26, mai usato su un Mac vero |
| Windows con WSL2 (`install-windows-wsl.ps1`) | 🧪 Sperimentale, non provato |

## Le stanze

| Dispositivo | Come |
|---|---|
| **Windows** | App RoomCast: `RoomCast-Setup.exe` dai [Rilasci](../../releases/latest) |
| **Android** | App RoomCast: `RoomCast.apk` dai [Rilasci](../../releases/latest), cassa e telecomando |
| **Raspberry Pi / Linux** | un comando: `curl -fsSL http://<server>:8780/room.sh \| sudo bash` |

L'installer non è firmato, quindi SmartScreen può avvisarti: *Ulteriori informazioni → Esegui comunque*. Durante l'installazione l'app scarica `snapclient` ufficiale dai rilasci di Snapcast e ne controlla l'impronta.

L'app funziona anche con un server Snapcast normale: stanze, volumi e zone sì; accensione, buffer e nome AirPlay richiedono il server RoomCast.

## Sicurezza

RoomCast è pensato per la **rete di casa**. Non esporre su internet le porte 8780, 1704 o 1705. La password protegge pagina e API su HTTP semplice, e il servizio del server gira come root per poter riavviare Snapcast. La porta audio di Snapcast non ha autenticazione. Da fuori casa usa una VPN come Tailscale o WireGuard.

## Guide

[Tutte le guide](docs/it/README.md): [server](docs/it/server.md) · [app Windows](docs/it/app.md) · [stanze](docs/it/stanze.md) · [uso](docs/it/uso.md) · [problemi](docs/it/problemi.md) · [FAQ](docs/it/faq.md) · [API](docs/it/api.md) · [contribuire](CONTRIBUTING.md)

## Licenza

[GPL-3.0](LICENSE). Motore audio: Snapcast. AirPlay: Shairport Sync. Vedi [NOTICE](NOTICE.md).

## ☕ Offrimi un caffè

Domande, bug o idee? Entra nel [server Discord](https://discord.gg/CVdWTMRxrd), completa la verifica e troverai la sezione RoomCast.

RoomCast è gratis. Se ti è utile puoi [offrimi un caffè](https://ko-fi.com/brindisicontroll).
