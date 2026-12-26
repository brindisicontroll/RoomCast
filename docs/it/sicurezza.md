# Sicurezza

RoomCast è pensato per la rete di casa.

- **Non esporre** le porte 8780, 1704, 1705 su internet. Da fuori usa una VPN (Tailscale, WireGuard).
- La password viaggia su HTTP senza cifratura: chi può intercettare la tua rete può leggerla. Non riusarne una importante.
- Sul server è salvata solo come impronta PBKDF2.
- La password protegge pagina e API. La porta audio 1704 di Snapcast non ha autenticazione. Se tieni una configurazione Snapcast con la 1705 aperta, quella porta comanda le stanze senza password.
- Il servizio `roomcast` gira come root per riavviare Snapcast e scriverne la configurazione.

Per segnalare una vulnerabilità vedi [SECURITY.md](../../SECURITY.md).
