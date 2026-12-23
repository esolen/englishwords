# GitHub araştırmasından seçilen işler

**Durum: 5 maddenin hepsini kullanıcı onayladı.** Sıra: 1 → 5; bir madde bitmeden diğerine geçilmez, her maddenin sonunda kullanıcıdan devam izni alınır.

İlerleme: 1, 2, 3 bitti (ana dala alınmadı) · 4, 5 bekliyor (hepsi bitince ajan durdurulacak)

Ortak kurallar: kelime verisi değişmez · yeni sunucu dosyası, kütüphane, build adımı yok · 9 kart düzeni korunur · yabancı projeden kod alınmaz (yalnızca fikir) ·
`?v=` ve `CACHE_VERSION` artar · her maddeye `tests/` altında test, AGENTS.md'ye bölüm · bitti = yeni test + `kayip-korumasi` + `hafiza-motoru` + `genel` +
dokunulan oyunların testleri geçer, telefonda (iPhone 13) taşma yok, ana ajan kodu inceledi.

## 1. İnternetsiz açılış (Workbox, PopMots)
Ölçüm: internetsiz yenilemede kelime 0. `/api/words` 7.746 kelimede 1,78 MB (sıkıştırılmış 0,29 MB).
- `sw.js`: kurulumda yerel dosyaları sakla (biri inmezse kurulum bozulmasın). CDN/yazı tipi yanıtlarını (opak dahil) ağ-önce alıp sakla. `/api/` ASLA SW önbelleğine yazılmaz.
- `app.js`: kullanıcıya özel cihaz kopyası (IndexedDB; localStorage'a sığmaz): kelimeler, yıldız/zorlu listeleri, ilerleme, seviye. `fetchUserWords` başarılıysa yazar,
  çekilemezse kopyadan açar; üstüne `progress_pending` ve `ListSync` bekleyenleri uygulanır. Bağlantı gelince tazelenir (oyun ortasında liste değişmesin).
- Hata KODU dönen yanıt istisna atmaz (`resp.ok` false → bugün `setWords([])`): kopyaya dönüş bu yolu da kapsar.
- Ön saklama `index.html`'deki `?v=`'li adreslerle yapılır. CDN kopyaları sürümden bağımsız ayrı depoda durur; `activate` onu silmez.
- Çıkışta kopya silinir (bekleyen kuyruk silinmez); başka uid'nin kopyası asla okunmaz. 401 internetsizlik sayılmaz.
- "Yükleniyor" / "ulaşılamadı, tekrar dene" / "kelimen yok" üç ayrı ekran. Kopyadan açılınca ince "İnternet yok, kayıtlı kelimelerle çalışıyorsun" şeridi.
- Dokunma: `mergeProgress`, kuyruk biçimleri. Test: internetsiz açılış + cevap + bağlantı dönüşü; iki hesap; çıkış; IndexedDB yoksa eskisi gibi; ilk açılış internetsiz.

## 2. Günlük yeni kelime hedefi ve 7 günlük tekrar görünümü (Anki, PopMots)
Ölçüm: art arda 8 turda 15'er yeni (120), 0 tekrar; 120 tekrar gecikmişken bile 15'te 6 yeni.
- `WordProgress.order` tek nokta: günlük hedef dolunca yeni yerine bekleyen → öğrenilmekte olan → eski kelimeler. Tur asla boş/eksik kalmaz: başka kelime yoksa yeni verilir.
  Geciken tekrar 50'yi aşınca yeni payı %40 yerine %10.
- Uzun kuyruklu oyunlarda (Bomba 300; Arena, Zamana Karşı, Gece Kuryesi 400) `order` sonucu karıştırıldığından kalan yeni kelimeler kuyruğun dibine dağılmasın:
  yeniler ilk ~50 kelimeye serpiştirilir. Testi yazılır.
- Hedef: 10 / 20 / 30 / 50 / sınırsız, varsayılan 30, Günlük Tekrar giriş ekranında. "Bu hızla kalan yeni kelimeler yaklaşık N günde biter" (aktif havuzdan).
- Bugünkü sayı ilk kez görülen kelimelerden, cihazda gün + uid ile (`daily_new_v1_<uid>`); iki cihazda ayrı sayılır, bilinen sınır. Gün `WordProgress.today`.
- Özel/Zorlu filtresinde ve Kolaydan Zora derslerinde sınır uygulanmaz (derstekiler sayıya girer). `LevelFocus.arrange` sırası korunur.
- Giriş ekranında 7 çubuk: `due` değerlerinden, bugün = gecikenler dahil. Ana ekranda Günlük Tekrar kartında tek satır "Bugün 12/30 yeni".
- Test: hedef dolunca yeni 0; havuz küçükken tur dolu; gece yarısı sıfırlanır; filtreler; tahmin toplamı; 8 oyunda sıra.

## 3. İnatçı kelimeler (Anki "leech")
`lapses` kaydediliyor ama hiçbir yerde kullanılmıyor.
- İnatçı = `lapses >= 4`, aşama < 3 ve `streak < 3` (üst üste 3 doğruyla kendiliğinden çıkar). Kelime askıya alınmaz, silinmez.
- Günlük Tekrar girişinde "İnatçı kelimeler (n)" düğmesi (n>0 ise). Tur en çok 10 kelime: önce öğretme yüzü (tüm anlamlar + `SentenceBank` cümlesi ve çevirisi + dinle),
  sonra soru. Kart az önce görüldüğü için skill `recall`, `context` değil.
- Karıştırılan kelime: `pickDistractorWords` şıklı oyunlarda yanlışta seçilen kelime cihazda tutulur (`confused_v1_<uid>`, en çok 200 çift). İnatçı turunda "Bunu şununla karıştırıyorsun" diye
  ikisi yan yana, tüm anlamlarıyla gösterilir; yanlış anlaşılmasın diye ancak 2 kez karıştırılınca.
- Eş Anlamlılarla Çalış modunda İnatçı düğmesi gizlidir (öğretme turu, eş anlamlı sorusu değil).
- Test: giriş/çıkış koşulu, cümlesiz kelime, iki hesap, hafıza kaydı turda kelime başına bir yanlış.

## 4. YDS Mini Deneme (Quanta)
- Yeri: Boşluk Doldurma'ya küçük bir seçim ekranı eklenir (bugün yok, doğrudan başlıyor): Alıştırma / Mini Deneme; yeni kart yok. `bosluk-doldurma` testi güncellenir. 20 cümle sorusu, 20 dk (`endTime`), süresiz seçeneği.
- Sınav gibi: doğru/yanlış sona kadar gösterilmez; ileri/geri, "sonra bak" işareti, soru haritası (dolu/boş/işaretli), bitirmeden önce boş sayısı uyarısı.
- **4 şık**: cümle bankasında soru başına elle seçilmiş 3 çeldirici var. 5. şıkkı rastgele eklemek iki doğru şık doğurabilir, EKLENMEZ.
- Sonuç: doğru/yanlış/boş, süre, her sorunun cümlesi-çevirisi-anlamları, "Kaçırdıklarımı Çalış". Kayıt yalnızca bitince: doğru `context`, yanlış `recordMistake` bir kez, boş kayıt yok.
  Yarıda çıkılırsa cevaplananlar kaydedilir. Eş anlamlı modunda gizli.
- Test: süre bitişi, sekme arkaya geçince süre AKAR (sınav), işaret/harita, çift kayıt yok, 20'den az cümleli havuz.

## 5. Çalışma takvimi ve affedici alışkanlık puanı (Review Heatmap, Loop)
- Tablo `study_days (user_id, day, device, answers, correct)`; aynı cihaz-gün için EN BÜYÜK değer yazılır (tekrar gönderim iki kez saymaz), cihazlar toplanır. `POST /api/words {action:'progress'}` ile
  birlikte gider, `GET /api/words` döner; cihazda bekleyen kuyruğa girer.
- `user_id` → `ON DELETE CASCADE`. `flush` bugün bekleyen kelime yoksa hiç göndermiyor; gün kaydı tek başına beklerken de gönderilir.
- Ana ekranda kart değil ince şerit: son 5 hafta kareleri + "Son 7 günde 5 gün çalıştın" + puan (çalışılan gün artırır, kaçırılan gün biraz düşürür, sıfırlamaz).
- Geçmiş çıkarılamaz, ilk günden başlar. Yalnızca kullanıcının kendisine görünür.
- Test: iki cihaz toplamı, tekrar gönderim, internetsiz gün, gün sınırı, iki hesap.

## Elenenler
FSRS'e geçiş (kazancı bizim düzene karşı kanıtlı değil, bütün ilerlemeyi dönüştürmek riskli) · yazarak cevap (YDS şıklı, telefonda yavaş, kaldırılan harf oyunlarına yakın) ·
liderlik tablosu (gizlilik) · tekrar tarihini dağıtma (2. madde yığılmayı çözer) · okuma parçası (telifsiz içerik gerekir) · rozetler (hafıza aşamaları var).
