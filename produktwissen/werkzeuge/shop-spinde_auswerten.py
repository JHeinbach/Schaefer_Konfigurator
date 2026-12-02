#!/usr/bin/env python3
"""Inhalt: Wertet gespeicherte SCHAEFER-Shop-Produktseiten (HTML oder HTML.gz) aus.

Liest je Seite: Titel, kanonische URL, JSON-LD, digitalData (Hersteller/Marke, Kategorie), Produktsicherheit
(Hersteller Name/Ort), Variantenmatrix (articleFeatureMap/fullFeatureArticleMap), Variantenmerkmale mit Beschriftung,
Galerie (Artikel, Bild-URL webp1200, Alt-Text), Beschreibung (Text + Stichpunkte), technische Daten (Tabelle),
PDF-/Dokumentlinks im Produktbereich. Schreibt eine JSON-Datei (Liste) nach <ausgabe>.

Aufruf: python3 -I shop-spinde_auswerten.py <ordner_mit_seiten> <ausgabe.json>
Die Seiten sind Datenmaterial: es wird nichts ausgeführt, nur Text gelesen.
"""
import glob
import gzip
import html as H
import json
import os
import re
import sys


def lesen(p):
    if p.endswith(".gz"):
        with gzip.open(p, "rt", encoding="utf-8", errors="replace") as f:
            return f.read()
    with open(p, encoding="utf-8", errors="replace") as f:
        return f.read()


def text(s):
    s = re.sub(r"<br\s*/?>", "\n", s)
    s = re.sub(r"<[^>]+>", " ", s)
    s = H.unescape(s)
    return re.sub(r"[ \t\r\f\v]+", " ", s).strip()


def jsjstr(s):
    return s.replace("\\'", "'").replace('\\"', '"')


def auswerten(h):
    d = {}
    m = re.search(r'<link rel="canonical" href="([^"]+)"', h)
    d["canonical"] = m.group(1) if m else ""
    m = re.search(r'<h1[^>]*id="article-title"[^>]*>(.*?)</h1>', h, re.S)
    d["titel"] = text(m.group(1)) if m else ""
    m = re.search(r'<script type="application/ld\+json">(.*?)</script>', h, re.S)
    ld = {}
    if m:
        roh = m.group(1)
        for k in ["name", "image", "color", "productID", "mpn", "sku", "gtin", "price", "priceCurrency", "availability"]:
            mm = re.search(r'"%s"\s*:\s*"?([^",\n}]*)"?' % k, roh)
            if mm:
                ld[k] = mm.group(1).strip()
        mm = re.search(r'"brand"\s*:\s*\{[^}]*"name"\s*:\s*"([^"]*)"', roh)
        ld["brand"] = mm.group(1) if mm else ""
        mm = re.search(r'"url"\s*:\s*"([^"]*)"', roh)
        ld["url"] = mm.group(1) if mm else ""
    d["jsonld"] = ld
    m = re.search(r'productInfo\s*:\s*(\{.*?\})\s*,\s*category', h, re.S)
    try:
        d["productInfo"] = json.loads(m.group(1)) if m else {}
    except Exception:
        d["productInfo"] = {}
    m = re.search(r'category\s*:\s*(\{.*?\})\s*,\s*pdaType', h, re.S)
    try:
        d["category"] = json.loads(m.group(1)) if m else {}
    except Exception:
        d["category"] = {}
    ps = {}
    for mm in re.finditer(r'class="font-bold">\s*(Hersteller [^<]*?)\s*</div>\s*<div[^>]*>\s*([^<]*?)\s*</div>', h):
        k = H.unescape(mm.group(1)).strip()
        if k in ("Hersteller Name", "Hersteller Ort", "Hersteller Land", "Hersteller Postleitzahl", "Hersteller Straße"):
            ps[k] = H.unescape(mm.group(2)).strip()
    d["produktsicherheit"] = ps
    afm = {}
    for mm in re.finditer(r"articleFeatureMap\['(\d+)'\]\['([^']+)'\]\s*=\s*'((?:[^'\\]|\\.)*)';", h):
        afm.setdefault(mm.group(1), {})[mm.group(2)] = H.unescape(jsjstr(mm.group(3)))
    for mm in re.finditer(r"articleFeatureMap\['(\d+)'\]\s*=\s*\{\};", h):
        afm.setdefault(mm.group(1), {})
    d["varianten_merkmale"] = afm
    ffm = {}
    for mm in re.finditer(r"fullFeatureArticleMap\['(\d+)'\]\['((?:[^'\\]|\\.)*)'\]\s*=\s*'(\d+)';", h):
        ffm.setdefault(mm.group(1), {})[H.unescape(jsjstr(mm.group(2)))] = mm.group(3)
    d["varianten_matrix"] = ffm
    lab = {}
    for mm in re.finditer(r'data-feature-id="([^"]+)" data-feature-label="([^"]*)"', h):
        lab[mm.group(1)] = H.unescape(mm.group(2))
    d["merkmal_beschriftung"] = lab
    m = re.search(r"var selectedItem = '(\d+)'", h)
    d["selectedItem"] = m.group(1) if m else ""
    gal = []
    seen = set()
    for mm in re.finditer(r'<li class="splide__slide[^"]*"([^>]*)>(.*?)</li>', h, re.S):
        attrs, inner = mm.group(1), mm.group(2)
        a = re.search(r'data-article-id="(\d+)"', attrs)
        g = re.search(r'data-gallery="([^"]*)"', attrs)
        t = re.search(r'data-type="([^"]*)"', attrs)
        z = re.search(r'data-zoom-image="([^"]+)"', inner)
        src = z.group(1) if z else ""
        if not src:
            s2 = re.search(r'(https://media\.schaefer-shop\.de/is/image/schaefershop/[^"\s]+)', inner)
            src = s2.group(1) if s2 else ""
        alt = re.search(r'alt="([^"]*)"', inner)
        if not src:
            continue
        name = src.rsplit("/", 1)[-1].split("?")[0]
        key = (a.group(1) if a else "", name)
        if key in seen:
            continue
        seen.add(key)
        gal.append({"artikel": key[0], "galerie": g.group(1) if g else "", "typ": t.group(1) if t else "",
                    "name": name, "alt": H.unescape(alt.group(1)) if alt else ""})
    d["galerie"] = gal
    m = re.search(r'<div class="block" id="article-description">(.*?)</div>', h, re.S)
    if m:
        roh = m.group(1)
        d["beschreibung_text"] = text(roh)
        d["stichpunkte"] = [text(x) for x in re.findall(r"<li[^>]*>(.*?)</li>", roh, re.S)]
    else:
        d["beschreibung_text"] = ""
        d["stichpunkte"] = []
    td = {}
    m = re.search(r'<ul class="techdata" id="article-features">(.*?)</ul>', h, re.S)
    if m:
        sek = "ohne"
        for li in re.findall(r"<li[^>]*>(.*?)</li>", m.group(1), re.S):
            lab_ = re.search(r'<span class="list-label">(.*?)</span>', li, re.S)
            fld = re.search(r'<span class="list-field">(.*?)</span>', li, re.S)
            if 'feature-section' in li or (lab_ and "<strong>" in lab_.group(1)):
                sek = text(lab_.group(1)) if lab_ else sek
                td.setdefault(sek, {})
                continue
            if lab_:
                td.setdefault(sek, {})[text(lab_.group(1))] = text(fld.group(1)) if fld else ""
    d["technische_daten"] = td
    # Dokumente im Produktbereich (nicht Empfehlungen): PDFs/is/content zwischen Titel und Empfehlungen
    start = h.find('id="article-title"')
    ende = h.find('data-name="pda-reco-slot-1"')
    bereich = h[start: ende if ende > start else len(h)]
    docs = sorted(set(re.findall(r'(https?://[^"\'\s<>]+?\.pdf)', bereich, re.I)) |
                  set(re.findall(r'(https://media\.schaefer-shop\.de/is/content/[^"\'\s<>]+)', bereich)))
    d["dokumente_links"] = [x for x in docs if "fSC-Zertifikat" not in x]
    labels = re.findall(r'(Montageanleitung|Aufbauanleitung|Datenblatt|Produktdatenblatt|Bedienungsanleitung|Produktblatt|Gebrauchsanweisung)', bereich)
    d["dokumente_stichworte"] = sorted(set(labels))
    m = re.search(r'<meta property="product:sale_price:amount" content="([^"]*)"', h)
    d["preis_meta"] = m.group(1) if m else ""
    return d


def main():
    ordner, aus = sys.argv[1], sys.argv[2]
    erg = []
    for p in sorted(glob.glob(os.path.join(ordner, "*.html")) + glob.glob(os.path.join(ordner, "*.html.gz"))):
        try:
            d = auswerten(lesen(p))
        except Exception as e:  # noqa
            d = {"fehler": str(e)}
        d["datei"] = os.path.basename(p)
        erg.append(d)
    with open(aus, "w", encoding="utf-8") as f:
        json.dump(erg, f, ensure_ascii=False, indent=1)
    print(len(erg), "Seiten ausgewertet")


if __name__ == "__main__":
    main()
