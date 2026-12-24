# Kelime Kartları yeni görünüm (taslak gösterildi, kullanıcı onayı BEKLENİYOR)

- Krem renkli kalın kart (CSS 3D, yazı net) + arkada masa ve iki kutu (Three.js). Kart cevaba göre kırmızı "Zorlandım" / yeşil "Biliyorum" kutusuna uçar, kutudaki deste büyür.
- Önce yalnızca "Cevabı gör" düğmesi. Kutular ve kaydırma, cevap görüldükten sonra açılır (görmeden "Biliyorum" denemez).
- Arka yüzde anlamların tamamı, cümle bankasından örnek cümle + çevirisi, eş/zıt anlamlılar.
- Düzeltilecek hatalar (denendi, gerçek): (1) "Geri" dönüp yeniden "Biliyorum" demek aynı kelimeyi iki kez doğru yazıyor; (2) ok tuşunu basılı tutmak
  kartları peş peşe cevaplıyor (`e.repeat`); (3) Ctrl/Alt'lı tuşlar da cevap sayılıyor.
- Değişmeyecek: ayar ekranı seçenekleri, tekrar kuralı (4 kart sonra, en çok 3), hafıza kaydı `self`, eş anlamlı modu.
