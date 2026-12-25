# Tur 1 · İnceleme raporu (bütün uygulama, 25.12.2026)

Görüntülerin yolu: `/tmp/claude-0/s/843316303209/scratchpad/tur1/` (kısaca `T/`). Uygulama dosyası değiştirilmedi.

## Özet
Deniz mavisi ekranlar (Bugün, karşılama, Kelime Kartları, Çoktan Seçmeli, Kule, Çark, Zamana Karşı) telefonda ve büyük yazıda düzgün.
En ciddi sorun görünüm değil: hızlı iki kez dokunmak, kişinin görmediği soruya cevap yazdırıyor (Kelime Kartları ve Çoktan Seçmeli'de kanıtlandı).
Görünümde en büyük kopukluk ilk derste: mavi karşılamadan hemen sonra mor kartlı, dağlı, kırmızı-yeşil eski ekran açılıyor.
Eski görünümde beş değil altı ekran var (Zorlu Kelimeler modu da eski); "Hesabım" penceresi hem eski hem "sen" diliyle yazılmış.

## Hatalar (önem sırasıyla)

### H1. Kelime Kartları: "Cevabı gör"e çift dokunuş "Biliyorum" sayılıyor · küçük · KESİN
- Ekran: `oyun:flashcards`, 360x740. Deneme: (290, 690) noktasına 80, 200 ve 350 ms arayla iki dokunuş; her seferinde sayaç ilerledi (1/20, 2/20, 3/20, 4/20), arka yüz görünmeden.
- Neden: düğmeler aynı yerde değişiyor; `app.js:2465-2469` (`renderFoot`), `app.js:2554` (`answer` yalnızca `isFlipped` bakıyor). "Cevabı gör" tam genişlik; sağ tarafı "Biliyorum", sol tarafı "Zorlandım" ile örtüşüyor.
- Sonuç: kelime bilinmeden "Tanıdık" olabilir ya da Zorlu listesinden çıkma sayacı artabilir.
- Çözüm: `flip()` anını saklayın; `mark-known-btn` / `mark-unknown-btn` dokunuşu 400 ms içinde yok sayılsın (klavye ve kaydırma etkilenmesin: yalnızca `click` ve `e.detail > 0`).

### H2. Çoktan Seçmeli: "Devam"a çift dokunuş sıradaki soruyu cevaplıyor · küçük · KESİN
- Ekran: `oyun:multiple-choice`, 360x740, `T/g01-mc-cift.jpg`: "activity" sorusu açılır açılmaz 4. şık işaretli ve "yanlış".
- Neden: "Devam" (y≈690) ile 4. şık aynı yerde; `app.js:3445` `_advance` sonrası şıklar hemen dokunulabilir (`app.js:3353` yalnızca `locked` bakıyor).
- Sonuç: görülmeyen soruya yanlış yazılır; görülmüş kelime Zorlu listesine girer.
- Çözüm: ortak `MqScreen`'e (`app.js:3024`) "çizimden sonra 350 ms içinde gelen parmak/fare dokunuşu sayılmaz" korumasını koyun (karşılamadaki 0,3 sn kuralının aynısı). Zamana Karşı aynı çerçevede: denememde 250 ms arayla şık seçilmedi; DOĞRULANACAK.
- Test uyarısı: Playwright `click()` hızlı basıyor; koruma eklenince testlere kısa bekleme gerekebilir (beklenti gevşetilmez).

### H3. "Hesabım" penceresi: telefonun geri tuşu pencereyi kapatmıyor · küçük · KESİN (masaüstü Chromium'da)
- Ben → "Şifre ve e-posta" → geri: arkada Bugün'e geçiliyor, pencere üstte açık kalıyor. `T/e05-hesapgeri.jpg`, 360x740.
- Neden: `app.js:9155-9200` pencere `div.modal-backdrop`; `BackButton.popped` (`app.js:2072-2090`) bunu bilmiyor. "Şifremi unuttum" penceresi de aynı yapıdaysa DOĞRULANACAK.
- Çözüm: pencereyi `<dialog>` + `showModal()` yapın (havuz ve kelime kartı böyle; Android geri tuşu kendiliğinden kapatır), ya da `popped` içinde önce pencereyi kapatın.

### H4. "Sen" dili kalmış · küçük · KESİN
- `app.js:9102` "E-postandaki bağlantıya tıkla ya da aşağıdan tekrar gönder" (ekranda görüldü: `T/e04-hesap` = `T/m12.jpg`).
- `app.js:9117` "E-posta adresini yaz." · `app.js:8499` "Son sonucun" · `app.js:8605` "Başlangıç noktan" · `app.js:8611` "kapatabilirsin" · `app.js:8618` "Testte bilmediklerin" (`T/h03-seviyesonuc.jpg`).
- `api/auth/login.js:100` ve `:143` "Gelen kutunu ... kontrol et".
- `api/_mail.js:67-78` e-postalar "sen" ile (eski karar e-postayı dışarıda bırakmıştı; AGENTS.md yalnızca yönetim panelini dışarıda tutuyor: çelişki, ana ajan karar versin).

### H5. İlk ders sonucunda ana ekrana giden düğme yok · küçük · KESİN
- Düğmeler: Sonraki Ders, Kaçırdıklarımı Çalış, Haritaya Dön (`app.js:8293-8295`); eve yalnızca sol üstteki ok götürüyor. `T/a14-sonuc.jpg`, 390x780.
- Yeni kullanıcı için doğal bitiş noktası yok; "Haritaya Dön" harita görmemiş kişiye (Bugün'den geldi) "dön" diyor.
- Çözüm: 2D yenilemede ana düğme "Bugünlük bitir" ya da ikinci düğme "Ana ekrana dön"; "Haritaya Dön" bağlantıya insin.

### H6. "Yeni kelime hedefiniz tamam" dedikten sonra turda "10 yeni" yazıyor · küçük-orta · KESİN
- Akış: ilk ders (tempo Sakin, 10) → Bugün "Bugünkü yeni kelime hedefiniz de tamam" → "Yine de çalış" → "10 yeni, 10 pekiştirme" ve altında "Bugün 10/10 yeni kelime". `T/a15-bugun.jpg`, `T/a16-yinede.jpg`.
- Neden: `order` turu doldurmak için hedefi aşan yenileri sona ekliyor (`app.js:745-815`, `mixed.push(...fresh.slice(0, room()))`); `_pickSession` eksik yeri ondan istiyor.
- Belgede "tur eksik kalmaz" diye bilinçli kural. Öneri: Günlük Tekrar'da hedef dolmuşsa ve en az 5 görülmüş kelime varsa turu kısaltın, yeni eklemeyin. Karar ana ajanın.

### H7. Seviye metni doğru değil: "en sık kullanılan kelimeler" · küçük · KESİN
- `app.js:8645` (karşılama sonucu, `T/m1.jpg`) ve `app.js:8600`. Seviyeler sıklığa değil zorluğa göre (AGENTS "Zorluk seviyeleri"; sıklık verisi yok).
- Çözüm: "Temeli sağlam kuralım: en kolay kelimelerden başlıyoruz."

### H8. Seviye testinde hiç bilinmeyince "yaklaşık 0 tanesini tanıyorsunuz" · küçük · KESİN
- `app.js:8611`, `T/h03-seviyesonuc.jpg`. Kırıcı. Sayı küçükse (ör. %10 altı) cümle hiç yazılmasın.

### H9. Küçükler (KESİN)
- Kayıt şifre kutusu `minlength="4"` (`index.html:58`), kural 8: kısa şifrede önce tarayıcının "4 karakter" balonu çıkıyor (`T/a03-hata1.jpg`, balon dili telefonun dilidir).
- "Hesabım" yeni şifre kutusunda yer tutucu kesik: "harf + rakar" (360; `app.js:9180`).
- Mini Deneme'de "Bitir" 360x740'ta ekranın altında; 20 numara kutusu dört sıra kaplıyor (`T/m8.jpg`).
- Kelimeler → Zorlu → "Zorlu kelimeleri çalış" düz kalın yazı gibi, düğme olduğu belli değil (`T/h01-zorlu.jpg`).
- Seviye testi İngilizce soru olarak "b. c" gösterdi (`T/m9.jpg`). Uydurma sözlükte var; gerçek kütüphanede olup olmadığı DOĞRULANACAK. Varsa `looksLikeTurkish` yanında "nokta içeren kelime sorulmaz" kuralı yeter (veri değişmez).
- "En fazla 30 soru, yaklaşık 3 dakika" (`app.js:8496` civarı): süre ölçülmüş mü bilinmiyor.

### Bilinen maddelere ek gözlem
- Boşluk Doldurma yanlışı doğrulandı: kart yeşil, yalnızca alt kenar kırmızı (`T/d03-bosluk-yanlis.jpg`).
- Ölçüm (uicheck, 360): Boşluk seçim düğmeleri karşıtlık 3,74:1; Tekrar tur boyu düğmeleri 38 px; kutu adları 11 px, "Bağlamda" kutudan 3 px taşıyor. Hepsi 2D yenilemede kalkar.

## Eski görünümlü ekranlar: 2D deniz mavisi önerisi

Ortak yol: hepsi `MqScreen`'den türesin (`frame`, `exitHtml`, `fit`, `on`, `say`), şıklar `.mq-opt`, soru `.mq-word`, açıklama `.mq-why`, ana düğme `.wk-main`, ikincil `.wk-dark`.
Kalkacaklar (hepsinde): `#game-header` kutusu ve "Skor", kırmızı/yeşil, geçişli kartlar, emoji, klavye satırı (dokunmatikte zaten gizli).
Doğru/yanlış: Çoktan Seçmeli ile aynı (doğru beyaza dolar + ✓, yanlış üstü çizik + ✗ + "Yanlış").
Önce H2 koruması `MqScreen`'e girsin; yeni ekranlar hazır alır. "Seviye N" yazar, seviye rengi kullanılmaz.

| Sıra | Ekran | Ne kalır | Ne kalkar | Etkilenecek testler | Boyut |
|---|---|---|---|---|---|
| 1 | Kolaydan Zora (harita, kart, soru, sonuç) | 5 seviye satırı ve "x / y", 10 kart, 8 doğru eşiği, yarım ders, sıra/kayıt mantığı | Dağ sahnesi (`MountainScene3D`), "basamak" yazısı, dört düğmeli sıra, emojili "Aşama atlayan" listesi | `kolaydan-zora`, `-gorunum`, `-telefon`, `ana-ekran`, `geri-tusu`, `hesaba-ozel`, `ilk-tanisma` | büyük |
| 2 | Seviyemi Bul (`LevelTestGame` dersten türüyor; 1 ile art arda) | Sorular, "Bilmiyorum", seviye satırları | Dağ, lacivert kart, "en fazla 30" dışındaki uzun madde listesi | `seviyemi-bul`, `-gorunum` | orta |
| 3 | Günlük Tekrar + İnatçı | Plan, 10/20/30, "Devam", aynı turda tekrar, İkizler ve İnatçı girişleri | Beş renkli kutu rafı (yerine tek satır: "Tanıdık 9 · Biliyor 0"), kutuya uçan kart, uzun açıklama paragrafı, girişteki 7 gün grafiği (İstatistik'te var) | `gunluk-tekrar`, `gunluk-hedef`, `inatci`, `ilk-tanisma`, `mini-deneme`, `es-anlamli-modu`, `hafiza-motoru` | büyük |
| 4 | Boşluk Doldurma + Mini Deneme | Seçim ekranı, ipucu, cümle + çeviri, sınav kuralları, soru haritası | Teal kartlar, uçan blok; haritada kutular 8 sütun küçülsün ya da katlansın | `bosluk-doldurma`, `mini-deneme`, `es-anlamli-modu`, `kayip-korumasi` | büyük |
| 5 | İkizler | Tanıtım kartları, iki büyük cevap | 3D köprü (cevaplar iki yan yana/alt alta `.mq-opt`; isterse düz bir köprü çizgisi) | `ikizler-koprusu` | orta |
| 6 | Zorlu Kelimeler modu (`DifficultWordsGame`, listede yoktu) | "Listeden Çıkar", önceki/sonraki | Koyu kırmızı kart, "İNGİLİZCE" etiketi, "Çevirmek için tıkla" | `genel`, `kelime-kulesi` (`diff-` geçiyor; DOĞRULANACAK) | küçük-orta |

- Sıra nedeni: 1 yeni kullanıcının ilk gördüğü; 3 her gün kullanılan. Kullanım sıklığına önem verilirse 3 önce yapılabilir.
- 6 için seçenek: Kelime Kartları'nın "Zorlandıklarım" destesiyle birleştirmek. Bu mod birleştirme olduğundan kullanıcı onayı ister; onaysız yalnızca görünümü yenilenir.
- `StepByStepLessonsGame`, `ReviewCenterGame`, `FillBlanksGame` ortak `.mc3d-*` / `.fc3d-*` stillerini paylaşıyor: stiller ancak son kullanan ekran taşınınca silinir (`style.css`).
- Kelime Kartları için ana ajanın B taslağına ek: büyük yazıda kart küçük, üstü ve altı boş kalıyor (`T/m10.jpg`); çerçeve eklenecekse kartın yüksekliği de ön yüzde sahnenin yarısından az olmasın.

## En iyi 5 öneri

### 1. Çift dokunuş koruması (H1 + H2) — Hata
- **Faydası:** Görmediğiniz soruya cevabınız yazılmaz.
- **Şu anki durum:** `app.js:2465-2475`, `2554`, `3353`, `3445` · kesin.
- **Adımlar:** (1) `MqScreen.frame` içinde `this.drawnAt = Date.now()`; (2) şık dokunuşunda `e.detail && Date.now() - this.drawnAt < 350` ise dön; (3) Kartlarda `flip()` anı için aynı denetim iki karar düğmesinde; (4) Zamana Karşı'yı aynı yöntemle deneyin.
- **Korunacaklar:** Klavye ve kaydırma; `e.repeat` kuralı.
- **Test:** 200 ms arayla iki dokunuş tek işlem; 500 ms arayla iki dokunuş iki işlem; kayıt sayısı artmaz.
- **Boyut ve risk:** küçük, düşük (testlerde zamanlama).
- **Karar:** 350 ms mi 400 ms mi (ölçülmedi).

### 2. Kolaydan Zora 2D — İyileştirme
- **Faydası:** İlk ders, az önce gördüğünüz karşılamayla aynı uygulama gibi görünür.
- **Şu anki durum:** `T/a10-ders.jpg`, `T/a12-soru.jpg`, `T/a13-yanlis-full.jpg`, `T/m9.jpg` · kesin.
- **Adımlar:** tablo satır 1. Kart aşaması Kelime Kartları'nın `.wk` kartı ve alt düğmesiyle; "Tekrar" kartı destenin sonuna ekliyor (`app.js:8091`), bu işlev kalsın: öğretme kartında "Öğrendim" ana, "Tekrar göster" ikincil, "Geri" küçük düğme; "Çevir" kalkar (karta dokunmak yeter). Sonuçta H5.
- **Korunacaklar:** `lesson_open_v1`, `asked/missed`, `LessonQueue`, `taught:true`, %80 eşiği, `run` sayacı.
- **Test:** yukarıdaki yedi test; 320/360/büyük yazı; yarım ders devamı.
- **Boyut ve risk:** büyük, orta.
- **Karar:** Harita kalsın mı yoksa düz seviye listesi mi (öneri: düz liste, zaten var).

### 3. "Hesabım" penceresi ve "sen" dili (H3 + H4) — Hata
- **Faydası:** Kibar ve tutarlı bir hesap ekranı; geri tuşu beklediğiniz gibi çalışır.
- **Şu anki durum:** `app.js:9102, 9117, 9155-9200, 8499-8618`; `login.js:100,143` · kesin.
- **Adımlar:** pencereyi `<dialog class="hs-sheet">` yapın; renkler `--hs-*`; metinleri "siz"e çevirin; yer tutucuyu "Yeni şifre" yapıp kuralı altına yazın.
- **Korunacaklar:** zorunlu şifre değiştirme akışı (`app.js:9353`), id'ler (`cp-*`).
- **Test:** `sifre-yenileme` sunucu testi, `geri-tusu`; geri → pencere kapanır, Ben'de kalınır.
- **Boyut ve risk:** küçük-orta, düşük.
- **Karar:** e-posta şablonları da "siz" olsun mu (öneri: evet).

### 4. Günlük Tekrar: sade giriş, yanlışta örnek cümle — İyileştirme
- **Faydası:** Yanlış bildiğiniz kelimeyi cümle içinde görürsünüz; tur daha çabuk başlar.
- **Şu anki durum:** giriş iki ekran boyu (`T/b06-tekrargiris.jpg`); yanlış kartında anlam var, cümle yok (`app.js:6586-6620`; Çoktan Seçmeli'de var) · kesin.
- **Adımlar:** `_showBack` yanlış dalına `SentenceBank.get(word)` cümlesi + çevirisi (yüklenemezse boş); girişte yalnızca başlık, tur boyu, "Tura Başla", altta İnatçı ve İkizler; raf ve grafik kalksın.
- **Korunacaklar:** `#review-start-btn`, `#review-stubborn-btn`, `#review-twin-btn`; eş anlamlı açıklaması.
- **Test:** `gunluk-tekrar`, `inatci`, `ikizler-koprusu`; 360x640'ta "Tura Başla" kaydırmadan görünür.
- **Boyut ve risk:** orta (2D ile birlikte büyük), orta.
- **Karar:** "Biliyor" kelimelere cümle sorusu (bilinen madde) bu işle birlikte yapılırsa tek test turu yeter.

### 5. Boşluk Doldurma 2D — İyileştirme
- **Faydası:** Yanlış yaptığınız bir bakışta anlaşılır; YDS'ye en yakın çalışma uygulamayla aynı görünür.
- **Şu anki durum:** `T/m8.jpg` · kesin.
- **Adımlar:** tablo satır 4; cümle `.mq-word` alanında, şıklar `.mq-opt` 2x2, "Yanlış" yazısı açıklamada.
- **Korunacaklar:** sınavda `data-correct` yok; süre `endTime`; `_commit()` bir kez; cümle şıklarına `pickDistractorWords` yok.
- **Test:** `bosluk-doldurma`, `mini-deneme`.
- **Boyut ve risk:** büyük, orta-yüksek (kayıt yolu).
- **Karar:** soru haritası açık mı, "Soru 3/20" düğmesiyle açılır mı (öneri: açılır; "Bitir" hep görünür).

## Diğer fikirler (puan: öğrenme x3 + geri gelme x2 + kolaylık x2 + fark; en çok 40)
1. Ders sonunda "Yarın şu kadar kelime tekrara gelecek" (gerçek sayı) · 26
2. Kartlarda ve yanlışta İngilizce cümleyi dinleme düğmesi (tarayıcı sesi, ücretsiz) · 26
3. Kelime kartına (`#word-sheet`) "sıradaki tekrar" satırı · 20
4. Kelimeler'e seviye süzgeci · 19
5. Yanlışta "bunu şununla karıştırdınız" (`Confused` verisi zaten var) · 27
6. Mini Deneme sonunda yanlışları tek dokunuşla kartlara gönderme (yoksa) · 24, DOĞRULANACAK
7. Ben'e "Yazı boyutu" (Normal / Büyük) · 22
8. Ders sonunda 10 kelimelik kısa liste (anlamlarıyla), emojili satır yerine · 24
9. Bugün'de tekrar bitince "Bugünlük tamam" sakin hâli, düğme ikincil · 22
10. Cümle sorusunu Günlük Tekrar'a karıştırmak (Biliyor → Bağlamda) · 33 (bilinen eksik)
11. Boşluk'ta "Cümlenin Türkçesi" açıldıktan sonra yanlış olursa aynı cümleyi sonra ipucusuz sormak · 25
12. Seslendirme yavaş okuma (uzun basma) · 15
13. İstatistik'te seviye tablosu (önceki turda reddedilmiş/bekliyor olabilir) · 23
14. Kelimeler'de "Zorlu"yu gerçek düğmeyle çalışma · 20
15. Zamana Karşı sonuçta kaçırılanların cümleleri · 19

## Araştırmadan çıkan dersler
Sınırlı: bu ağda yalnızca `raw.githubusercontent.com` açıldı. `m3.material.io`, `www.w3.org`, `screensdesign.com`, `baymard.com`, `www.brainscape.com` açılmadı (okunacaksa oturum ağ ayarlarında izin gerekir). Aşağıda "arama" yazanlar yalnızca arama özetidir.
- Anki: önce yalnız soru, cevap istenince düğmeler; cevap düğmelerinde sonraki tekrar zamanı. [okundu] https://raw.githubusercontent.com/ankitects/anki-manual/main/src/studying.md → Bizim "Cevabı gör" akışı doğru; eksik olan yalnızca yanlış dokunma koruması.
- Kart çalışmasında "göster" ile "değerlendir" ayrı iki karar olmalı. [arama] https://screensdesign.com/articles/flashcard-answer-reveal-self-grading-ux/
- Kullanıcılar kartın kendisine dokunmak istiyor; düğme büyük ve başparmak altında olmalı. [arama] https://www.brainscape.com/academy/brainscape-in-app-gestures/
- Yanlış dokunuşu en baştan önlemek gerekir; geri alınabilirlik ikinci çare. [arama] https://baymard.com/blog/handling-accidental-taps-on-touch-devices
- Yalnız "doğru/yanlış" değil, açıklamalı geri bildirim daha yararlı (bulgular tek yönlü değil). [arama] https://blog.coursera.org/this-simple-secret-boosts-learner-performance-for-online-quizzes/ · https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2021.665144/pdf
- Ders sonu ekranı için güvenilir bir tasarım kaynağı bulamadım.

## Gezdiğim ekranlar
- 390x780, gerçek dokunuşla: giriş, kayıt (hatalı + doğru), karşılama 10 adım, ilk ders (kart, soru, yanlış, sonuç), Bugün, "Yine de çalış", Tekrar giriş/soru/yanlış, geri tuşu, Oyunlar, Kelimeler, İstatistik, Ben.
- 360x740: Boşluk (seçim, soru, yanlış), Mini Deneme (soru, onay), Seviyemi Bul (giriş, soru, sonuç), İnatçı, İkizler, harita, Zorlu modu, kelime kartı, havuz, Hesabım, internet kesik (ders, Çoktan Seçmeli, yeniden açılış).
- 360x740, yazı 21px: Bugün, Oyunlar, Kartlar, Çoktan Seçmeli, Kule, Çark, Zamana Karşı, Tekrar (belirgin taşma görmedim).
- uicheck 360: bugun, kelimeler, fill-blanks, review-center.

## Bakamadıklarım
- Gerçek Android telefon, gerçek parmak, ses, pil, ekran okuyucu.
- Android geri tuşunun `<dialog>` panellerini (havuz, kelime kartı) kapatması: kodda `showModal` var, masaüstü denemesinde geri tuşu bunu taklit etmiyor; telefonda DOĞRULANACAK.
- Haftalar sonraki kullanıcı ilerlemesi tarayıcı belleğine yazılarak canlandırıldı (sunucuda yok).
- 320x568, yatay ekran, bilgisayar boyutu, hareket akıcılığı ve açılış hızı bu turda ölçülmedi.
- Eş anlamlı modu, yönetici paneli, bitişe kadar Mini Deneme/Kule/Çark/İkizler turu, e-posta bağlantıları.
- Test takımını çalıştırmadım.
