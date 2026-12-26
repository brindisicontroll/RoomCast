#!/usr/bin/env python3
"""Genera le pagine del sito ufficiale in site/ (italiano in radice, inglese in site/en/).
Si modifica qui, poi: python3 scripts/site.py"""
import hashlib
import re
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent / "site"
GH = "https://github.com/brindisicontroll/roomcast"
# True: link a GitHub e alle guide. I download restano serviti dal sito (cartella downloads/).
PUBLIC_REPO = True

T = {
 "it": dict(
  lang="it", other="English", title="RoomCast — la stessa musica, in ogni stanza",
  desc="Multiroom libero con AirPlay, sincronizzato. Windows, Linux, Raspberry Pi, Android.",
  how="Come funziona", features="Funzioni", download="Scarica", claim="La stessa musica,<br>in ogni stanza.",
  lead="Multiroom libero con AirPlay, sincronizzato.<br>Windows · Linux · Raspberry Pi · Android", getwin="Scarica per Windows", server="Installa il server",
  howt="Premi AirPlay, suona in tutta la casa.", howi="RoomCast trasforma i computer e le casse che hai già in un impianto sincronizzato. Niente abbonamenti, cloud o account: resta tutto nella tua rete.",
  steps=[("Un server", "Un Raspberry Pi o un computer Linux sempre acceso riceve la musica."), ("Le stanze", "Aggiungi PC Windows, telefoni Android o altri Raspberry: ognuno diventa una cassa."), ("La musica", "Scegli il server da AirPlay su iPhone o Mac. Le stanze partono insieme.")],
  featt="Tutta la casa da una finestra.",
  feats=[("Trova il server da sola", "Nessun indirizzo da scrivere."), ("Stanze a colpo d'occhio", "Volume, muto, nome e un volume di gruppo che mantiene le proporzioni."), ("Zone", "Raggruppa le stanze: zona giorno, zona notte."), ("Brano in riproduzione", "Titolo, artista e copertina."), ("Sincronia", "Buffer e ritardo per stanza, per togliere l'eco."), ("Scorciatoie globali", "Ctrl+Alt con frecce, M e R."), ("Accesso a tua scelta", "Con password, oppure libero nella rete di casa."), ("Telecomando web", "Dal browser di qualsiasi dispositivo di casa."), ("Aggiornamenti", "L'app avvisa quando esce una versione nuova; quelle urgenti vanno installate.")],
  gal=[("home", "Le stanze"), ("server", "Gestione del server"), ("welcome", "Primo avvio"), ("settings", "Impostazioni")], demo="Le schermate usano dati di esempio.",
  dlt="Scarica RoomCast", dli="Gratuito e a codice aperto (GPL-3.0). Comincia dal server, poi aggiungi le stanze.",
  rows=[("Server", "Raspberry Pi, Debian o Ubuntu. Scarica l'archivio, estrailo e avvia lo script.", "<pre>tar -xzf roomcast-server*.tar.gz\ncd roomcast-server\nsudo ./install.sh</pre>", "downloads/roomcast-server.tar.gz", "Scarica il server"),
        ("Windows", "App completa: telecomando e cassa.", "", "downloads/RoomCast-Setup.exe", "Scarica il file .exe"),
        ("Android", "Telecomando e cassa sul telefono. Va consentita l'installazione da origini esterne.", "", "downloads/RoomCast.apk", "Scarica il file .apk"),
        ("Stanza Raspberry / Linux", "Un comando, mettendo l'indirizzo del tuo server.", "<pre>curl -fsSL http://&lt;server&gt;:8780/room.sh | sudo bash</pre>", "", "")],
  smart="L'installer Windows non è ancora firmato: se compare SmartScreen scegli «Ulteriori informazioni», poi «Esegui comunque».",
  sec="Pensato per la rete di casa: non esporre il server su internet. Da fuori casa usa una VPN.",
  foot="Motore audio: Snapcast. AirPlay: Shairport Sync. AirPlay, iPhone e Mac sono marchi di Apple.", privacy="Privacy", docs="Guide", docsurl=GH + "/tree/main/docs/it"),
 "en": dict(
  lang="en", other="Italiano", title="RoomCast — the same music, in every room",
  desc="Free, synchronized multiroom with AirPlay. Windows, Linux, Raspberry Pi, Android.",
  how="How it works", features="Features", download="Download", claim="The same music,<br>in every room.",
  lead="Free, synchronized multiroom with AirPlay.<br>Windows · Linux · Raspberry Pi · Android", getwin="Download for Windows", server="Install the server",
  howt="Press AirPlay, hear it all over the house.", howi="RoomCast turns the computers and speakers you already own into a synchronized system. No subscriptions, cloud or accounts: everything stays on your network.",
  steps=[("One server", "An always-on Raspberry Pi or Linux computer receives the music."), ("The rooms", "Add Windows PCs, Android phones or more Raspberry Pis: each becomes a speaker."), ("The music", "Pick the server from AirPlay on your iPhone or Mac. All rooms start together.")],
  featt="The whole house in one window.",
  feats=[("Finds the server itself", "No address to type."), ("Every room at a glance", "Volume, mute, name, and a group volume that keeps the balance."), ("Zones", "Group rooms: downstairs, upstairs."), ("Now playing", "Title, artist and cover art."), ("Sync", "Buffer and per-room delay to remove echo."), ("Global shortcuts", "Ctrl+Alt with arrows, M and R."), ("Your choice of access", "Password protected, or open on your home network."), ("Web remote", "From the browser of any device at home."), ("Updates", "The app tells you about new versions; urgent ones are required.")],
  gal=[("home", "Rooms"), ("server", "Server management"), ("welcome", "First run"), ("settings", "Settings")], demo="Screenshots use sample data.",
  dlt="Download RoomCast", dli="Free and open source (GPL-3.0). Start with the server, then add rooms.",
  rows=[("Server", "Raspberry Pi, Debian or Ubuntu. Download the archive, extract it and run the script.", "<pre>tar -xzf roomcast-server*.tar.gz\ncd roomcast-server\nsudo ./install.sh</pre>", "downloads/roomcast-server.tar.gz", "Download the server"),
        ("Windows", "The full app: remote control and speaker.", "", "downloads/RoomCast-Setup.exe", "Download the .exe"),
        ("Android", "Remote control and speaker on your phone. Allow installs from unknown sources.", "", "downloads/RoomCast.apk", "Download the .apk"),
        ("Raspberry / Linux room", "One command, with your server's address.", "<pre>curl -fsSL http://&lt;server&gt;:8780/room.sh | sudo bash</pre>", "", "")],
  smart="The Windows installer is not signed yet: if SmartScreen appears choose “More info”, then “Run anyway”.",
  sec="Made for your home network: do not expose the server to the internet. Use a VPN when away.",
  foot="Audio engine: Snapcast. AirPlay: Shairport Sync. AirPlay, iPhone and Mac are trademarks of Apple.", privacy="Privacy", docs="Guides", docsurl=GH + "/tree/main/docs/en"),
}


def page(t, up, other_url, title, body):
    return f"""<!doctype html>
<html lang="{t['lang']}">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title><meta name="description" content="{t['desc']}">
<meta property="og:title" content="{t['title']}"><meta property="og:description" content="{t['desc']}"><meta property="og:image" content="{up}assets/banner-{t['lang']}.png">
<link rel="icon" href="{up}assets/logo.svg"><link rel="stylesheet" href="{up}style.css">
<script src="{up}zoom.js" defer></script>
</head>
<body>
<header class="bar"><nav class="wrap"><a class="brand" href="index.html"><img src="{up}assets/logo.svg" alt="">RoomCast</a>
<a class="hide" href="index.html#how">{t['how']}</a><a class="hide" href="index.html#features">{t['features']}</a><a href="index.html#download">{t['download']}</a>{f'<a href="{GH}">GitHub</a>' if PUBLIC_REPO else ''}<a href="{other_url}">{t['other']}</a></nav></header>
{body}
<footer><div class="wrap"><p><a href="privacy.html">{t['privacy']}</a> · {f'<a href="{t["docsurl"]}">{t["docs"]}</a> · ' if PUBLIC_REPO else ''}<a href="https://www.gnu.org/licenses/gpl-3.0.html">GPL-3.0</a> · <a href="https://github.com/snapcast/snapcast">Snapcast</a> · <a href="https://github.com/snapcast/snapdroid/tree/v0.29.0.2">Snapdroid</a></p><p>{t['foot']}</p></div></footer>
</body>
</html>
"""


def home(t, up):
    a, lang = up + "assets/", t["lang"]
    steps = "".join(f"<li><h3>{h}</h3><p class='mu'>{p}</p></li>" for h, p in t["steps"])
    feats = "".join(f"<div><dt>{h}</dt><dd>{p}</dd></div>" for h, p in t["feats"])
    gal = "".join(f"<figure><img src='{a}{n}-{lang}.png' alt='{c}' width='1080' height='720' loading='lazy'><figcaption>{c}</figcaption></figure>" for n, c in t["gal"])
    rows = "".join(f"<div class='row'><h3>{n}</h3><div><span class='mu'>{d}</span>{code}</div>" + (f"<a class='btn{' p' if n == 'Windows' else ''}' href='{up}{u}'>{b}</a>" if u else "<span></span>") + "</div>" for n, d, code, u, b in t["rows"])
    return f"""<main class="wrap">
<div class="hero"><div><div class="bars" aria-hidden="true"><i></i><i></i><i></i></div><h1>RoomCast</h1><p class="claim">{t['claim']}</p><p class="lead">{t['lead']}</p>
<div class="btns"><a class="btn p" href="{up}downloads/RoomCast-Setup.exe">{t['getwin']}</a><a class="btn" href="#download">{t['server']}</a></div></div>
<div class="shots"><img src="{a}server-{lang}.png" alt="" width="1080" height="720"><img src="{a}home-{lang}.png" alt="RoomCast" width="1080" height="720"></div></div>
<section id="how"><h2>{t['howt']}</h2><p class="intro">{t['howi']}</p><ol class="flow">{steps}</ol></section>
<section id="features"><h2>{t['featt']}</h2><dl class="features">{feats}</dl></section>
<section><div class="gallery">{gal}</div><p class="mu" style="margin-top:16px;font-size:14px">{t['demo']}</p></section>
<section id="download"><h2>{t['dlt']}</h2><p class="intro">{t['dli']}</p><div class="dl">{rows}</div><p class="mu" style="margin-top:20px;font-size:15px">{t['smart']}<br>{t['sec']}</p></section>
</main>"""


def privacy(lang):
    text = (SITE.parent / "docs" / "privacy.md").read_text()
    part = text.split("**English.**" if lang == "en" else "**Italiano.**")[1].split("**Italiano.**")[0].strip()
    out, items = [], []
    for block in part.split("\n\n"):
        if block.startswith("- "):
            out.append("<ul>" + "".join(f"<li>{x.strip()}</li>" for x in block[2:].split("\n- ")) + "</ul>")
        else:
            out.append(f"<p>{block}</p>")
    title = "Informativa sulla privacy" if lang == "it" else "Privacy policy"
    date = "Ultimo aggiornamento: 26 dicembre 2026" if lang == "it" else "Last updated: 26 December 2026"
    return title, f"<main class='wrap text'><h1 style='font-size:40px'>{title}</h1><p class='mu'>{date}</p>{''.join(out)}</main>"


def versioned(html, folder):
    """?v=impronta su stile e immagini: Cloudflare e i browser li tengono in cache per ore."""
    def add(m):
        data = (folder / m.group(2)).resolve().read_bytes()
        return f"{m.group(1)}{m.group(2)}?v={hashlib.sha256(data).hexdigest()[:8]}{m.group(3)}"
    return re.sub(r"""((?:href|src)=["'])([./]*(?:assets/)?[\w-]+\.(?:css|js|png))(["'])""", add, html)


for lang, up in (("it", ""), ("en", "../")):
    t, folder = T[lang], SITE if lang == "it" else SITE / "en"
    other = "en/" if lang == "it" else "../"
    (folder / "index.html").write_text(versioned(page(t, up, other + "index.html", t["title"], home(t, up)), folder))
    title, body = privacy(lang)
    (folder / "privacy.html").write_text(versioned(page(t, up, other + "privacy.html", title + " — RoomCast", body), folder))
