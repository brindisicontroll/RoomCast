# RoomCast server su Windows tramite WSL2 - SPERIMENTALE.
# snapserver non esiste per Windows: gira in un Debian dentro WSL. Richiede Windows 11 (rete "mirrored").
# Esegui in PowerShell dalla cartella "server" di RoomCast.
$ErrorActionPreference = 'Stop'
$cfg = "$env:USERPROFILE\.wslconfig"
if (-not (Test-Path $cfg)) {
    "[wsl2]`nnetworkingMode=mirrored`nfirewall=true`n" | Set-Content -Encoding ascii $cfg
} elseif (-not (Select-String -Path $cfg -Pattern 'networkingMode\s*=\s*mirrored' -Quiet)) {
    Write-Warning "In $cfg aggiungi sotto [wsl2]: networkingMode=mirrored  - poi rilancia lo script."
    exit 1
}
if (-not ((wsl -l -q) -replace "`0", '' | Select-String -SimpleMatch 'Debian')) {
    wsl --install -d Debian
    Write-Host "Completa la creazione dell'utente Debian, poi rilancia lo script."
    exit 0
}
$here = (wsl -d Debian wslpath -a ($PSScriptRoot -replace '\\', '/')).Trim()
wsl -d Debian -u root -- bash -lc "cd '$here' && ./install.sh"
Write-Host "Apri le porte 1704, 1705, 8780, 5000 (TCP) e 6001-6011 (UDP) nel firewall di Windows se le stanze non si collegano."
