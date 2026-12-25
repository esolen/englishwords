# Ajanın raporuyla ne yapıyorum? (Tur 1, 25 Aralık 2026)

**Kısaca:** Ajan en önemli hatayı buldu: hızlı iki kez dokununca, görmediğiniz soruya cevap yazılıyor. Kendim de denedim, doğru. Önce onu düzeltiyorum. Ardından eski görünümlü ekranlar tek tek ana ekranın deniz mavisine geçecek. Hepsi çalışma dalında kalır; siz "Ana dala birleştir" demeden canlı siteye geçmez.

## Yapılacaklar, sırayla

| Sıra | İş | Durum | Neden bu sırada |
|---|---|---|---|
| 1 | Çift dokunuş koruması | Ajanın önerisi, alındı | Yanlış kayıt oluşturuyor; en ciddi hata |
| 2 | Kelime Kartları: seviyeye göre açık renk ve ince çerçeve | Sizin isteğiniz (B taslağı) | Kartları çirkin bulmuştunuz |
| 3 | Hesabım penceresi, "sen" dili, yanlış anlaşılan yazılar, üst üste binen bildirimler | Alındı, genişletildi | Küçük işler, hemen fark edilir |
| 4 | Kolaydan Zora yeni görünüm | Alındı | Yeni kullanıcının gördüğü ilk ders |
| 5 | Seviyemi Bul yeni görünüm | Alındı | Kolaydan Zora ile aynı yapıyı kullanıyor |
| 6 | Günlük Tekrar: sade giriş, yeni görünüm, yanlışta örnek cümle, cümle sorusu | Alındı, birleştirildi | Her gün kullanılan ekran |
| 7 | Boşluk Doldurma ve Mini Deneme yeni görünüm | Alındı | YDS'ye en yakın çalışma |
| 8 | İkizler ve Zorlu Kelimeler yeni görünüm | Alındı | En az açılan iki ekran |

## Ajandan farklı karar verdiklerim

| Ajan ne dedi? | Kararım | Neden |
|---|---|---|
| Kelime kartı ekranın en az yarısını kaplasın | **Hayır** | Büyük kartı çirkin bulmuştunuz. Kart içeriği kadar kalacak. |
| Koruma süresi 350 ya da 400 ms | **400 ms** | Kendi denemesinde hata 350 ms'de de oluşmuş. |
| Mini Deneme'de soru haritası gizlensin, düğmeyle açılsın | **Kısmen** | Harita sınavda işe yarıyor. Küçültülecek, "Bitir" hep görünecek. |
| Ders sonunda ana düğme "Bugünlük bitir" olsun | **Değiştirildi** | Ana düğme "Sonraki ders" kalır, yanına "Ana ekrana dön" gelir. Karar kullanıcının. |
| Hedef dolunca tekrar turu kısalsın, yeni kelime eklenmesin | **Evet** | "Hedefiniz tamam" deyip yeni kelime vermek çelişkiliydi. Yalnızca Günlük Tekrar'da. |
| E-postalar da "siz" diliyle yazılsın | **Evet** | Kibar dil bütün uygulamada geçerli. |
| Seviye testinde nokta içeren kelime sorulmasın ("b. c" gibi) | **Evet** | Kelime listesine dokunulmaz, yalnızca testte sorulmaz. |
| "Yaklaşık 3 dakika" yazısı ölçülmemiş olabilir | **Kaldırılacak** | Ölçülmemiş sayı yazmıyoruz. |

## Şimdilik yapılmayacaklar
- **Zorlu Kelimeler'i Kelime Kartları'yla birleştirmek:** Bir bölümü kaldırmak demek, sizin kararınız. Yalnızca görünümü yenilenecek.
- **Yazı boyutu ayarı, seviye süzgeci, yavaş okuma:** Yararlı olabilir ama ekranlara yeni düğme ekler. Önce sadeleştirme bitsin.
- **İstatistik'e seviye tablosu:** Daha önce kararınıza bırakılmıştı, öyle duruyor.

## Sonraki tura kalan iyi fikirler
"Bunu şununla karıştırdınız" açıklaması, örnek cümleyi dinleme düğmesi, ders sonunda on kelimelik kısa liste, ipucuyla bilinen cümleyi sonra ipucusuz sormak.

## Raporun eksikleri
- Ajan internette çok az sayfa açabildi; araştırma bölümünün çoğu yalnızca arama özetidir. Bu yüzden kararları araştırmaya değil, ekranda ve kodda görülenlere dayandırdım.
- Gerçek Android telefonda deneme yapılmadı.
- "Zamana Karşı'da çift dokunuş hatası yok" bilgisi kesin değil; koruma orada da test edilecek.
