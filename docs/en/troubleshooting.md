# Troubleshooting

- **Server not found** – same network (not a guest network) and same subnet (`192.168.1.x` will not find `192.168.2.x`); turn off VPNs; keep ports 8780, 1704 and 1705 open on the home network; open `http://<server-ip>:8780`; check `systemctl status roomcast`; enter the address manually (search covers local networks, not VPNs).
- **AirPlay missing** – `systemctl status snapserver avahi-daemon`, `journalctl -u snapserver -n 50`. VMs/containers need bridged networking. Disable the standalone `shairport-sync` service.
- **Room offline** – device off or `snapclient` not running.
- **No sound** – check mute, volume and output device.
- **Dropouts** – raise the buffer to 800-1000 ms, prefer a cable.
- **Wrong password** – 8 failures block the address for 30 s. Lost it? Run `sudo ./install.sh` again.
- **Snapdroid can't control rooms** – password mode closes port 1705 to the network; use the web page.

When opening an issue, **remove passwords, addresses and personal names** from logs.
