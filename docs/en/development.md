# Building and releasing

`app/` desktop app (.NET 8, Avalonia) · `server/` Python standard library server, web page, installers · `installer/` silent NSIS wrapper for the setup (needs `makensis`; the installer UI is `app/SetupWindow.cs`) · `scripts/` packaging · `docs/` guides.

```bash
dotnet build app -c Release
./scripts/release.sh 0.1.0      # packages in release/
dotnet app/bin/Release/net8.0/RoomCast.dll --screenshots docs/screenshots en
```

Release: push a `vX.Y.Z` tag; GitHub Actions builds the packages and creates the release. Only those builds have update checks enabled.
