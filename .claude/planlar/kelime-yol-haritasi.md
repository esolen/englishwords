# Kelime yol haritası (ONAY BEKLİYOR)

Havuz: CEFR-J + Octanove + sınav listesi + EnglishPractice birleşimi 9.824 kelime, hepsinin seviyesi var:
A1 1.084, A2 1.268, B1 2.168, B2 2.682, C1 1.535, C2 1.087. 3.930'unun cümlesi hazır, ~5.900 yeni cümle gerekir. Kalıp yalnızca 155; ayrıca seçilecek.
Uygulamadaki 5 seviyeye eşleme önerisi: 1 = A1-A2, 2 = B1, 3 = B2, 4 = C1, 5 = C2 (5x10 basamaklı harita bozulmaz).

1. Deneme: Sonnet (ajan) 150 kelime yazar. Opus otomatik denetim + tek tek okuma yapar, hata sayısını ölçer. Kullanıcı onaylar.
2. Üretim: 150'lik paketler (~66 paket). Sıra: sınav kelimeleri (3.239) -> kalanlar -> kalıplar. Hatası çok paket Sonnet'e geri döner.
   Kabul edilen paket ayrı alfabetik listeye girer; uygulamaya GİRMEZ.
3. Son kontrol: Opus, yazımdan ayrı turda; tekrar, seviye, iki doğru cevap, ortak anlam.
4. Seviye testi ilk girişte kendiliğinden önerilir (atlanabilir); sonuç A1-C2 diliyle gösterilir. Şu an test var ama düğmeyle açılıyor.
5. Geçiş: yedek -> eskiler kalkar -> yenisi topluca girer (kullanıcı onayıyla).

Ölçü: ilk 100 kelimenin ilk hâlinde Opus kendi yazdığında 6 düzeltme buldu (2 eksik etiket, 4 zayıf soru). "Sıfır hata" sözü verilmez.
Uygulamaya "Hata bildir" düğmesi önerildi (karar bekliyor).

## Tartışma notları (ajan, kullanıcı "ajan denemeye başlasın" demeden BAŞLAMAZ)
- Paket boyu 150 değil **50** önerildi (~197 paket): amaç hız değil, her kelimeye dikkat. Kullanıcı en sağlıklı sayıyı Opus'un seçmesini istedi.
- Kapılar: otomatik denetim -> Opus okuması -> kör test (cevabı görmeyen ayrı bir okuma soruyu çözer; başka şıkkı ya da iki şıkkı seçerse soru düşer) -> son tur.
- Şüpheli olan listeye girmez: cümlesi şüpheliyse cümlesiz girer (oyun anlamdan sorar), anlamı şüpheliyse kelime bekletilir.
- Pakette 1'den çok ciddi hata (yanlış anlam, iki doğru cevap) varsa paketin tamamı yeniden yazılır.
- Kullanıcı Gemini'nin bulgu raporunu gönderecek.

## Onaylananlar
50'lik paketler, dört kapı, "şüpheli girmez" kuralı, "Hata bildir" düğmesi ve ilk yayın için ~5.000 kelime (sınav kelimeleri + temel A1-A2 + seçilmiş C2). Ajan hâlâ kullanıcının sözünü bekliyor.

## Gemini raporu (Opus denetledi)
- NGSL / NAWL: CC BY-SA 4.0, sitesi ticari kullanıma açık diyor (yalnızca arama sonucu). Kelime seçiminde sıklık kontrolü için. Yeşile yakın sarı (aynı lisansla paylaşma).
- FrequencyWords: içerik CC BY-SA 4.0 (README okundu); gerek yok. KeNet verisi CC BY-SA 4.0 (README okundu); Türkçe WordNet, şimdilik gerek yok.
- Tatoeba: CC BY 2.0 FR (yalnızca arama sonucu); cümleleri kendimiz yazdığımız için gerek yok.
- WithEnglishWeCan phrasal verbs: Gemini "MIT" dedi, YANLIŞ; depoda lisans yok -> KULLANILMAZ. google-10000: ticari önerilmiyor -> KULLANILMAZ.
- Dictionary-App: MIT ama kelimelerin kaynağı yazmıyor -> kullanılmaz. AWL: ticari izin belirsiz -> kullanılmaz, yerine NAWL. Kaikki = Wiktionary; kullanıcı erişim istemedi.
- YouTube (10 kanal, videolar Opus tarafından izlenmedi): 1.307 farklı kelime/kalıp; 745'i sınav listesinde; 3+ kanalda 52; havuzda olmayan 279 (183 kelime, 96 kalıp).
  Yalnızca "önemli görülen kelime" sinyali. Doğal olmayanlar ("fertilely", "comprise of", "outearn") elenir.

## NGSL + NAWL karşılaştırması
- Dosyalar: `kotoiro/data` sürümü (özgün NGSL_12_stats.csv, NAWL_12_lemmatized_for_teaching.csv); lisans CC BY-SA 4.0, `henulibo/NGSL_NAWL` NOTICE dosyasında okundu.
  Atıf: Browne, C., Culligan, B., Phillips, J. New General Service List 1.2 / New Academic Word List 1.2, newgeneralservicelist.com. Tatoeba: kullanıcı "dursun" dedi.
- NGSL 2.809 kelimenin 1.002'si, NAWL 959'un 486'sı sınav listesinde. Havuzda olmayan: 16 + 202 (protein, amendment, precipitation, infinite gibi akademik kelimeler).
- Birleşim: sınav + NGSL + NAWL = 5.516; + A1-A2 = 6.222; + en az 2 kanalda geçen YouTube = 6.260 (A1 999, A2 1.236, B1 1.311, B2 1.289, C1 870, C2 312, seviyesi
  belirlenecek 243). Elenecek: tek başına anlamsızlar (pre, semi, ex, founds, mid, neo, sub, trans). Öneri: ilk yayın ~6.000 + seçilmiş kalıplar (kullanıcı onayı bekliyor).

## Seviye belirleme yöntemi (6.000 kelime ve "Kaynaklar" bölümü ONAYLANDI; yöntem onay bekliyor)
- Ölçüm: ~6.232 adayın 4.972'sinin seviyesi CEFR-J/Octanove'da var, 1.042'sinin yalnızca sınav listesinde, 218'inin hiç yok. Sınav listesi ile ortak 2.195
  kelimede 1.966 aynı, 137 bir kademe, 92 iki+ kademe farklı (sınav listesi CEFR-J'den türemiş olabilir; tam bağımsız sayma).
- Kural: önce CEFR-J/Octanove; sınav listesi ve NGSL sırası karşılaştırma. Fark varsa öğretilen ANA anlamın seviyesi. Kaynağı
  olmayan/tek kaynaklı kelimeye Opus karar verir, benzer kelimelerle kıyaslar. Her kelimeye güven işareti: kaynaklar aynı / Opus karar verdi / emin değil.
- Yayından sonra gerçek cevaplarla (isimsiz, toplu doğru oranı) yeniden ölçülebilir; ayrı iş, kullanıcı onayı gerekir.

## Durum
- Kullanıcı ajana izin verdi. Seçim bitti: 6.398 kayıt (341 kalıp): A1 998, A2 1.206, B1 1.473, B2 1.488, C1 984, C2 249. Dayanak: 4.742 akademik liste (1.941'inde sınav
  listesi de aynı), 872 yalnızca sınav listesi (incelendi), 784 Opus kararı.
- Sınavlarda 8+ kez geçen C2 kelimeleri C1'e indirildi. Kalıplar eski uygulama listesinden DEĞİL, sıfırdan seçildi.
- Ajan kuralları `.claude/agents/kelime-yazari.md`. 1. paket (50 kelimelik deneme) yazılıyor; Opus denetleyecek.
- 1. paket sonucu: 50 kelimede ciddi hata 0; Opus 14 kelimede düzeltme yaptı (9 fazla kolay şık, 2 anlam yazımı, 2 yazım, 2 çeviri, 2 cümle; bazıları aynı kelimede). Kör test 49/49,
  ikinci doğru cevap bulunmadı. Yazım ~3 dk. Ajan başına ~100 bin token sabit yük var: kör test birkaç paket birden yapılmalı. Kullanıcının biçim onayı bekleniyor.

## Şu anki durum
- **SÜRÜYOR (26 Aralık 2026; kullanıcı durdurdu, sonra "devam edelim" dedi).** Kullanıcı 40 kelimelik görünüm raporunu gördü ve iki kuralı onayladı: **bir kelimede en çok 4 anlam** ve **anlamın içinde İngilizce not yok**
  (kalıp gerekliyse ayrı kelime). Hazır 999 kelimenin 68'i buna göre düzeltildi (`betik/kural4.js`), `denetle.js` ikisini de hata sayar. "spite/consist/behalf" kalıba çevrildi
  (in spite of, consist of, on behalf of); seçime deal with, figure out, date back to, be supposed to, would rather, attend to eklendi.
- **DÖNGÜ ONAYI (24 Aralık 2026, kullanıcı):** seçilen 6.396 kelime bitene kadar turlar arka arkaya, her tur için ayrıca sorulmadan yapılır.
  Kapsam yalnızca kelime yazma ve denetimdir. Eski kelimeleri silmek, yeni listeyi uygulamaya almak, ana dala birleştirmek ve plan dışı işler için
  yine açık onay gerekir. Kalite kapıları aynen sürer (Opus okuması, tuzaklı kör test, benzer cümle taraması). Aynı anda tek ajan.
  Her turun sonunda kısa rapor + görseller gönderilir, yedek özel depoya kaydedilir, sonra beklemeden sıradaki tura geçilir. Kullanıcı "dur" derse hemen durulur.
  Kullanım sınırı dolarsa ajan sınır açılınca kaldığı yerden sürdürülür; yeniden baştan başlatılmaz.
  **Döngünün durma kuralları:** bir pakette 1'den fazla ciddi hata çıkarsa paket baştan yazılır; aynı paket ikinci kez de geçemezse ya da kör test 12 tuzağın 6'sından
  azını yakalarsa döngü durur ve kullanıcıya haber verilir. Yaklaşık her 1.000 kelimede bütün listeden rastgele 100 kelime yeniden okunur.
  Kullanıcının beğenmediği kelimeler sıradaki paketten önce düzeltilir. Liste bitince son denetim yapılır, sonra durulup uygulamaya geçiş için onay istenir.
- **LİSTE BİTTİ: 6.762 kelime** (`kelime/temiz-liste.json`; ilk 150 + 1-142. paketler). Son denetim temiz: eksik 0, tekrar 0, "sen" 0, şıkta anlamdaş 0. tur22 (138-142) 11/12, gerçek soruda sorun 0. Uygulamadaki 7.762 kelimeyle karşılaştırma: 3.651 ortak, 3.111 yalnız yeni, 4.101 yalnız eski. SIRADAKİ: uygulamaya alma, YALNIZCA kullanıcı onayıyla (önce yerel deneme). tur16 ve tur17 kör testleri 12/12; eski 100 kelimelik yeniden okuma temiz (sonraki ~6.000'de). A2-C2 seçimi bitti. A1 bitti. EK SEÇİM (kullanıcı kelime kararlarını ana ajana bıraktı): sıklık sınırının altında kalmış 553 önemli kelime eklendi (regarding, evidently, urgent, right, May...; `ek-secim.txt`, `ek.json`), 130-142. paketler, `paketEk.js` ile; hedef 6.764. Kör test tur18 12/12, tur19 (114-121) 11/12; tur20 (122-129) 12/12; tur21 (130-137) 12/12. 6.064'te eski 100 kelime yeniden okundu: ciddi hata 0, 4 küçük düzeltme (sonraki liste sonunda). KARAR (kullanıcı ana ajana bıraktı): 124 kelime (the, of, he, sayılar, ikinci adlar) çıkarıldı, `kelime/cikarilan-a1.txt`; under, own, very, first, second, television, bike, truck, mum, dad kaldı. Seçim 6.212: tek başına neredeyse kullanılmayan "dispose" çıkarıldı, yerine seçimdeki "dispose of" yazıldı.
- 19-26. paketler (400 kelime): ciddi hata 1 (accordance, düzeltildi), ~14 küçük düzeltme, 9 benzer cümle yenilendi. Kör test (4. tuzak takımı, her şık ayrı yargılanır): 12/12 yakalandı, gerçek soruda 2 zayıf şık (perpetual, remote; düzeltildi).
- 27-30. paketler (200 kelime): ciddi hata 0; dört kelime kalıbına çevrildi (irrespective of, ought to, get rid of, for the sake of; `kalipla.js`), 8 seviye, 4 şık, 3 benzer cümle.
- 31-34. paketler (200 kelime): ciddi hata 0; opt -> "opt for", 39 seviye, 11 benzer cümle yenilendi. 27-34 kör testi (5. tuzak takımı): 12/12, gerçek soruda 1 zayıf şık (reptile / fish; düzeltildi).
- **Ara denetim (1.849. kelime):** rastgele 100 eski kelime yeniden okundu; yanlış anlam 0. 48 eski çeviride "sen" kalmıştı, hepsi "siz" yapıldı (`siz.js`).
- 35-38. paketler (200 kelime): ciddi hata 0; 10 seviye, 9 şık takımı, 5 cümle düzeltildi.
- 39-42. paketler (199 kelime; "impose on" çıkarıldı, "impose" ile aynı cevaptı): ciddi hata 0; 4 şık takımı, 6 benzer cümle düzeltildi.
- 35-42 kör testi (6. tuzak takımı, `kor.js` tohumu artık test adından gelir): 12/12 tuzak, gerçek 399 soruda iki cevaplı 0.
- 43-46. paketler (198 kelime): ciddi hata 0; 10 cümle yenilendi. Kalıbı listede olan yalın kelimeler çıkarıldı (comply, conform, abstain, accuse, insist... 19 kelime; seçim 6.350).
- 47-50. paketler (200 kelime): ciddi hata 0; 4 şık takımı, 3 seviye düzeltildi, 5 benzer cümle yenilendi.
- 43-50 kör testi (7. tuzak takımı): 12/12 tuzak, gerçek 398 soruda 1 zayıf şık (habitual / rare; düzeltildi).
- 51-54. paketler (196 kelime; academician ve kalıbı zaten listede olan 3 kayıt çıkarıldı): ciddi hata 0.
- 55-58. paketler (195 kelime; yalın hâli zaten kalıbı öğreten 5 kayıt çıkarıldı): ciddi hata 0.
- 51-58 kör testi (8. tuzak takımı): 12/12 tuzak, gerçek 391 soruda zayıf şık 0.
- ~3.000'de 100 eski kelime yeniden okundu: yanlış anlam 0; 13 çeviride kalan "sen" dili "siz" yapıldı (bütün liste tarandı).
- 59-62. paketler (198 kelime): ciddi hata 0; 12 seviye düzeltildi, 7 benzer cümle yenilendi.
- 63-66. paketler (199 kelime): ciddi hata 0; 6 benzer cümle yenilendi.
- 59-66 kör testi (9. tuzak takımı): 12/12 tuzak, gerçek 397 soruda 2 zayıf şık (manuscript / melody, provincial / federal; düzeltildi).
- 67-70. paketler (180 kelime): ciddi hata 0; 17 cümle yenilendi. `denetle.js` artık kalıbın bir parçası cümlede de cevapta da yoksa hata veriyor.
- 71-74. paketler (177 kelime): ciddi hata 0; 12 cümle yenilendi. Temel (A2) sözcükler başladı.
- 67-74 kör testi (10. tuzak takımı): 11/12 tuzak (kaçan "although / because" tuzağı zaten zayıftı), gerçek 357 soruda 3 sınırda şık (düzeltildi).
- 75-78. paketler (179 kelime): ciddi hata 0; 12 cümle yenilendi. 100 eski kelime rastgele yeniden okundu: yanlış anlam 0.
- 79-82. paketler (178 kelime): ciddi hata 0; 8 cümle yenilendi.
- 75-82 kör testi (11. tuzak takımı): 12/12 tuzak, gerçek 357 soruda 2 zayıf şık (belief, buyer; düzeltildi).
- 83-86. paketler (179 kelime): ciddi hata 0; 11 cümle yenilendi (eskilere benziyordu).
- 87-90. paketler (178 kelime): ciddi hata 0; 11 cümle yenilendi (eskilere benziyordu).
- 83-90 kör testi (12. tuzak takımı): gerçek 357 soruda zayıf şık 0; tuzakların tamamına yakını yakalandı.
- 91-94. paketler yazılıyor (`paket2.js` kök 91 4); kör testi 91-98 birlikte. Sonraki 100 kelimelik kontrol ~5.000'de.
- 6-9. paketler (200 kelime): ciddi hata 0, 12 kelimede küçük düzeltme.
- 10-13. paketler (200 kelime): ciddi hata 0, 12 kelimede küçük düzeltme, 11 seviye değişikliği. Kör test (yeni 12 tuzak): 11'i yakalandı, gerçek soruda hata 0;
  önceden yeniden yazılan sorular da geçti.
- 14-17. paketler (200 kelime): ciddi hata 0, 10 kelimede küçük düzeltme, 5 seviye, 8 benzer cümle yenilendi. Kör test (3. tuzak takımı): 11/12, gerçek hata 0.
- **Ara denetim (1.000. kelime):** rastgele 100 eski kelime yeniden okundu; yanlış anlam 0, 2 zayıf soru düzeltildi (approve, initial).
- **Benzer cümle denetimi** (`betik/benzer.js`): her turda bütün liste taranır; bu turda 17 cümle yenilendi. Listenin yazdırdığı çiftlere Opus bakar.
- **Kör test ölçüldü.** Eski yönerge gevşekti (352 soruda 0 bulgu). Yeni yönerge: her şık ayrı ayrı OK/X yargılanır, 12 tuzak soru karıştırılır (`betik/tuzak.js`, `kor.js`, `puan.js`).
  İki turda da 12 tuzağın 8'ini yakaladı; kaçanlar: tend/refuse, despite/without, virtually/obviously, device/method. 6-9. paketlerde ve 1-5. paketlerde gerçek hata bulmadı,
  Opus'un ilk 150 kelimesinde 6 zayıf soru buldu (düzeltildi; sonraki testte yeniden sorulacak: efficient, central, overcome, emphasise, maintain, benefit, prescribe, expansion).
- Bu yüzden kör test tek başına yetmez: Opus okuması asıl kapı, kör test ikinci göz. Her turda tuzaklı ve OK/X'li yönerge kullanılır.
- Düzen: tek `kelime-yazari` ajanı 4 paketi arka arkaya yazar (her paketten sonra Opus okur, dersi iletir), sonra tek kör test. 200 kelime ≈ 11-13 dk yazım, ajanlar ~320 bin token.
- Betikler (yedekte `betik/`): `paket2.js` paket üretir, `denetle.js`, `oku.js`, `son.js` düzeltir, `kor.js`, `puan.js`, `toplu.js` birleştirir, `gor.js` resim.
- **Yedek:** her kabul edilen paketten sonra `betik/yedekle.sh "mesaj"` özel depoya (`esolen/kelime-yedek`, kullanıcı onayladı) gönderir; zip artık gerekmez. Çalışma klasörü
  silinmişse o depo oturuma eklenip klasörler geri kopyalanır. Depo asla herkese açık yapılmaz. 
