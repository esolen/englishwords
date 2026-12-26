# YDS sekmesi

Kişisel YDS hazırlığı: günlük paket, eleme, öğrenme, tekrar ve Sınav Takvimi. Ayrı durur, tamamen kaldırılabilir.

**Kaldırmak için:** `yds/` klasörünü, `index.html`'deki iki `yds/` satırını, `api/_yds-sekme.js` dosyasını ve `api/words.js` ile `api/admin.js`'te
`ydsSekme` geçen satırları silin. `WordStore.scope` (app.js) genel bir özelliktir, kalabilir. Kelime ilerlemesi `word_progress`'tedir, etkilenmez.

- `yds.js` / `yds.css`: sekmenin tamamı. Uygulamaya dışarıdan bağlanır (`HomeScreen`, `WordProgress.record`, `AdminPanel` sarılır).
- `takvim.json`: sınav tarihleri; tek kaynak.
- `sira.json`: çalışma sırası. Kelime değil, kelimenin özeti (FNV-1a) durur; liste depoya açık yazılmaz.
  Sıra Kayra0Z/ydt-kelime-listesi (CC BY-SA 4.0), NAWL ve NGSL 1.2 (CC BY-SA 4.0) sıklıklarından hesaplandı; bu dosya da CC BY-SA 4.0'dır.
- Kelime listesinin kendisi veritabanındadır (`yds_words`), yönetici panelden yükler. Yüklenmemişse uygulamanın kelimeleri aynı sırayla kullanılır.
