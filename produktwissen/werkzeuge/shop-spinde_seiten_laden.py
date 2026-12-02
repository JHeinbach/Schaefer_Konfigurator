#!/usr/bin/env python3
"""Inhalt: Lädt alle Kandidaten-Produktseiten (Spinde) aus dem SCHAEFER Shop über holen.py (Kennung shop-spinde).

Überspringt Seiten, die schon als .html oder .html.gz vorliegen. Schreibt Fortschritt nach stdout.
Aufruf: python3 -I shop-spinde_seiten_laden.py <kandidatenliste.txt>
"""
import os
import subprocess
import sys
import urllib.parse

PW = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROH = os.path.join(PW, "quellen", "roh", "shop-spinde")


def slug(url):
    s = urllib.parse.urlparse(url).path.split("/p/", 1)[1].strip("-/")
    return s[:180]


def main():
    urls = [z.strip() for z in open(sys.argv[1], encoding="utf-8") if z.strip()]
    for i, u in enumerate(urls, 1):
        z = "seiten/" + slug(u) + ".html"
        p = os.path.join(ROH, z)
        if os.path.exists(p + ".gz") or (os.path.exists(p) and os.path.getsize(p) > 0):
            continue
        r = subprocess.run([sys.executable, "-I", os.path.join(PW, "werkzeuge", "holen.py"), "--kennung", "shop-spinde",
                            "--url", u, "--ziel", z, "--titel", "Shop-Produktseite " + slug(u)[:80],
                            "--bemerkung", "Kandidatenseite Spinde (Sitemap-Schlagwortfilter)"],
                           capture_output=True, text=True)
        print(i, (r.stdout or r.stderr).strip()[:200], flush=True)


if __name__ == "__main__":
    main()
