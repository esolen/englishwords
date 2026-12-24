# Kelime Kartları yeni görünüm (taslak gösterildi, kullanıcı onayı BEKLENİYOR)

- İlk taslak (masa + kırmızı/yeşil kutular) REDDEDİLDİ ("çok kötü"): oyuncak gibi kutu, düşük ayrıntılı sahne kullanma.
- İkinci taslak, iki tarz: **A Gece Mavisi** (beyaz kart, Bricolage Grotesque) / **B Altın Kenarlı** (bordo-altın iskambil, Fraunces). Yazı tipleri OFL. Seçim bekleniyor.
- A/B ve "Gün Doğumu" (her kart bir manzara) taslakları BIRAKILDI. Kullanıcı: "Seviyelere göre kart rengi olsun. Bu tarz işlem göz yorabilir."
- **Dördüncü taslak (ONAYLANDI ve YAPILDI, yazı tipi Atkinson; canlıya geçiş "Ana dala birleştir" bekliyor):** seviye başına tek düz renk, desen/geçiş yok: 1 yeşil #3f7a62, 2 mavi #3f719b, 3 hardal #8a6a2f, 4 kiremit #a2574a, 5 mor #755a97
  (beyaz yazıyla karşıtlık en az 5:1). Arka yüz aynı rengin çok açık tonu. Zemin sade koyu gri. Çalışan taslak: `kelime-kartlari-taslak.html` (yazı tipleri gömülmemiş).
- **Renk araştırması ve düzeltilmiş renkler (ONAYLANDI ve YAPILDI, yazı tipi Atkinson; canlıya geçiş "Ana dala birleştir" bekliyor):** ilk renklerde kırmızı-yeşil renk körlüğünde 2-5 (OKLab farkı 1,0) ve 3-4 (2,7) aynı görünüyordu. Yeni:
  1 #234b3f, 2 #4874a6, 3 #7e5508, 4 #9c6361, 5 #614180; arka yüzler #e3ebe7 #e3eaf2 #efe8d9 #f1e6e3 #eae4f1. Dört görüş türünde en küçük fark 7,9; beyaz yazı en az 4,8:1.
  Renk tek işaret olamaz: kartta "Seviye N" yazısı KALIR. Düğmeler tam beyaz değil (#dfe4eb). Rengin kelime ezberini artırdığına dair güvenilir kanıt yok; öyle tanıtılmaz.
- Tam ekran: ince üst çubuk (geri, kart başına renkli çizgi, yıldız), büyük dikey 3D deste. Kaydırınca kart döner, "Biliyorum/Zorlandım" etiketi çıkar.
- Önce yalnızca "Cevabı gör" düğmesi. Zorlandım / Biliyorum düğmeleri ve kaydırma, cevap görüldükten sonra açılır (görmeden "Biliyorum" denemez).
- Arka yüzde anlamların tamamı, cümle bankasından örnek cümle + çevirisi, eş/zıt anlamlılar.
- Düzeltilecek hatalar (denendi, gerçek): (1) "Geri" dönüp yeniden "Biliyorum" demek aynı kelimeyi iki kez doğru yazıyor; (2) ok tuşunu basılı tutmak
  kartları peş peşe cevaplıyor (`e.repeat`); (3) Ctrl/Alt'lı tuşlar da cevap sayılıyor.
- Değişmeyecek: ayar ekranı seçenekleri, tekrar kuralı (4 kart sonra, en çok 3), hafıza kaydı `self`, eş anlamlı modu.
- **Modlar (yapıldı):** Isınma (1-2), Tempo (3), Zirve (4-5), Rastgele (hepsi, varsayılan).
