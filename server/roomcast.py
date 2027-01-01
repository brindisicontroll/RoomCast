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
from urllib.parse import parse_qs, quote, urlparse

VERSION = "0.0.0-dev"   # scritta da scripts/release.sh
REPOSITORY = ""           # "utente/repository", scritta da scripts/release.sh
CONFIG = {
    "bind": "0.0.0.0", "port": 8780,
    "password_hash": "",                      # vuoto = accesso libero in rete locale
    "snapcast_host": "127.0.0.1", "snapcast_port": 1705,
    "snapserver_conf": "/etc/snapserver.conf",
    "service": "snapserver",                  # unita' systemd o servizio brew
    "engine": "snapcast",                     # "beta" = rc-airplay + rc-server al posto di Shairport + Snapcast
    "beta_control_port": 4811,
    "data_dir": "/var/lib/roomcast",
    "update_repo": "",                        # vuoto = quello del rilascio
    "update_api": "https://api.github.com",
    "update_download": "https://github.com",
    "telemetry_url": "https://roomcast.brindisicontroll.eu/api/ping",
    "site_url": "https://roomcast.brindisicontroll.eu",   # per lo sblocco della beta chiusa
    "beta_service_key": "",               # chiave dell'addon Discord, per /api/v1/beta/validate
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


# ---------- motore beta (rc-server, controllo a righe su TCP) ----------
def beta_rpc(line):
    with socket.create_connection(("127.0.0.1", CONFIG["beta_control_port"]), timeout=3) as s:
        s.sendall((line + "\n").encode())
        data = json.loads(s.makefile("rb").readline())
    if isinstance(data, dict) and data.get("ok") is False:
        raise RuntimeError(data.get("error", "errore del motore beta"))
    return data


def beta_status():
    return beta_rpc("status")


_status = {"t": 0, "v": None}


def snap(force=False):
    if force or time.time() - _status["t"] > 0.8 or _status["v"] is None:
        v = beta_status() if CONFIG["engine"] == "beta" else rpc("Server.GetStatus")["server"]
        _status.update(t=time.time(), v=v)
    return _status["v"]


def clients_of(srv):
    if CONFIG["engine"] == "beta":
        # rc-server non sa ancora indirizzo e sistema operativo delle stanze
        out = [{**r, "host": None, "os": None} for r in srv.get("rooms", [])]
        return sorted(out, key=lambda c: (not c["connected"], c["name"].lower()))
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


def beta_file():
    return Path(CONFIG["data_dir"]) / "beta.json"


def beta_state():
    try:
        b = json.loads(beta_file().read_text())
        return b if isinstance(b, dict) else {}
    except (OSError, ValueError):
        return {}


BETA_CACHE_SECONDS = 180   # i "pochi minuti" concordati: scaduti senza una risposta valida dall'addon, la beta si blocca


def validate_beta_token(token):
    if not re.fullmatch(r"[A-Za-z0-9._-]{1,200}", token or ""):
        return False
    # urllib qui viene bloccato dal WAF di Cloudflare davanti al sito (impronta TLS riconosciuta
    # come bot, errore 1010): la stessa identica chiamata con curl passa, quindi si usa quello
    rc, out = run("curl", "-sS", "--max-time", "15", "-X", "POST",
                  f"{CONFIG['site_url']}/api/v1/beta/validate",
                  "-H", "Content-Type: application/json",
                  "-H", f"Authorization: Bearer {CONFIG['beta_service_key']}",
                  "--data-binary", json.dumps({"token": token}))
    if rc:
        raise OSError(out[-200:])
    res = json.loads(out)
    return bool(res.get("ok") and res.get("data", {}).get("valid"))


_beta_checking = False  # una sola ricontrolla in corso alla volta, mai due thread in parallelo

def _refresh_beta_in_background(token):
    global _beta_checking
    try:
        ok = validate_beta_token(token)
        state = beta_state()
        if state.get("token") == token:  # non sovrascrivere se nel frattempo è cambiato codice
            state["verified_at"], state["valid"] = time.time(), ok
            beta_file().write_text(json.dumps(state))
    except (urllib.error.URLError, OSError, ValueError):
        pass  # addon irraggiungibile: si riprova al prossimo giro, intanto resta il valore vecchio
    finally:
        _beta_checking = False


def beta_unlocked():
    """true se questo server ha un token beta valido ORA. Risponde subito con l'ultimo valore
    noto (mai un /state bloccato per secondi in attesa dell'addon su internet) e in parallelo
    lo ricontrolla online ogni pochi minuti; se l'addon non risponde per troppo tempo di fila,
    la beta si blocca da sola invece di restare sbloccata all'infinito."""
    global _beta_checking
    state = beta_state()
    token = state.get("token")
    if not token:
        return False
    age = time.time() - state.get("verified_at", 0)
    if age > BETA_CACHE_SECONDS and not _beta_checking:
        _beta_checking = True
        threading.Thread(target=_refresh_beta_in_background, args=(token,), daemon=True).start()
    if age > BETA_CACHE_SECONDS * 3:
        return False
    return bool(state.get("valid"))


def unlock_beta(token):
    if not validate_beta_token(token):
        raise ValueError("codice beta non valido")
    f = beta_file()
    f.parent.mkdir(parents=True, exist_ok=True)
    f.write_text(json.dumps({"token": token, "at": time.time(), "verified_at": time.time(), "valid": True}))


def download_beta_package():
    """Scarica dal sito il pacchetto del motore beta (rc-airplay + rc-server), autorizzato dal
    token beta già verificato con l'addon."""
    if MAC_OS:
        raise RuntimeError("il motore beta per ora è solo per Linux")
    token = beta_state().get("token")
    if not token:
        raise RuntimeError("nessun codice beta sbloccato: sblocca il codice nell'app prima")
    url = f"{CONFIG['site_url']}/api/beta/engine?ticket={quote(token)}&what=server-linux"
    try:
        data = fetch(url, 50_000_000)
    except urllib.error.HTTPError as e:
        raise RuntimeError("biglietto beta non valido" if e.code == 403 else f"sito non disponibile ({e.code})") from None
    dest = Path(BETA_PACKAGE_DIR)
    shutil.rmtree(dest, ignore_errors=True)
    dest.mkdir(parents=True)
    with tarfile.open(fileobj=io.BytesIO(data), mode="r:gz") as tar:
        for member in tar.getmembers():
            parts = Path(member.name).parts
            if not (member.isfile() or member.isdir()) or member.name.startswith("/") or ".." in parts:
                raise RuntimeError("archivio non valido")
        tar.extractall(dest)
    for name in ("install-beta.sh", "rc-airplay", "rc-server"):
        (dest / name).chmod(0o755)
    return dest


def beta_install_status_file():
    return Path(CONFIG["data_dir"]) / "beta-install.json"


def write_beta_install_status(state, message=""):
    f = beta_install_status_file()
    f.parent.mkdir(parents=True, exist_ok=True)
    f.write_text(json.dumps({"state": state, "message": message, "at": time.time()}))


def beta_install_status():
    try:
        s = json.loads(beta_install_status_file().read_text())
        return s if isinstance(s, dict) else None
    except (OSError, ValueError):
        return None


def install_beta_engine():
    """Scarica e installa il motore beta: lo chiede il client quando accende l'interruttore.
    In un'unità a parte perché install-beta.sh riavvia anche questo stesso servizio: lo script
    scrive lui stesso lo stato finale (done/error) in beta-install.json una volta ripartito."""
    if CONFIG["engine"] == "beta":
        return
    write_beta_install_status("downloading")
    try:
        dest = download_beta_package()
    except (RuntimeError, OSError) as e:
        write_beta_install_status("error", str(e))
        raise
    write_beta_install_status("installing")
    rc, out = run("systemd-run", "--collect", "--unit=roomcast-beta-install", "bash", str(dest / "install-beta.sh"))
    if rc:
        write_beta_install_status("error", out[-200:])
        raise RuntimeError(out[-200:])


def exit_beta_engine():
    """Torna a Snapcast + Shairport: lo chiede il client quando spegne l'interruttore.
    Come install_beta_engine, in un'unità a parte perché lo script riavvia questo servizio."""
    if CONFIG["engine"] != "beta":
        return
    script = Path(BETA_PACKAGE_DIR) / "install-beta.sh"
    if not script.exists():
        raise RuntimeError("pacchetto beta non trovato: riaccendi e poi spegni per riscaricarlo")
    write_beta_install_status("uninstalling")
    rc, out = run("systemd-run", "--collect", "--unit=roomcast-beta-uninstall", "bash", str(script), "--uninstall")
    if rc:
        write_beta_install_status("error", out[-200:])
        raise RuntimeError(out[-200:])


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
    if CONFIG["engine"] == "beta":
        # rc-airplay non manda ancora titolo/artista/copertina: solo "in riproduzione"
        return {"position": 0, "duration": 0, "title": None, "album": None, "artist": None, "cover": None} \
            if srv.get("source") else None
    for st in srv.get("streams", []):
        m = (st.get("properties") or {}).get("metadata") or {}
        if st.get("status") != "playing":
            continue
        # pipe (app, radio, Bluetooth) senza titolo: non è un brano, e non deve coprire quello dell'app
        if (st.get("uri") or {}).get("scheme") in ("pipe", "meta") and not (m.get("title") or m.get("artist")):
            continue
        artist = m.get("artist")
        art = (m.get("artData") or {}).get("data")
        at = progress()
        return {"position": at[0] if at else 0, "duration": at[1] if at else 0, "title": m.get("title"), "album": m.get("album"),
                "artist": ", ".join(artist) if isinstance(artist, list) else artist,
                "cover": f"{len(art)}-{abs(hash((m.get('title'), m.get('album')))) % 10**8}" if art else None}
    return None


def cover_bytes():
    if _cast["art"] and cast_active() and not track_of(snap()):
        return _cast["art"]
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
def run(*cmd, env=None):
    try:
        p = subprocess.run(cmd, capture_output=True, text=True, timeout=40, env=env)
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
    if CONFIG["engine"] == "beta":
        try:
            return beta_status().get("buffer_ms", 500)
        except OSError:
            return 500
    m = re.search(r"^buffer\s*=\s*(\d+)", read_conf(), re.M)
    return int(m.group(1)) if m else 1000


BETA_AIRPLAY_ENV = Path("/etc/roomcast/beta-airplay.env")


def airplay_name():
    if CONFIG["engine"] == "beta":
        try:
            m = re.search(r'^NAME=(.*)$', BETA_AIRPLAY_ENV.read_text(), re.M)
            return m.group(1).strip() if m else None
        except OSError:
            return None
    m = re.search(r"^source\s*=\s*airplay://.*?[?&]devicename=([^&\n]*)", read_conf(), re.M)
    return m.group(1).strip() if m else None


def set_beta_airplay_name(name):
    BETA_AIRPLAY_ENV.write_text(f"NAME={name}\n")
    run("systemctl", "restart", "rc-airplay")


def write_conf(pattern, replacement):
    path = Path(CONFIG["snapserver_conf"])
    text = read_conf()
    new, n = re.subn(pattern, lambda m: replacement(m), text, count=1, flags=re.M)
    if not n:
        raise RuntimeError("impostazione non trovata in snapserver.conf")
    path.write_text(new)
    return service("restart")


# ---------- audio in ingresso: app, Bluetooth, radio ----------
# Ognuna scrive in una sua pipe letta da Snapcast; il flusso "meta" suona la prima attiva,
# in quest'ordine: AirPlay, app, Bluetooth, radio. La configurazione cambia solo al primo uso.
FIFO_DIR = Path("/run/roomcast")
TMPFILES = Path("/etc/tmpfiles.d/roomcast.conf")
MIX = "RoomCast"
FIFOS = ("app", "bluetooth", "radio")
MAX_STATIONS = 30
URL = re.compile(r"^https?://[^\s\"'<>\\]{4,500}$")
PAIR_SECONDS = 120
TUNEIN = "https://opml.radiotime.com"
TUNEIN_ID = re.compile(r"^tunein:(s\d{1,12})$")
PCM_RATES = (44100, 48000, 88200, 96000)
_cast = {"proc": None, "info": {}, "art": None, "at": 0.0, "agent": ""}
_cast_lock = threading.Lock()
_radio = {"proc": None, "station": None}
_bt = {"procs": [], "path": None, "name": None, "pair_until": 0.0}


def stations_path():
    return Path(CONFIG["data_dir"]) / "radio.json"


def load_stations():
    try:
        return json.loads(stations_path().read_text())
    except (OSError, ValueError):
        return []


def save_stations(items):
    out = []
    for item in items[:MAX_STATIONS]:
        name, url = str(item["name"]).strip(), str(item["url"]).strip()
        if not name or not NAME.fullmatch(name) or not (URL.fullmatch(url) or TUNEIN_ID.fullmatch(url)):
            raise ValueError("stazione non valida: servono un nome e un indirizzo http o https")
        out.append({"name": name, "url": url})
    stations_path().parent.mkdir(parents=True, exist_ok=True)
    stations_path().write_text(json.dumps(out))


def station_name(text):
    return re.sub(r"[<>\"\\\x00-\x1f]", "", str(text or "")).strip()[:40]


def tunein_search(query):
    """Le stazioni di TuneIn che corrispondono. Le ricerche escono di casa: vanno a TuneIn."""
    query = query.strip()[:60]
    if len(query) < 2:
        return []
    body = json.loads(fetch(f"{TUNEIN}/Search.ashx?filter=s&render=json&query={quote(query)}", 2_000_000))["body"]
    found = [{"name": station_name(x.get("text")), "url": "tunein:" + x.get("guide_id", ""), "info": str(x.get("subtext") or "")[:80]}
             for x in body if x.get("item") == "station"]
    return [x for x in found if x["name"] and TUNEIN_ID.fullmatch(x["url"])][:20]


def stream_url(url):
    """L'indirizzo da suonare: per TuneIn si chiede ogni volta, perché cambia; le liste si aprono."""
    m = TUNEIN_ID.fullmatch(url)
    if m:
        body = json.loads(fetch(f"{TUNEIN}/Tune.ashx?render=json&id={m.group(1)}", 200_000)).get("body", [])
        url = next((str(x["url"]) for x in body if str(x.get("url", "")).startswith("http") and "notcompatible" not in x["url"]), "")
        if not url:
            raise RuntimeError("questa stazione TuneIn non si può ascoltare fuori da TuneIn")
    if re.search(r"\.(pls|m3u)(\?|$)", url, re.I):
        found = re.search(r"https?://[^\s\"']+", fetch(url, 100_000).decode(errors="ignore"))
        url = found.group(0) if found else ""
    if not URL.fullmatch(url):
        raise ValueError("indirizzo della radio non valido")
    return url


def missing(kind):
    """Il motivo per cui la sorgente non si può usare qui, oppure None."""
    if MAC_OS or not Path("/run/systemd/system").is_dir():
        return "serve un server Linux con systemd"
    need = ["ffmpeg", "bluetoothctl", "bluealsa-cli"] if kind == "bluetooth" else ["ffmpeg"]
    lost = [n for n in need if not shutil.which(n)]
    if lost:
        return "manca " + ", ".join(lost) + ": sudo apt install ffmpeg bluez bluez-alsa-utils"
    if kind == "bluetooth" and not any(Path("/sys/class/bluetooth").glob("hci*")):
        return "questo server non ha il Bluetooth"
    return None


def fifo_path(name):
    """rc-server (motore beta) legge le pipe con il suffisso .pcm, come quella di rc-airplay."""
    return FIFO_DIR / (f"{name}.pcm" if CONFIG["engine"] == "beta" else name)


def config_mixed():
    return bool(re.search(rf"^source\s*=\s*meta:///.*[?&]name={MIX}\b", read_conf(), re.M))


def sources_ready():
    # non basta che la configurazione sia giusta: il motore beta cancella /run/roomcast
    # (è una RuntimeDirectory di systemd) quando si ferma, le pipe vanno ricreate quando serve
    if CONFIG["engine"] == "beta":
        return all(fifo_path(f).is_fifo() for f in FIFOS)
    return config_mixed() and all((FIFO_DIR / f).is_fifo() for f in FIFOS)


def mixed_conf(text):
    """snapserver.conf con le pipe e il flusso meta dopo la prima sorgente."""
    m = re.search(r"^source\s*=\s*(\S+).*$", text, re.M)
    first = m and re.search(r"[?&]name=([^&]+)", m.group(1))
    if not first:
        raise RuntimeError("non trovo la sorgente audio in snapserver.conf")
    extra = ("\n# aggiunte da RoomCast: audio da app, Bluetooth e radio\n"
             + "".join(f"source = pipe://{FIFO_DIR}/{f}?name={f.capitalize()}&mode=read\n" for f in FIFOS)
             + f"source = meta:///{first.group(1)}/App/Bluetooth/Radio?name={MIX}")
    return text[:m.end()] + extra + text[m.end():]


def enable_sources():
    if sources_ready():
        return
    if CONFIG["engine"] == "beta":
        # rc-server (unità beta) tiene già le pipe app/bluetooth/radio aperte in lettura da solo:
        # qui bastano i file, senza riavviare né toccare la configurazione di Snapcast.
        TMPFILES.write_text(f"d {FIFO_DIR} 0755 root root -\n" + "".join(f"p {fifo_path(f)} 0660 root root -\n" for f in FIFOS))
        rc, out = run("systemd-tmpfiles", "--create", str(TMPFILES))
        if rc:
            raise RuntimeError(out[-200:])
        return
    TMPFILES.write_text(f"d {FIFO_DIR} 0755 root root -\n" + "".join(f"p {FIFO_DIR}/{f} 0644 root root -\n" for f in FIFOS))
    rc, out = run("systemd-tmpfiles", "--create", str(TMPFILES))
    if rc:
        raise RuntimeError(out[-200:])
    if config_mixed():
        return  # la configurazione di Snapcast va già bene: mancavano solo le pipe (ricreate sopra)
    path = Path(CONFIG["snapserver_conf"])
    old = read_conf()
    new = mixed_conf(old)
    path.with_name(path.name + ".before-sources").write_text(old)
    path.write_text(new)
    service("restart")
    time.sleep(3)
    if not service_active():      # mai lasciare la casa senza audio
        path.write_text(old)
        service("restart")
        raise RuntimeError("Snapcast non accetta la nuova configurazione: rimessa quella di prima")
    _status["t"] = 0
    follow_mix()


def follow_mix():
    """Le stanze (anche quelle nuove) devono ascoltare il flusso che unisce le sorgenti.
    Col motore beta rc-server unisce le sorgenti da solo: non c'è niente da far seguire."""
    if CONFIG["engine"] == "beta" or not sources_ready():
        return
    for g in snap().get("groups", []):
        if g.get("stream_id") != MIX:
            rpc("Group.SetStream", {"id": g["id"], "stream_id": MIX})


def open_fifo(name):
    """Snapcast apre la pipe solo a tratti: in lettura e scrittura non si resta bloccati né si riceve SIGPIPE.
    (rc-server la tiene sempre aperta in lettura: aprirla anche qui non fa danno.)"""
    return os.open(fifo_path(name), os.O_RDWR)


def stop_proc(p):
    if p and p.poll() is None:
        p.terminate()
        try:
            p.wait(3)
        except subprocess.TimeoutExpired:
            p.kill()
            p.wait()


def ffmpeg_cmd(source):
    return ["ffmpeg", "-nostdin", "-loglevel", "error", *source, "-vn", "-f", "s16le", "-ar", "48000", "-ac", "2", "pipe:1"]


def start_into(name, source, stdin):
    fd = open_fifo(name)
    try:
        return subprocess.Popen(ffmpeg_cmd(source), stdin=stdin, stdout=fd, stderr=subprocess.DEVNULL)
    finally:
        os.close(fd)


# --- audio mandato da un'app (un computer che «trasmette» alle stanze) ---
def cast_source(query):
    """Parametri di ffmpeg per il corpo della richiesta: PCM dichiarato oppure un file o flusso riconosciuto da solo."""
    q = {k: v[0] for k, v in parse_qs(query).items()}
    if q.get("format") != "s16le":
        # senza il formato dichiarato, ffmpeg analizza il flusso prima di partire: di default
        # aspetta fino a 5 secondi di dati, un ritardo enorme per un cast live. Qui bastano pochi KB.
        return ["-analyzeduration", "1000000", "-probesize", "262144", "-protocol_whitelist", "pipe", "-i", "pipe:0"]
    rate, channels = int(q.get("rate", 44100)), int(q.get("channels", 2))
    if rate not in PCM_RATES or channels not in (1, 2):
        raise ValueError("formato PCM non valido")
    return ["-f", "s16le", "-ar", str(rate), "-ac", str(channels), "-i", "pipe:0"]


def body_chunks(rfile, headers):
    """Il corpo a pezzi, chunked o con Content-Length. Se si interrompe a metà solleva ConnectionError."""
    def exactly(n):
        while n:
            data = rfile.read1(min(n, 16384))
            if not data:
                raise ConnectionError("trasmissione interrotta")
            n -= len(data)
            yield data

    if headers.get("Transfer-Encoding", "").lower() == "chunked":
        while True:
            line = rfile.readline(64)
            if not line.endswith(b"\n"):
                raise ConnectionError("trasmissione interrotta")
            size = int(line.split(b";")[0], 16)
            if not size:
                return
            yield from exactly(size)
            rfile.readline(8)
    else:
        yield from exactly(int(headers.get("Content-Length", 0)))


def cast_active():
    return _cast["proc"] is not None and _cast["proc"].poll() is None


def cast_stop():
    with _cast_lock:
        p = _cast["proc"]
        _cast["proc"] = None           # titolo e copertina restano: l'app li manda prima del flusso
    stop_proc(p)


def cast_start(source):
    reason = missing("cast")
    if reason:
        raise RuntimeError(reason)
    enable_sources()
    radio_stop()
    cast_stop()           # trasmette uno alla volta: l'ultimo arrivato prende il posto
    proc = start_into("app", source, subprocess.PIPE)
    with _cast_lock:
        _cast["proc"] = proc
    return proc


# parti di uno User-Agent che dicono con cosa è fatto il programma, non come si chiama
GENERIC_AGENTS = {"mozilla", "applewebkit", "chrome", "chromium", "electron", "safari", "gecko", "firefox", "edg", "version", "mobile",
                  "python", "python-urllib", "python-requests", "curl", "wget", "node", "undici", "axios", "okhttp", "dart", "lavf", "ffmpeg", "go-http-client"}


def app_name(value):
    """Il nome dell'app, ripulito: si mostra così com'è su tutti gli schermi."""
    return re.sub(r"[^\w .+&'-]", "", str(value or "")).strip()[:40]


def agent_app(agent):
    """Il primo nome in uno User-Agent che non sia una libreria o un browser, altrimenti niente."""
    for name in re.findall(r"([A-Za-z][\w.+-]*)/[\w.]+", re.sub(r"\([^)]*\)", " ", agent or "")):
        if name.lower() not in GENERIC_AGENTS:
            return app_name(name)
    return ""


def cast_info(b):
    """Titolo e copertina di quello che l'app sta trasmettendo."""
    info = {k: str(b.get(k) or "")[:200] for k in ("title", "artist", "album")}
    info["app"] = app_name(b.get("app"))
    info["position"] = max(0.0, float(b.get("position") or 0))
    info["duration"] = max(0.0, float(b.get("duration") or 0))
    art = None
    if b.get("cover"):
        data = base64.b64decode(str(b["cover"]), validate=True)
        kind = "image/png" if data.startswith(b"\x89PNG") else "image/jpeg" if data.startswith(b"\xff\xd8") else None
        if not kind or len(data) > 300_000:
            raise ValueError("copertina: JPEG o PNG fino a 300 kB")
        art = (data, kind)
    _cast.update(info=info, art=art if art or "cover" in b else _cast["art"], at=time.monotonic())


def cast_track():
    i = _cast["info"]
    if not cast_active() or not i.get("title"):
        return None
    position = i["position"] + time.monotonic() - _cast["at"] - buffer_ms() / 1000 if i["duration"] else 0
    art = _cast["art"]
    return {"position": round(min(max(position, 0), i["duration"]), 1), "duration": i["duration"], "title": i["title"],
            "album": i["album"], "artist": i["artist"], "cover": f"app-{len(art[0])}-{abs(hash(art[0])) % 10**8}" if art else None}


# --- radio ---
def radio_stop():
    stop_proc(_radio["proc"])
    _radio.update(proc=None, station=None)


def radio_play(name, url):
    reason = missing("radio")
    if reason:
        raise RuntimeError(reason)
    enable_sources()
    cast_stop()
    radio_stop()
    source = ["-protocol_whitelist", "http,https,tcp,tls,crypto", "-rw_timeout", "15000000", "-i", stream_url(url)]
    proc = start_into("radio", source, subprocess.DEVNULL)
    time.sleep(2)
    if proc.poll() is not None:
        raise RuntimeError("la radio non risponde o l'indirizzo non è un flusso audio")
    _radio.update(proc=proc, station={"name": name, "url": url})


def radio_state():
    on = _radio["proc"] is not None and _radio["proc"].poll() is None
    return {"unavailable": missing("radio"), "playing": _radio["station"] if on else None, "stations": load_stations()}


# --- Bluetooth in ingresso ---
def bt_env():
    """"bluetooth_dbus": il Bluetooth è di un'altra macchina (es. l'host di un container) e si usa dal suo D-Bus."""
    bus = CONFIG.get("bluetooth_dbus")
    return {**os.environ, "DBUS_SYSTEM_BUS_ADDRESS": bus} if bus else None


def bt_run(*cmd):
    return run(*cmd, env=bt_env())


def bt_takeover(op):
    """"bluetooth_takeover": ricevitori Bluetooth già presenti, fermi finché il Bluetooth di RoomCast è acceso."""
    for unit in CONFIG.get("bluetooth_takeover", []):
        if op == "start" or run("systemctl", "is-active", unit)[1] == "active":
            run("systemctl", op, unit)


def bt_flag():
    return Path(CONFIG["data_dir"]) / "bluetooth.on"


def bt_stop_audio():
    for p in _bt["procs"]:
        stop_proc(p)
    _bt.update(procs=[], path=None, name=None)


def bt_enable(on):
    if not on:
        was_on = bt_flag().exists()
        bt_flag().unlink(missing_ok=True)
        bt_stop_audio()
        bt_run("bluetoothctl", "discoverable", "off")
        bt_run("bluetoothctl", "pairable", "off")
        if was_on:
            bt_takeover("start")
        return
    reason = missing("bluetooth")
    if reason:
        raise RuntimeError(reason)
    if not CONFIG.get("bluetooth_dbus"):       # Bluetooth di questa macchina: si accendono i suoi servizi
        rc, out = run("systemctl", "enable", "--now", "bluetooth", "bluealsa")
        if rc:
            run("systemctl", "disable", "--now", "bluetooth", "bluealsa")   # non lasciare servizi che falliscono a ogni avvio
            print(f"bluetooth: {out}", flush=True)
            raise RuntimeError("Il Bluetooth non parte su questo server: serve un adattatore usabile dal sistema "
                               "(in un container o in una macchina virtuale di solito non lo è)")
    rc, out = bt_run("bluetoothctl", "power", "on")
    if rc:
        raise RuntimeError("nessun adattatore Bluetooth acceso")
    enable_sources()
    bt_flag().parent.mkdir(parents=True, exist_ok=True)
    bt_flag().write_text("on")
    bt_takeover("stop")


def bt_pair():
    """Per due minuti il server si fa trovare e accetta un telefono. Fuori da lì non accetta nessuno."""
    if not bt_flag().exists():
        bt_enable(True)
    if time.time() < _bt["pair_until"]:
        return
    _bt["pair_until"] = time.time() + PAIR_SECONDS
    threading.Thread(target=pairing_window, daemon=True).start()


def pairing_window():
    p = subprocess.Popen(["bluetoothctl"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, env=bt_env())

    def say(*lines):
        try:
            p.stdin.write("".join(x + "\n" for x in lines).encode())
            p.stdin.flush()
        except (OSError, ValueError):
            pass

    def answer():
        seen = b""
        while True:
            chunk = os.read(p.stdout.fileno(), 4096)
            if not chunk:
                return
            seen = (seen + chunk)[-600:]
            if b"(yes/no)" in seen:
                say("yes")
                seen = b""
            for mac in re.findall(rb"Device ((?:[0-9A-F]{2}:){5}[0-9A-F]{2}) Paired: yes", seen):
                say("trust " + mac.decode())
                seen = b""

    threading.Thread(target=answer, daemon=True).start()
    try:
        say("agent off", "agent NoInputNoOutput", "default-agent", f"system-alias {MIX} {server_name()}"[:60],
            "pairable on", "discoverable on")
        time.sleep(PAIR_SECONDS)
        say("discoverable off", "pairable off", "quit")
        p.wait(5)
    finally:
        stop_proc(p)


def parse_bt_pcm(listing):
    """Il primo telefono che sta mandando audio (A2DP) tra i percorsi di bluealsa-cli."""
    for line in listing.split():
        m = re.fullmatch(r"/org/bluealsa/hci\d+/dev_([0-9A-F_]{17})/a2dpsnk/source", line)
        if m:
            return line, m.group(1).replace("_", ":")
    return None, None


def bt_follow():
    """Collega l'audio del telefono alla pipe, e stacca quando se ne va."""
    path, mac = parse_bt_pcm(bt_run("bluealsa-cli", "list-pcms")[1])
    alive = _bt["procs"] and all(p.poll() is None for p in _bt["procs"])
    if alive and path == _bt["path"]:
        return
    bt_stop_audio()
    if not path:
        return
    bt_run("bluealsa-cli", "soft-volume", path, "y")      # vale il volume scelto sul telefono, non il massimo
    info = bt_run("bluealsa-cli", "info", path)[1]
    rate = re.search(r"^(?:Rate|Sampling):\s*(\d+)", info, re.M)
    src = subprocess.Popen(["bluealsa-cli", "open", path], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, env=bt_env())
    out = start_into("bluetooth", ["-f", "s16le", "-ar", rate.group(1) if rate else "44100", "-ac", "2", "-i", "pipe:0"], src.stdout)
    src.stdout.close()
    name = re.search(r"^\s*Name:\s*(.+)$", bt_run("bluetoothctl", "info", mac)[1], re.M)
    _bt.update(procs=[out, src], path=path, name=name.group(1) if name else mac)


def bt_state():
    return {"unavailable": missing("bluetooth"), "enabled": bt_flag().exists(), "device": _bt["name"],
            "pairing": max(0, int(_bt["pair_until"] - time.time()))}


def sources_loop():
    while True:
        try:
            with LOCK:
                if bt_flag().exists() and not missing("bluetooth"):
                    bt_takeover("stop")     # dopo un riavvio ripartirebbero insieme a noi
                    bt_follow()
                follow_mix()
        except (OSError, RuntimeError, ValueError) as e:
            print(f"sorgenti: {e}", flush=True)
        time.sleep(3)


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
BETA_PACKAGE_DIR = "/opt/roomcast/beta-package"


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
           "clients": [], "track": None, "snapcast": "", "radio": radio_state(), "bluetooth": bt_state(),
           "cast": {"unavailable": missing("cast"), "active": cast_active(),
                    "app": (_cast["info"].get("app") or _cast["agent"]) if cast_active() else ""}, "sourcesReady": sources_ready(), "beta": beta_unlocked(),
           "betaEngine": CONFIG["engine"] == "beta", "betaInstall": beta_install_status()}
    try:
        srv = snap()
        known, clients = load_devices(), clients_of(srv)
        for c in clients:
            c["os"] = os_name(c["id"], c["os"], known)
        out.update(clients=clients, track=track_of(srv) or cast_track(),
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
        beta = CONFIG["engine"] == "beta"
        if a in ("volume", "mute"):
            pct = int(b["value"]) if a == "volume" else cur["volume"]
            muted = bool(b["value"]) if a == "mute" else cur["muted"]
            if not 0 <= pct <= 100:
                raise ValueError("volume fuori intervallo")
            if beta:
                beta_rpc(f"volume {cid} {pct}")
                beta_rpc(f"mute {cid} {1 if muted else 0}")
            else:
                rpc("Client.SetVolume", {"id": cid, "volume": {"percent": pct, "muted": muted}})
        elif a == "latency":
            ms = int(b["value"])
            if not -1000 <= ms <= 1000:
                raise ValueError("ritardo fuori intervallo")
            beta_rpc(f"latency {cid} {ms}") if beta else rpc("Client.SetLatency", {"id": cid, "latency": ms})
        else:
            if beta:
                raise ValueError("il cambio nome non è ancora disponibile con il motore beta")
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
    elif a == "betaUnlock":
        unlock_beta(str(b.get("value", "")))
    elif a == "betaDownload":
        download_beta_package()
    elif a == "betaEngine":
        if bool(b.get("value")):
            install_beta_engine()
        else:
            exit_beta_engine()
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
        beta_rpc(f"buffer {ms}") if CONFIG["engine"] == "beta" else write_conf(r"^buffer\s*=.*$", lambda m: f"buffer = {ms}")
    elif a == "airplayName":
        name = str(b.get("value", "")).strip()
        if not re.fullmatch(r"[A-Za-z0-9 _.-]{1,30}", name):
            raise ValueError("nome AirPlay: lettere, numeri, spazio . _ -")
        if CONFIG["engine"] == "beta":
            set_beta_airplay_name(name)
        else:
            write_conf(r"^(source\s*=\s*airplay://.*?[?&]devicename=)[^&\n]*", lambda m: m.group(1) + name)
    elif a == "castInfo":
        cast_info(b)
    elif a == "castStop":
        cast_stop()
    elif a == "radioPlay":
        url = str(b.get("value", ""))
        station = next((x for x in load_stations() if x["url"] == url), None)
        if not station and TUNEIN_ID.fullmatch(url):      # trovata con la ricerca, senza salvarla
            station = {"name": station_name(b.get("name")) or "TuneIn", "url": url}
        if not station:
            raise ValueError("stazione non trovata")
        radio_play(station["name"], station["url"])
    elif a == "radioStop":
        radio_stop()
    elif a == "stations":
        save_stations(b.get("value", []))
    elif a == "bluetooth":
        bt_enable(bool(b.get("value")))
    elif a == "bluetoothPair":
        bt_pair()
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
            return self.send(200, {"roomcast": VERSION, "host": server_name(), "password": bool(CONFIG["password_hash"]), "cast": missing("cast") is None})
        if not self.authorized():
            return self.send(401, {"error": "password richiesta"})
        if path == "/api/state":
            return self.send(200, state())
        if path == "/api/radio/search":
            query = parse_qs(urlparse(self.path).query).get("q", [""])[0]
            try:
                return self.send(200, {"stations": tunein_search(query)})
            except (OSError, ValueError, KeyError):
                return self.send(502, {"error": "TuneIn non risponde"})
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

    def cast(self, query):
        """L'app manda l'audio nel corpo della richiesta: la risposta arriva quando la trasmissione finisce."""
        self.close_connection = True
        # il tipo audio obbliga il browser al preflight, come il JSON dei comandi
        kind = (self.headers.get("Content-Type") or "").lower()
        if not self.host_ok() or not (kind.startswith("audio/") or kind == "application/octet-stream"):
            return self.send(403, {"error": "non consentito"})
        if not self.authorized():
            return self.send(401, {"error": "password richiesta"})
        proc = None
        try:
            source = cast_source(query)
            _cast["agent"] = app_name(parse_qs(query).get("app", [""])[0]) or agent_app(self.headers.get("User-Agent"))
            # poco margine in rete: chi trasmette va al passo della musica e la pausa è pronta
            self.connection.setsockopt(socket.SOL_SOCKET, socket.SO_RCVBUF, 65536)
            self.connection.settimeout(60)
            if (self.headers.get("Expect") or "").lower() == "100-continue":
                self.wfile.write(b"HTTP/1.1 100 Continue\r\n\r\n")
            with LOCK:
                proc = cast_start(source)
            for data in body_chunks(self.rfile, self.headers):
                proc.stdin.write(data)
                proc.stdin.flush()
            proc.stdin.close()
            proc.wait()                   # fine regolare: si suona fino in fondo
            code, out = (200, {"ok": True}) if proc.returncode == 0 else (400, {"error": "audio non riconosciuto o trasmissione fermata"})
        except ValueError as e:
            code, out = 400, {"error": str(e)[:200]}
        except BrokenPipeError:           # fermata da castStop o da un altro che trasmette
            code, out = 409, {"error": "trasmissione fermata"}
        except (RuntimeError, OSError) as e:
            code, out = 503, {"error": str(e)[:200]}
        finally:
            if proc and _cast["proc"] is proc:
                cast_stop()
            elif proc:
                stop_proc(proc)
        try:
            self.send(code, out)
        except OSError:
            pass

    def do_POST(self):
        url = urlparse(self.path)
        if url.path == "/api/cast":
            return self.cast(url.query)
        # il Content-Type JSON obbliga il browser al preflight: niente richieste da altri siti
        if not self.host_ok() or self.headers.get("Content-Type") != "application/json":
            return self.send(403, {"error": "non consentito"})
        if not self.authorized():
            return self.send(401, {"error": "password richiesta"})
        try:
            size = int(self.headers.get("Content-Length", 0))
            body = json.loads(self.rfile.read(min(size, 524288)) or b"{}")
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
    threading.Thread(target=sources_loop, daemon=True).start()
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
    elif len(sys.argv) > 1 and sys.argv[1] == "beta-download":
        try:
            dest = download_beta_package()
            print(f"Pacchetto beta scaricato in {dest}. Per installarlo: sudo {dest}/install-beta.sh")
        except (RuntimeError, OSError) as e:
            print(f"Scarico del pacchetto beta non riuscito: {e}")
            sys.exit(1)
    else:
        main()
