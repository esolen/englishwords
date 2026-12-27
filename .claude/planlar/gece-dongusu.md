# Gece döngüsü (kullanıcı onayı: 27 Aralık 2026)

Yalnızca 27-28 Aralık 2026 gecesi, en geç 08.00 (Türkiye); iş erken biterse erken kapanır (kullanıcı kararı). Limit biterse sonraki saatlik uyanışta kaldığı yerden sürer.

**Yetki:** kararı ana ajan verir; yapıyı çok bozmayan iyileştirmeler için yeniden onay sorulmaz.
**Yetki dışında kalanlar:** ana dala geçiş ("Ana dala birleştir" sözü), kelime ve anlam verisi, ücretli/lisansı belirsiz kaynak, yeni oyun, yeni sekme, kaldırılmış özelliklerin geri gelmesi, yeni tasarım dili, kullanıcının "dursun" dedikleri.
Canlı siteye hiçbir ajan girmez. Bir kararsızlıkta en az değişen yol seçilir, sabah raporuna yazılır.

**Sıra:** 1) iki ajan inceler (Çoktan Seçmeli + Boşluk Doldurma ve soru sayısı / görünüm + eksikler) 2) ana ajan önemli iddiaları uygulamada doğrular, karar verir 3) maddeler tek tek: kodla, test, AGENTS.md, commit, dala gönder 4) ajan değişeni yeniden dener. Yeni bulgu yoksa olmayan iş uydurulmaz, erken bitirilir.
**Sabah (08.00'den önce):** ajan raporları ve karar iki PDF, önce/sonra görüntüleri, tek bildirim.

## Kim ne yapar (kullanıcı en verimli düzeni ana ajana bıraktı)
- **Soru ajanı (öğrenci):** oyunu kullanıcı gibi oynar; sonra soruları ekrandan değil, listeden okur (on günlük paketler). Yalnızca iki doğru cevap, cevabı ele veren cümle, yanlış çeviri arar. Soru sayısını tahmin etmez, gözlemini yazar.
- **Görünüm ajanı:** yalnızca ölçer ve bakar (yazı, boy, boşluk, renk, taşma) ve eksikleri yazar. İnternet araştırması ilk işi değildir.
- **Ana ajan:** bütün listeyi betikle tarar, araştırmayı bulgulardan çıkan belirli sorularla yapar, soru sayısını hesaplar, karar verir, kodlar.
- **Çapraz deneme:** düzeltmeyi yapan denetlemez; soru ajanının bulgusunu görünüm ajanı, onunkini soru ajanı yeniden dener.
- Kelime, anlam, cümle ve şıklar DEĞİŞTİRİLMEZ; bulunan soru hataları kullanıcıya liste olarak verilir.

## İkinci tur (ilk raporlar ve düzeltmelerden sonra)
- **Soru ajanı = yedi gün yaşayan öğrenci:** aynı oyunları yeniden taramaz; yeni hesapla YDS sekmesinde 7 gün geçirir (`gun` komutu): her gün ayırma, öğrenme, hatırlama, bir oyun. Bir gün hiç girmez, bir gün yarıda bırakır, bir gün çok yanlış yapar.
  Bakılacak: tekrarlar doğru günde mi geliyor, yük birikiyor mu, ertesi gün ne yapacağı belli mi, sıkıcı ya da gereksiz adım var mı, sayılar tutarlı mı.
- **Görünüm ajanı:** yapılan düzeltmeleri önce/sonra dener; yeni sorun çıkmış mı bakar.
- Her bulguda kanıt şart: görüntü + nasıl yinelenir. Kanıtsız bulgu işlenmez. En çok 5 iyileştirme yapılır, öğrenmeye katkısı en yüksek olandan başlanır.

## Yapılanlar ve sıradaki
- [x] Görünüm raporu geldi (`tasarim/tasarim-raporu.md`). Yapılan: Çark'ta cümle bulmacayı örtmüyor, açıklamada cümlenin Türkçesi; anlam kartında ilk anlam kalın; Boşluk Doldurma sonucunda sayının açıklaması.
- Yapılmayacak: bütün sonuç ekranlarının düğme sırası (Ö5), cümle Türkçesinin kapalı gelmesi (Ö8; kullanıcının kademeli öğrenme isteğine aykırı).
- [x] Soru sayısı: Çoktan Seçmeli ve Boşluk Doldurma 10/15/25/60 (60 = bir günün kelimeleri tek turda; büyük takımda aralık açılır, kalıcılık artar: Kornell 2009). Mini deneme 20'de kaldı, ajan raporuna göre yeniden bakılacak.
- `ana-ekran` testi tam çalıştırmada bir kez zamanlama yüzünden takıldı, tek başına geçti; son tam testte yeniden bakılacak.
- [x] Soru ajanının raporu geldi (`iki-oyun/sonnet-raporu.md`, `soru-hatalari.md`: 1000 soruda iki doğru şık yok, 8 küçük dil notu). Yapılan: Mini Deneme'de çıkış oku soruyor, art arda denemede aynı kelime yok, kaç kelimeden sorulduğu ve kaçının kaldığı yazıyor.
- Kullanıcıya sorulacak (yapılmadı): YDS'den açılan Boşluk Doldurma'da cümlenin Türkçesi kapalı gelsin mi; kolay elenen çeldiriciler (veri, değiştirilmez).
- [ ] İkinci tur başladı: 7 günlük öğrenci (`iki-oyun/yedi-gun.md`) ve düzeltme denetimi (`tasarim/denetim.md`). Sonra tam test, iki PDF, bildirim, görevi kapat.
- Düzeltmeler ayrı kopyada (`scratchpad/gece-kopya`, dal `gece`) yapılır, uzak dala gönderilir; soru ajanı bitince asıl klasör `git merge --ff-only gece` ile güncellenir.
- [x] Düzeltme denetimi bitti (`tasarim/denetim.md`); bulduğu üç küçük sorun düzeltildi (Çark'ta harf seçiliyken örtüşme, Günlük Tekrar sonuç açıklaması, 320 px'te kesik satır). Kalan: 7 günlük öğrenci, tam test, rapor.
- [x] Yedi günlük deneme bitti (`iki-oyun/yedi-gun.md`): sayılar tutuyor, kayıp yok. Yapılan: bekleyen kelimeler gününde ne zaman yeni gün açılacağı (100'ün altı) yazıyor, yapılmamış adımda onay işareti kalktı, "yeni kelimeler birikmez" düzeltildi, sayaçta kaç kelimenin yeniden sorulacağı yazıyor.
- **Dala konmadı, kullanıcıya görselle sorulacak:** YDS açıkken Bugün ekranının YDS'deki sıradaki işi göstermesi (açık duran soru; taslak `bugun-yds-taslak.patch`, onaylanmadan UYGULANMAZ; onaylanınca test ve AGENTS.md satırı eklenir).
- Yapılmadı: tekrar sayısını sınırlamak (sınırı 300 kullanıcı seçti; atlanan tekrar unutmayı artırır), gün sonundaki tek kelimelik tur (plan sayımını değiştirir).
- [x] Tam test: 50/50 (`ana-ekran` dahil). Raporlar kullanıcıya gönderildi, gece döngüsü BİTTİ, zamanlanmış görev kapatıldı. Bekleyen kararlar: Bugün taslağı, YDS'den açılan Boşluk Doldurma'da Türkçenin kapalı gelmesi, ana dala geçiş.
