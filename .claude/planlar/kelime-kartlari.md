# Kelime Kartları yeni görünüm (taslak gösterildi, kullanıcı onayı BEKLENİYOR)

- İlk taslak (masa + kırmızı/yeşil kutular) REDDEDİLDİ ("çok kötü"): oyuncak gibi kutu, düşük ayrıntılı sahne kullanma.
- İkinci taslak, iki tarz: **A Gece Mavisi** (beyaz kart, Bricolage Grotesque) / **B Altın Kenarlı** (bordo-altın iskambil, Fraunces). Yazı tipleri OFL. Seçim bekleniyor.
- Kullanıcı A/B seçmedi, "hayal gücünü en iyi şekilde kullanmaya devam et" dedi. Üçüncü taslak **Gün Doğumu** (onay BEKLENİYOR): kart bir manzara; yer = kelimenin seviyesi
  (kıyı, orman gölü, dağlar, çöl, kutup), zaman = hafıza aşaması (Yeni gece, Tanıdık şafak, Biliyor gündüz, Bağlamda altın saat, Usta kutup ışıkları). Yeni kelimeye "Biliyorum" denince
  gün doğar. Kartlar en çok Tanıdık'a taşır (`self`), diğer zamanlar öbür oyunlarla açılır. Bitişte kelimelerin manzaraları bir arada. Hepsi kodla SVG; üretici `scene(yer, zaman, tohum)`:
  `.claude/planlar/kelime-kartlari-taslak.html` (yazı tipleri gömülmemiş).
- Tam ekran: ince üst çubuk (geri, kart başına renkli çizgi, yıldız), büyük dikey 3D deste. Kaydırınca kart döner, "Biliyorum/Zorlandım" etiketi çıkar.
- Önce yalnızca "Cevabı gör" düğmesi. Zorlandım / Biliyorum düğmeleri ve kaydırma, cevap görüldükten sonra açılır (görmeden "Biliyorum" denemez).
- Arka yüzde anlamların tamamı, cümle bankasından örnek cümle + çevirisi, eş/zıt anlamlılar.
- Düzeltilecek hatalar (denendi, gerçek): (1) "Geri" dönüp yeniden "Biliyorum" demek aynı kelimeyi iki kez doğru yazıyor; (2) ok tuşunu basılı tutmak
  kartları peş peşe cevaplıyor (`e.repeat`); (3) Ctrl/Alt'lı tuşlar da cevap sayılıyor.
- Değişmeyecek: ayar ekranı seçenekleri, tekrar kuralı (4 kart sonra, en çok 3), hafıza kaydı `self`, eş anlamlı modu.
