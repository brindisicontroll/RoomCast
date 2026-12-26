#!/usr/bin/env bash
# RoomCast: trasforma un Raspberry Pi o un PC Linux in una stanza.
#   curl -fsSL http://<server>:8780/room.sh | sudo bash
# Rimozione: sudo apt remove snapclient
set -euo pipefail

main() {
  local server="${1:-__SERVER__}"
  [ "$(id -u)" -eq 0 ] || { echo "Esegui con sudo."; exit 1; }
  command -v apt-get >/dev/null || { echo "Serve Debian, Ubuntu o Raspberry Pi OS."; exit 1; }
  if ! [[ "$server" =~ ^[A-Za-z0-9.:-]{1,100}$ ]] || [ "$server" = "__""SERVER__" ]; then
    echo "Indica l'indirizzo del server: sudo ./room.sh 192.168.1.10"; exit 1
  fi

  echo "==> Installo il motore audio RoomCast (snapclient)"
  apt-get update -qq
  DEBIAN_FRONTEND=noninteractive apt-get install -y -qq snapclient avahi-daemon >/dev/null

  echo "==> Collego questa stanza a $server"
  [ -f /etc/default/snapclient ] && [ ! -f /etc/default/snapclient.before-roomcast ] && cp /etc/default/snapclient /etc/default/snapclient.before-roomcast
  printf '# generato da RoomCast\nSTART_SNAPCLIENT=true\nSNAPCLIENT_OPTS="--host %s"\n' "$server" > /etc/default/snapclient
  systemctl enable snapclient >/dev/null 2>&1
  systemctl restart snapclient

  echo
  echo "Fatto: «$(hostname)» è una stanza di RoomCast. Puoi rinominarla dall'app o dalla pagina web."
  echo "Uscite audio disponibili: snapclient -l (per sceglierne una aggiungi -s <numero> in /etc/default/snapclient)."
}

# tutto dentro una funzione: se il download si interrompe non viene eseguito un pezzo
main "$@"
