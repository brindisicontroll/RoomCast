# RoomCast — Privacy policy / Informativa sulla privacy

_Last updated: 26 December 2026_

**English.** The RoomCast apps and server have no accounts or advertising. Their developers receive no data from them apart from the anonymous count described below, which you can turn off.

- The app connects to the RoomCast or Snapcast server you choose, normally on your own network, to control rooms and play audio. It looks for that server on your local network.
- Settings, including the server password if you save it, stay on your device.
- To check for updates, the app and the server request the list of releases from GitHub. GitHub receives the request and your IP address under its own privacy statement.
- Some installations download the Snapcast audio component from GitHub the first time they play audio.
- Only if you search for or play a radio station, your server contacts TuneIn (the search words and your IP address) and the station’s own stream.

Uninstalling the app removes it; you can delete its settings folder at any time.
Questions: use the support contact shown on the Microsoft Store listing.

**Website.** It is delivered through Cloudflare, which processes visitors' IP addresses to serve the pages. Visits and downloads are counted as plain totals, without cookies and without storing IP addresses. The "visitors online" figure uses a temporary fingerprint of the connection, scrambled with a random key, kept only in memory for less than a minute.

**Cookie (only if you accept).** If you press Accept, the website sets one first-party cookie, `rc_vid`, a random identifier kept for 6 months. It is used to count different visitors and record pages viewed, the referring site, the browser language and whether you use a phone or a computer. These statistics are kept for 90 days, stay on our server and are not shared or used for advertising. If you decline, no cookie is set. You can change your choice at any time with the Cookies link at the bottom of the page; your choice itself is remembered in your browser's local storage.

**Reserved area.** `/admin` is only for the project's author, who signs in with Discord. A security log keeps the Discord account ID of anyone who signs in or is refused.

**Anonymous count of servers.** On by default; you are told about it during setup, in the app or on the server's web page, and nothing is sent before that notice has been shown. While it is on, your server sends every few minutes, and when the number of rooms changes, a random code, its version and how many rooms are connected and playing. No song titles, names or passwords are sent, and IP addresses are not stored. The data is kept only in memory, for a few minutes. Turn it off in the app's Server page or with `sudo python3 /opt/roomcast/roomcast.py telemetry off`.

**Discord (optional).** Off by default. If you turn it on, the app passes the title and artist of the current track to the Discord app on your computer, which shows them on your profile under Discord's privacy policy.

**Italiano.** Le app e il server RoomCast non hanno account né pubblicità. Chi li sviluppa non riceve alcun dato, a parte il conteggio anonimo descritto sotto, che puoi spegnere.

- L'app si collega al server RoomCast o Snapcast che scegli, di norma nella tua rete, per comandare le stanze e riprodurre l'audio. Cerca quel server nella rete locale.
- Le impostazioni, compresa la password del server se la salvi, restano sul tuo dispositivo.
- Per cercare aggiornamenti, app e server chiedono a GitHub l'elenco dei rilasci. GitHub riceve la richiesta e il tuo indirizzo IP secondo la propria informativa.
- Alcune installazioni scaricano da GitHub il componente audio Snapcast al primo utilizzo.
- Solo se cerchi o ascolti una radio, il tuo server contatta TuneIn (le parole cercate e il tuo indirizzo IP) e il flusso della stazione.

Disinstallando l'app la rimuovi; la cartella delle impostazioni si può cancellare in qualsiasi momento.
Domande: usa il contatto di supporto indicato nella scheda del Microsoft Store.

**Sito.** È distribuito tramite Cloudflare, che tratta l'indirizzo IP dei visitatori per consegnare le pagine. Visite e download sono contati come semplici totali, senza cookie e senza salvare indirizzi IP. Il numero dei «visitatori online» usa un'impronta temporanea della connessione, rimescolata con una chiave casuale e tenuta solo in memoria per meno di un minuto.

**Cookie (solo se accetti).** Se premi Accetta, il sito imposta un solo cookie proprio, `rc_vid`, un identificativo casuale che dura 6 mesi. Serve a contare i visitatori diversi e a registrare le pagine viste, il sito di provenienza, la lingua del browser e se usi un telefono o un computer. Queste statistiche si conservano 90 giorni, restano sul nostro server e non sono cedute né usate per pubblicità. Se rifiuti, nessun cookie viene impostato. Puoi cambiare scelta quando vuoi con il collegamento Cookie in fondo alla pagina; la scelta stessa è ricordata nella memoria locale del browser.

**Area riservata.** `/admin` è solo per chi sviluppa il progetto, che accede con Discord. Un registro di sicurezza conserva l'ID dell'account Discord di chi accede o viene rifiutato.

**Conteggio anonimo dei server.** Acceso in partenza; ne vieni informato durante la configurazione, nell'app o nella pagina web del server, e niente viene inviato prima che l'avviso sia stato mostrato. Finché è acceso, il tuo server invia ogni pochi minuti, e quando cambiano le stanze, un codice casuale, la versione e quante stanze sono collegate e in riproduzione. Non invia titoli, nomi o password, e gli indirizzi IP non vengono salvati. I dati restano solo in memoria, per pochi minuti. Lo spegni dalla pagina Server dell'app o con `sudo python3 /opt/roomcast/roomcast.py telemetry off`.

**Discord (facoltativo).** Spento in partenza. Se lo accendi, l'app passa titolo e artista del brano all'app Discord sul tuo computer, che li mostra sul tuo profilo secondo l'informativa di Discord.
