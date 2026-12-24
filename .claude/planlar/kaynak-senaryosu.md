# Kaynak araştırma ve kelime hazırlama senaryosu (ONAY BEKLİYOR, başlatılmadı)

Roller: **Gemini** (kullanıcının Pro hesabı, uygulamadaki Deep Research) = geniş arama: web, YouTube, PDF. **Ajan** (gelistirici, Sonnet 5.6) = GitHub/npm'de
bağımsız arama + lisans dosyasını açıp okuma. **Opus** = hakem: kararsızları inceler, kelimeleri yazar. **Kullanıcı** = son söz.
Deep Research yalnızca uygulamadan kullanılır; API'den kullanımı ücretli. API için (kelime denetimi) faturalandırması kapalı ücretsiz anahtar.

## Işık kuralı
- YEŞİL: ücretsiz + lisans yazılı + ticari kullanım açık (CC0, CC BY, MIT, Apache, WordNet).
- SARI: şartlı ya da belirsiz (CC BY-SA, "paylaşabilirsin", ticari izin yazmıyor). Karar Opus'ta; kaynak metni okunur. Çözülmezse kırmızı sayılır.
- KIRMIZI: ücretli, NC, "izinsiz kullanılamaz", lisans yok, başkasının kitabını paylaşan PDF, sözlük sitesinden toplanmış veri.
- Lisans kaynağın kendi sayfasından alıntıyla kanıtlanır. "Herkes paylaşıyor" ve "indirmesi ücretsiz" izin değildir. YouTube'dan içerik kopyalanmaz.

## Adımlar
1. Gemini ve ajan birbirinin sonucunu görmeden araştırır (ajan için ayrıca kullanıcı onayı).
2. Opus listeleri birleştirir; ikisinin de yeşil dediğini de kaynağından doğrular, sarıları inceler. Kullanıcıya numaralı tablo.
3. Kullanıcının onayladığı kaynaklar kayda geçer (ad, adres, lisans, tarih, yazılacak atıf).
4. İlk 100 kelime: Opus yazar -> serbest sözlüklerle karşılaştırma -> Gemini denetler -> anlaşmazlıklar kullanıcıya.
5. Beğenilirse 3.239 kelime, 100'erlik paketlerle. Uygulamadaki liste, yedek ve kullanıcı onayı olmadan değişmez.

## Karar ve durum
- Kullanıcı onayladı: hazır listeler (PDF, Zafer Hoca, YouTube) parça parça alınmaz ve kaynak gizlenmez; kelime seçimi serbest kaynaklardan, anlam/eş
  anlamlı/cümle Claude'dan. Uygulamaya "Kaynaklar" bölümü konacak. Eski havuz, yenisi hazır olup kullanıcı onaylayana dek durur.
- YouTube (Gemini ile) yalnızca "hangi kelimeler vurgulanıyor" sinyalidir; videodaki anlam ve cümle alınmaz.
- İlk 100 kelime yazıldı, kullanıcının incelemesinde; Gemini denetimi yapılmadı. Liste repoda değil, dosya olarak kullanıcıya gönderildi.
- Kullanıcı kararı: yeni liste ayrı ve ALFABETİK tek dosyada büyür (şu an 150), uygulamaya parça parça eklenmez. Eski kelimeler "Listeyi indir" ile tek
  dosyada toplanır; liste bitince kaldırılır, yenisi topluca girer. Bunların hepsi kullanıcı onayıyla.
- Geçiş notları: `library_import` var olan kelimenin anlamını DEĞİŞTİRMEZ, bu yüzden önce eski silinir sonra yeni alınır (ikisi arasında kelime görünmez,
  yedek şart). `fetchVisibleWords` id'ye göre AZALAN sıralar: uygulama listesi alfabetik olsun diye sıralama eklenmeli. İlerleme kelime adıyla tutulur,
  adı aynı kalan kelimelerde korunur. Yeni cümleler `sentences.json`'a, seviyeler `_levels.json`'a girmeli.
- **Güncel karar (öncekilerin yerine geçer):** Gemini yalnızca ARAŞTIRIR (web + YouTube tek görevde birleşik; çıktı `|` ile ayrılmış satırlar). Kelimelerdeki son
  hata kontrolünü Gemini değil **Opus** yapar: yazımdan ayrı bir turda, her şıkkı boşluğa koyarak + serbest sözlük karşılaştırması; emin olunmayan kullanıcıya sorulur.
