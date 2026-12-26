"""Il vero server RoomCast con Snapcast finto: stessa API, nessun audio e nessun volume reale."""
import sys, tempfile
from http.server import ThreadingHTTPServer
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "server"))
import roomcast as r

rooms = {"aa:bb:cc:00:00:01": ["Living room", 30, False], "aa:bb:cc:00:00:02": ["Kitchen", 20, False]}
r.CONFIG.update(data_dir=tempfile.mkdtemp(), password_hash=r.hash_password("segreta è"))


def snap(force=False):
    return {"server": {"snapserver": {"version": "0.31.0"}},
            "groups": [{"clients": [{"id": i, "connected": True, "config": {"name": n, "volume": {"percent": v, "muted": m}}, "host": {"name": "h", "os": "Linux"}} for i, (n, v, m) in rooms.items()]}],
            "streams": [{"status": "playing", "properties": {"metadata": {"title": "Song", "artist": ["A"], "album": "B"}}}]}


def rpc(method, params=None):
    if method == "Client.SetVolume":
        rooms[params["id"]][1:] = [params["volume"]["percent"], params["volume"]["muted"]]
    return {}


r.snap, r.rpc = snap, rpc
r.service_active, r.uptime, r.buffer_ms, r.airplay_name = lambda: True, lambda: 1, lambda: 500, lambda: "RoomCast"
server = ThreadingHTTPServer(("127.0.0.1", 0), r.Handler)
print(server.server_address[1], flush=True)
server.serve_forever()
