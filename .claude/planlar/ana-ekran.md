# Ana ekran ve menü (taslak, onay bekliyor)
Taslak: `ana-ekran-taslak.html` (`?p=bugun|oyunlar|kelimeler|ben`). Kod yazılmadı.
- **Bugün:** gökyüzü = kullanıcının kelimeleri (yıldız = kelime, parlaklık = hafıza aşaması), tekrar sayısı + tek düğme, 7 günlük görünüm, kaldığı ders.
- **Oyunlar:** Öğren / Pekiştir / Oyna; her oyunun yıldız-çizgi işareti. Dört çalışma anahtarı "Hangi kelimelerle?" panelinde.
- **Kelimelerim:** arama, Hepsi / Seçtiklerim / Zorlu. **Ben:** aşamalar, seviye, günlük hedef, ses, hesap, çıkış.
Yapımda unutulmayacaklar: internetsiz şeridi, "kelimeler yükleniyor / ulaşılamadı", boş kütüphane kutusu, yönetim paneli düğmesi, kart sıralama ve kilitleme,
eş anlamlı modu şeridi, İnatçı kelimeler, yıldız düğmesi ve silme (Kelimelerim), 1000'den çok yıldızda çizim sınırı, yeni kullanıcı (0 yıldız) hâli, geri tuşu (bölümler arası).

**Durum:** gökyüzü görünümü uygulandı, kullanıcı beğenmedi ("illa mevcut yapıya göre düzenlemeyelim"). Kod dalda saklı, ana dala BİRLEŞTİRİLMEZ; 5 test uyarlanmadı.
Yeni seçenekler: `arayuz-5-taslak.html` (`?t=1..5&p=1|2`): süreni seç, günün yolu, kelimeyle açılır, renkli pano, sade liste. Kullanıcı seçmeden uygulamaya işlenmez.

## Güncel durum: "Sıradaki iş" (sade taslak A, koyu) uygulandı
Üç sade taslaktan (`sade-taslak-a/b/c.html`) A seçildi ve koyu renklerle uygulamaya işlendi; gökyüzü görünümü kaldırıldı. Kurallar `AGENTS.md` →
"Ana ekran ve menü". Yukarıdaki gökyüzü notları tarihçedir. Açık iş: bildirimlerin üst üste yığılması (ayrı madde).

**Renk seçenekleri** (kullanıcı yerleşimi beğendi, koyu zemini "karartıcı" buldu; seçim bekleniyor). Sıra: zemin, yüzey, yazı, soluk, vurgu, çizgi, kenar, odak (`--hs-*`). Hepsi axe karşıtlık denetiminden geçti.
1 Şimdiki `17202e 212c3d f4f6fa b7c2d4 ffc453 313d52 7383a0 9ec5ff` · 2 Deniz mavisi `1f4468 2a547c ffffff cfdeee ffd062 3b6690 8fb2d4 a9d3ff`
3 Petrol yeşili `1c4b4d 275d5f ffffff cbe2e0 ffd062 37706f 86b5b2 a6e3da` · 4 Mürdüm `46365f 554575 ffffff ddd3ec ffc08a 675688 a996c9 d6c1ff`
5 Aydınlık mavi `f2f6fc ffffff 16233b 4a5a74 2355c4 d3dcea 7787a3 2355c4` · 6 Aydınlık yeşil `eef6f0 ffffff 12291f 465e52 13694a cfe0d5 6f8a7c 13694a`
7 Gök mavisi `2b5d88 386d9b ffffff dfebf6 ffd86e 4a7eab a9c9e6 bfe0ff` · 8 Çivit mavisi `323c7d 404b92 ffffff d6daf3 ffd062 525da6 a2abdf c0caff`
9 Arduvaz grisi `3b4958 4a5a6b ffffff d5dde6 ffd062 5a6b7e a3b4c6 b9dbff` · 10 Vişne `5a2a3d 6d374c ffffff ecd3dc ffc98a 7f485e c596a9 ffc4d8`
11 Aydınlık lila `f5f2fc ffffff 221a38 574d70 6237b0 ddd5ee 867a9f 6237b0` · 12 Aydınlık gül `fdf2f3 ffffff 331820 6b4c55 a62c4b efd6db 9a7a83 a62c4b`
13 Orman yeşili `23502f 2f623c ffffff d2e6d6 d6ee80 41774f 91bd9b b5ecc0`
14 Kahve `4b382d 5d483b ffffff e8dacd ffd596 705a4b bfa691 ffd9b0`
15 Turkuaz `0e5868 1b6a7b ffffff cde8ee ffb99c 2f7d8e 8cc3cf a5ecf7`
16 Grafit `323437 424549 ffffff d6d9dd 93e2b3 53575c a5abb2 b7ecce`
17 Zeytin `474a29 585c36 ffffff e2e4cc ffdc7e 6b6f46 b5b98d eef0b4`
18 Kiremit `773a28 8a4a37 ffffff f6dcd2 ffdda3 9d5e4a dba896 ffd9c9`
19 Eflatun `57378a 68479d ffffff e2d7f4 86e6d5 7a5ab0 b79fdf a6f2e5`
20 Sade beyaz `ffffff f3f4f7 17191e 50555f 22252c dfe2e7 7d838e 2355c4`
21 Aydınlık turkuaz `e9f6f8 ffffff 0f2b31 41606a 0c6675 c9e2e7 6a8b93 0c6675`
22 Aydınlık şeftali `fff2e8 ffffff 35200f 6d523d ad430d f3dac8 9b7c66 ad430d`
23 Limon `fcf7d9 ffffff 1b2544 545a70 27408f ebe3b4 858568 27408f`
24 Bulut grisi `e5e9ee f7f9fb 1c222b 4a5462 a5321f cbd2db 737e8d a5321f`
Seçilince: `.hs-go:active` rengi, `theme-color`, `manifest.json`, `?v=` ve `CACHE_VERSION` de güncellenir.

**Karar:** 2 Deniz mavisi uygulandı.
