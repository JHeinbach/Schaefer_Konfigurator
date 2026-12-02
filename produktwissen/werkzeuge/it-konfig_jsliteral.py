#!/usr/bin/env python3
"""Inhalt: Liest ein JavaScript-Objekt- oder Array-Literal aus einer (minifizierten) JS-Datei und gibt es als JSON aus.

Gedacht für Datenmodelle in Konfigurator-Bundles (z. B. `p_configuration={…}` im Edge-Konfigurator).
Der Code wird NICHT ausgeführt, sondern nur zeichenweise gelesen: Schlüssel ohne Anführungszeichen, Strings mit
\\xNN-/\\uNNNN-Escapes, Zahlen, true/false/null, die Minifizierer-Kurzformen !0/!1/void 0. Ausdrücke, die kein
Literal sind (Variablen, Funktionsaufrufe), werden als {"$ausdruck": "<Quelltext>"} festgehalten.

Aufruf:
  python3 -I it-konfig_jsliteral.py <datei.js> --anker "p_configuration=" [--nr 1] [--aus ziel.json]
  python3 -I it-konfig_jsliteral.py <datei.js> --offset 12345
"""
import argparse
import json
import sys


class Leser:
    def __init__(self, s, i):
        self.s = s
        self.i = i

    def fehler(self, text):
        raise ValueError(f"{text} bei Position {self.i}: …{self.s[max(0, self.i - 60):self.i + 60]!r}…")

    def leer(self):
        s = self.s
        while self.i < len(s):
            c = s[self.i]
            if c in " \t\r\n":
                self.i += 1
            elif s.startswith("/*", self.i):
                j = s.find("*/", self.i + 2)
                self.i = len(s) if j < 0 else j + 2
            elif s.startswith("//", self.i):
                j = s.find("\n", self.i)
                self.i = len(s) if j < 0 else j + 1
            else:
                break

    def wert(self):
        self.leer()
        s = self.s
        c = s[self.i]
        if c == "{":
            return self.objekt()
        if c == "[":
            return self.liste()
        if c in "\"'":
            return self.zeichenkette()
        if c == "`":
            start = self.i
            text = self.zeichenkette()
            if "${" in self.s[start:self.i]:
                return {"$ausdruck": self.s[start:self.i]}
            return text
        if s.startswith("!0", self.i):
            self.i += 2
            return True
        if s.startswith("!1", self.i):
            self.i += 2
            return False
        if s.startswith("void 0", self.i):
            self.i += 6
            return None
        if c == "-" or c == "." or c.isdigit():
            zahl = self.zahl()
            if zahl is not None:
                return zahl
        for wort, w in (("true", True), ("false", False), ("null", None), ("undefined", None)):
            if s.startswith(wort, self.i) and not (s[self.i + len(wort):self.i + len(wort) + 1].isalnum()):
                self.i += len(wort)
                return w
        return self.ausdruck()

    def zahl(self):
        s = self.s
        j = self.i
        if s[j] == "-":
            j += 1
        if s.startswith(("0x", "0X"), j):
            k = j + 2
            while k < len(s) and s[k] in "0123456789abcdefABCDEF":
                k += 1
            text = s[self.i:k]
            self.i = k
            return int(text, 16)
        k = j
        while k < len(s) and (s[k].isdigit() or s[k] in ".eE" or (s[k] in "+-" and s[k - 1] in "eE")):
            k += 1
        text = s[self.i:k]
        if not text or text in ("-", "."):
            return None
        if k < len(s) and (s[k].isalpha() or s[k] in "_$"):
            return None
        self.i = k
        try:
            if any(x in text for x in ".eE"):
                return float(text)
            return int(text)
        except ValueError:
            self.fehler("ungültige Zahl " + text)

    def zeichenkette(self):
        s = self.s
        q = s[self.i]
        self.i += 1
        aus = []
        while True:
            if self.i >= len(s):
                self.fehler("String ohne Ende")
            c = s[self.i]
            if c == q:
                self.i += 1
                return "".join(aus)
            if c == "\\":
                n = s[self.i + 1]
                if n == "x":
                    aus.append(chr(int(s[self.i + 2:self.i + 4], 16)))
                    self.i += 4
                elif n == "u":
                    if s[self.i + 2] == "{":
                        j = s.find("}", self.i)
                        aus.append(chr(int(s[self.i + 3:j], 16)))
                        self.i = j + 1
                    else:
                        aus.append(chr(int(s[self.i + 2:self.i + 6], 16)))
                        self.i += 6
                else:
                    aus.append({"n": "\n", "t": "\t", "r": "\r", "b": "\b", "f": "\f", "v": "\v", "0": "\0",
                                "\n": ""}.get(n, n))
                    self.i += 2
            else:
                aus.append(c)
                self.i += 1

    def schluessel(self):
        self.leer()
        s = self.s
        c = s[self.i]
        if c in "\"'":
            return self.zeichenkette()
        if c == "[":  # berechneter Schlüssel
            start = self.i
            tiefe = 0
            while True:
                if s[self.i] == "[":
                    tiefe += 1
                elif s[self.i] == "]":
                    tiefe -= 1
                    if tiefe == 0:
                        self.i += 1
                        return s[start:self.i]
                self.i += 1
        j = self.i
        while j < len(s) and (s[j].isalnum() or s[j] in "_$."):
            j += 1
        if j == self.i:
            self.fehler("Schlüssel erwartet")
        text = s[self.i:j]
        self.i = j
        return text

    def objekt(self):
        self.i += 1
        aus = {}
        while True:
            self.leer()
            if self.s[self.i] == "}":
                self.i += 1
                return aus
            if self.s.startswith("...", self.i):
                self.i += 3
                aus.setdefault("$verteilt", []).append(self.wert())
            else:
                k = self.schluessel()
                self.leer()
                if self.s[self.i] == ":":
                    self.i += 1
                    aus[k] = self.wert()
                elif self.s[self.i] in ",}":  # Kurzschreibweise {a}
                    aus[k] = {"$ausdruck": k}
                elif self.s[self.i] == "(":  # Methode
                    start = self.i
                    self.ueberspringen_bis_ende()
                    aus[k] = {"$ausdruck": k + self.s[start:self.i]}
                else:
                    self.fehler("':' erwartet")
            self.leer()
            if self.s[self.i] == ",":
                self.i += 1
            elif self.s[self.i] != "}":
                self.fehler("',' oder '}' erwartet")

    def liste(self):
        self.i += 1
        aus = []
        while True:
            self.leer()
            if self.s[self.i] == "]":
                self.i += 1
                return aus
            if self.s[self.i] == ",":  # Loch
                aus.append(None)
                self.i += 1
                continue
            aus.append(self.wert())
            self.leer()
            if self.s[self.i] == ",":
                self.i += 1
            elif self.s[self.i] != "]":
                self.fehler("',' oder ']' erwartet")

    def ueberspringen_bis_ende(self):
        """Läuft bis zum nächsten ',', '}' oder ']' auf Klammertiefe 0 (Strings werden beachtet)."""
        s = self.s
        tiefe = 0
        while self.i < len(s):
            c = s[self.i]
            if c in "\"'`":
                self.zeichenkette()
                continue
            if c in "([{":
                tiefe += 1
            elif c in ")]}":
                if tiefe == 0:
                    return
                tiefe -= 1
            elif c == "," and tiefe == 0:
                return
            self.i += 1

    def ausdruck(self):
        start = self.i
        self.ueberspringen_bis_ende()
        return {"$ausdruck": self.s[start:self.i].strip()}


def main():
    p = argparse.ArgumentParser()
    p.add_argument("datei")
    p.add_argument("--anker", default="")
    p.add_argument("--nr", type=int, default=1, help="n-ter Treffer des Ankers")
    p.add_argument("--offset", type=int, default=-1)
    p.add_argument("--aus", default="")
    a = p.parse_args()
    s = open(a.datei, encoding="utf-8", errors="replace").read()
    if a.offset >= 0:
        i = a.offset
    else:
        i = -1
        for _ in range(a.nr):
            i = s.find(a.anker, i + 1)
            if i < 0:
                print(json.dumps({"fehler": "Anker nicht gefunden", "anker": a.anker}))
                sys.exit(1)
        i += len(a.anker)
    leser = Leser(s, i)
    wert = leser.wert()
    text = json.dumps(wert, ensure_ascii=False, indent=1)
    if a.aus:
        with open(a.aus, "w", encoding="utf-8") as f:
            f.write(text + "\n")
        print(json.dumps({"aus": a.aus, "von": i, "bis": leser.i, "zeichen": leser.i - i}, ensure_ascii=False))
    else:
        print(text)


if __name__ == "__main__":
    main()
