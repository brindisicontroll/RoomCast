#!/usr/bin/env python3
"""Messaggio di un rilascio per Discord: testo normale in markdown, senza riquadri.

Nelle note, le righe che iniziano con «+» (nuovo) o «-» (tolto o corretto) finiscono nel blocco verde e rosso;
le altre diventano la frase di apertura citata. Si stampa una riga JSON per ogni messaggio da inviare.
"""
import json
import os

SITE = "https://roomcast.brindisicontroll.eu"
version = os.environ["V"]
release = f"https://github.com/{os.environ.get('GITHUB_REPOSITORY', 'brindisicontroll/RoomCast')}/releases/tag/v{version}"


def section(title, label, notes):
    lines = [l.strip() for l in notes.splitlines() if l.strip()]
    intro = [f"> *{l}*" for l in lines if l[0] not in "+-"]
    changes = [l for l in lines if l[0] in "+-"]
    block = [f"**{label}**", "```diff", *changes, "```"] if changes else []
    return "\n".join([f"## {title}", *intro, *block])


parts = [section(t, label, os.environ.get(k, "")) for t, label, k in
         (("🇮🇹 Italiano", "Cosa cambia", "NOTES_IT"), ("🇬🇧 English", "What changed", "NOTES_EN")) if os.environ.get(k, "").strip()]
head = f"# RoomCast {version}"
foot = f"**[Download](<{SITE}>)**  ·  [GitHub](<{release}>)\n-# 🟢 + novità / new  ·  🔴 - tolto o corretto / removed or fixed"

# Discord accetta 2000 caratteri per messaggio: se non bastano, una lingua per messaggio
messages = ["\n".join([head, *parts, foot])]
if len(messages[0]) > 2000:
    messages = ["\n".join([head, *parts[:1]]), "\n".join([*parts[1:], foot])]
for text in messages:
    print(json.dumps({"username": "RoomCast", "avatar_url": f"{SITE}/logo.png", "content": text[:2000],
                      "flags": 4, "allowed_mentions": {"parse": []}}, ensure_ascii=False))
