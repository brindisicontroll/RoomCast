# Compilare e pubblicare

## Struttura
| Cartella | Contenuto |
|---|---|
| `app/` | app desktop (C#, .NET 8, Avalonia) |
| `server/` | server Python (solo libreria standard), pagina web, installer |
| `installer/` | involucro NSIS invisibile di RoomCast-Setup.exe (l'installer è `app/SetupWindow.cs`) |
| `scripts/` | creazione dei pacchetti |
| `docs/` | guide e immagini |

## Compilare
Serve il [.NET 8 SDK](https://dotnet.microsoft.com/download) e, per l'installer Windows, `makensis` (`apt install nsis`).
```bash
dotnet build app -c Release
./scripts/release.sh 0.1.0
```
I pacchetti finiscono in `release/`.

## Schermate per il README
```bash
dotnet app/bin/Release/net8.0/RoomCast.dll --screenshots docs/screenshots it
```

## Pubblicare un rilascio
```bash
git tag v0.1.0
git push origin v0.1.0
```
GitHub Actions compila i pacchetti e crea il rilascio. Solo questi build hanno il controllo aggiornamenti attivo.
