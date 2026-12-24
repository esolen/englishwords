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
