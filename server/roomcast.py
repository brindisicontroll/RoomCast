#!/usr/bin/env python3
"""RoomCast server: pagina web e API per un multi-room Snapcast + AirPlay.

Solo libreria standard. Configurazione in JSON (vedi CONFIG qui sotto),
percorso da ROOMCAST_CONFIG (predefinito /etc/roomcast/config.json).
"""
import base64
import hashlib
import hmac
import io
import json
import os
import platform
import re
import shutil
import socket
import subprocess
import tarfile
import threading
import time
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

VERSION = "0.0.0-dev"   # scritta da scripts/release.sh
REPOSITORY = ""           # "utente/repository", scritta da scripts/release.sh
CONFIG = {
    "bind": "0.0.0.0", "port": 8780,
    "password_hash": "",                      # vuoto = accesso libero in rete locale
    "snapcast_host": "127.0.0.1", "snapcast_port": 1705,
    "snapserver_conf": "/etc/snapserver.conf",
    "service": "snapserver",                  # unita' systemd o servizio brew
    "data_dir": "/var/lib/roomcast",
    "update_repo": "",                        # vuoto = quello del rilascio
    "update_api": "https://api.github.com",
    "update_download": "https://github.com",
    "telemetry_url": "https://roomcast.brindisicontroll.eu/api/ping",
    "progress_port": 5555,                    # copia UDP dei dati di Shairport Sync (avanzamento del brano)
    "shairport_conf": "/etc/shairport-sync.conf",
}
CONFIG_PATH = Path(os.environ.get("ROOMCAST_CONFIG", "/etc/roomcast/config.json"))
if CONFIG_PATH.is_file():
    CONFIG.update(json.loads(CONFIG_PATH.read_text()))
WEB = Path(__file__).with_name("web")
STATIC = {"/": ("index.html", "text/html; charset=utf-8"), "/favicon.svg": ("favicon.svg", "image/svg+xml")}
MAC_OS = platform.system() == "Darwin"
LOCK = threading.Lock()
CID = re.compile(r"^[A-Za-z0-9:#_.-]{1,64}$")
NAME = re.compile(r"^[^<>\"\\\x00-\x1f]{0,40}$")
STARTED = time.time()


def hash_password(pw, salt=None):
    salt = salt or os.urandom(16)
    import hashlib
    return salt.hex() + ":" + hashlib.pbkdf2_hmac("sha256", pw.encode(), salt, 200_000).hex()


def check_password(pw):
    salt = bytes.fromhex(CONFIG["password_hash"].split(":")[0])
    return hmac.compare_digest(hash_password(pw, salt), CONFIG["password_hash"])


# ---------- Snapcast (JSON-RPC su TCP) ----------
def rpc(method, params=None):
    req = {"id": 1, "jsonrpc": "2.0", "method": method}
    if params:
        req["params"] = params
    with socket.create_connection((CONFIG["snapcast_host"], CONFIG["snapcast_port"]), timeout=3) as s:
        s.sendall((json.dumps(req) + "\r\n").encode())
        for line in s.makefile("rb"):
            data = json.loads(line)
            if isinstance(data, dict) and data.get("id") == 1:
                if "error" in data:
                    raise RuntimeError(data["error"].get("message", "errore Snapcast"))
                return data["result"]
    raise RuntimeError("nessuna risposta da Snapcast")


_status = {"t": 0, "v": None}


def snap(force=False):
    if force or time.time() - _status["t"] > 0.8 or _status["v"] is None:
        _status.update(t=time.time(), v=rpc("Server.GetStatus")["server"])
    return _status["v"]


def clients_of(srv):
    out = []
    for g in srv.get("groups", []):
        for c in g.get("clients", []):
            cfg, host = c.get("config", {}), c.get("host", {})
            vol = cfg.get("volume", {})
            out.append({"id": c["id"], "name": cfg.get("name") or host.get("name") or c["id"],
                        "host": host.get("name"), "os": host.get("os"), "connected": bool(c.get("connected")),
                        "volume": vol.get("percent", 0), "muted": bool(vol.get("muted")),
                        "latency": cfg.get("latency", 0)})
    return sorted(out, key=lambda c: (not c["connected"], c["name"].lower()))


# ---------- avanzamento del brano ----------
# Snapcast non lo passa: Shairport Sync ne manda una copia in UDP (vedi enable_progress).
_progress = None          # (posizione, durata, istante di arrivo)


def parse_progress(packet):
    """Da un pacchetto "ssnc prgr" (inizio/adesso/fine in campioni a 44100 Hz) a (posizione, durata) in secondi."""
    try:
        start, now, end = (int(x) for x in packet[8:].decode("ascii").strip("\x00 ").split("/"))
    except ValueError:
        return None
    duration = ((end - start) % 2**32) / 44100
    position = ((now - start) % 2**32) / 44100
    if position > 2**31 / 44100:      # "adesso" di poco prima dell'inizio
        position = 0.0
    return (min(position, duration), duration) if 1 <= duration <= 6 * 3600 else None


def on_metadata(packet):
    global _progress
    kind = packet[:8]
    if kind == b"ssncprgr":
        p = parse_progress(packet)
        _progress = (*p, time.monotonic()) if p else None
    elif kind in (b"ssncpfls", b"ssncpend"):     # pausa, salto o fine: si aspetta il prossimo avanzamento
        _progress = None


def progress():
    if not _progress:
        return None
    position, duration, at = _progress
    position += time.monotonic() - at - buffer_ms() / 1000    # si sente dopo il buffer
    return (round(max(position, 0), 1), round(duration, 1)) if position <= duration + 3 else None


def listen_progress():
    try:
        sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        sock.bind(("127.0.0.1", int(CONFIG["progress_port"])))
    except OSError as e:
        print(f"avanzamento del brano non disponibile: {e}", flush=True)
        return
    while True:
        try:
            on_metadata(sock.recv(65535))
        except OSError:
            time.sleep(1)


def enable_progress():
    """Chiede a Shairport Sync la copia UDP, dentro il gruppo "metadata" della sua configurazione."""
    path = Path(CONFIG["shairport_conf"])
    if not path.is_file():
        return False
    text = path.read_text()
    if re.search(r"^\s*socket_port\s*=", text, re.M):      # già impostata (da RoomCast o da te)
        return False
    lines = ('\n\t// aggiunte da RoomCast: avanzamento del brano\n\tenabled = "yes";\n\tsocket_address = "127.0.0.1";\n'
             f'\tsocket_port = {int(CONFIG["progress_port"])};\n\tsocket_msglength = 65000;\n')
    group = re.search(r"^metadata\s*=\s*\{", text, re.M)
    if group:
        if re.search(r"^\s*enabled\s*=", text[group.end():].split("};")[0], re.M):
            lines = lines.replace('\tenabled = "yes";\n', "")
        new = text[:group.end()] + lines + text[group.end():]
    else:
        new = text + "\nmetadata =\n{" + lines + "};\n"
    backup = path.with_name(path.name + ".before-roomcast")
    if not backup.exists():
        backup.write_text(text)
    path.write_text(new)
    return True


# ---------- conteggio anonimo ----------
# Acceso in partenza, ma non si invia nulla finché l'avviso non è stato mostrato
# (configurazione, app o pagina web): da lì si può spegnere in qualsiasi momento.
NOTICE = ("Conteggio anonimo (acceso): ogni pochi minuti, e quando cambiano le stanze, si inviano un codice casuale, la versione e quante stanze\n"
          "sono collegate e in riproduzione. Niente titoli, nomi o indirizzi salvati. Lasciandolo acceso aiuti\n"
          "il progetto a crescere; puoi spegnerlo quando vuoi: sudo python3 /opt/roomcast/roomcast.py telemetry off")


def telemetry_file():
    return Path(CONFIG["data_dir"]) / "telemetry.json"


def telemetry_settings():
    try:
        t = json.loads(telemetry_file().read_text())
        return t if isinstance(t, dict) else {}
    except (OSError, ValueError):
        return {}


def telemetry_enabled():
    return telemetry_settings().get("enabled", True)


def telemetry_id():
    """Il codice casuale se si può inviare (acceso e avviso già mostrato), altrimenti None."""
    t = telemetry_settings()
    return t.get("id") if t.get("enabled") else None


def set_telemetry(on):
    """Registra la scelta, fatta dopo aver visto l'avviso."""
    f = telemetry_file()
    f.parent.mkdir(parents=True, exist_ok=True)
    # spegnendo si butta anche il codice: riaccendendo ne nasce uno nuovo
    f.write_text(json.dumps({"enabled": True, "id": telemetry_id() or os.urandom(16).hex()} if on else {"enabled": False}))


def telemetry_report():
    """Tutto quello che viene inviato: niente titoli, nomi o indirizzi."""
    rooms = playing = 0
    try:
        srv = snap(True)
        up = [c for c in clients_of(srv) if c["connected"]]
        rooms = len(up)
        if track_of(srv):
            playing = sum(1 for c in up if not c["muted"])
    except (OSError, RuntimeError, ValueError):
        pass
    return {"id": telemetry_id(), "version": VERSION, "rooms": min(rooms, 64), "playing": min(playing, 64)}


def send_telemetry(last=None, at=0.0):
    """Invia se sono cambiate le stanze o sono passati 5 minuti. Restituisce (ultimo invio, quando)."""
    if not telemetry_id():
        return None, 0.0
    report = telemetry_report()
    if report == last and time.monotonic() - at < 290:
        return last, at
    req = urllib.request.Request(CONFIG["telemetry_url"], json.dumps(report).encode(),
                                 {"Content-Type": "application/json", "User-Agent": "RoomCast"})
    urllib.request.urlopen(req, timeout=15).close()
    return report, time.monotonic()


def telemetry_loop():
    last, at = None, 0.0
    while True:
        try:
            last, at = send_telemetry(last, at)
        except (OSError, ValueError):
            pass
        time.sleep(30)


def track_of(srv):
    for st in srv.get("streams", []):
        m = (st.get("properties") or {}).get("metadata") or {}
        if st.get("status") != "playing":
            continue
        artist = m.get("artist")
        art = (m.get("artData") or {}).get("data")
        at = progress()
        return {"position": at[0] if at else 0, "duration": at[1] if at else 0, "title": m.get("title"), "album": m.get("album"),
                "artist": ", ".join(artist) if isinstance(artist, list) else artist,
                "cover": f"{len(art)}-{abs(hash((m.get('title'), m.get('album')))) % 10**8}" if art else None}
    return None


def cover_bytes():
    for st in snap().get("streams", []):
        ad = ((st.get("properties") or {}).get("metadata") or {}).get("artData") or {}
        if ad.get("data"):
            kind = "image/png" if ad.get("extension") == "png" else "image/jpeg"
            return base64.b64decode(ad["data"]), kind
    return None, None


# ---------- nome del server ----------
def server_name():
    try:
        name = (Path(CONFIG["data_dir"]) / "name.txt").read_text().strip()
    except OSError:
        name = ""
    return name or socket.gethostname()


# ---------- sistema dei dispositivi ----------
# snapclient dichiara «Windows 8» anche su 10 e 11: l'app comunica la versione vera.
def devices_path():
    return Path(CONFIG["data_dir"]) / "devices.json"


def load_devices():
    try:
        return json.loads(devices_path().read_text())
    except (OSError, ValueError):
        return {}


def os_name(cid, reported, known):
    return known.get(cid) or ("Windows" if reported == "Windows 8" else reported)


# ---------- servizio e configurazione ----------
def run(*cmd):
    try:
        p = subprocess.run(cmd, capture_output=True, text=True, timeout=40)
        return p.returncode, (p.stdout + p.stderr).strip()
    except (OSError, subprocess.TimeoutExpired) as e:
        return 1, str(e)


def service_active():
    if MAC_OS:
        return "started" in run("brew", "services", "info", CONFIG["service"])[1].lower()
    return run("systemctl", "is-active", CONFIG["service"])[1] == "active"


def service(op):
    if MAC_OS:
        return run("brew", "services", op, CONFIG["service"])
    return run("systemctl", op, CONFIG["service"])


def lan_ip():
    """Indirizzo del server nella rete di casa. Il connect UDP non invia niente: sceglie solo l'interfaccia."""
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("10.255.255.255", 1))
            return s.getsockname()[0]
    except OSError:
        return ""


def uptime():
    """Da quanto gira Snapcast (su macOS: da quanto gira RoomCast)."""
    if not MAC_OS:
        out = run("systemctl", "show", CONFIG["service"], "-p", "ActiveEnterTimestamp", "--value", "--timestamp=unix")[1]
        if re.fullmatch(r"@\d+", out):
            return max(0, int(time.time()) - int(out[1:]))
    return int(time.time() - STARTED)


def read_conf():
    try:
        return Path(CONFIG["snapserver_conf"]).read_text()
    except OSError:
        return ""


def buffer_ms():
    m = re.search(r"^buffer\s*=\s*(\d+)", read_conf(), re.M)
    return int(m.group(1)) if m else 1000


def airplay_name():
    m = re.search(r"^source\s*=\s*airplay://.*?[?&]devicename=([^&\n]*)", read_conf(), re.M)
    return m.group(1).strip() if m else None


def write_conf(pattern, replacement):
    path = Path(CONFIG["snapserver_conf"])
    text = read_conf()
    new, n = re.subn(pattern, lambda m: replacement(m), text, count=1, flags=re.M)
    if not n:
        raise RuntimeError("impostazione non trovata in snapserver.conf")
    path.write_text(new)
    return service("restart")


# ---------- gruppi (zone) ----------
def groups_path():
    return Path(CONFIG["data_dir"]) / "groups.json"


def load_groups():
    try:
        return json.loads(groups_path().read_text())
    except (OSError, ValueError):
        return []


def save_groups(groups):
    groups_path().parent.mkdir(parents=True, exist_ok=True)
    groups_path().write_text(json.dumps(groups))


# ---------- aggiornamenti ----------
LEVELS = ["feature", "fix", "hotfix", "breaking"]   # dal meno al più importante
_updates = {"t": 0, "v": None}


PACKAGE_HELPER = "/usr/share/roomcast/update"


def version_tuple(v):
    m = re.match(r"v?(\d+)\.(\d+)\.(\d+)", v or "")
    return tuple(int(x) for x in m.groups()) if m else (0, 0, 0)


def fetch(url, limit=80_000_000):
    req = urllib.request.Request(url, headers={"User-Agent": "RoomCast"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read(limit)


def release_notes(body):
    """Solo le novità del testo di rilascio: senza commenti, titoli Markdown e tabella dei file."""
    text = re.sub(r"<!--.*?-->", "", body, flags=re.S).replace("\r", "").split("\n## Download")[0]
    return re.sub(r"(?m)^#+\s*|[`*]", "", text).strip()[:4000]


def update_info(force=False):
    """Versioni pubblicate più nuove di questa; il livello è il più alto tra quelle saltate."""
    repo = CONFIG["update_repo"] or REPOSITORY
    if not repo:
        return None
    if not force and time.time() - _updates["t"] < 3600:
        return _updates["v"]
    releases = json.loads(fetch(f"{CONFIG['update_api']}/repos/{repo}/releases?per_page=30", 4_000_000))
    newer = sorted((r for r in releases if not r.get("draft") and not r.get("prerelease")
                    and version_tuple(r["tag_name"]) > version_tuple(VERSION)),
                   key=lambda r: version_tuple(r["tag_name"]), reverse=True)
    info = None
    if newer:
        def level(r):
            m = re.search(r"roomcast:level=(\w+)", r.get("body") or "")
            return m.group(1) if m and m.group(1) in LEVELS else "fix"
        info = {"version": newer[0]["tag_name"].lstrip("v"), "level": max(map(level, newer), key=LEVELS.index),
                "notes": release_notes(newer[0].get("body") or ""),
                "assets": {a["name"]: a["browser_download_url"] for a in newer[0].get("assets", [])}}
    _updates.update(t=time.time(), v=info)
    return info


def apply_update():
    if MAC_OS:
        raise RuntimeError("su macOS aggiorna rilanciando install-macos.sh")
    info = update_info(True)
    if not info:
        raise RuntimeError("nessun aggiornamento disponibile")
    if Path(PACKAGE_HELPER).exists():   # installato con apt: l'aggiornamento lo fa apt
        rc, out = run("systemd-run", "--collect", "--unit=roomcast-update-now", PACKAGE_HELPER)
        if rc:
            raise RuntimeError(out[-200:])
        return
    repo = CONFIG["update_repo"] or REPOSITORY
    name = f"roomcast-server-{info['version']}.tar.gz"
    prefix = f"{CONFIG['update_download']}/{repo}/releases/download/"
    urls = [info["assets"].get(name, ""), info["assets"].get("SHA256SUMS.txt", "")]
    if not all(u.lower().startswith(prefix.lower()) for u in urls):   # GitHub ignora le maiuscole
        raise RuntimeError("rilascio incompleto")
    data = fetch(urls[0])
    sums = dict(reversed(line.split()) for line in fetch(urls[1], 100_000).decode().splitlines() if line.strip())
    if sums.get(name) != hashlib.sha256(data).hexdigest():
        raise RuntimeError("file scaricato non valido")
    dest = Path(CONFIG["data_dir"]) / "update"
    shutil.rmtree(dest, ignore_errors=True)
    dest.mkdir(parents=True)
    with tarfile.open(fileobj=io.BytesIO(data), mode="r:gz") as tar:
        for member in tar.getmembers():
            parts = Path(member.name).parts
            if not (member.isfile() or member.isdir()) or member.name.startswith("/") or ".." in parts:
                raise RuntimeError("archivio non valido")
        tar.extractall(dest)
    # in un'unità a parte: l'installazione riavvia questo stesso servizio
    rc, out = run("systemd-run", "--collect", "--unit=roomcast-update", "bash", str(dest / "roomcast-server" / "install.sh"), "--update")
    if rc:
        raise RuntimeError(out[-200:])


def state():
    running = service_active()
    out = {"telemetry": telemetry_enabled(), "telemetryNotice": not telemetry_settings(), "roomcast": VERSION, "airplayName": airplay_name(), "buffer": buffer_ms(), "groups": load_groups(),
           "host": server_name(), "ip": lan_ip(), "running": running, "uptime": uptime() if running else 0,
           "clients": [], "track": None, "snapcast": ""}
    try:
        srv = snap()
        known, clients = load_devices(), clients_of(srv)
        for c in clients:
            c["os"] = os_name(c["id"], c["os"], known)
        out.update(clients=clients, track=track_of(srv),
                   snapcast=(srv.get("server", {}).get("snapserver") or {}).get("version") or "")
    except (OSError, RuntimeError, ValueError):
        # snapcast resta una stringa: un client che se l'aspetta non deve rompersi a server fermo
        out["error"] = "server audio non risponde" if running else "server audio fermo"
    return out


def act(b):
    a = b.get("action")
    if a in ("volume", "mute", "latency", "rename"):
        cid = str(b.get("id", ""))
        cur = next((c for c in clients_of(snap(True)) if c["id"] == cid), None)
        if not CID.fullmatch(cid) or not cur:
            raise ValueError("stanza non trovata")
        if a in ("volume", "mute"):
            pct = int(b["value"]) if a == "volume" else cur["volume"]
            muted = bool(b["value"]) if a == "mute" else cur["muted"]
            if not 0 <= pct <= 100:
                raise ValueError("volume fuori intervallo")
            rpc("Client.SetVolume", {"id": cid, "volume": {"percent": pct, "muted": muted}})
        elif a == "latency":
            ms = int(b["value"])
            if not -1000 <= ms <= 1000:
                raise ValueError("ritardo fuori intervallo")
            rpc("Client.SetLatency", {"id": cid, "latency": ms})
        else:
            name = str(b.get("value", "")).strip()
            if not NAME.fullmatch(name):
                raise ValueError("nome non valido")
            rpc("Client.SetName", {"id": cid, "name": name})
    elif a == "serverName":
        name = str(b.get("value", "")).strip()
        if not NAME.fullmatch(name):
            raise ValueError("nome non valido")
        Path(CONFIG["data_dir"]).mkdir(parents=True, exist_ok=True)
        (Path(CONFIG["data_dir"]) / "name.txt").write_text(name)
    elif a == "telemetry":
        set_telemetry(bool(b.get("value")))
        threading.Thread(target=lambda: telemetry_id() and send_telemetry(), daemon=True).start()
    elif a == "update":
        apply_update()
    elif a == "device":
        cid, name = str(b.get("id", "")), str(b.get("value", "")).strip()
        if not CID.fullmatch(cid) or not name or not NAME.fullmatch(name) or cid not in [c["id"] for c in clients_of(snap(True))]:
            raise ValueError("dispositivo non valido")
        known = load_devices()
        known[cid] = name
        devices_path().parent.mkdir(parents=True, exist_ok=True)
        devices_path().write_text(json.dumps(known))
    elif a == "service":
        if b.get("value") not in ("start", "stop", "restart"):
            raise ValueError("operazione non consentita")
        rc, out = service(b["value"])
        if rc:
            raise RuntimeError(out[-200:])
    elif a == "buffer":
        ms = int(b["value"])
        if not 100 <= ms <= 5000:
            raise ValueError("buffer fuori intervallo (100-5000)")
        write_conf(r"^buffer\s*=.*$", lambda m: f"buffer = {ms}")
    elif a == "airplayName":
        name = str(b.get("value", "")).strip()
        if not re.fullmatch(r"[A-Za-z0-9 _.-]{1,30}", name):
            raise ValueError("nome AirPlay: lettere, numeri, spazio . _ -")
        write_conf(r"^(source\s*=\s*airplay://.*?[?&]devicename=)[^&\n]*", lambda m: m.group(1) + name)
    elif a == "groups":
        groups = [{"name": str(g["name"])[:30], "rooms": [c for c in g["rooms"] if CID.fullmatch(c)]}
                  for g in b.get("value", [])[:12]]
        save_groups(groups)
    else:
        raise ValueError("azione sconosciuta")
    _status["t"] = 0


class Handler(BaseHTTPRequestHandler):
    server_version = "RoomCast/" + VERSION
    fails = {}

    def log_message(self, *a):
        pass

    def send(self, code, body, kind="application/json", extra=None):
        data = body if isinstance(body, bytes) else json.dumps(body).encode()
        self.send_response(code)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(data)

    def host_ok(self):
        """Difesa dal DNS rebinding: solo indirizzi IP, nomi locali o Tailscale."""
        host = (self.headers.get("Host") or "").rsplit(":", 1)[0].strip("[]").lower()
        return bool(re.fullmatch(r"[0-9.]+|[0-9a-f:]+|localhost|[a-z0-9-]+(\.local|\.lan|\.home|\.ts\.net)?", host))

    def authorized(self):
        if not CONFIG["password_hash"]:
            return True
        ip = self.client_address[0]
        n, until = self.fails.get(ip, (0, 0))
        if time.time() < until:
            return False
        pw = self.headers.get("X-RoomCast-Password")
        if pw is None:
            return False
        try:
            ok = check_password(base64.b64decode(pw).decode())
        except ValueError:
            ok = False
        self.fails[ip] = (0, 0) if ok else (n + 1, time.time() + 30 if n + 1 >= 8 else 0)
        return ok

    def do_GET(self):
        if not self.host_ok():
            return self.send(403, {"error": "host non consentito"})
        path = urlparse(self.path).path
        if path in STATIC:
            name, kind = STATIC[path]
            return self.send(200, (WEB / name).read_bytes(), kind)
        if path == "/room.sh":
            # l'indirizzo è quello con cui è stata chiesta la pagina (già controllato da host_ok)
            host = (self.headers.get("Host") or "").rsplit(":", 1)[0].strip("[]")
            script = (WEB / "room.sh").read_text().replace("__SERVER__", host, 1)
            return self.send(200, script.encode(), "text/x-shellscript; charset=utf-8")
        if path == "/api/hello":
            return self.send(200, {"roomcast": VERSION, "host": server_name(), "password": bool(CONFIG["password_hash"])})
        if not self.authorized():
            return self.send(401, {"error": "password richiesta"})
        if path == "/api/state":
            return self.send(200, state())
        if path == "/api/update":
            try:
                info = update_info("check=1" in self.path)
            except (OSError, ValueError, KeyError):
                info = None
            return self.send(200, {"current": VERSION, "update": info and {k: info[k] for k in ("version", "level", "notes")}})
        if path == "/api/cover":
            try:
                data, kind = cover_bytes()
            except (OSError, RuntimeError, ValueError):
                data = None
            return self.send(200, data, kind) if data else self.send(404, {"error": "nessuna copertina"})
        self.send(404, {"error": "non trovato"})

    def do_POST(self):
        # il Content-Type JSON obbliga il browser al preflight: niente richieste da altri siti
        if not self.host_ok() or self.headers.get("Content-Type") != "application/json":
            return self.send(403, {"error": "non consentito"})
        if not self.authorized():
            return self.send(401, {"error": "password richiesta"})
        try:
            size = int(self.headers.get("Content-Length", 0))
            body = json.loads(self.rfile.read(min(size, 16384)) or b"{}")
            with LOCK:
                act(body)
            self.send(200, {"ok": True})
        except ConnectionError:
            self.send(503, {"error": "server audio fermo"})
        except (ValueError, KeyError, TypeError, RuntimeError, OSError) as e:
            self.send(400, {"error": str(e)[:200]})


def main():
    threading.Thread(target=listen_progress, daemon=True).start()
    threading.Thread(target=telemetry_loop, daemon=True).start()
    server = ThreadingHTTPServer((CONFIG["bind"], int(CONFIG["port"])), Handler)
    print(f"RoomCast {VERSION} in ascolto su {CONFIG['bind']}:{CONFIG['port']}", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    import sys
    if len(sys.argv) > 1 and sys.argv[1] == "hash-password":
        import getpass
        print(hash_password(sys.stdin.readline().rstrip("\n") if not sys.stdin.isatty() else getpass.getpass()))
    elif len(sys.argv) > 2 and sys.argv[1] == "telemetry":
        set_telemetry(sys.argv[2] == "on")
    elif len(sys.argv) > 1 and sys.argv[1] == "telemetry-notice":
        if not telemetry_settings():
            print(NOTICE)
    elif len(sys.argv) > 1 and sys.argv[1] == "enable-progress":
        if enable_progress():
            print("Avanzamento del brano attivato: vale dal prossimo avvio dell'audio (sudo systemctl restart snapserver).")
    else:
        main()
