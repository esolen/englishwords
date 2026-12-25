# Play Store yol haritası (2. sürüm; kullanıcı karşılamayı beğendi, mantık hatalarının sormadan yapılmasını istedi)

Ayrıntılı sorun listesi: `yeni-kullanici-raporu.md`. Karakter: `karakter.py` (kodla çizilir, dört duruş). Maymun beğenilmedi; susamurundan türetilen hayali karakter önerildi.

## Kullanıcının istekleri
- Uygulama Play Store'a taşınacak (birlikte). Şimdilik sunucu yeri değişmiyor.
- "Kelime ekle" kullanıcılardan kalkacak; kelimeleri yalnızca yönetici ekler. Eskiden eklenmiş kelimeler silinmez.
- Giriş ekranı ve uygulama adı değişecek. Üye olunca karşılama + seviye ölçümü; karakter anlatıcı.
- Oyunlar 2D'ye yakın, her telefonda akıcı, göz yormayan; gereksiz oyunlar ayıklanacak.
- **SÖZLÜK (sonra, unutma):** TR→EN ve EN→TR ayrıntılı arama; konuşarak arama. Kullanıcı "şu anlık kalsın" dedi. Mikrofon izni ve gizlilik metni gerekir.

## Karşılama ve seviye mantığı
1. Karşılama → günlük süre (5/10/20 dk = 10/20/30 yeni kelime) → başlangıcı kullanıcı seçer (kısa test / yeni / biraz / iyi).
2. Kısa test 10-12 soru (`LevelEstimator`, uyarlanır, "Bilmiyorum" var).
3. İlk iki derste her yeni kelime öğretilmeden önce sorulur; cevap seviye tahminine eklenir, yanlış SAYILMAZ, bilinen kelime hızlı geçilir.
4. Tahmin değişirse seviye değişikliği ÖNERİLİR, kendiliğinden yapılmaz.
- Simülasyon (1500 kişi, tam isabet / ±1): 8 soru 70/97 · 11 soru 78/98 · bugünkü 23 soru 84/99,7 · 11 soru + 2 ders 86/99,9.
- Temiz listede basamaklar: A1-A2 2202, B1 1473, B2 1488, C1 984, C2 249.

## Oyunlar (12 → 8) — azaltma YAPILDI, sırada 2D çizimler
- Kalır: Kolaydan Zora (2D yol), Kelime Kartları, Günlük Tekrar, Boşluk Doldurma, Çoktan Seçmeli.
- 2D olur: Kelime Kulesi (Eşleştirme), Kelime Çarkı, Zamana Karşı.
- Birleşir: İkizler Köprüsü → Günlük Tekrar içinde; Kelime Bombası → Zamana Karşı içinde "3 canla" seçeneği.
- Kalkar: Gece Kuryesi, Kelime Arenası.
- Hatalar: yanlıştan hemen sonra "Bunu Öğrendim" düğmesi; Çark'ta alt düğme yazısı kesik; uzun başlıklar bölünüyor.

## Sıra
1 Karşılama · 2 Oyunları azaltma · 3 2D oyunlar tek tek · 4 Temiz kelime listesi · 5 Play Store hazırlığı · Sonra: sözlük, hatırlatma, haftalık özet, sınav tarihi
