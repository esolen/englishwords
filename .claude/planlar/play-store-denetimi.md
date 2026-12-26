# Play Store denetimi (26 Aralık 2026)

## Hazır
- Uygulama bilgileri (`manifest.json`), 192/512 simge ve telefonun kesebildiği simge (`simge/uret.js`), tam ekran açılış, internetsiz açılış.
- Gizlilik sayfası, uygulama içinden ve siteden hesap silme (`gizlilik.html#hesap-silme`), "Hata bildir".

## Kullanıcının kararı ya da işi (kod çözmez)
1. **Sunucu planı: en önemli engel.** Vercel'in ücretsiz planı yalnızca kişisel ve ticari olmayan kullanım içindir; reklam ya da ödeme alan site durdurulabilir. Para kazanmaya başlamadan önce
   ticari kullanıma izin veren bir yere geçilmeli. "Yalnızca ücretsiz" kuralına uyan aday: Cloudflare (koşulları HENÜZ DOĞRULANMADI, geçiş işi büyük: 12 uç + SMTP). Karar verilmeden başlanmaz.
2. Uygulamanın adı üç yerde farklı: "İngilizce Kelime Dünyası", "İngilizce Kelime Ezberleme Platformu", "KelimeEzber". Mağazadan önce tek ad seçilmeli.
3. İletişim adresi (gizlilik sayfası ve mağaza kaydı ister).
4. Geliştirici hesabı Google'ın bir kerelik kayıt ücretini ister (tutar doğrulanmadı). Kişisel hesapta en az 12 kişi, aralıksız 14 gün kapalı deneme yapmadan yayın açılmaz; pay bırakıp 15 kişi bulun.
5. Kütüphanedeki sözlük kaynaklı kelimeler: temiz liste bitmeden ticari yayına çıkılmamalı.

## Yayın anında yapılacak (benim işim)
- Siteyi Android paketine sarma (Bubblewrap / TWA, ücretsiz), hedef Android 16 (API 36).
- `/.well-known/assetlinks.json`: imza anahtarı oluşunca. Mağaza görselleri ve kısa tanıtım yazısı. Veri güvenliği formu `gizlilik.html`'den doldurulur.

Kaynak: support.google.com/googleplay/android-developer/answer/14151465, developer.android.com/google/play/requirements/target-sdk, vercel.com/legal/terms (arama özeti; sayfaların tamamı okunmadı).
