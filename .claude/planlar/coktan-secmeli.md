# Çoktan Seçmeli yeni görünüm (taslak gösterildi, kullanıcı onayı BEKLENİYOR)

- Taslak: `coktan-secmeli-taslak.html` (`?s=giris|soru|dogru|yanlis|tren|uzun|uzunyanlis|son`). Uygulama koduna dokunulmadı.
- Fikir: doğru şık yerinden kalkıp kelime kartındaki yuvaya oturur (3D hareket yalnızca bu; desen, geçiş, süs yok). Kelime Kartları ile aynı seviye renkleri ve yazı tipi.
- Doğru/yanlış yeşil/kırmızıyla anlatılmaz (seviye renkleriyle karışır): işaret + yazı. Yanlışta diğer şıklar kalkar; kartta "Doğrusu" + cümle + çevirisi, altta seçilenin anlamı, "Devam".
- Giriş ekranı (YENİ, kullanıcı onayı gerekir): mod (Isınma/Tempo/Zirve/Rastgele), yön, soru sayısı 10/15/25.
- Düzeltilecek hatalar (gerçek oyunda denendi): (1) basılı tutulan tuş (`e.repeat`) soruları peş peşe cevaplıyor; (2) "Yanlışları tekrarla" turundaki
  doğrular tam sayılıyor: iki tekrar kelimeyi hemen Zorlu listesinden çıkarıyor → tekrar turu `practice` olmalı, yanlışı da ikinci kez `recordMistake` etmemeli.
- Değişmeyecek: soru/şık üretimi, `Confused`, 15 soruda kesişmeme, puan/seri kuralı, eş anlamlı modu, klavye (1-4/A-D, R, Enter).
