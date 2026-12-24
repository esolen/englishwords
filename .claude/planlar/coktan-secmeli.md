# Çoktan Seçmeli yeni görünüm (YAPILDI: 2D, koyu zemin; ana dala birleştirme onayı BEKLENİYOR)

- İlk (3D hareketli) taslak REDDEDİLDİ: "3D hiç güzel olmuyor, 2D devam edelim".
- 2D taslak: `coktan-secmeli-taslak.html` (`?s=giris|soru|dogru|yanlis|yanlis2|tren|uzun|uzunyanlis|son`, `&koyu=1`). 
- Fikir: ekran ikiye bölünür. Üst = seviyenin rengi + büyük kelime (sola dayalı), alt = aynı rengin açık tonunda tek kâğıt, ince çizgili 4 satır. Kutu, gölge, derinlik YOK.
- Doğru şıkkın satırı soldan sağa seviye rengine dolar (0,28 sn) + ✓. Yanlışta seçilen satırın üstü çizilir + ✗; 0,65 sn sonra doğrusu kelimenin altına geçer, altta cümle + çeviri + seçilenin anlamı + "Devam".
- Yeşil/kırmızı yok (seviye renkleriyle karışır): işaret + yazı. axe-core: karşıtlık ve başlık hatası yok.
- Kullanıcı koyu alt yarıyı seçti.
- Giriş ekranı (YENİ, kullanıcı onayı gerekir): mod (Isınma/Tempo/Zirve/Rastgele), yön, soru sayısı 10/15/25.
- Düzeltilecek hatalar (gerçek oyunda denendi): (1) basılı tutulan tuş (`e.repeat`) soruları peş peşe cevaplıyor; (2) "Yanlışları tekrarla" turundaki
  doğrular tam sayılıyor: iki tekrar kelimeyi hemen Zorlu listesinden çıkarıyor → tekrar turu `practice` olmalı, yanlışı da ikinci kez `recordMistake` etmemeli.
- Değişmeyecek: soru/şık üretimi, `Confused`, 15 soruda kesişmeme, puan/seri kuralı, eş anlamlı modu, klavye (1-4/A-D, R, Enter).

## Görünüm REDDEDİLDİ (24.12.2026)
Kullanıcı düz renk + koyu zeminli hâli gerçek ekranlarda görünce: "Çok itici duruyor, hiç uygulama ile alakası yok." Kod dalda duruyor ama ana dala BİRLEŞTİRİLMEZ.
Ders: yeni ekran ana ekranın dilinden çıkar (lacivert zemin, yuvarlak ince çerçeveli kart, mavi-mor vurgu, Inter/Outfit) ve taslak ana ekranla YAN YANA gösterilir.
Yeni taslak: `coktan-secmeli-taslak-2.html` (`v=a` koyu kart, `v=b` mavi kart). Onay gelmeden kodlanmaz. Oyun mantığı ve hata düzeltmeleri kalır, yalnızca görünüm değişir.

## Üçüncü taslak: Takımyıldızı (onay bekliyor)
Kullanıcı 2. taslağa "Bu kadar mı yapabiliyorsun, yok mu yaratıcı, uygulamaya entegre bir şeyin" dedi. `coktan-secmeli-taslak-3.html`: her test gizli bir şekil; doğru cevap yıldız yakar,
yanlış yıldız sönük kalır, tekrar turunda yakılır, sonda şekil görünür, "Gökyüzüm"de birikir. Açık sorular: 10/25 soruluk şekiller, yıldızla kaydet düğmesinin yeri, koleksiyonun nerede saklanacağı.
Kullanıcı ayrıca ana ekranı ve menüyü de yeniden tasarlamak istiyor (kaynak listesi istendi).
