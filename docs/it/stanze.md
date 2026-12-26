# Aggiungere le stanze

Ogni dispositivo che riproduce è una stanza. Appena si collega compare nell'app e nella pagina web.

## Windows
Installa [l'app](app.md) e collegala al server.

## Android
1. Scarica `RoomCast.apk` dai rilasci e aprilo (Android chiede di consentire l'installazione da quella fonte).
2. L'app cerca il server: tocca quello trovato. La password si scrive una volta.
3. **Suona su questo telefono** lo trasforma in una cassa, anche a schermo spento. Lo ferma il pulsante o la notifica.

Il volume multimediale del telefono resta il tuo: l'app non lo cambia. Alcuni telefoni chiudono le app in sottofondo: in quel caso escludi RoomCast dal risparmio energetico.

## Raspberry Pi e Linux
```bash
curl -fsSL http://<server>:8780/room.sh | sudo bash
```
Uscite audio: `snapclient -l`; per sceglierne una aggiungi `-s <numero>` a `SNAPCLIENT_OPTS` in `/etc/default/snapclient`, poi `sudo systemctl restart snapclient`.

## iPhone e Mac
Scegli il nome del server dal menu **AirPlay**. La pagina web fa da telecomando.

## Sistemare l'eco
In **Server → Ritardo per stanza** sposta solo la stanza in anticipo o in ritardo, pochi millisecondi alla volta.
