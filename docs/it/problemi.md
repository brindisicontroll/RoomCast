# Risoluzione dei problemi

## L'app non trova il server
- PC e server sulla stessa rete (non una rete ospiti) e sulla stessa subnet: `192.168.1.x` non trova `192.168.2.x`.
- Spegni le VPN e, se c'è un firewall, lascia aperte le porte 8780, 1704 e 1705 nella rete di casa.
- Apri `http://<ip-server>:8780` nel browser. Se non si apre, sul server: `systemctl status roomcast`.
- Usa **Inserisci l'indirizzo a mano**. La ricerca automatica controlla solo le reti locali, non le VPN.

## AirPlay non compare
```bash
systemctl status snapserver avahi-daemon
journalctl -u snapserver -n 50
```
In una VM o container la rete deve essere in bridge, non in NAT, altrimenti mDNS non passa. `shairport-sync` come servizio separato va disattivato: `sudo systemctl disable --now shairport-sync`.

## La stanza è «Non collegata»
Il dispositivo è spento o `snapclient` non gira. Su Linux: `journalctl -u snapclient -n 30`.

## Nessun suono da una stanza
Controlla muto e volume, poi l'uscita audio scelta.

## Scatti o interruzioni
Aumenta il buffer (800-1000 ms) e preferisci il cavo.

## Eco tra stanze
Regola il ritardo della singola stanza.

## Password errata
Dopo 8 tentativi sbagliati l'indirizzo è bloccato per 30 secondi. Se l'hai persa, rilancia `sudo ./install.sh` sul server.

## Snapdroid non comanda le stanze
Con l'accesso a password la porta di controllo 1705 è chiusa alla rete: usa la pagina web.

## Aprire una segnalazione
Indica versione, sistema, cosa hai fatto e cosa è successo. **Togli password, indirizzi e nomi personali** dai log.
