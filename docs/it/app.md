# L'app per Windows

Per Windows 10 e 11 a 64 bit. Comanda tutte le stanze e fa del PC una cassa.

## Installare
1. Scarica `RoomCast-Setup.exe` dai rilasci e aprilo.
2. L'installer non è firmato: se compare SmartScreen, *Ulteriori informazioni → Esegui comunque*.
3. Scegli collegamento sul desktop e avvio con Windows. Non servono diritti di amministratore.

Durante l'installazione scarica `snapclient` ufficiale dai rilasci di Snapcast (serve internet) e ne controlla l'impronta.

## Primo avvio
L'app cerca il server sulla rete di casa. Premi **Collega**; se è protetto, scrivi la password, che viene salvata cifrata per il tuo utente Windows. Se non lo trova: **Inserisci l'indirizzo a mano**.

## Le schermate
- **Stanze**: brano, gruppi, volume del gruppo, una scheda per stanza. Clic sul nome per rinominare.
- **Server**: stato, riavvia, spegni, accendi, buffer, nome AirPlay, ritardo per stanza.
- **Impostazioni**: avvio automatico, chiusura nella tray, notifiche, lingua, aggiornamenti, cambio server.
- **Barra in basso**: volume di questo PC, uscita audio, avvia o ferma.

## Scorciatoie globali
| Tasti | Azione |
|---|---|
| `Ctrl+Alt+↑` / `↓` | volume di questo PC ±5 |
| `Ctrl+Alt+M` | muto |
| `Ctrl+Alt+R` | mostra la finestra |

## Server Snapcast senza RoomCast
Stanze, volumi e gruppi (salvati sul PC) funzionano. Se poi installi RoomCast sul server, l'app lo rileva all'avvio; oppure **Server → Collega RoomCast**.

## Aggiornare e disinstallare
Aprendo un installer più recente compare **Aggiorna**. Si disinstalla da *Impostazioni di Windows → App*.

## Opzioni da riga di comando
`--tray` parte ridotta.

## Linux (sperimentale)
Il pacchetto `RoomCast-linux` si compila ma non è ancora stato provato su un desktop. Serve `snapclient` installato; scorciatoie globali e avvio automatico non ci sono.
