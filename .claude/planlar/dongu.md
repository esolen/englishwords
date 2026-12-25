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
**DURDU (kullanıcı "ajanı durdur" dedi, 25 Aralık 2026).** Zamanlanmış görev silindi. Kullanıcı isteyince Tur 2 incelemesinden, baştan sürer.
- [x] Tur 1 · İncele → `turlar/tur-1-rapor.md`
- [x] Tur 1 · Karar → `turlar/tur-1-karar.md` (kodlarken kararlar oradan okunur)
- [x] 1.1 Çift dokunuş koruması (400 ms; Kartlar + ortak `MqScreen`)
- [x] 1.2 Kelime Kartları B taslağı (`turlar/kart-b.css.md`)
- [x] 1.3 Hesabım `<dialog>`, "sen" dili (e-postalar dahil), yanlış metinler, bildirimler (üst üste binmez, cevap düğmesini örtmez)
- [x] 1.4 Kolaydan Zora 2D
- [x] 1.5 Seviyemi Bul 2D
- [x] 1.6 Günlük Tekrar + İnatçı 2D, sade giriş, yanlışta cümle, cümle sorusu, hedef dolunca kısa tur
- [x] 1.7 Boşluk Doldurma + Mini Deneme 2D (yanlışta "Yanlış" yazar)
- [x] 1.8 İkizler + Zorlu Kelimeler 2D
- [x] Tur 1 · Kapat: 43/43 test, AGENTS.md, son durum PDF'i
- [ ] Tur 2 · İncele → `turlar/tur-2-rapor.md`
- [ ] Tur 2 · Karar → `turlar/tur-2-karar.md` + iki PDF + bildirim
