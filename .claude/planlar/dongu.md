# Döngü 2: uygulamayı iyileştirme (25 Aralık 2026'da başladı)

**Kullanıcı onayı (özet):** Sonnet ajanı yeni skill'lerle uygulamayı ayrıntılı incelesin, çözemediğinde internette benzer uygulamalara baksın, rapor versin; ana ajan karar versin; Sonnet kararı uygulasın.
Döngü olarak sürsün, kullanım sınırı bitince kendiliğinden devam etsin. **Kullanıcıya soru SORULMAZ**, telefonla takip ediyor. Kararı ana ajan verir ve gerekçesini yazar.

## Bir tur
1. **İncele** (Sonnet `gelistirici`, dosya değiştirmez) → rapor `.claude/planlar/turlar/tur-N-rapor.md`.
2. **Karar** (ana ajan): önemli iddiaları kodda/ekranda doğrula, yanlışları ele → `tur-N-karar.md` (alınan, değişen, reddedilen, neden). İki PDF + telefon bildirimi.
3. **Kodla** (Sonnet, "KODLA", tek madde): ana ajan her maddeyi okur, ekranda bakar, ilgili testleri çalıştırır, commit + push eder, burada işaretler.
4. **Kapat:** bütün testler, ekran görüntüleriyle kısa özet. Sonra yeni tur.

Kurallar: aynı anda tek ajan · yalnızca çalışma dalı · her adımdan sonra burası güncellenir ve gönderilir (sınır haber vermeden kesebilir).
**Biter:** bir tur önemli bir şey bulamazsa, aynı iş iki kez başarısız olursa ya da kullanıcı "dur" / "ajan gitsin" derse. Bitince zamanlanmış görev silinir.

## Onaysız YAPILMAZ (sıra gelirse atla, rapora yaz)
Ana dala/canlıya geçiş · kelime ya da anlam değişikliği · kelime listesi döngüsü · veri silme · oyun ekleme, kaldırma, birleştirme · ad, simge, para modeli · ücretli ya da yeni dış servis, kurulum, dışarıdan kod/görsel/ses · yeni 3D sahne · hatırlatma/bildirim.

## Durum
- [ ] Tur 1 · İncele (konu: bütün uygulama)
- [ ] Tur 1 · Karar
- [ ] Tur 1 · Kodla

Ana ajanın tur 1 için önceden bildikleri (karara girecek):
- Kelime Kartları **B taslağı**: seviyeye göre açık renk + ince iç çerçeve  (kullanıcı "çerçeve ya da farklı renk" istedi, seçimi ana ajana bıraktı).
- Boşluk Doldurma: yanlışta kart yeşil kalıyor, "Yanlış" yazmıyor.
- Mini Deneme onayı: "19 boş sorun var" → "19 boş sorunuz var".
- Bildirimler: küçük telefonda cevap düğmelerini örtüyor, üst üste biniyor.
- Küçük düğme/yazı: "Dinle", "Teste geç", yıldız (30-32 px), kutu adları (10 px).
- "Biliyor" kelimeler Günlük Tekrar'da hiç ilerleyemiyor (cümle sorusu yok).
- Kolaydan Zora, Günlük Tekrar, Boşluk Doldurma, Seviyemi Bul, İkizler hâlâ koyu/3D: 2D deniz mavisine geçecek (kullanıcı ekranları çirkin ve uygulamayla ilgisiz buluyor).
