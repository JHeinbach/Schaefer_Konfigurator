# Inhalt: Kleiderspind BA26 auf einem Windows-Rechner rendern (Ziel E:\claude).
# Holt/aktualisiert den Branch feat/produktwissen, richtet Python 3.11 + Blender-Modul bpy 4.5.4 ein,
# rendert 14 Ansichten (GPU, falls vorhanden) und speichert .blend + .glb zum Weiterarbeiten.
# Aufruf (PowerShell):  powershell -ExecutionPolicy Bypass -File windows_rendern.ps1 [weitere Optionen für ansichten.py]
#   z. B.  ... -File windows_rendern.ps1 --tuer 5010 --proben 256
$ErrorActionPreference = "Stop"
$Ziel = "E:\claude"
$Repo = "https://github.com/JHeinbach/Schaefer_Konfigurator.git"
$Checkout = Join-Path $Ziel "Schaefer_Konfigurator"
New-Item -ItemType Directory -Force $Ziel | Out-Null

# 1. Dateien holen bzw. aktualisieren (nur der Ordner produktwissen)
if (-not (Test-Path (Join-Path $Checkout ".git"))) {
    git clone --filter=blob:none --sparse --branch feat/produktwissen $Repo $Checkout
    git -C $Checkout sparse-checkout set produktwissen
} else {
    git -C $Checkout fetch origin feat/produktwissen
    git -C $Checkout checkout feat/produktwissen
    git -C $Checkout pull --ff-only
}

# 2. Python 3.11 (bpy 4.5 gibt es nur für 3.11)
$hatPy = $false
try { py -3.11 --version | Out-Null; $hatPy = $true } catch { }
if (-not $hatPy) {
    winget install -e --id Python.Python.3.11 --accept-source-agreements --accept-package-agreements
}
$Venv = Join-Path $Ziel "venv-bpy"
if (-not (Test-Path (Join-Path $Venv "Scripts\python.exe"))) { py -3.11 -m venv $Venv }
$Py = Join-Path $Venv "Scripts\python.exe"
& $Py -m pip install --upgrade pip
& $Py -m pip install "bpy==4.5.4" numpy

# 3. Rendern
$Aus = Join-Path $Ziel "renders\ba26"
& $Py (Join-Path $Checkout "produktwissen\modelle\spind-ba26\ansichten.py") --gpu --aus $Aus @args
Write-Host "Fertig. Bilder, .blend und .glb liegen in $Aus"
explorer $Aus
