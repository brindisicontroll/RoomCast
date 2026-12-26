# Aggiungere le stanze

Ogni dispositivo che riproduce è una stanza. Appena si collega compare nell'app e nella pagina web.

## Windows
Installa [l'app](app.md) e collegala al server.

## Raspberry Pi e Linux
```bash
sudo apt install snapclient
```
Di norma trova il server da solo. Per indicarlo, in `/etc/default/snapclient`:
```
SNAPCLIENT_OPTS="--host 192.168.1.10"
```
poi `sudo systemctl restart snapclient`. Uscite audio disponibili: `snapclient -l`, da scegliere con `-s <numero>`.

## Android
Installa [Snapdroid](https://github.com/snapcast/snapdroid) e scrivi l'indirizzo del server: il telefono diventa una cassa. Per comandare l'impianto apri la pagina web nel browser e usa *Aggiungi a schermata Home*.

## iPhone e Mac
Non servono come casse per ascoltare: scegli il nome del server dal menu **AirPlay** e l'audio va nelle stanze. La pagina web fa da telecomando.

## Sistemare l'eco
Se una stanza è in ritardo o in anticipo (spesso casse Bluetooth o TV), in **Server → Ritardo per stanza** sposta solo quella, pochi millisecondi alla volta.
