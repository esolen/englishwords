#!/usr/bin/env bash
# Kullanım: bash tests/calistir.sh            (hepsi)
#           bash tests/calistir.sh kelime-kulesi kayip-korumasi
# Her test kendi sunucusu ve kendi geçici veritabanıyla çalışır; gerçek veritabanına ASLA bağlanmaz.
# Gereken: PostgreSQL (PGHOST/PGPORT/PGUSER ile ayarlanır), Playwright + Chromium, tests/ içinde npm ci.
cd "$(dirname "$0")" || exit 1
export PGHOST=${PGHOST:-/tmp} PGPORT=${PGPORT:-5433} PGUSER=${PGUSER:-postgres}
PAR=${PARALEL:-3}; BASE=${PORT_BASLANGIC:-12100}; LOG=$(mktemp -d); mkdir -p .cikti
case "$PGHOST" in /*|localhost|127.0.0.1) ;; *) echo "Yalnızca yerel veritabanı kullanılabilir: $PGHOST"; exit 1;; esac
bir() {
  local ad=$1 port=$((BASE + $2)) db=ewtest_$((BASE + $2)) f s='' kod
  f=$(ls oyunlar/"$ad".js sunucu/"$ad".js 2>/dev/null | head -1)
  [ -z "$f" ] && { echo "YOK      $ad"; echo x > "$LOG/$2.hata"; return; }
  psql -d postgres -qc "DROP DATABASE IF EXISTS $db" -c "CREATE DATABASE $db" 2>/dev/null
  export PORT=$port ADMIN_USERNAME=yonetici DATABASE_URL="postgres://$PGUSER${PGPASSWORD:+:$PGPASSWORD}@localhost:$PGPORT/$db?host=$PGHOST"
  if ! head -1 "$f" | grep -q '^// sunucusuz'; then
    node sunucu.js >"$LOG/$2.sunucu" 2>&1 & s=$!
    for _ in $(seq 60); do curl -s -o /dev/null "http://localhost:$port/" && break; sleep 0.25; done
  fi
  timeout 150 node "$f" >"$LOG/$2.log" 2>&1; kod=$?
  [ -n "$s" ] && { kill $s; wait $s; } 2>/dev/null
  psql -d postgres -qc "DROP DATABASE IF EXISTS $db" 2>/dev/null
  if [ $kod = 0 ] && ! grep -q '^FAIL' "$LOG/$2.log"; then echo "GEÇTİ    $ad ($(grep -c '^PASS' "$LOG/$2.log") kontrol)"
  else echo "BAŞARISIZ $ad (kod $kod)"; grep -E '^FAIL|Error' "$LOG/$2.log" | cut -c1-400 | head -12; echo x > "$LOG/$2.hata"; fi
}
[ $# = 0 ] && set -- $(ls oyunlar sunucu | grep '\.js$' | sed 's/\.js$//')
n=0; for t in "$@"; do n=$((n + 1)); while [ "$(jobs -rp | wc -l)" -ge "$PAR" ]; do wait -n; done; bir "$t" $n & done; wait
hata=$(ls "$LOG"/*.hata 2>/dev/null | wc -l); echo "Toplam $n, başarısız $hata"; [ "$hata" = 0 ]
