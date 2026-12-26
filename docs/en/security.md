# Security

RoomCast is for your home network.

- Never expose ports 8780, 1704 or 1705 to the internet; use a VPN.
- The password travels over plain HTTP. Don't reuse an important one.
- The server stores only a PBKDF2 hash.
- Snapcast's audio port (1704) has no authentication. A kept Snapcast configuration with 1705 open allows control without the password.
- The `roomcast` service runs as root to restart Snapcast and edit its configuration.

Report vulnerabilities as described in [SECURITY.md](../../SECURITY.md).
