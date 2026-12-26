# Sito di RoomCast

Next.js e React: pagine in italiano e inglese, demo interattive, numeri del progetto presi da GitHub
e contatori di visite e download (solo totali, niente cookie né indirizzi salvati).

```bash
npm install && npm run dev
```

In produzione gira in Docker (`compose.yml`): la repository va in `./src`, i contatori e i file
da scaricare in `./data` (`data/downloads/RoomCast-Setup.exe`, `RoomCast.apk`,
`roomcast-server.tar.gz`, `SHA256SUMS.txt`). Testi in `lib/content.json`.
