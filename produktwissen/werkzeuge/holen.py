#!/usr/bin/env python3
"""Inhalt: Lädt eine öffentliche URL höflich herunter und trägt sie ins Quellenregister ein.

Drosselt je Host über alle gleichzeitig laufenden Agenten hinweg (Sperrdatei je Host), lädt über curl
(python.org-Python hat keine CA-Zertifikate), legt die Datei unter quellen/roh/<kennung>/<ziel> ab und
schreibt eine JSON-Zeile nach quellen/register/<kennung>.jsonl. Bereits vorhandene Dateien werden nicht
erneut geladen (außer mit --zwingen). Ausgabe: eine JSON-Zeile mit Pfad, SHA-256, Größe und HTTP-Status.

Aufruf:
  python3 -I holen.py --kennung be-web --url https://… --ziel seiten/betrieb.html [--titel …] [--produkt …] [--bemerkung …]
"""
import argparse
import datetime
import fcntl
import hashlib
import json
import os
import subprocess
import sys
import tempfile
import time
import urllib.parse

PW = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = ("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/130.0 Safari/537.36")
ABSTAND = {  # Mindestabstand in Sekunden zwischen zwei Anfragen an denselben Host
    "www.schaefer-shop.de": 0.5,
    "media.schaefer-shop.de": 0.25,
    "web.archive.org": 1.5,
}
STANDARD_ABSTAND = 0.6
ARTEN = {".pdf": "pdf", ".jpg": "bild", ".jpeg": "bild", ".png": "bild", ".webp": "bild", ".gif": "bild",
         ".svg": "bild", ".avif": "bild", ".html": "seite", ".htm": "seite", ".xml": "daten", ".json": "daten",
         ".js": "daten", ".css": "daten", ".txt": "daten", ".csv": "daten", ".step": "cad", ".stp": "cad",
         ".dxf": "cad", ".dwg": "cad", ".zip": "archiv", ".glb": "cad", ".gltf": "cad", ".mp4": "video"}


def drosseln(host, abstand):
    ordner = os.path.join(PW, "quellen", ".drossel")
    os.makedirs(ordner, exist_ok=True)
    pfad = os.path.join(ordner, host.replace(":", "_") + ".lock")
    with open(pfad, "a+") as f:
        fcntl.flock(f, fcntl.LOCK_EX)
        f.seek(0)
        try:
            zuletzt = float(f.read().strip() or 0)
        except ValueError:
            zuletzt = 0.0
        warten = zuletzt + abstand - time.time()
        if warten > 0:
            time.sleep(warten)
        f.seek(0)
        f.truncate()
        f.write(str(time.time()))
        f.flush()
        fcntl.flock(f, fcntl.LOCK_UN)


def registrieren(kennung, eintrag):
    ordner = os.path.join(PW, "quellen", "register")
    os.makedirs(ordner, exist_ok=True)
    pfad = os.path.join(ordner, kennung + ".jsonl")
    with open(pfad, "a", encoding="utf-8") as f:
        fcntl.flock(f, fcntl.LOCK_EX)
        f.write(json.dumps(eintrag, ensure_ascii=False) + "\n")
        f.flush()
        fcntl.flock(f, fcntl.LOCK_UN)


def sha256(pfad):
    h = hashlib.sha256()
    with open(pfad, "rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            h.update(block)
    return h.hexdigest()


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--kennung", required=True)
    p.add_argument("--url", required=True)
    p.add_argument("--ziel", required=True, help="Pfad relativ zu quellen/roh/<kennung>/")
    p.add_argument("--titel", default="")
    p.add_argument("--produkt", default="")
    p.add_argument("--bemerkung", default="")
    p.add_argument("--art", default="")
    p.add_argument("--referer", default="")
    p.add_argument("--abstand", type=float, default=None)
    p.add_argument("--zwingen", action="store_true")
    a = p.parse_args()

    if a.kennung != os.path.basename(a.kennung) or ".." in a.ziel or a.ziel.startswith("/"):
        print(json.dumps({"fehler": "ungültige Kennung oder Ziel"}))
        sys.exit(2)
    ziel = os.path.join(PW, "quellen", "roh", a.kennung, a.ziel)
    rel = os.path.relpath(ziel, PW)
    if os.path.exists(ziel) and os.path.getsize(ziel) > 0 and not a.zwingen:
        print(json.dumps({"datei": rel, "neu": False, "bytes": os.path.getsize(ziel)}, ensure_ascii=False))
        return
    os.makedirs(os.path.dirname(ziel), exist_ok=True)
    host = urllib.parse.urlparse(a.url).hostname or "unbekannt"
    drosseln(host, a.abstand if a.abstand is not None else ABSTAND.get(host, STANDARD_ABSTAND))

    fd, tmp = tempfile.mkstemp(dir=os.path.dirname(ziel), prefix=".laden-")
    os.close(fd)
    cmd = ["curl", "-sS", "-L", "--compressed", "-A", UA, "--max-time", "300", "--retry", "3",
           "--retry-delay", "3", "-o", tmp, "-w", "%{http_code}\t%{content_type}\t%{url_effective}"]
    if a.referer:
        cmd += ["-e", a.referer]
    cmd.append(a.url)
    r = subprocess.run(cmd, capture_output=True, text=True)
    teile = (r.stdout or "").split("\t")
    code = teile[0] if teile else ""
    ctype = teile[1] if len(teile) > 1 else ""
    effektiv = teile[2] if len(teile) > 2 else a.url
    if r.returncode != 0 or not code.startswith("2") or os.path.getsize(tmp) == 0:
        os.unlink(tmp)
        print(json.dumps({"fehler": "Download fehlgeschlagen", "http": code, "curl": r.returncode,
                          "meldung": (r.stderr or "").strip()[:300], "url": a.url}, ensure_ascii=False))
        sys.exit(1)
    os.replace(tmp, ziel)
    endung = os.path.splitext(ziel)[1].lower()
    eintrag = {
        "datei": rel,
        "url": a.url,
        "url_effektiv": effektiv,
        "titel": a.titel,
        "art": a.art or ARTEN.get(endung, "sonstiges"),
        "content_type": ctype,
        "abgerufen": datetime.datetime.now().astimezone().isoformat(timespec="seconds"),
        "sha256": sha256(ziel),
        "bytes": os.path.getsize(ziel),
        "produkt": a.produkt,
        "bemerkung": a.bemerkung,
    }
    registrieren(a.kennung, eintrag)
    print(json.dumps({"datei": rel, "neu": True, "bytes": eintrag["bytes"], "sha256": eintrag["sha256"],
                      "http": code, "content_type": ctype}, ensure_ascii=False))


if __name__ == "__main__":
    main()
