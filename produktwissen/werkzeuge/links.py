#!/usr/bin/env python3
"""Inhalt: Liest eine gespeicherte HTML-Seite und gibt alle Links, Bilder (inkl. srcset/data-src) und Downloads aus.

Ausgabe: eine JSON-Zeile je Fund {"art": "link|bild|download", "url": absolute URL, "text": Linktext/alt,
"breite": Breite aus srcset falls bekannt}. Nur Lesen, nichts ausführen.

Aufruf:
  python3 -I links.py <seite.html> <basis-url> [--nur bild|link|download]
"""
import argparse
import json
import re
from html.parser import HTMLParser
from urllib.parse import urljoin

DOWNLOAD = re.compile(r"\.(pdf|zip|step|stp|dxf|dwg|xml|json|glb|gltf|xlsx|csv)(\?|#|$)", re.I)
BILD = re.compile(r"\.(jpe?g|png|webp|gif|svg|avif)(\?|#|$)", re.I)


class Leser(HTMLParser):
    def __init__(self, basis):
        super().__init__(convert_charrefs=True)
        self.basis = basis
        self.funde = []
        self._link = None
        self._text = ""

    def neu(self, art, url, text="", breite=None):
        if not url or url.startswith(("javascript:", "mailto:", "tel:", "data:")):
            return
        self.funde.append({"art": art, "url": urljoin(self.basis, url.strip()), "text": " ".join(text.split())[:160],
                           "breite": breite})

    def handle_starttag(self, tag, attrs):
        a = {k: (v or "") for k, v in attrs}
        if tag == "a" and a.get("href"):
            self._link = a["href"]
            self._text = a.get("title", "")
        for key in ("src", "data-src", "data-original", "data-lazy", "poster", "content"):
            v = a.get(key, "")
            if v and BILD.search(v):
                self.neu("bild", v, a.get("alt", ""))
        for key in ("srcset", "data-srcset"):
            for teil in a.get(key, "").split(","):
                stuecke = teil.strip().split()
                if not stuecke:
                    continue
                breite = None
                if len(stuecke) > 1 and stuecke[1].endswith("w"):
                    try:
                        breite = int(stuecke[1][:-1])
                    except ValueError:
                        breite = None
                self.neu("bild", stuecke[0], a.get("alt", ""), breite)
        if tag in ("link", "source") and a.get("href") and BILD.search(a["href"]):
            self.neu("bild", a["href"])

    def handle_data(self, data):
        if self._link is not None:
            self._text += data

    def handle_endtag(self, tag):
        if tag == "a" and self._link is not None:
            art = "download" if DOWNLOAD.search(self._link) else ("bild" if BILD.search(self._link) else "link")
            self.neu(art, self._link, self._text)
            self._link = None


def main():
    p = argparse.ArgumentParser()
    p.add_argument("seite")
    p.add_argument("basis")
    p.add_argument("--nur", default="")
    a = p.parse_args()
    leser = Leser(a.basis)
    with open(a.seite, encoding="utf-8", errors="replace") as f:
        inhalt = f.read()
    leser.feed(inhalt)
    # zusätzlich URLs in Skripten/Stilen (z. B. Hintergrundbilder, JSON-Daten)
    for m in re.finditer(r"url\(([^)]+)\)", inhalt):
        u = m.group(1).strip("'\" ")
        if BILD.search(u):
            leser.neu("bild", u)
    gesehen = set()
    for f in leser.funde:
        if a.nur and f["art"] != a.nur:
            continue
        schluessel = (f["art"], f["url"])
        if schluessel in gesehen:
            continue
        gesehen.add(schluessel)
        print(json.dumps(f, ensure_ascii=False))


if __name__ == "__main__":
    main()
