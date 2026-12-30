# Installing the server

The server receives AirPlay and sends audio to the rooms. It has to stay on.

## Requirements
A Raspberry Pi 3 or newer, or any PC/VM/container running Debian or Ubuntu; about 200 MB free; a wired connection is best.

| Platform | Status |
|---|---|
| Debian 13 x86-64 | ✅ tested |
| Ubuntu 24.04 | tested in a container |
| Raspberry Pi OS | same script, not tested yet |
| macOS | 🧪 experimental: install tested on macOS 26, never used on a real Mac |
| Windows via WSL2 | 🧪 experimental, never run |

## Linux and Raspberry Pi
Download `roomcast-server-<version>.tar.gz` from the releases page, then:
```bash
tar -xzf roomcast-server-*.tar.gz
cd roomcast-server
sudo ./install.sh
```
The installer prompts are currently in Italian:
1. **Nome** – the AirPlay name.
2. **Scelta** – `1` password protected (8+ characters), `2` open to your home network.

It then prints the web page address, `http://<server-ip>:8780`.

### Already running Snapcast?
The installer notices and asks whether to keep your configuration (`S` = yes). Then it only adds the web page and API: `snapserver.conf` is untouched and Snapcast is not restarted.

### Unattended install
```bash
sudo ROOMCAST_NAME="Home" ROOMCAST_MODE=open ./install.sh
```
Variables: `ROOMCAST_NAME`, `ROOMCAST_MODE` (`password`/`open`), `ROOMCAST_PASSWORD` (ends up in shell history), `ROOMCAST_SNAPCAST` (`keep`/`new`).

## Change password, update, remove
Run the new `sudo ./install.sh` again and keep the existing configuration. Remove with `sudo ./install.sh --uninstall`; a rewritten Snapcast configuration is restored.

## macOS (experimental)
Requires [Homebrew](https://brew.sh). Run `./install-macos.sh`, then the two commands it prints. It does not start at boot.

## Windows via WSL2 (experimental)
Snapcast has no Windows server, so it runs in Debian under WSL2. Windows 11 required.
```powershell
powershell -ExecutionPolicy Bypass -File .\install-windows-wsl.ps1
```

## Files and ports
`/opt/roomcast/` program, `/etc/roomcast/config.json` settings, `/var/lib/roomcast/` groups.

| Port | Use |
|---|---|
| 8780/TCP | web page and API |
| 1704/TCP | audio |
| 1705/TCP | Snapcast control |
| 5000/TCP, 6001-6011/UDP | AirPlay |
| 5353/UDP | mDNS |

## Bluetooth owned by another machine (containers)

In a container, Bluetooth belongs to the host. If the host's system D-Bus is mounted in the container, you can add to `/etc/roomcast/config.json`:

```json
"bluetooth_dbus": "unix:path=/path/to/system_bus_socket",
"bluetooth_takeover": ["my-receiver.service"]
```

`bluetooth_takeover` is optional: it lists Bluetooth receivers already running, which RoomCast stops while its Bluetooth is on and restarts when you turn it off.
