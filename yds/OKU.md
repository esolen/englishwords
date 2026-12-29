# Ana Menü ve Atölye

Uygulamanın çalışma bölümü: günler ya da duraklar, parçalar, pekiştirme oyunları, tekrar, sınav planı, Quiz, Deneme ve Paragraf. Kurallar `AGENTS.md`'dedir.

- `yds.js`: çalışma sırası, plan, ekranlar ve sayfalar. `HomeScreen`, `WordProgress.record` ve `AdminPanel` sarılarak bağlanır.
- `cizim.js`: Ana Menü ve Atölye çizimleri (özgün SVG). `yds.css`: görünüm. `paragraf.json`: özgün metinler, soruları ve anlam tablosu.
- `takvim.json`: sınav tarihleri; tek kaynak. `rol` ve `not` kişisel nottur, ekranda gösterilmez.
- `sira.json`: çalışma sırası. Kelime değil, kelimenin özeti (FNV-1a) durur; liste depoya açık yazılmaz.
  Sıra Kayra0Z/ydt-kelime-listesi (CC BY-SA 4.0), NAWL ve NGSL 1.2 (CC BY-SA 4.0) sıklıklarından hesaplandı; bu dosya da CC BY-SA 4.0'dır.
- `api/_ease.json`: bütün listenin seviye içi kolaylık sırası (yine yalnızca özet, CC BY-SA 4.0). Aynı kaynaklara ek olarak CEFR-J Wordlist 1.5 (Tokyo University of Foreign Studies, Yukio Tono; kaynak
  gösterilerek ticari kullanım serbest) ve Octanove Vocabulary Profile C1/C2 (CC BY-SA 4.0) kullanıldı. İlk ~200 kelime elle sıralandı.
- Kelime listesinin kendisi veritabanındadır (`yds_words`), yönetici panelden yükler. Yüklenmemişse uygulamanın kelimeleri aynı sırayla kullanılır.
