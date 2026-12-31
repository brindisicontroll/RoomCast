# Changelog

## 0.4.1
- Il logo di MusicFlow nel suo collegamento.
  *MusicFlow's logo on its link.*

## 0.4.0
- App Windows ridisegnata: menu in alto, brano in una fascia compatta, stanze in un elenco allineato, quelle non collegate a parte.
  *Windows app redesigned: top menu, compact now-playing strip, rooms in an aligned list, offline ones set apart.*
- Sfondo animato con i colori della copertina, che cambia a ogni brano.
  *Animated background in the colours of the cover, changing with every track.*
- Barra di avanzamento del brano.
  *Track progress bar.*
- "In riproduzione da …": le stanze mostrano il nome dell'app che trasmette (`app` in `castInfo` o in `/api/cast`).
  *“Playing from …”: rooms show the name of the app that is casting (`app` in `castInfo` or `/api/cast`).*

## 0.3.9
- Bluetooth: se non può partire, il server lo dice chiaramente e non lascia servizi in errore.
  *Bluetooth: when it cannot start, the server says so clearly and leaves no failed services behind.*
- Bluetooth di un'altra macchina (server in un container), con il ricevitore già presente messo in pausa.
  *Bluetooth owned by another machine (server in a container), pausing an existing receiver.*
- Bluetooth: vale il volume scelto sul telefono. L'ingresso resta sperimentale: mai provato con audio da un telefono.
  *Bluetooth: the phone's volume is honoured. The input is still experimental: never tried with audio from a phone.*
- Documentazione: esempio funzionante per trasmettere da un'app (`docs/examples/cast.py`).
  *Docs: working example for casting from an app (`docs/examples/cast.py`).*

## 0.3.8
- Radio TuneIn nelle stanze: ricerca, preferiti e indirizzi a mano, dall'app Windows e dalla pagina web.
  *TuneIn radio in your rooms: search, favourites and custom addresses, from the Windows app and the web page.*
- Bluetooth in ingresso (sperimentale, mai provato su hardware vero): il telefono si abbina al server e suona in tutta la casa. Serve un adattatore Bluetooth e `bluez-alsa-utils`.
  *Bluetooth input (experimental, never tried on real hardware): pair a phone with the server and it plays everywhere. Needs a Bluetooth adapter and `bluez-alsa-utils`.*
- Un'app può trasmettere il suo audio alle stanze (`/api/cast`), con titolo e copertina.
  *Apps can cast their audio to the rooms (`/api/cast`), with title and cover.*
- Le sorgenti nuove vengono aggiunte a Snapcast solo al primo uso: chi non le usa non ha cambiamenti.
  *The new sources are added to Snapcast only on first use: nothing changes if you don't use them.*

## 0.3.7
- API: a server audio fermo lo stato lo dice in `error`, `snapcast` è una stringa vuota e i comandi rispondono 503.
  *API: with the audio server stopped, state says so in `error`, `snapcast` is an empty string and commands answer 503.*
- Guida "Non trovo il server?" in Windows e Android, con prova dell'indirizzo e diagnostica da copiare.
  *A "Server not found?" guide on Windows and Android, with an address test and copyable diagnostics.*
- La pagina web mostra l'indirizzo del server; la ricerca guarda solo gli indirizzi privati.
  *The web page shows the server address; discovery only looks at private addresses.*
- I cursori agiscono mentre li trascini, nell'app Windows e nella pagina web.
  *Sliders act while you drag them, in the Windows app and on the web page.*
- Nella barra laterale dell'app c'è il collegamento al server Discord.
  *The app sidebar links to the Discord server.*

## 0.3.6
- App: nella barra laterale c'è il collegamento a MusicFlow, il player musicale di un amico (in beta).
  *App: the sidebar now links to MusicFlow, a friend's music player (in beta).*

## 0.3.5
- Android: l'app non scambia più il server per "solo Snapcast" quando risponde in ritardo, e ricontrolla da sola.
  *Android: the app no longer mistakes a slow or restarting server for "Snapcast only".*

## 0.3.4
- Conteggio anonimo di stanze collegate e in riproduzione, con avviso e interruttore nella pagina Server.
  *Anonymous count of connected and playing rooms, with a notice and an off switch on the Server page.*

## 0.3.3
- Discord: barra di avanzamento del brano; niente più nome dell'album.
  *Discord: song progress bar; album name removed.*

## 0.3.2
- Discord: mostra cosa stai ascoltando.
  *Discord: show what you are listening to.*
- Server installabile e aggiornabile con apt.
  *The server can be installed and updated with apt.*
- Corretti gli aggiornamenti del server e dell'app Android.
  *Fixed server and Android updates.*

## 0.3.1
- Sito ufficiale in italiano e inglese e informativa sulla privacy.
  *Official website in Italian and English, and a privacy policy.*

## 0.3.0

- Aggiornamenti dalle app: Windows e Android scaricano e installano la nuova versione da GitHub, con controllo dell'impronta del file. Il server si aggiorna con un pulsante dal telecomando web o dall'app.
  *Updates from within the apps: Windows and Android download and install new releases from GitHub after verifying their checksum; the server updates with one button.*
- Quattro livelli: **breaking** e **hotfix** sono obbligatori, **bug fix** e **novità** si possono rimandare.
  *Four levels: breaking and hotfix are mandatory, bug fix and feature updates can be postponed.*

## 0.2.0
- RoomCast app for Android: server discovery, remote, phone as a speaker
- One-command RoomCast rooms for Raspberry Pi and Linux
- Faster Windows startup, smaller installer

## 0.1.0
First release.

- Windows app: automatic server discovery, rooms, zones, group volume, now playing with cover art, server controls, per-room delay, global shortcuts, tray, installer, Italian and English
- Server: installer for Debian-based systems, web page and API, password or open access, can be added to an existing Snapcast setup
- Experimental: Linux desktop build, macOS and Windows (WSL2) server scripts
