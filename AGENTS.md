# AGENTS.md — englishwords

Türkçe-İngilizce kelime öğrenme PWA'sı. Vanilla JS (tek `app.js`) + hazır üretilmiş Tailwind frontend,
Vercel serverless fonksiyonları (`api/*.js`) + Neon PostgreSQL backend.

## Mimari haritası

- `index.html` — tüm görünümler ve modallar (ana ekranın beş bölümü `#dashboard-view` + `#app-nav` + `#pool-sheet`, `#game-play-view`, `#game-stage`,
  Asset cache-busting: `style.css?v=`, `app.js?v=`.
- `app.js` — tek dosya. Bölümler:
  - `WordStore` — kelime havuzu, `studyList` (yıldızlı), `useOnlyStudyList` filtresi,
    `getWords()` / `getAllWords()` / `recordMistake()` / `recordSuccess()`.
  - `AuthStore` — oturum (`wordplay_user_session_v1`), `recordStatToBackend()`.
  - `HomeScreen` — ana ekran ve menü (aşağıya bakın). `Dictionary` — Sözlük bölümü (aşağıya bakın).
  - `GAMES{}` — modül kayıt tablosu. `launchGame(id)` / `closeGame()` yönlendirici.
  - `StepByStepLessonsGame` — "Kolaydan Zora" (seviye listesi → kartlar → 4 şıklı test, 2D).
  - `ReviewCenterGame` (`review-center`, "Günlük Tekrar") — hafıza motorunun tekrar oturumu.
  - `TimeAttackGame` (`time-attack`, Zamana Karşı, geliştirilmiş) — aşağıya bakın.
  - `WordProgress` — hafıza motoru (aşağıya bakın).
- `api/lessons/index.js` — GET `?overview=1` (seviye haritası) / `?level=N` (10 kelime); POST `complete` / `reset`.
- `api/_levels.js` + `api/_levels.json` — kelime zorluk seviyesinin TEK KAYNAĞI (aşağıda "Zorluk seviyeleri").
- `api/lessons/_engine.js` — SAF motor: `buildFiveLevels`, `nearestLevel`, tekrarsız seçim. **Hardcoded kelime dizisi
  içermez**; soru/şık/cümle üretmez (istemcinin işi), dış servis çağırmaz.
- `api/_yds.js` — **YDS sınıflandırma & zenginleştirme motoru** (saf, DB'siz):
  `yds_level` (1..5), `part_of_speech`, `synonyms`, YDS bağlamlı doğal `example_en/tr`.
  `classifyWord(word, allWords)` tek giriş noktasıdır.
- `api/_db.js` — `getPool`, `ensureTables`, `parseBody`, `backfillYdsLevels`, `ydsDistribution`.
- `api/_auth.js` — scrypt şifre, oturum anahtarı (`user_sessions`), `requireUser`, kaba kuvvet koruması (`auth_attempts`).
- `scripts/backfill-yds.js` — kalıcı migrasyon: `DATABASE_URL=... node scripts/backfill-yds.js`
  (`--user`, `--force`, `--dry-run`). Hiçbir satırı SİLMEZ; yalnızca YDS alanlarını doldurur.

## Kritik kurallar

- **Her isteği onaylama (kullanıcı kuralı):** istek mantıklı değilse yapmadan önce söyle, nedenini kısaca yaz ve daha iyisini öner; sonra birlikte karar verilir.
  İstek mantıklı olsa bile **daha iyi bir yolu varsa başlamadan önce söyle** (kullanıcı o an aklına geleni söylemiş olabilir). Belirgin bir fark yoksa uzatmadan yap.
- **Yalnızca ücretsiz (kullanıcı kuralı):** ücretli servis, abonelik, kredi ya da sonradan ücret çıkaran araç/model önerilmez, eklenmez.
- **Ticari kullanıma uygun olmalı:** uygulama Android'de para kazanmak için yayımlanacak. Dışarıdan kod, veri, görsel ya da ses eklenmeden önce lisansı
  okunur; lisansı olmayan, "ticari olmaz" (NC) diyen ya da kaynağı belirsiz olan kullanılmaz. Önce rapor, sonra kullanıcı onayı, en son ekleme.
- **Tasarımlar 2D (kullanıcı kararı):** yeni 3D sahne ya da 3D efekt EKLENMEZ. Uygulamada 3D sahne ve Three.js KALMADI; geri eklemeyin.
  Yeni ekranda `.claude/skills/` içindeki `frontend-design` (özgün görünüm), `motion-design` (hareket) ve `accessibility` (okunaklılık) becerilerine uyun; çelişkide bu dosyanın kuralları geçerlidir.
- **"İncele / araştır / eksiği var mı" (kullanıcı isteği):** yalnızca kod okunmaz, uygulama açılıp GÖRÜLEREK incelenir: `node tests/araclar/gez-sunucusu.js`, sonra `ui-ux-audit` (ölçme), `adversarial-ux-test` (kullanıcı gibi gezme),
  `improve-retention` (ilk gün, geri dönüş), `game-changing-features` (15-20 fikir, en iyi 5'i ayrıntılı). Ajan modu kapalıyken bunları ana ajan yapar. Skill seçimlerinin nedeni: `.claude/planlar/skill-kararlari.md`.
- **Menü (kullanıcı onayı):** Android kuralına uyulur: telefonda altta 3-5 eşit önemde bölüm, geniş ekranda solda dikey. Yeni ekran uygulamanın geri kalanıyla uyumlu olmalı; taslak ana ekranla birlikte gösterilir.
- Kelime havuzu **her zaman** dinamik: `WordStore.getWords()` (filtre aktifse yalnızca study-list).
  Sabit kelime dizisi / sabit indeks aralığı eklemeyin.
- "Zorlu Kelimeler" istatistiği **tek kaynak**: yanlış cevap anında `WordStore.recordMistake(id, game)`
  → `/api/words/wrong` + `AuthStore.recordStatToBackend()` → `/api/statistics/update`.
  Oyun sonunda tekrar kaydetmeyin (mükerrer sayım olur).
- **İlk tanışma hata sayılmaz:** hiç görülmemiş kelimede yanlış, ilerlemeye yazılır (10 dk sonra yine sorulur) ama Zorlu listesine, istatistiğe ve `Confused`'a yazılmaz
  (`recordMistake` → `firstMiss`); ikinci karşılaşmada yazılır. Önce öğretip sonra soran oyun `{ taught: true }` gönderir (ders, İkizler). Test: `tests/oyunlar/ilk-tanisma.js`.
- Kaldırılan oyunlar geri EKLENMEZ: Ekstra Oyunlar Odası, Düşen Kelimeler ve kullanıcının oyun sayısını azaltma kararıyla **Gece Kuryesi, Kelime Arenası, Kelime Bombası, Kelime Çarkı** (`word-wheel`)
  (bombanın "3 can" fikri Zamana Karşı'da yaşar). Eski kayıtlar (`word_arena_best_v1`, `night_courier_best_v1`, sunucudaki skorlar, kelime ilerlemesi) SİLİNMEZ.
- Seviye ilerlemesi yalnızca sunucu `leveled_up` döndüğünde (ilgili seviyenin TÜM kelimeleri
  tamamlanınca) yükselir; başarılı ama eksik testte aynı seviyede sonraki 10 kelime gelir.
- Test/quiz sırası Fisher-Yates ile karıştırılır; şık sırası da her soruda karışır.

## Dil ve üslup

- Kullanıcıya **kibar ve kısa "siz"** denir (karşılama için kullanıcı istedi, bütünlük için uygulamanın tamamına yayıldı). "sen / -sın / -din" yazmayın. Kısa düğme ve başlık yazıları (Başla, Devam et, Tekrar dene, Cevabı gör) olduğu gibi kalır.
- Yanlış ya da az çalışma suçlanmaz, ünlem ve övgü abartılmaz. Yönetim paneli bu kuralın dışındadır.

## Ajan modu ("ajan gelsin" / "ajan gitsin")

- Varsayılan **kapalı**: ana ajan tek başına çalışır, `gelistirici` ajanı (`.claude/agents/gelistirici.md`) ÇAĞRILMAZ. Her yeni sohbet kapalı başlar.
- Kullanıcı **"ajan gelsin"** derse mod o sohbette açılır. Konu verdiyse o konu, vermediyse genel inceleme için ajan bir kez çağrılır.
  Ajan okur, internette araştırır, plan ve rapor hazırlar. Ana ajan önemli iddiaları kodda doğrular, yanlışları eler, önerileri sade Türkçeyle sunar.
  **Kod, kullanıcı hangisinin yapılacağını açıkça onayladıktan sonra yazılır.** Onaydan önce ajan dosya DEĞİŞTİRMEZ; kodlama görevi yalnızca "KODLA" sözüyle ve tek madde olarak verilir.
- Onaydan sonra: ana ajan görevi ayrıntılı yazar, ajan yalnızca onaylanan maddeyi kodlar, ana ajan kodu inceler, testleri çalıştırır ve commit eder.
  Maddeler tek tek yapılır; her maddenin sonunda kullanıcıya sonuç gösterilir ve devam izni istenir. Plan dışına çıkmak için de sorulur.
- Mod açıkken yeni işlerde önce ajan inceler. Yazı/renk gibi küçük işlerde ve ajan planı zaten hazır olan işte tekrar çağrılmaz.
- **"Ajan gitsin"** derse mod kapanır, çalışan ajan varsa durdurulur, normal düzene dönülür. Yapılmış işler geri alınmaz.
- **Ajanın her raporu kullanıcıyla da paylaşılır (kullanıcı isteği):** rapor gelince iki PDF gönderilir: (1) ajanın raporu, metnine dokunulmadan; (2) ana ajanın kararı: ne alındı, ne
  değiştirildi, ne reddedildi, neden ve son hâli. Telefona bildirim de gönderilir.
- `gelistirici` ajan listesinde yoksa (dosya sohbet açıldıktan sonra geldiyse): `Explore` ajanı `model: sonnet` ile çağrılır ve
  önce `.claude/agents/gelistirici.md` dosyasını okuyup ona uyması istenir.
- `kelime-yazari` ajanı (Sonnet) yalnızca yeni kelime listesinin 50'lik paketlerini yazar; ana ajan her paketi denetler, bulduğu yeni hata türünü ajan dosyasındaki
  "dersler" bölümüne ekler. Plan: `.claude/planlar/kelime-yol-haritasi.md`. Kullanıcı liste bitene kadar turların sormadan sürmesini onayladı (kapsamı planda). Kelime verisi repoya KONMAZ (repo açık).
- Aynı anda tek ajan. Mod, birleştirme kuralını değiştirmez: ana dala yalnızca kullanıcı "Ana dala birleştir" deyince geçilir.

## Telefonun geri tuşu (`BackButton`)

- Oyun açıkken geri tuşu `closeGame()` çağırır (uygulamadan çıkmaz). `launchGame` geçmişe tek kayıt koyar, `closeGame` geri alır; oyunlar bununla ilgilenmez,
  `history`'ye doğrudan DOKUNMAYIN. `history.back()` gecikmeli çalışır: `own` bayrağı "kapat + hemen yeni oyun aç" durumunda yeni oyunun kapanmasını önler.
- Yarıda çıkışı sorması gereken oyun `onBack()` yazar: `true` = geri tuşunu kendim karşıladım (oyun açık kalır, `BackButton` geçmiş kaydını yeniler), `false` = çıkılsın. Şu an yalnızca Mini Deneme'dedir.
- Test: `tests/oyunlar/geri-tusu.js`.

## Oyun sonu düğmeleri ve sayaç

- Bütün oyun sonları `endFoot({missed, study, home, again, label, tour})` ile basılır: kaçan varsa sarı "Kaçırdıklarımı çalış", altında "Bitir", altında bağlantı olarak yeni tur; kaçan yoksa sarı olan "Bitir"dir. YDS turu sürüyorsa sarı "Sıradaki tur"dur (`tour`).
  Kolaydan Zora, Seviyemi Bul ve Zorlu Kelimeler sonu kendi düzenindedir. Çıkış düğmesi "Bitir" yazar; hiç başlanamayan (kelime yetmeyen, yüklenemeyen) ekranda "Geri dön". "Ana ekrana dön" YAZILMAZ: oyun açıldığı bölüme döner.
- Sayaç (`MqScreen._count`): toplam tur boyunca değişmez, tekrar soruları toplamı büyütmez. Araya giren tekrarda "Tekrar", sondakilerde "Tekrar 1/3" yazar; çubuk yalnızca asıl soruları sayar ve geri gitmez.

## Çift dokunuş koruması (`TapGuard`, `TAP_GUARD_MS` 400)

- Dokunulan bölüm değişince 400 ms içindeki parmak/fare `click`'i sayılmaz (klavye, ekran okuyucu, kaydırma etkilenmez). Kartlar ve `MqScreen.frame` kendisi kurar; frame dışında altına yeni düğme getiren yer `TapGuard.arm(el)` çağırır, yeri değişmeyen çıkış düğmesi `data-tap-free`, art arda basılan kart okları `data-tap-fast` (250 ms) taşır: 400 ms hızlı geçişte her ikinci basışı yutuyordu.
- Test: `tests/oyunlar/cift-dokunus.js`. Testlerde `element.click()` beklemez; gerçek `click()`/`tap` yeni ekranda 400 ms bekler.

## Pencereler ve bildirimler

- Pencereler `<dialog class="hs-sheet">`'tir ve `Sheet.open(d)` ile açılır (havuz, kelime kartı, Hesabım, şifre ve e-posta pencereleri). Açıkken geçmişte tek kayıt durur:
  geri tuşu yalnızca pencereyi kapatır. `modal-backdrop` yalnızca yönetim panelindedir.
- `showToast`: aynı anda TEK bildirim, hep üstte (oyunda üst çubuğun altında), dokunmayı geçirir; süre yazıya göre 2,5-6 sn. Üçüncü değer (`undo`) "Geri al" düğmesi koyar (6 sn, yalnızca o düğme dokunulur): yalnızca Zorlu listesinden çıkarmada kullanılır (`WordStore.relistHardWord`); cevaplarda KULLANMAYIN. Test: `tests/oyunlar/metin-bildirim.js`.

## Test / doğrulama

- Sözdizimi: `node --check app.js` (ve `api/**/*.js`).
- **Testler `tests/` içindedir**, kurulum: `cd tests && npm ci`. Hepsi: `bash tests/calistir.sh`; seçerek: `bash tests/calistir.sh kelime-agaci kayip-korumasi`.
  Yerel PostgreSQL ister (`PGHOST`/`PGPORT`, varsayılan `/tmp`, 5433); her test kendi geçici veritabanını açar. **Canlı veritabanına bağlanmaz**, e-posta göndermez.
  `PARALEL` (varsayılan 3) aynı anda çalışan test sayısıdır. Ekran görüntüleri `tests/.cikti/` içine düşer (repoya girmez).
- **Ekranları görmek için:** `node tests/araclar/gez-sunucusu.js` → `http://localhost:12300/?ekran=bugun` (`oyunlar`, `kelimeler`, `istatistik`, `ben`, `giris`, `oyun:<GAMES kimliği>`). Hesaba kendisi girer, kapanınca geçici veritabanını siler.
- Kelime verisi `tests/ornek-sozluk.js`'te uydurulur (Türkçesi anlamsız heceler). Gerçek sözlük, kelime listesi ya da kullanıcı bilgisi teste KONMAZ (repo açık).
- **Tailwind ve simgeler dışarıdan inmez:** `vendor/tailwind.css` ve `vendor/ikonlar.js` (yalnızca kullanılan Lucide simgeleri) `cd tests && node araclar/stil-uret.js` ile üretilir.
  `index.html`/`app.js`'e yeni Tailwind sınıfı ya da `data-lucide` simgesi eklenince ÇALIŞTIRIN (`stil-dosyasi` testi denetler) ve `?v=` artırın. Sınıf adını parçadan kurmayın (`text-${renk}-300` üretilmez).
  `tailwind.css` sayfada `style.css`'ten sonra durur; sırayı değiştirmeyin. `vendor/…?v=` dosyaları SW'de depodan verilir: içerik değişince `?v=` artmazsa eskisi görünür.
- Bir oyunu/ucu değiştirince onun testini, kayıt sistemine dokununca `kayip-korumasi` ve `hafiza-motoru`'nu da çalıştırın; yeni davranışa test ekleyin.
- `tests/` ve `.claude/` siteye yüklenmez (`.vercelignore`).

## Öğrenci denemesi (`.claude/agents/ogrenci.md`)

- Sıfır bilgili öğrenci gibi üye olup her şeyi deneyen, kodu okumayan Sonnet ajanı; rapor verir, kod yazmaz. Kararı ana ajan verir. Yalnızca yerelde: `OGRENCI=1 node tests/araclar/gez-sunucusu.js`
  (istenirse `KELIME_LISTESI=dosya`) + `node tests/araclar/ogrenci.js` (telefon; `dokun`, `yaz`, `bak`, `boy`, `gun` komutları). Canlı sitede ASLA. Büyük ekran/öğrenme değişikliğinden sonra yeniden çalıştırılır.

## Ses (`AudioService.speak`)

- **Ses efekti YOKTUR, geri EKLENMEZ** (kullanıcı kararı): düğme, kart, doğru/yanlış, bitiş hiçbir yerde ses çıkarmaz; anahtarı da yoktur. Geri bildirim kısa hareket, işaret ve yazıyla verilir.
- Tek ses İngilizce kelime ve cümle okunuşudur: önce Amerikan, yoksa İngiliz. Test: `tests/oyunlar/sesler.js`.

## Bilinen tuzaklar

- `hwords-main` dosyası eski commit'lerde vardı, çalışma ağacından kaldırılmıştır; geri eklemeyin.
- İngilizce kelimelerde `toUpperCase()`/`toLowerCase()` kullanın; `toLocaleUpperCase('tr')` I/İ harflerini bozar.
  (`enUp`/`enLow` yardımcıları artık yoktur.)

## Kelime yükleme sağlamlığı (arayüz boş kalma hatası)

- **Kök neden:** Tek bir bozuk DB satırı (boş `english`/`turkish`) `WordStore.setWords → notifyUpdate →
  renderWordsTable` zincirinde `undefined.toLowerCase()` hatası fırlatıyordu. `fetchUserWords` catch'i
  ise hatayı "çekme hatası" sanıp `WordStore.setWords([])` ile **tüm listeyi siliyordu** → arayüz boş.
- **Kural:** `WordStore.setWords()` bozuk/eksik alanlı kayıtları ayıklar; `notifyUpdate()` render hatasını
  yutar (state korunur); `fetchUserWords` kelimeler çekilemezse listeyi **silmez** (bellekteki ya da cihaz kopyası
  kalır, bkz. "İnternetsiz açılış"). Arayüzdeki her DOM erişimi `if (el)` ile korunur.
- Tüm `w.en`/`w.tr` erişimlerinde `String(w.en || '')` kullanın; DB'den `null/undefined` gelebilir.
- Ekrana Türkçe anlam `trHtml()` ile basılır ("-e" eki satır sonunda bölünmez; araya görünmez U+2060 girer). `keepSuffix` çıktısını veriye, `data-*` alanına ya da form kutusuna YAZMAYIN.

## Kelime Türü Filtresi (KALDIRILDI)

- Global "Kelime Türü" filtresi (`WordStore.posFilter`, `#global-pos-filter`, `global_pos_filter_v1`)
  **tamamen kaldırıldı** — istek üzerine. `getWords()` artık kelime türüne göre filtreleme yapmaz;
  yalnızca bozuk kayıtları ayıklar ve "Sadece Seçtiğim Kelimelerle Çalış" filtresini uygular.
- Geri eklemeyin. **Kelime türü (fiil/isim/sıfat…) hiçbir ekranda GÖSTERİLMEZ** — veritabanındaki tür bilgisi önceki
  bir yapay zekâ ile üretildi ve güvenilir değil (kullanıcı isteği). `resolveWordPos()` yalnızca çeldirici seçiminde
  iç sıralama için kullanılır (doğruluğu etkilemez); `posLabelTr()` ile etiket basan kod EKLEMEYİN.

## Çoktan Seçmeli (`multiple-choice`, `.mq-*`, 2D)

- **Mektup ve uzun pullar** (kullanıcı seçti; sade kutuları "çok çirkin" bulmuştu; `.mc-*`): kelime zarfın üstünde, dört şık dört uzun pul, zarfta BOŞ pul yeri. Bu oyunda "Seviye N" yazılmaz: pul renkleri seviye renklerine benzer, ipucu sanılır (kullanıcı fark etti; renkler kalır). Soru satırı "Hangi pulla yola çıksın?".
  Pul renkleri ve resimleri sıraya bağlı süstür, kelimeyle ilgisi yoktur, cevabı ele vermez. Doğruda pul hemen zarfa yapışır ve ✓ damgası alır (`_stick`; bekletici hareket YOK, 1 sn sonra kendiliğinden ilerler); zarf ve pullar yerinden oynamaz.
  Yazısı zarftaki yere sığmayan pul resimli yapışır, anlam listede kalır. Yanlış = üstü çizilir + ✗, sonra zarfta doğru pul (anlamların tamamı), cümle ve "Seçtiğiniz pul". Tur sonu "Pul albümünüz": kaçanlar kesik çizgili boş yer. Kırmızı/yeşil doğru-yanlış rengi, 3D, ses yok.
  Şıklar `.mq-opt`; `.game-option-btn` KULLANMAYIN (eski kırmızı/yeşil stilleri bulaşır).
- Önce ayar ekranı (`renderSetup` → `start()`): mod (`FlashcardSettings.MODES`, `levelOf`), yön, 10/15/25/60 soru, kaç kelime arasından sorulduğu (sonuçta küçük havuzda kalan kelime sayısı); `QuizSettings` (`mc_quiz_settings_v1`). Klavye ayarı yalnızca
  fareli cihazda görünür. Modda kelime yoksa düğmesi kapalıdır, "Rastgele" kullanılır.
- `seenSessionWordIds` ile görülmüş kelimeler atlanır ("Yeni test" = 0 kesişim); havuz bitince döngü baştan başlar, test tamamlanır.
- Soru YALNIZCA `_ensureQuestion()` ile üretilir; yıldız şıkları karıştırmaz. Çeldiriciler `pickDistractorWords()`.
- Doğruda kendiliğinden ilerler; yanlışta 0,65 sn sonra `_explain()`: anlamların tamamı (zarftaki pulda), `SentenceBank` cümlesi, seçilen şıkkın anlamı; **"Devam" beklenir**.
- **Tekrar turu alıştırmadır:** doğrular `practice`, yanlışlar yeniden `recordMistake` / `Confused.add` EDİLMEZ (eskiden iki tekrar kelimeyi Zorlu listesinden çıkarıyordu).
- Klavye 1-4 / A-D, R, Enter; Ctrl/Cmd/Alt'lı ve basılı tutulan (`e.repeat`) tuş cevap SAYILMAZ. TR→EN'de cevaptan önce ses verilmez.
- `fit()` yazıyı sığana kadar küçültür (kesilmez). Ölçüm `mq-enter` giriş hareketi EKLENMEDEN yapılır; yoksa taşmış sanıp her kelimeyi küçültür.
- Puan: `10 * (1 + min(4, floor(seri/3)))`, sonuç ekranında gösterilir. Test: `tests/oyunlar/coktan-secmeli.js`.

## Boşluk Doldurma (`fill-blanks`, `.mq.fb`, 2D) ve cümle bankası

- Açılışta seçim ekranı: **Alıştırma** / **Mini Deneme** (aşağıda). Belirli kelimelerle açılış (`new FillBlanksGame(missed)`), "Yeni Tur"
  (`{practice:true}`) ve Eş Anlamlılarla Çalış modu ekranı atlayıp doğrudan alıştırmaya girer.
- **Defter sayfası ve yapışkan notlar** (kullanıcı seçti; `.fb-page`, `.fb-note`, `.fb-card`): cümle çizgili defterde (Literata), boşluk yazının içinde, dört şık dört renkli not (2x2). Not rengi sıraya bağlı süstür, seviye ya da ipucu DEĞİLDİR; DOM'da cevaptan önce doğru şık işareti YOKTUR.
  Doğru not boşluğa **beklemeden** yapışır (uçma hareketi eklemeyin: kullanıcı bekletici ve yorucu hareket istemiyor). Cümle yerinden oynamaz; altında aynı boyda Türkçesi (karşılığı `TrMark` ile boyalı) ve aynı renkte büyük notta kelime + anlamların tamamı (`_answerPage`; doğru ve yanlış aynı sayfadır, yanlışta "Seçtiğiniz" satırı eklenir). Tur sonunda bilinenler renkli not, kaçanlar kesik çizgili boş yer.
  Sığdırma `fit()`: not boyu → defter yazısı (`--s`; çizgi aralığı `--r` onunla daralır) → alt metin. Kelime bölünmez. Düzene dokununca gerçek listenin tamamıyla ölçün. Seçim ekranı ve Mini Deneme bu görünümde değildir.
- `sentences.json`: `{kelime: [[cümle, çeviri, [3 çeldirici], cevap?], …]}`, boşluk `_`. Özgün cümleler
  (Claude yazdı; sözlükteki/PDF'teki örnekler KULLANILMAZ — telif). `SentenceBank.load()` yalnızca oyun açılınca indirir.
  Bu dosya kelime listesi değildir: sorulacak kelimeler her zaman `WordStore`'dan gelir.
- 4. alan `cevap` yalnızca edatlı kayıtlarda vardır ("accuse of", "abduct by, from"): boşluğa `accuse` gelir, edat cümlede görünür.
  Anahtar her zaman kaydın tam yazımıdır; "regard" (saygı) ile "regard as" (saymak) ayrı kelimelerdir.
- Beş seviyedeki bütün kelimelerin (7.763) cümlesi vardır. Anlamdan sorma yolu, sonradan eklenen kelimeler ve cümle dosyasının
  yüklenemediği durum için durur; SİLMEYİN.
- Cümle ekleme kuralları: boşluğa kelimenin SÖZLÜK HÂLİ aynen gelir (ek almaz; cevap ek yüzünden belli olmaz); çeldiriciler elle
  seçilir ve cümleye anlamca uymamalıdır; `a/an` cevabı ele vermemeli; anlam sözlükteki anlamla aynı olmalı.
  Cümlede çeldirici olarak `pickDistractorWords` KULLANMAYIN: rastgele kelime cümleye uyabilir (iki doğru şık).
- Alıştırma turu 10/15/25/60 soru (`fb_size_v1`, varsayılan 15; kullanıcı günde 60 kelime öğreniyor): önce cümlesi olan kelimeler (`order`, skill `context`), yetmezse anlamdan (TR→EN, `recall`). Cümle
  yüklenemezse hepsi anlamdan sorulur. İpucu (cümlenin Türkçesi) alınırsa soru `recall` sayılır.
- Cümle (ve eş anlamlı) sorusunda doğruda da "Devam" beklenir; anlamdan sorulan doğru 1,3 sn sonra ilerler. Yanlışta 0,65 sn sonra açıklama + "Devam"; ilk tanışmada "Yeni bir kelime".
  Yanlış kelime 4 soru sonra tekrar (`practice`). Eş anlamlı modunda cümledeki altı çizili kelimenin eş anlamlısı sorulur. Sonuç ekranı Günlük Tekrar'ınki gibidir. `destroy()` zamanlayıcıları temizler.

## YDS Mini Deneme (`MiniExamGame`, Boşluk Doldurma seçim ekranından)

- Ayrı kart yok. `.mq.me`: üstte çıkış, kalan süre, "Bitir"; altında yatay kayan soru haritası; son soruda "Sonraki"nin yerini "Denemeyi bitir" alır. Onay ekran içi paneldir (arkası `inert`).
  Çerçeve deneme boyunca bir kez kurulur (hızlı gezinmeyi çift dokunuş koruması engellemesin). Çıkış oku ve telefonun geri tuşu cevap verildiyse aynı panelle sorar (`leave`, `onBack`; panel açıkken geri = Vazgeç); art arda iki denemede yeterli kelime varsa aynı kelime gelmez (`last`). Sonuçta önce yanlış ve boşlar. En çok 20 soru, yalnızca cümlesi olan kelimeler (aktif havuz + `WordProgress.order`, `context`); süreli (soru başına
  1 dk) ya da süresiz. 5'ten az cümleli kelime ya da cümle dosyası yoksa düğme pasif, nedeni yazılı.
- 4 şık = cevap + elle yazılmış 3 çeldirici; 5. şık eklemeyin, `pickDistractorWords` KULLANMAYIN (iki doğru şık). Cümle ve şık sırası soru başına bir kez.
- **Sınav:** bitene kadar doğru/yanlış, aşama, ipucu, çeviri, dinle, skor gösterilmez; DOM'da `data-correct` benzeri işaret OLMAZ.
  Seçim değiştirilebilir (aynı şık boşaltır), kendiliğinden ilerlemez. Soru haritası, "Sonra bak", ekran içi bitirme onayı. 1-4, ←/→, M.
- Süre `Date.now()` + `endTime`; **sekme arkadayken de akar**, dolunca kendiliğinden biter.
- Kayıt yalnızca `_commit()` ile, bir kez: bitiş, yarıda çıkış (`destroy`; `handleLogout` da önce oyunu kapatır), `pagehide` (`persisted` değilse). Doğru `recordSuccess`, yanlış
  `recordMistake` (ikisi de `context`), boş kayıtsız; `Confused.add` yok. Denemeyi başlatan uid oturumda değilse HİÇBİR ŞEY yazılmaz.
  Skor (`recordStatToBackend`, doğru başına 15) yalnızca bitişte.
- Test: `tests/oyunlar/mini-deneme.js`, `bosluk-doldurma.js`.

## Kelime Ağacı (`matching`, eski adı Kelime Kulesi / Eşleştirme, `.mt`, 2D)

- Kullanıcı seçti: üstte büyüyen ağaç ve parça parça oluşan resim (`treeHtml`), altta aralıklı iki sütun kart; iç kenarda şık yuvarlağı (`.mt-ring`: boş → dolu → ✓). Önce kelimeye, sonra anlama (ya da tersi) dokunulur.
  **İp, sürükleme, uçma ve sürekli hareket EKLENMEZ** (kullanıcı: "sürekli ipin çıkmasını bekleyemeyiz"). Yaprak o anda belirir, beklemeden sıradakine dokunulur. 3D, kırmızı/yeşil yok.
- Yapraklar sol-sağ aynı hizadadır, alttan üste dizilir. Seçilen iki kart ekleyecekleri yaprağın rengini alır (`MatchingGame.leaf`; renk sıraya bağlı süstür, seviye ya da ipucu değildir). Resmin beş parçası (tepe ve çiçekler, ev, bulut, güneş, kuşlar) turun beşte birlerinde gelir, son çiftle tamamlanır.
  Yaprakta kelime kesilmez (`_leafText`: önce yaprak uzar, sonra iki satır, en son yazı küçülür).
- Yaprak sayısı: kolay 6 / orta 10 / zor 14 çift (`matching_level_v1` hatırlanır), sonra "Başla". Rekor (en kısa süre) `matching_best_times_v1`; eksik turda yazılmaz. Oyun kimliği ve kayıt anahtarları ad değişse de aynı kalır.
- Tahtada en çok 5 çift durur (kolayda 4); 2 yer boşalınca 2 yeni çift gelir, tek çift asla gelmez (eşi belli olurdu), sonda üçü birden gelir (`_refill`). Tahta bir kez kurulur (`_frame`), her eşleşmede yeniden çizilmez;
  kartlar giderken oynanabilir (`gone`).
- **Aynı sütundan ikinci kart yanlış SAYILMAZ**, seçim değişir. Yanlışta yalnızca ilk seçilen (sorulan) kelime, turda bir kez
  `recordMistake` edilir; süre durur, +3 sn ceza, iki kelimenin tüm anlamları "Devam" denene kadar kalır (`#mt-explain`, tahta `inert`).
- Cevabı açıklamada görülen kelimeler (`revealed`) ve mecburen doğru olan son çift `practice` ile kaydedilir.
- `_clash`: aynı kelime, ortak anlam ya da birbirinin eş anlamlısı olan iki kelime aynı turda olmaz (iki doğru cevap doğar).
- Eş anlamlı modunda (`SYN_GAMES`) kelime ≈ eş anlamlısı eşleştirilir; havuzda en az 6 uygun kelime yoksa normal açılır.
- Yazı sığana kadar küçülür (`_fitCard`; İngilizce en az 12, Türkçe en az 13 px), kesilmez, sözcük bölünmez. Telefonda sol sütun turun en uzun sözcüğüne göre açılır (`_columns`);
  çok uzun anlam yalnızca kendi satırını büyütür, gerekirse tahta kayar. Ölçüm `in` giriş hareketi eklenmeden yapılır.
- Bitişte `.mt-end`: tamamlanan resim, süre, karıştırılanların listesi. Skor `_save()` ile bir kez.
- İngilizce kart seçilince seslendirilir (`matching_speak_v1`). Klavye: 1-5 / QWERT / Enter (harfler yalnızca fareli cihazda görünür). Sekme gizlenince süre durur.
- Test: `tests/oyunlar/kelime-agaci.js`.

## Dashboard kart düzeni

- `DashboardLayout` (`dashboard_card_order`, `dashboard_locked_cards`) + `DashboardLayoutUI` (DnD + touch). Kartlar Oyunlar bölümündeki satırlardır
  (`#game-modules-grid .game-card[data-game]`).
- Düzenleme modu (Sırala / Bitti) kapalıyken satıra dokunmak oyunu açar; açıkken `editing` guard açmayı engeller, tutamaç ve kilit görünür.
  Oyun yalnızca kendi bölümü içinde taşınır. "İlk sıraya dön" `DEFAULT_CARD_ORDER`'a göre dizer.
- `DEFAULT_CARD_ORDER` **index.html DOM sırasıyla birebir** olmalı (7 kart, üç grup):
  Öğren: step-by-step-lessons, flashcards · Pekiştir: review-center, multiple-choice, fill-blanks ·
  Oyna: matching, time-attack.
  Kayıtlı eski düzende kaldırılmış id'ler olabilir; yok sayılır.

## Ana ekran ve menü (`HomeScreen`, `.hs-*`)

- Beş bölüm, aynı anda biri görünür: **Bugün / Oyunlar / Sözlük / İstatistik / Ben** (`data-page`: `bugun`, `oyunlar`, `kelimeler`, `istatistik`, `ben`; altıncı bölüm EKLENMEZ). `#app-nav` telefonda altta,
  900px'ten genişte solda; oyun açıkken gizli (`body.in-game`).
- **Bugün'de tek ana düğme** (`#hs-start`): uygulama sıradaki işi seçer, kullanıcı karar vermek zorunda kalmaz (kullanıcı "daha sade" istedi). Sıra (`renderToday`):
  seçimde kelime yok → paneli aç; yarım ders → devam; hiç çalışılmamış → ilk ders; bekleyen tekrar → Günlük Tekrar; yeni kelime hakkı ve yeni kelime varsa → sıradaki ders;
  yoksa "Yine de çalış" (tekrar). Ders eş anlamlı sormaz ve sunucu ister: eş anlamlı modunda ve `degraded` `'ag'`/`'sunucu'` iken önerilmez (yerine kartlar).
  "Seviyemi bul" (`#hs-find-level`) seviyesi ölçülmemiş kullanıcıda ikinci iş olarak ilk ders bitene kadar kalır (`lesson_done_v1_<uid>`; en çok 100 kelimeye dek). Test: `ilk-gun`.
  50'den çok birikmiş tekrar sayıyla yazılmaz (`WordProgress.dueText`: "50+", "Tekrar zamanı geldi"): borç gibi görünmesin.
  Ölçülmemiş süre ya da uydurma sayı yazılmaz ("10 kelime" yalnızca filtresiz ve en az 10 kelime varken).
- Ana iş `.hs-hero` panelindedir (kullanıcı eski hâli "çok sade" buldu): üstte o işin GERÇEK kelimelerinden üç küçük kart (`renderFan`, kısa ve kolay olanlar), altta günün yeni kelime çubuğu (`#hs-day`; `#hs-goal` Ben'deki ayardır). 20 kelimeden önce Zamana Karşı önerilmez.
- Kelime havuzu düğmesi (`#hs-pool-note`, Oyunlar'da `#hs-pool`) açık olan seçimi yazar; dört anahtarın tamamı `#pool-sheet` panelindedir.
- Oyunlar açıklamalı satırlardır (yeni oyun eklerken bir satırlık açıklama ve lucide simgesi verin). Sözlük'ün kuralları kendi bölümündedir. Ben yalnızca ayardır: seviye, günlük hedef,
  ses, yönetim paneli (yalnız yönetici), şifre/e-posta, çıkış.
- Günlük hedef yalnızca Ben'de ayarlanır; Günlük Tekrar girişi yalnızca sayıyı yazar.
- Görünüm düz **deniz mavisi** (`--hs-*`, zemin `#1f4468`, vurgu `#ffd062`; kullanıcı 24 renk arasından seçti, başka renge çevirmeyin). `theme-color` ve `manifest.json` aynı zemindir. Vurgu rengi (`--hs-vurgu`) **yalnızca** ana düğme, günün sayısı ve seçili menüde (yükleme hatasındaki ve boş kütüphanedeki
  "Tekrar dene" o ekranın ana düğmesidir); bağlantılar vurguyla yarışmaz. Geçiş, parlama, desen yok. Dokunma alanı en az 44px; yazı `rem` (büyük yazı ayarı).
- `style.css`'teki `:where(.hs…)` sıfırlama bloğu Tailwind geç yüklenince ya da yüklenmeyince bozulmayı önler; SİLMEYİN.
- **Geri tuşu:** Bugün dışındaki bir bölümde geçmişte tek kayıt durur (`HomeScreen.go`, `history.state.sayfa`); geri önce Bugün'e döner. Oyundan geri, açıldığı bölüme döner.
- Test: `tests/oyunlar/ana-ekran.js`.

## Sözlük (`Dictionary`, `data-page="kelimeler"`, `.sz-*`, 2D)

- **Harf Rafı** (kullanıcı seçti). Bölümün görünen adı "Sözlük", iç kimliği `kelimeler`dir (değiştirmeyin). Üstte Favoriler / Zorlu sayıları (yeniden dokununca hepsi), arama, yatay harf rafı, iki harfli sıra. Harfle başlamayanlar "#"ta. Sarı yalnızca menüdedir.
- Liste parça parça çizilir (`parts`, `STEP`, `fill`); "daha fazla" düğmesi yoktur. Tek kaydırıcı penceredir; üst kısım yapışkandır ve **boyu hiç değişmez** (titreme olmasın), aşağı inince yalnızca başlık ve arama yukarı çekilir. `body.sozluk` yapışkanlık için şarttır.
  Favoriler ve Zorlu tek listedir: raf harfe götürür, seçili harf hep üstteki kelimenin harfidir.
- Satırda ve sayfada anlamların TAMAMI, her `;` grubu numaralı satırda. Uzun sözcük `--n` ile küçülür, bölünmez. Düzene dokununca gerçek listenin tamamını birkaç ekran boyunda ölçün.
- Arama (`find`): tam İngilizce → o harflerle başlayan → tam Türkçe anlam → içinde geçen. Yazılan Türkçe harf taşıyorsa ya da listede İngilizce kelime olmayan bir anlamsa tam anlam başa gelir ("su" → water). Sonuç yoksa en yakın yazım (`near`, en çok 5). Boş aramada son bakılan 10 kelime.
- Kelime sayfası (`#word-sheet`): eş/zıt anlamlının Türkçesi kartlardaki sırayla gelir (`ExtraMeanings.pair` → liste → `ExtraMeanings.get`), listede olan dokunulur. Geri: önceki kelime → listede kaldığı yer; geçmişte en çok `DEEP` (12) adım (`BackButton.sheetDeeper`).
- **İlerleme YAZMAZ.** Yer ve son bakılanlar yalnızca cihazda: `sozluk_v1_<uid>`. Liste arkadan tazelenince kullanıcı yerinden atılmaz (`render` aynı listeyi yeniden çizmez). Test: `tests/oyunlar/sozluk.js`.

## Çalışma Havuzu Filtreleri (Özel + Zorlu)

- `WordStore` iki bağımsız filtre tutar: `useOnlyStudyList` ("Sadece Seçtiğim Kelimelerle Çalış")
  ve `useOnlyDifficult` ("Sadece Zorlu Kelimelerle Çalış"). İkisi **birlikte** açıkken havuz
  **birleşim (union)** olur (ikisi de değilse tüm kelimeler).
- **Seçimler hesaba özeldir** (`wordplay_filters_v1_<uid>`, `synonym_mode_v1_<uid>`): liste gelince `applyUserFilters()` yükler, çıkışta kapanır. Cihaz geneli anahtar yazmayın.
- `getWords()` → aktif filtreli havuz (soru/oyun kelimeleri buradan gelir).
- `getDistractorPool()` → filtrelerden bağımsız tüm geçerli kelimeler (durum güncelleme, kelime arama).
- `getQuizDistractorPool()` → önce filtreli havuz, yetmezse genel havuzla tamamlanır (çeldirici üretimi).
- `prioritizedShuffle(list)` → zorlu kelimeleri (wrongCount>0) havuzun önüne alır; filtre kapalıyken
  bile zorlu kelimeler oyunlarda öne çıksın. Tüm oyun constructor'larında `shuffleArray` yerine kullanılır.
- Çeldirici/soru üretiminde asla `getWords()` (filtreli) yerine sabit havuz kullanmayın.

## "Zorlu listesinden çıkar" butonu

- **Yalnızca doğru cevapta çıkar** (kartlarda her zaman); yeni yanlış yapılan kelimenin açıklamasına EKLEMEYİN.
- `hardWordLearnButtonHtml(word)` yalnızca kelime zorlu ise buton HTML'i döner; `isWordInHardList()` kontrol eder.
- Tıklama → `learnHardWordHandler` → `WordStore.learnHardWord(word)`: yerel `wrongCount=0` +
  `ListSync` kuyruğu → `/api/statistics/remove-wrong`.
- Tüm oyunlara ve `StepByStepLessonsGame` (kart + test aşaması) enjekte edilmiştir. DifficultWordsGame'in
  kendi butonu (`#diff-mastered-btn`) da `learnHardWord` kullanır.

## Zorlu Kelimeler (`difficult-words`, `DifficultWordsGame`, `.dg`, 2D)

- Sözlük → Zorlu → "Zorlu kelimeleri çalış". `MqScreen` çerçevesinde Kelime Kartları'nın `WkCard`'ı: "Anlamını gör" → kısa anlam + cümle, tamamı "Daha fazla"da (eş/zıt anlamlı gösterilmez), altta Önceki / Listeden çıkar / Sonraki. Yanlış sayısı yazılmaz (suçlayıcı).
- **İlerleme kaydı YAZMAZ;** yalnızca "Listeden çıkar" (`#diff-mastered-btn`, `learnHardWord`) listeyi değiştirir, bildirim kelimenin adını yazmaz. Tur açılıştaki listeyle döner (`deck`; `words` adını vermeyin, `resetModuleCaches` ezer).
- Bitiş: "Hepsine baktınız." / "Zorlu listeniz boş." → "Günlük tekrara geç". Test: `tests/oyunlar/zorlu-kelimeler.js`.

## Zorluk seviyeleri (`api/_levels.js`)

- Eski otomatik seviye (harf uzunluğu/ek) güvenilir değildi: edatlı her kelime 5, "sloth" 1 idi. Bütün liste elden geçirildi: 1 = A1-A2,
  2 = B1, 3 = B2, 4 = C1/YDS, 5 = nadir/ileri. Deyimde sözcüklerin kolaylığına değil anlama bakılır ("make off" = 5, "agree with" = 1).
- `_ease.json`: seviye içi kolaylık sırası (yalnızca özet; CEFR-J + NGSL + sınav sayımı, lisansı `yds/OKU.md`). `easeOf` → `/api/words` `ease`, `difficultyOf` → ders sırası. Seviyeyi değiştirmez.
- `_levels.json` seviye başına kolaydan zora SIRALI, kelimenin kendisi yerine FNV-1a özeti (7 karakter base36) tutar: kelime listesi repoya
  açık yazılmaz. Teknik terimler listede en az 4. seviyededir (elle gözden geçirilmedi).
- Seviye okunurken hesaplanır (`levelOf(satır)`), **veritabanına YAZILMAZ**. `yds_level` sütununu doğrudan istemciye göndermeyin; kelime dönen her uç
  `levelOf` kullanmalı (`/api/words`, `/api/lessons`, admin `library_list`). `_yds.js classifyLevel` yalnızca listede olmayan tek sözcükler için yedektir.
- Yönetici bir kelimenin seviyesini panelden değiştirirse `yds_level = 10 + seviye` yazılır ve listenin önüne geçer.

## Kolaydan Zora (`step-by-step-lessons`, `.ls`, 2D)

- **Tam ekran, `MqScreen` çerçevesi** (`.mq.ls`; kullanıcı 3D dağ yerine ana ekranla aynı sade görünümü istedi). Seviye listesi (`.ls-level`, seçili beyaz; yarım ders o seviyedeyse düğme "Derse devam et"), kart Kelime Kartları'nın `WkCard`'ıdır
  ("Anlamını gör" → "Sıradaki" / "Tekrar göster"; anlam görülmeden karar verilmez, kaydırma ve ← → yalnızca arka yüzde; eş/zıt anlamlı GÖSTERİLMEZ), sorular `.mq-opt`, açıklama `.mq-why` ("Devam"), sonuçta dersin kelimeleri listelenir ve "Bitir" vardır.
  "Geçmek için 8 doğru" yalnızca ilk soruda yazar. Sarı yalnızca o ekranın ana düğmesinde. Yıldız bildirimi testte kelimeyi yazmaz (cevabı verirdi).
- Akış: seviye listesi (5 seviye) → 10 öğrenme kartı → 10 soru → sonuç. Kartlar öğretir, ilerleme YAZMAZ; test `recordMistake/recordSuccess` ile yazar.
- Test: bankada cümlesi olan kelime cümle içinde (`recall`; cümle az önce kartta görüldüğü için `context` GÖNDERMEYİN), diğerleri yarı yarıya
  EN→TR (`recognition`) / TR→EN (`recall`). 4 şık. Yanlışta ve cümle sorusunda "Devam"; yanlış kelime sonda bir kez daha (`practice`, puansız).
- Geçme: ilk seferde ≥%80. Yalnızca ilk seferde bilinen kelimeler `completed_words` olur; kaçırılanlar yeni derste gelir. Kalınca AYNI 10
  kelime tekrar edilir (önce kaçırılanların kartları); ikinci denemenin doğruları `practice`.
- Ders seçimi seviye içinde de kolaydan zora: bitmemişlerin en kolay 25'inden 10'u (yanlış yapılmışlar öncelikli). Seviyenin son dersi, bitmiş
  kelimelerden tekrarlarla 10'a tamamlanır (`new_words`). Hafızada "Biliyor"+ olan (ve zorlu olmayan) kelimeye kart gösterilmez, testte sorulur.
- **Basamak** (`step`, 100 kelime): 2.000 kelimelik seviye göz korkutmasın diye listede "Basamak 1 / 21", ders sonunda "1. basamak: 10 / 100" yazar. Seçili seviye beyaz açılır, on çubuk o basamağın derslerini gösterir (`_stairs`); öbür seviyelerde kelime sayısı YAZILMAZ (kullanıcı isteği), kısa açıklama yazar (`ABOUT`). Yalnızca gösterimdir; seviye yine TÜM kelimeler bitince yükselir.
- Seviye listesi en son çalışılan seviyeyle açılır (`lesson_last_level_v1_<uid>`); seviyeler kilitli değildir.
- **Bir kelimenin seviyesi `levelOf(word)`'dür, filtreye göre değişmez.** Seviye atlama TÜM kelimelere göre hesaplanır (filtreli küçük havuz
  bitince seviye atlanmaz). Kelime hangi seviye altında kayıtlı olursa olsun tamamlanmış sayılır (`completedSetOf`, eski kayıtlar için).
- GET hiçbir ilerlemeyi silmez: bitmiş seviye `review` (tekrar) dersi verir. Silme yalnızca kullanıcının onayladığı `reset` ile olur.
- Bugün'deki düğme `launchGame('step-by-step-lessons', {lesson:true})` ile haritayı atlar. **Yarım ders** `lesson_open_v1_<uid>`'de durur (24 saat, aynı filtre): kartta kalındıysa o karttan,
  testte kalındıysa testin başından sürer; `asked`/`missed` geri geldiği için cevap iki kez yazılmaz. `finish()` siler.
- Filtreli havuz < 10 kelime ise mini ders; istenen seviye boşsa en yakın dolu seviye (eşitlikte yukarı).
- Sonuç gönderilemezse `lesson_pending_v1_<uid>`'de bekler, haritada/"Şimdi dene"de gönderilir; kaydedilmeden "seviye açıldı" denmez.
- Bekleyen sonuçlar yalnızca `LessonQueue` üzerinden gider (tek gönderim, sırayla; açılışta ve bağlantı dönünce de). Sırada bekleyen `set_level`, sunucudaki seviyenin önüne geçer. Test: `tests/oyunlar/hesaba-ozel.js`.
- `run` sayacı geç gelen yanıtların başka oyunun üstüne yazmasını önler. Ana ekran rozeti `/api/words` → `lesson_level`.
- Eş anlamlı moduna uygun değildir (öğretme modülü), `SYN_GAMES`'e eklenmez. Testler: `tests/oyunlar/kolaydan-zora*.js`.

## Seviyemi Bul (`level-test`, `LevelTestGame` + `LevelEstimator`)

- Kolaydan Zora'nın başlangıç seviyesini ölçer. Ana ekranda ayrı oyun satırı YOK: Ben bölümündeki `#level-test-btn`,
  yeni kullanıcıya Bugün'deki `#hs-find-level` ve haritadaki `#lesson-test-btn` açar. `StepByStepLessonsGame`'den türer (aynı 2D `.mq` çerçevesi, `.ls.lt`; `heading` başlığı değiştirir); sonuçtan sonra `_lessons()` yeni bir ders nesnesi açar.
- Ekranlar: giriş (üç kısa satır, "Başla") → soru (soru sayısı değişken: çubuk + "12. soru", toplam yazılmaz; "Bilmiyorum" şıklardan ayrı `.lt-idk`; cevapta doğrusu dolar, 0,7 / 1,4 sn sonra ilerler) →
  sonuç (seviye, tek cümle, seviye oranları `.ls-level`, bilinmeyenler; hiç doğru yoksa oran satırları GÖSTERİLMEZ). Kaydedilemezse `.ls-warn` + "Şimdi dene". Test: `tests/oyunlar/seviyemi-bul.js`, `seviyemi-bul-gorunum.js`.
- 18-30 soru, EN→TR, 4 şık + "Bilmiyorum" (5 tuşu). Zorluk cevaba göre değişir: `nextLevel` kararı en çok netleştirecek seviyeyi seçer.
  Seviye = bilinen oranı %80'in altına düşen İLK seviye; ekrandaki yüzdelerle aynı orandan seçilir. Simülasyon: ~24 soru, tam isabet ~%82,
  ±1 ~%99. Sabitleri (`MIN/MAX/SURE/GRID`) değiştirirseniz yeniden ölçün.
- **Yalnızca ölçer:** `recordMistake/recordSuccess` ÇAĞIRMAZ (zorlu listesi dolmasın). Çalışma filtrelerinden bağımsız bütün kelimeleri kullanır.
  Türkçesine benzeyen (`looksLikeTurkish`: doctor/doktor) ve uzun anlamlı kelimeler sorulmaz; çeldiriciler aynı seviyedendir.
- Sonuç `POST /api/lessons {action:'set_level'}` ile `level_number`'a yazılır; tamamlanan kelimelere dokunulmaz, seviyeler kilitlenmez. Bağlantı
  yoksa `lesson_pending_v1_<uid>` sırasında bekler. Son sonuç cihazda: `level_test_v1_<uid>`. Eş anlamlı moduna uygun değildir.

## Karşılama (`Welcome`, `#welcome-view`, `.wl-*`)

- Yeni üyeye bir kez: selam → "rahatça anladığınız en zor cümle" (5 cümle) → 7 kısa metin → tempo (`DailyGoal`) → "Başlangıç noktanız: Seviye N" → ilk ders. Yüzde, kelime sayısı, doğru/yanlış YAZILMAZ.
- **Üslup: kibar "siz"** (kullanıcı kararı: misafir karşılar gibi; "Günde ne kadar vaktin var?" sorgu gibi bulundu). Kişiye seviyesini ya da nasıl hissettiğini SORMAYIN: seviye ölçmez, kullanıcı reddetti.
- `Placement`: 30 özgün İngilizce metin (5 düzey x anlam/kelime/boşluk), 3 şık + "Emin değilim" (hata sayılmaz, aşağı indirir). Beyan yalnızca başlangıçtır; arada kalınca alttaki seviye. Simülasyon: gereğinden yükseğe koyma ~%7
  (yalnız beyanla %36); `sim.js` `.claude/planlar/yerlestirme/` içinde, olasılıkları ya da `N`'yi değiştirirseniz yeniden ölçün. Kesin ölçüm isteyen Ben → Seviyemi Bul'u kullanır (`LevelTestGame`, ayrıdır).
- Şıkka, sayfa açıldıktan 0,3 sn geçmeden dokunmak sayılmaz (çift dokunuş). Yarıda kapanınca kaldığı metinden sürer; "Geri" cevabı siler, aynı metni gösterir.
- Yalnızca `GET /api/words` → `fresh_account` true iken (hiç ilerleme, istatistik, yıldız, kendi kelimesi, belirlenmiş seviye yok) ve cihazda iz yokken, en az 40 kelimeyle açılır. Yönetici görmez.
- Kelime ilerlemesi yazmaz; seviye `LessonQueue` ile gider. Durum: `welcome_v1_<uid>` = `{done, step, pick, time, level, answers, lessons, asked}`. `history`'ye dokunmaz.
- Karakter (kullanıcı seçti): kahverengi susamuru, sarı fular; **şapka, gözlük, kıyafet, bıyık EKLENMEZ**, kürk rengi değişmez. `karakter/*.svg` (selam, merak, kitap, sakin, kutla) `.claude/planlar/karakter/son.py` ile üretilir;
  **Yalnızca karşılamada ve İstatistik'in haftalık özetinde görünür** (kullanıcı kararı: sürekli çıkarsa yorar): karşılamada kendini tanıtır, seviye bulunana kadar eşlik eder, sonuçta vedalaşır. Ders, oyun, ana ekran, bildirim ya da boş ekrana EKLEMEYİN.
  Test sorularında duruşu hep aynıdır (`sakin`), cevaba tepki vermez. SVG içinde yazı tipi kullanmayın (`<img>` içinde yüklenmez).
- Testlerde `sunucu.js` `fresh_account`'u yanıttan çıkarır; açmak için `/__karsilama?v=1`. Test: `tests/oyunlar/karsilama.js`.

## İstatistik (`StudyDays`, `HomeScreen.renderStats`)

- Susamuru + haftanın tek cümlelik özeti (`weekText`), son 7 günün cevap çubukları, üç sayı (çalışılan gün / yeni / ilerleyen), aşamalar (ad + tek satır açıklama, `WordProgress.STAGE_NOTES`), önümüzdeki 7 günün tekrarları. Üslup kibar "siz".
- Az çalışılan ya da boş hafta SUÇLANMAZ ("0 gün çalıştınız" yazılmaz); gün serisi (streak), rozet, bildirim YOK. Kayıt bu bölümle başladı: geçmiş tahmin edilmez.
- Kayıt tek yerde: `WordProgress.record` → `StudyDays.add` (cevap, ilk görülme, aşama atlama; ilk görülme "ilerleyen" sayılmaz). Cihazda `study_days_v1_<uid>` = `{mine, others}`, cihaz kimliği `study_device_v1` (rastgele).
- Sunucu: `study_days (user_id, day, device)`; `POST /api/words {action:'progress', days}` satırı en büyük değerle günceller (tekrar gönderim iki kez saymaz), `GET /api/words` ve `?progress=1` `days` döner
  (`null` = okunamadı). Cihazlar istemcide toplanır. Gün kaydı yazılamazsa ilerleme yine kaydedilir (`days_saved:false`, sonra yeniden gönderilir). Test: `tests/oyunlar/istatistik.js`.

## Yeni Kelimeler Seviyemden (`LevelFocus`)

- Oyunlarda **yeni** (hiç görülmemiş) kelimelerin ~%70'i kullanıcının Kolaydan Zora seviyesinden, %20'si bir üst, %10'u bir alt seviyeden gelir;
  bunlar bitince en yakın seviyeler. Tek nokta: `WordProgress.order` → `LevelFocus.arrange(fresh)`. Yalnızca SIRA değişir, hiçbir kelime havuzdan
  çıkmaz; tekrar zamanı gelenler ve öğrenilmekte olanlar etkilenmez. Yeni oyun `WordProgress.order` kullanırsa kendiliğinden uyar.
- Seviye bilinmiyorsa (`level_ready` false: test çözülmemiş ve 1. seviyede) çalışmaz, anahtar (`#level-focus-box`) gizlidir. `level_ready` =
  `lesson_progress.level_set` (testle belirlendi; `reset` siler) ya da seviye > 1; `/api/words` ve `/api/lessons` döner.
- Seviyesi ölçülmemiş kullanıcıda ilk 100 kelimede seviye 1 sayılır, sonra görülen kelimelerin orta seviyesi (`reached`); `current()` 0 kalır.
- **Kademeli öğrenme (kullanıcı isteği: düşük seviyede adım adım).** Dört kural, hepsi `LevelFocus`'ta:
  1. *Sıra:* seviye içinde de kolaydan zora (`w.ease`, `api/_ease.json`), 25'lik oynama payıyla (`WINDOW`). İlk kelimeler elle seçildi (water, house, go…).
  2. *Üst seviye:* 1. seviyedeyken üst seviyenin payı `0,3 × (görülen seviye-1 kelimesi / hepsi)`; başta sıfır (`mix`).
  3. *Önce öğret, sonra sor:* seviye 1-2'de (`beginner`) soru soran oyunlar yeni kelimeyle başlamaz; yeniyi yalnızca `WordProgress.TEACHES` (kart, ders, İkizler) verir. Zamana Karşı en az 10 görülmüş
     kelime varsa yalnızca onları sorar; Günlük Tekrar az önce çalışılanla şişirilmez, kısa kalır. Görülmüş yetmezse yeni gelir (tur eksik kalmaz). Filtre / kapsam açıkken bu kurallar yoktur.
  4. *Destek (`rung`):* 1 = ilk 100 kelime (derste cümle sorulmaz, üç sorunun ikisi EN→TR), 2 = seviye 1-2 (cümle, Türkçesi yanında), 3 = desteksiz. Boşluk Doldurma'da kendiliğinden açılan Türkçe,
     kelime "Biliyor" olunca kalkar (yoksa `context` hiç kazanılmaz). Kart cümlesinin Türkçesi 1-2'de açık gelir.
- Özel / Zorlu filtresi açıkken devre dışıdır (kullanıcı kelimesini kendi seçmiştir). Anahtar cihazda: `level_focus_v1_<uid>` (varsayılan açık).

## Kimlik doğrulama ve güvenlik (ZORUNLU KURALLAR)

- Sunucu kullanıcıyı **yalnızca** `Authorization: Bearer <token>` başlığından çözer:
  `const authUser = await requireUser(req, res, pool); if (!authUser) return; const userId = authUser.id;`
  İstekteki `user_id` (query/body) alanlarına **asla güvenmeyin**; yeni uçlar da bu kalıbı kullanmalı.
- İstemcide tüm `/api` çağrıları `apiFetch()` ile yapılır (token ekler, 401'de `AuthStore.sessionExpired()`).
  Düz `fetch('/api/...')` yalnızca giriş/kayıt formunda kullanılır.
- Giriş/kayıt hata verirse istemci **asla** varsayılan bir hesaba (ör. `id: 1`) düşmez; hata mesajı gösterir.
- Şifreler: `scrypt$N$r$p$salt$hash`. Eski SHA-256 kayıtlar girişte otomatik yükseltilir. Şifre her zaman Unicode NFC
  biçimine çevrilip saklanır/karşılaştırılır (Türkçe harfler bazı klavyelerde NFD gelir); doğrulama NFC, ham, NFD ve
  baş/son boşluksuz hâli dener, eski biçimle eşleşirse `matched` ile yeniden kaydeder (şifre değişmez). Yeni şifre kuralı:
  en az 8 karakter, en az bir harf + bir rakam (`passwordPolicyError`, istemci ve sunucuda aynı).
- Oturum: 90 gün; DB'de yalnızca anahtarın SHA-256 özeti. Şifre değişince kullanıcının tüm oturumları silinir.
- Kaba kuvvet: kullanıcı adı başına 15 dk'da 8, IP başına 30 hatalı giriş; IP başına saatte 30 kayıt (okul, yurt ve telefon hatları tek adresi paylaşır).
- **E-postayla giriş:** `@` varsa doğrulanmış, sonra bekleyen adreslerde aranır; en çok 3 hesapta şifre denenir, yalnızca tutan açılır. Hatalar hem yazılana hem bulunan kullanıcı adlarına işlenir;
  kilitli hesap SESSİZCE atlanır, hata metni her durumda aynıdır (adresin hesabı olduğu belli edilmez). Giriş ekranı `.gate*` stilleridir, Tailwind'e bağlı değildir.
- Giriş/kayıt formunda tarayıcının uyarı baloncuğu KULLANILMAZ (`noValidate`; telefon diline göre İngilizce çıkıyor, düğmeyi örtüyordu): `fieldError` → `showGateError(metin, kutu)` ilk hatayı kutunun altında yazar. Kayıttan sonraki
  "doğrulama bağlantısı gönderdik" karşılamada bildirim değil, sayfa yazısıdır (`Welcome.mailed`). Test: `tests/oyunlar/ilk-gun.js`.
- Çıkış ve şifre değiştirme `POST /api/auth/login` içinde `action: 'logout' | 'change_password'` ile işlenir.
  **Vercel Hobby planı en fazla 12 sunucu fonksiyonuna izin verir** (şu an **12 — DOLU**: `_` ile başlayanlar sayılmaz);
  yeni dosya EKLEMEYİN; mevcut bir uca `action` ekleyin (yönetim işlemleri `api/admin.js` içinde).
- Kullanıcı içeriği (`w.en`, `w.tr`) HTML'e basılırken `escapeHtml()` kullanın.

## Hesap silme ve gizlilik (Play Store şartı)

- Ben → "Hesabımı sil" (`openDeleteModal`): şifre sorulur, ana düğme "Vazgeç"tir. `POST /api/auth/login {action:'delete_account'}`: hesap yalnızca oturumdan bulunur, yanlış şifre 403, 15 dk'da 8 deneme; yönetici ve kütüphane sahibi silinemez.
  `users` satırı silinince `user_id REFERENCES users ON DELETE CASCADE` tabloları boşalır; **kullanıcıya ait yeni tablo bu bağla kurulmalı** (test `user_id` sütunlu bütün tabloları sayar). `auth_attempts` ve `admin_log` ayrıca temizlenir.
- Cihazda `_<uid>` ile biten bütün anahtarlar ve internetsiz kopya silinir (`_deleted`); kişiye özel yeni anahtar bu biçimde adlandırılmalı.
- `gizlilik.html` tek başına durur (girişsiz açılır, `#hesap-silme` bölümü Play Store'a verilen silme adresidir). Yeni bir bilgi saklanır ya da dış hizmet eklenirse bu sayfa da güncellenir. Test: `tests/oyunlar/hesap-silme.js`.

## Uygulama simgesi

- `icon-192/512.png` ve `icon-maskable-512.png` (telefon kenarını keser; çizim ortada kalır) `node .claude/planlar/simge/uret.js` ile üretilir: deniz mavisi zemin, üç kelime kartı, "Aa". Susamuru simgeye KONMAZ. Değişince `manifest.json` ve `index.html`'deki `?v=` artar. Test: `simge`. Eksikler: `.claude/planlar/play-store-denetimi.md`.

## "Hata bildir" (`word_reports`)

- Kelime kartı penceresinde (`#word-sheet` → `askReport` / `sendReport`): Anlamı / Örnek cümlesi / Yazımı yanlış. Serbest metin YOK; "ses" nedeni yok (sesi cihaz okur, düzeltilemez). Yalnızca kütüphane kelimesinde (`isLibrary`) çıkar.
- `POST /api/words {action:'report', word, reason, sentence_no}` (günde 30, tekrar sayılmaz). Panel → Bildirimler: `report_list` (kimin bildirdiği DÖNMEZ, kişi sayısı döner) / `report_close`. Hiçbir kelime kendiliğinden değişmez. Test: `hata-bildir`.

## Ortak Kelime Kütüphanesi

- Vercel ortam değişkeni `LIBRARY_OWNER_USERNAME` = kütüphane sahibinin kullanıcı adı. Tanımlıysa o hesabın
  kelimeleri TÜM kullanıcılara **salt okunur** gösterilir (`fetchVisibleWords` in `api/_db.js`); tanımlı değilse
  herkes yalnızca kendi kelimelerini görür.
- **Kullanıcı arayüzünde "Kelime ekle" YOKTUR** (kullanıcı kararı); kelimeleri yönetici panelden ekler. Eskiden eklenmiş kişisel kelimeler görünmeye devam eder;
  `/api/words/add` bunun ve testlerin ucudur. Geri eklemeyin.
- Kelime okuyan her uç (`/api/words`, `/api/lessons`) `fetchVisibleWords(pool, userId)` kullanmalı; yanıt
  satırlarında `library: true` → istemcide `w.isLibrary` (silme butonu gizlenir, `deleteWord` reddeder).
- **Yazma işlemleri yalnızca oturum sahibinin kendi satırlarına** (`user_id = authUser.id`) yapılır. Kütüphane
  satırlarını başka kullanıcı adına değiştiren/silen bir uç EKLEMEYİN. Tek istisna: yöneticinin `api/admin.js`
  `library_*` işlemleri (yalnızca `requireAdmin` + `user_id = kütüphane sahibi` koşuluyla).
- İlerleme verileri (özel liste, zorlu kelimeler, istatistik, ders ilerlemesi) her zaman kullanıcıya özeldir;
  kelime adıyla (english, küçük harf) ve oturumdaki `user_id` ile saklanır.
- Kullanıcının kendi eklediği kelimeler yalnızca kendisine görünür; kütüphanede aynı kelime/anlam varsa tekrar edilmez.

## YDS odaklı sadeleştirme (kaldırılan oyunlar)

- Doğru/Yanlış, El Yazısı (Tesseract), Adam Asmaca ve Telaffuz **kaldırıldı** (YDS'ye katkısı
  düşük / tekrar eden tanıma sorusu). Sınıfları, `GAMES` kayıtları, kartları, CSS'i ve Tesseract betiği silindi.
  Geri eklemeyin. "Zorlu Kelimeler" kartı yerine "Günlük Tekrar" kartı var; `DifficultWordsGame`
  Sözlük → Zorlu → "Zorlu kelimeleri çalış" ile açılır.

## Hafıza motoru (`WordProgress`, aralıklı tekrar)

- Aşamalar: 0 Yeni, 1 Tanıdık 🥉, 2 Biliyor 🥈, 3 Bağlamda 🥇, 4 Usta 🏆. Aralıklar 1/3/7/21 gün (en çok 120).
- Günde en fazla **bir** aşama atlanır (`advDay`). Yanlış cevap: aşama −1 (en az 1), tekrar 10 dk sonra,
  o gün yeniden atlama yok.
- Beceri tavanı (`skillFor`/`GAME_SKILL`): kart (`card`/`again`, seri saymaz) ve iki şıklı soru (self) ≤1, tanıma ≤2, hatırlama (TR→EN, boşluk) ≤2,
  bağlam ≤4. Düşük beceri yüksek aşamayı düşürmez. Yeni oyun eklerken `GAME_SKILL`'e beceri girin.
- Zorlu listesinden otomatik çıkış: **art arda 2 doğru** (`streak>=2`) ve beceri tavanı > 0.
- Tüm kayıtlar `WordStore.recordMistake/recordSuccess(id, gameType, skill)` üzerinden `WordProgress.record`'a gider.
- Kelime seçimi: oyunlar `WordProgress.order(pool, {gameType, limit, size})` kullanır (önce zamanı gelenler ≈%60,
  sonra yeniler ≈%40, en son yakın zamanda görülenler). Ayrıntı: "Günlük yeni kelime hedefi".
- Kalıcılık: tablo `word_progress (user_id, word_key)`; `GET /api/words` → `progress`, `POST /api/words`
  `{action:'progress', items}` (en fazla 300). İstemci son kayıttan 2,5 sn sonra / sekme gizlenince / çıkışta `flush()` eder.
  İlerleme kullanıcıya özeldir; çıkışta `WordProgress.reset()`.
- **Kayıp koruması:** her cevap önce `progress_pending_v1_<uid>`'e yazılır, sunucu onaylayınca silinir; açılışta `load()` bekleyenleri geri alır.
  Yıldız/zorlu işaretleri `ListSync` kuyruğundan (`list_pending_v1_<uid>`, kelime başına son işlem) gider; bu uçlara doğrudan `apiFetch` YAZMAYIN.
  `reset()` cihaz kuyruğunu SİLMEZ. Kuyruk yalnızca sahibinin oturumunda gönderilir. Çıkış önce gönderir (en çok 4 sn), sonra oturumu kapatır.
- **İki cihaz:** gönderilen kayıtta `base` (cevaptan önce bilinen `seen`) ve `bad` (arada yanlış var mı) bulunur; sunucuda `mergeProgress` çakışmayı
  birleştirir ve farklı yazılanları `merged` ile döner. Koşulsuz üzerine yazmaya dönmeyin. 10 dk'dan eski ilerleme, uygulama öne gelince
  `GET /api/words?progress=1` ile tazelenir. İlerleme okunamazsa sunucu `progress: null` döner (boş nesne "hepsi yeni" demektir).
- Skor/istatistik (`/api/statistics/update`) bu kuyruğun dışındadır; toplam arttırdığı için tekrar gönderilmez.
- **Aralık büyümesi:** Kelime, sorulan becerinin tavanındaysa (ör. "Biliyor" + tanıma) zamanında yapılan her doğruda aralık ikiye
  katlanır (3→6→12→…→120). Bu olmadan "Biliyor" kelimeler sonsuza dek 3 günde bir gelir. `context` becerisini ipucusuz cümle soruları
  gönderir: Boşluk Doldurma (Alıştırma, Mini Deneme) ve Günlük Tekrar; "Bağlamda"/"Usta" aşamaları oradan dolar.
- Günlük Tekrar (`ReviewCenterGame`, `.rv`, 2D, `MqScreen`): giriş ekranı (sayı + tek satır içerik, 10/20/30 `review_session_size_v1`, "Başla",
  altında İnatçı ve İkizler satırları; raf ve grafik YOK); zamanı gelen → zorlu (en çok %30, son 30 dk'da sorulanlar hariç) → order.
  "Biliyor"+ ve bankada cümlesi olan kelime boşluklu cümleyle sorulur (bankanın 3 çeldiricisi, ipucu yok, `context`, doğruda da "Devam",
  `Confused` yazılmaz; eş anlamlı modunda yok; cümle dosyası en çok 3 sn beklenir). Yanlış kelime 4 kart sonra aynı turda tekrar gelir (en çok 2;
  aynı tür, `practice`, ikinci yanlış sayılmaz). Yanlışta açıklama (örnek cümle dahil) ve "Devam". Cevaptan önce DOM'da doğru şık işareti ve aşama adı olmaz.
  Belirli kelimelerle (`new ReviewCenterGame(missed)`) açılınca giriş ekranı atlanır. Ortak parçalar `MqScreen`'dedir (`_mark`, `_showSentence`,
  `_chosenHtml`, `_missHtml`; Kolaydan Zora da kullanır). Test: `tests/oyunlar/gunluk-tekrar.js`.

## "Zaten biliyorum" (`WordProgress.canClaim`, beceri `known`)

- Düğme yalnızca Kolaydan Zora kartında: **hiç görülmemiş** ve zorlu olmayan kelimede, anlam açılmadan önce. Kelime gizlenmez: **bir kez sorulur**. Kelime Kartları'nda yoktur.
- Doğruysa "Biliyor" + 30 gün (`KNOWN_DAYS`), sonra 60, 120; günlük yeni kelime hedefinden düşmez. `known` daha önce görülmüş kelimeyi zıplatmaz (sıradan doğru sayılır).
- Ders: kart geçilir, kelime `claimed`'e girer (yarım ders kaydında da durur), karar dersin testinde verilir. Yanlışsa ilk tanışma sayılır (Zorlu'ya girmez).
- Test: `tests/oyunlar/zaten-biliyorum.js`.

## Günlük yeni kelime hedefi (`DailyGoal`)

- Hedef 10/20/30/50/sınırsız (`daily_goal_v1_<uid>`, varsayılan 30, Günlük Tekrar girişinde). Bugün ilk kez görülen kelime sayısı
  `daily_new_v1_<uid>` = `{day, count}`; yalnızca `WordProgress.record` artırır (`seen` 0 iken). Cihaz başınadır (iki cihaz ayrı sayar).
- Sınır tek yerde: `WordProgress.order`. Hedef dolunca boşluk bekleyen → öğrenilmekte olan → eski → az önce görülen ile dolar;
  hiçbiri yoksa yeni verilir (tur eksik kalmaz). Geciken tekrar 50'yi aşınca yeni payı %10. Özel / Zorlu filtresinde sınır ve %10 yoktur.
- `size` = turda gerçekten sorulacak kelime sayısı (vars. `min(limit, 50)`); `limit`'i fazladan isteyen çağıranlar (çoktan seçmeli,
  Kelime Ağacı) `size` VERMELİ. Sıra: ilk `size` (karışık) → kalan görülmüş → hedefi aşan yeniler; bölümler arası karıştırmayın.
- Yalnızca Günlük Tekrar'da: hedef dolu ve filtre kapalıyken turda en az 5 görülmüş kelime varsa yeni kelime eklenmez (tur kısa kalır; `_pickSession`).
- 7 günlük tekrar çubukları İstatistik'tedir (`WordProgress.week`).
- Test: `tests/oyunlar/gunluk-hedef.js`.

## İnatçı kelimeler (`WordProgress.isStubborn`, `StubbornReviewGame`)

- İnatçı = `lapses >= 4 && stage < 3 && streak < 3`; tanım yalnızca `isStubborn`'da. Kelime askıya alınmaz/silinmez, diğer oyunların
  seçimi değişmez. Günlük Tekrar girişinde "İnatçı kelimeler (n)" (n=0 ya da eş anlamlı modunda gizli); ayrı kart yok.
- Tur en çok 10 kelime (lapses çok → uzun süredir görülmeyen), 5'erli grup: öğretme kartları (`WkCard`, iki yüz açık; eş/zıt anlamlı yok) → aynı grubun TR→EN soruları (`recall`,
  `context` DEĞİL; son kart ilk soru olmaz; cümle sorusu yok). Öğretme kartı hiçbir şey kaydetmez.
- `Confused` (`confused_v1_<uid>`, yalnızca cihazda, en çok 200 çift): şıklı oyunlarda `recordMistake` edilen yerde seçilen yanlış
  KELİME yazılır. Eş anlamlı sorusu, süre dolması, tekrar kartı, Seviyemi Bul, elle yazılmış cümle çeldiricisi ve Kelime Ağacı yazmaz.
  Yeni şıklı oyun `Confused.add` çağırmalı. En az 2 kez karıştırılan çift öğretme kartında gösterilir ve (ortak Türkçe anlam yoksa) şıklara girer.
- Test: `tests/oyunlar/inatci.js`.

## İkizler Köprüsü (`twin-bridge`, `TwinPairs` + `TwinBridgeGame`, `.tb`, 2D)

- Yazımı benzeyen kelimeleri ayırma. Oyunlar'da kendi satırı YOKTUR (kullanıcı kararı: oyun sayısı azaltıldı); yalnızca Günlük Tekrar giriş ekranındaki `#review-twin-btn` açar. 20'den az kelime görülmüşken ve eş anlamlı modunda düğme çıkmaz.
- 8 çift, 4'erli grup: tanıtım kartları (kayıt YAZMAZ) → 8 kelime karışık, Türkçe anlam → iki köprü. Aynı çift arka arkaya gelmez.
- Çift seçimi `TwinPairs.find`: `Confused` çiftleri → ikisi de görülmüş → biri görülmüş. **İkisi de yeni olan çift verilmez**; günlük yeni kelime hedefi aşılmaz.
  `likeness`: harf farkı 1-2; aynı kökün ekli hâlleri ve İngiliz/Amerikan yazımı ikiz değildir. `clash` (ortak anlam, eş anlam, anlamda ortak sözcük) iki doğru cevabı
  engeller, KALDIRMAYIN. Kodda sabit çift listesi yoktur.
- Beceri `self` (iki şıkta şans %50: en çok Tanıdık), "Biliyor"+ kelimede `practice`. Yanlış: turda bir `recordMistake` + `Confused.add`; 4 soru sonra tekrar (`practice`).
  Çiftin ikisi de ilk seferde bilinirse `Confused.ease` sayıyı bir azaltır.
- Tam ekran, `MqScreen` çerçevesi (`.mq.tb`). Üst çubuğun yerinde küçük bir SVG köprü (`_bridgeHtml`, `aria-hidden`): kelime başına bir tahta; dolu = ilk seferde bilindi, boş çerçeve = kaçtı, çizgili = aynı turda düzeltildi; sayı yanında yazılıdır. Farklı harfler altı çizili ve kalın (renk tek işaret değil). Tanıtım ve yanlış açıklaması aynı sayfa düzenidir, "Devam" hep görünür. Kırmızı/yeşil, madalya YOK.
- Test: `tests/oyunlar/ikizler-koprusu.js`.

## Çok anlamlı kelimeler ve şık güvenliği (ZORUNLU)

- Kullanıcı bir kelimenin anlamlarını `turkish` alanına virgül/noktalı virgülle girer ("doğru, kesin; tam").
  Ekranda **her zaman tamamı** gösterilir: `split(',')[0]` gibi ilk anlamı alan ya da karakter sayısıyla
  kesen (`…`) kod EKLEMEYİN. Tek istisna kelime kartıdır (`WkCard.short`, kullanıcı isteği): kısa anlam görünür, tamamı "Daha fazla"dadır.
- **Görünüm `Meanings.html(tr)` ile basılır (kullanıcı seçti: beyaz kart, her anlamın başında renkli çizgi):** `;` = yeni satır, baştaki/sondaki parantez = küçük etiket, `...` = boş kutu. Hiçbir anlam çıkarılmaz; işaretler `.mn-x` ile
  yalnızca gözden gizlenir, `textContent` verinin aynısıdır. Açıklama ekranlarında, kelime kartı penceresinde ve cümle sonrasında `.mn-card.kr[data-level]`: üstte kelime seviye renginde şeritte, altında anlamlar; örnek cümlede aynı kelime aynı renkle
  boyanır (`.mq-why.kr`). Sorularda, şıklarda ve uzun listelerde düz metin kalır. Test: `tests/oyunlar/anlam-gorunumu.js`.
- Soru ve şıklarda Türkçe metin `askTr(word)` ile basılır: "(çoğul: diagnoses) teşhis" gibi parantezlerde İngilizce kelimenin kendisi "…"
  olur (cevabı ele vermesin). Açıklama, liste ve kart arkasında her zaman `w.tr` (tamamı).
- `meaningSet(tr)` anlamları yalnızca KARŞILAŞTIRMA için ayrıştırır (virgül, `;`, `/`, parantez içi yok sayılır).
- Şık üretimi yalnızca `pickDistractorWords(pool, word, count, side)` ile yapılır. Çeldirici; aynı İngilizce
  kelime olamaz ve doğru kelimeyle **ortak bir Türkçe anlam** taşıyamaz (aksi halde iki doğru şık olur).
  Havuz yetmezse tüm kelimelerden tamamlar; şık sayısı eksik kalmaz. Sunucudaki `_engine.js buildOptions`
  aynı kuralı uygular. `shuffleArray(other).slice(0,3)` ile rastgele çeldirici SEÇMEYİN.
- Çeldirici önce aynı ya da komşu seviyeden seçilir (kolay kelimenin yanında çok ileri kelime cevabı eleyerek buldurur).
- Boşluk Doldurma ve Günlük Tekrar'da yanlış tekrarları turu en çok yarısı kadar uzatır (`q.again`).
- Kelime Ağacı turunda aynı, ortak anlamlı veya eş anlamlı iki kelime birlikte seçilmez.
- Boşluk Doldurma'da cümlesi olmayan kelime TR→EN hatırlama sorusudur (tüm anlamlar gösterilir); harf sayısı ipucu cevabı ele
  verdiği için kaldırıldı. Eski anlamsız şablon cümleler ("I always cherish my ___") geri eklenmemeli.

## Zamana Karşı (`time-attack`, `.ta`, 2D)

- Tam ekran, Çoktan Seçmeli ile aynı çerçeve: ortak sınıf `MqScreen` (`frame`, `fit`, `icon`, `on`, `say`), stiller `.mq-*`. 3D, kırmızı/yeşil, desen, dalga YOK.
- **Kalan süre = arkadaki su seviyesi** (`#ta-water`, `water(oran)`); sayı her zaman üstte yazar, son 10 sn'de (3 canla: 3 sn) sayı beyaz kutuya girer. Su `this.back` ile
  çerçevede kalıcıdır, soru değişince yeniden kurulmaz. `.ta .mq-in` `z-index: 1` kalmalı, yoksa telefonda su yazıları örter.
- Seçim ekranı: tür (`time_attack_mode_v1`), süre (`time_attack_sec_v1`), sonra "Başla". Türler: **Süreyle** (`sure`) ve **3 canla** (`can`; kaldırılan Kelime Bombası'nın yerine). Tanınmayan eski değer `sure` sayılır.
- **3 canla:** soru başına 10/15/20/25 sn, her soruda dolu başlar (`_refill`). Yanlışta ya da süre dolunca (`_timeUp`) bir can gider, açıklama ve "Devam" aynıdır; can bitince tur biter. +2 / −3 sn yoktur, doğrudan sonra
  süre durur. Süre dolması `Confused`'a yazılmaz. Rekor aynı kayıtta `can15` gibi ayrı anahtarla durur. Test: `tests/oyunlar/zamana-karsi-can.js`.
- 30/60/90/120 sn + 3-2-1; sayaç `Date.now()` bazlı (`endTime`), `setInterval` ile saniye düşürülmez.
- Kelimeler `WordProgress.order(uniqueWords(...))`; "Biliyor"+ kelimelerde %50 TR→EN (`recall`), diğerleri EN→TR (`recognition`).
- Seri çarpanı `1 + floor(seri/3)` (en çok 4 kat), her 5'li seride +2 sn. Yanlış: −3 sn, sayaç durur, 0,55 sn sonra `_explain()` (tüm anlamlar + seçilen yanlış kelimenin anlamı)
  **"Devam" denene kadar** kalır; kelime 3, sonra 8 soru sonra tekrar (`practice`), üçüncü yanlışta bu turda araya girmez; iki tekrar arka arkaya gelmez (`pickWord`; yoksa çok yanlışta tur 4 kelimeye sıkışıyordu). Sıra önemli: önce `pauseClock()`, sonra `addTime(-3000)`; tersi olursa son 3 saniyede açıklama görünmeden tur biter.
- Yanlış kelime turda yalnızca 1 kez `recordMistake` edilir. Rekor `time_attack_best_v1`; skor/rekor `_save()` ile bir kez, yarıda çıkılırsa da yazılır. Bitişte "Kaçırdıklarımı çalış" →
  `new ReviewCenterGame(missed)`. 1-4 tuşları şık seçer; `e.repeat` yok sayılır. Sekme arka plana geçince süre durur.
- `uniqueWords(list)`: aynı İngilizce kelimenin iki kaydı (kütüphane + kendi) turda bir kez sorulsun; oyun havuzlarında kullanın.
- Test: `tests/oyunlar/zamana-karsi.js`.

## Kelime Kartları (`flashcards`, "kelimenin dalları", `.kd-*` + `.wk-*`)

- **Tam ekran, ana ekranla aynı deniz mavisi, 2D** (`--hs-*`). **Kart açık renklidir, rengi kelimenin seviyesine göredir** (`[data-level]`; bilinmeyen = 2), "Seviye N" yazısı kalır. `#wk` `position: fixed`;
  `main` `:has(.wk)` ile üst menünün önüne alınır. `.wk` çerçevesini `.mq` ekranları da kullanır.
- **Kart ekranı KAPLAMAZ, bütün kartlar aynı boydadır:** boy = genişlik x 1,618 (altın oran; kullanıcı isteği), yer yetmezse sahneye kadar. Arkadaki deste düğmelere binmez (`.kd-scene` alt boşluğu). Tasarım dik telefon içindir.
- **Renkli şerit (kullanıcı seçti):** her anlamın, cümlenin ve eş/zıt kutusunun rengi beyaz kutunun içindeki dik şerittir (`.kd-r::before`). Kelimeden inen bağlantı çizgileri KALDIRILDI (boşlukta başlıyor, göze hoş gelmiyordu), geri getirmeyin; aşağıda "dal" bu kutulardır.
- **Kartın iki yüzü vardır (kullanıcı isteği):** önde yalnızca kelime; karta dokununca ya da çift dokununca (bir kez) döner (`turn`, 2D daralma), arkada bütün anlamlar **dallar** hâlinde ve "Cümlede gör". "Anlamını gör" düğmesi, kapalı anlam kutuları ve ön yüzde anlamla ilgili yazı EKLENMEZ.
  Her `;` grubu ayrı dal; hiçbir anlam kısaltılmaz. Aynı grupta biri ötekinin içinde geçen karşılıklar ("yemek, yemek yemek") da ayrı daldır (`Meanings.apart`, yalnızca gösterim; kullanıcı isteği). TR→EN'de dal İngilizce kelimedir; çevrilmeden İngilizce hiçbir yerde yoktur ve ses çalmaz. Bu düzen yalnızca Kelime Kartları'ndadır (kullanıcı: diğerlerinde farklı şeyler yapılacak).
- **Düğmeler:** üstte sarı ← → (kullanıcı kararı: iki yüzde de ikisi sarı), altta önde tek başına "Favorilere ekle"/"Favorilerde", arkada solunda
  "Cümlede gör"/"Cümleyi gizle" (dördü aynı boyda). "Biliyorum / Zorlandım", "Sıradaki" yazısı ve "Tekrar göster" **kaldırıldı**, geri getirmeyin. → her zaman ilerler; sola kaydırma = sıradaki, sağa = önceki.
- **Cümle görünümü (arka yüz):** anlamların yerine iki dal ("İngilizce cümle" / "Türkçe karşılığı", aynı boyda Literata, OFL, `vendor/literata-*`; sığana kadar birlikte küçülür). Fosforlu kalem hem kelimenin hem **Türkçe karşılığının** üstünden geçer:
  `TrMark` anlamları cümlede ekli hâliyle arar (listede ~%97); emin değilse hiçbir yer boyanmaz. Cümle yoksa düğme kapalı.
- **Sığdırma tek yerde: `fitCard`.** Kelime bölünmez, kendi yerine sığana kadar küçülür (en az 16); arka yüz uzunsa önce cümle yazısı, sonra kelimenin yeri daralır (`dar`), sığmayan Türkçe soru daha çok yer alır (`uzun`), yine olmazsa kart içi kayar ve alt kenar solar.
  Kart düzenine dokununca gerçek listeyle bütün kelimeleri birkaç ekran boyunda ölçün; örnek kelimeler yetmez.
- **"Tahmin edeyim" KALDIRILDI** (kullanıcı: hızlı geçmek istiyor, kart boğulmasın). Karta soru, yazı kutusu, tekrar kuyruğu eklemeyin; tahmin istenirse ayrı bir bölüm olarak düşünülecek.
- **Kart ölçmez:** anlamı açılıp geçilen kart `card` (yeni kelime Tanıdık; aşama düşmez, Zorlu değişmez), Açılmadan geçilen kart hiçbir şey kaydetmez. Geri dönmek ikinci kez kaydettirmez (`saved`).
- **Geçişler kesintisiz ve tek uyumda** (kullanıcı: ekran sarsılmasın, kopma olmasın): hepsi `FlashcardsGame.MOVE` / `EASE` (CSS'te `--kd-t` / `--kd-e`). Yeni kart hemen altta durur, eskisi üstünden 28 px kayıp solar (`leave`, `.kd-ghost`); boş an olmaz.
  Anlam ↔ cümle ↔ eş anlamlı `show` ile değişir: kelime zıplamaz, yeni yerine kayar. Boy, çubuk ve düğmeler oynamaz. Kart savurma (`WkCard.fly`/`enter`) burada kullanılmaz. Değişen düğme `guard(id)` ile korunur, ← → bekletilmez. **Okla gelen yeni kart ilk dokunuşu hemen alır** (`moved`, `tapMoved`): 0,4 sn bekletmek hızlı geçen kullanıcının kartını çevirmiyor, "0 kelimeye baktınız" yazdırıyordu.
- **Eş / zıt anlamlılar** (kullanıcı seçti: "işaret ve not"): kartın altındaki sabit bağlantı (`#fc-syn-btn`, yeri baştan ayrılır) anlamların yerine iki dal açar: mavi ≈ "Anlamı yakın olan kelimeler", kiremit ↔ "Anlamı ters olan kelimeler". Satırda İngilizcesi ve Türkçesinin tamamı aynı boyda;
  Türkçe önce başlığa özel karşılıktan (`ExtraMeanings.pair`), sonra listeden, listede yoksa `vendor/ek-anlam.json`'dan (`ExtraMeanings`) gelir; ikisinde de yoksa ekranda UYDURULMAZ, yalnız İngilizcesi yazar. Zıddı yoksa her eş anlamlı ayrı dalda, ikisi de yoksa bağlantı yok. Zorlu kelimede açık kartta "Zorlu listesinden çıkar".
  **Ek anlam dosyası** (2.279 kelime; `{özet: türkçe}`, özet `api/_levels.js` ile aynı): yalnızca kartlar (ya da eş anlamlı sorusu) açılınca bir kez iner; inmezse kart çalışır, sonradan inerse açık satırlar dolar. Kelime listesi DEĞİLDİR, soru ve şıklara girmez.
  **Başlığa özel karşılık** (95 çift, kullanıcı onayı: "o kartlarda doğru karşılığı göster, listeme dokunma"): kelimenin listedeki anlamlarının hiçbiri o eş/zıt ilişkisine uymuyorsa (average ≈ mean) yalnızca o başlığın kartında ve eş anlamlı modu açıklamasında uygun anlam yazar;
  aynı dosyada, özet "başlık|ilişkili" metninindir. Başka kart, liste, soru ve şık DEĞİŞMEZ; dosya inmezse listedeki anlam yazar.
  Liste ya da eş/zıt anlamlılar değişince `node tests/araclar/ek-anlam-uret.js karsiliklar.json liste.json duzeltme.json` çalıştırılır (karşılığı olmayanı bildirir; girdiler repoya KONMAZ), `ExtraMeanings.URL`'deki `?v=` artar.
- Klavye: Boşluk/Enter çevirir, → sıradaki, ← / B önceki, S dinle. Basılı tuşta (`e.repeat`) ve Ctrl/Alt/Cmd ile sayılmaz; `pointercancel` cevap değildir.
- `WkCard` (boy, çizim, kaydırma, `fit`, `toggler`) Zorlu, Kolaydan Zora ve İnatçı kartlarında da kullanılır; onlar eski yüzlü düzendedir (`WkCard.back/sentence/wordFront`). `.wk-front` olmayan kartta `WkCard.size` çalışmaz.
- **Modlar** (`FlashcardSettings.MODES`): Isınma = seviye 1-2, Tempo = 3, Zor (`zirve`) = 4-5, Rastgele (varsayılan). Deste yalnızca `modeWords()`'ten kurulur; seçili modda kelime yoksa düğme kapalı, "Rastgele" kullanılır.
- Ayar ekranı (`flashcards_settings_v1`): yön `en-tr` / `tr-en` / `mixed`, deste 10/20/30/50, otomatik seslendirme. Aynı İngilizce kelime destede bir kez. Bitişte yalnızca anlamına bakılan kartlar sayılır ve listelenir ("Baktığınız kelimeler"), bilgi yargısı yazılmaz. Hiç kart çevrilmediyse "0" yazılmaz: nedeni yazar, sarı düğme desteyi yeniden açar. "Karta dokunun" ilk çevirmeye kadar her kartta durur.
- `new FlashcardsGame(words, {skipSetup})` belirli kelimelerle açar. Test: `tests/oyunlar/kelime-kartlari.js`.

## E-posta ve "Şifremi unuttum"

- Gönderim `api/_mail.js` (nodemailer, SMTP). Vercel ortam değişkenleri: `SMTP_USER`, `SMTP_PASS` (Gmail uygulama şifresi),
  isteğe bağlı `SMTP_HOST` (vars. smtp.gmail.com), `SMTP_PORT` (465), `MAIL_FROM`, `APP_URL`. Kimlik bilgileri ASLA koda yazılmaz.
  Bağlantılar `APP_URL`'den üretilir; `Host` başlığı kullanılmaz (sıfırlama bağlantısı zehirlenmesi).
- `users`: `email` (yalnızca doğrulanmış), `email_verified`, `pending_email`, `email_prompted`. Tablo `email_tokens`:
  yalnızca SHA-256 özet, tek kullanımlık (`consumeEmailToken` atomik), yeni bağlantı eskisini geçersiz kılar.
- `POST /api/auth/login` action'ları: `account`, `set_email`, `remove_email`, `verify_email`, `request_reset`, `reset_password`.
  `request_reset` her durumda AYNI genel mesajı döner (hesap var/yok sızdırılmaz) ve doğrulanmış e-postaya gönderir; doğrulanmış adresi HİÇ olmayan hesapta kayıtta yazılan bekleyen adrese
  gider (kullanıcı kararı). `reset_password` adres hâlâ hesabınsa çalışır ve bekleyen adresi doğrulanmış yapar.
  Sıfırlama bağlantısı 30 dk, doğrulama 24 saat geçerli. Sıfırlama tüm oturumları siler, kilidi kaldırır, yeni oturum açar.
- Kayıtta e-posta zorunlu (`emailPolicyError`). E-postası olmayan eski kullanıcılara girişte BİR KEZ sorulur
  (`needs_email`, sonra `email_prompted=TRUE`); "Hesabım" penceresinden sonradan eklenebilir/değiştirilebilir.
- İstemci: `?reset=` / `?verify_email=` parametreleri `AuthStore.readEmailLink()` ile okunup adres çubuğundan silinir.

## Yönetim Paneli (`api/admin.js`, `AdminPanel`)

- Yönetici = Vercel ortam değişkeni `ADMIN_USERNAME` (kodda isim YAZMAZ). Kütüphane sahibinden (`LIBRARY_OWNER_USERNAME`)
  ayrı bir hesaptır. Her istek `auth.requireAdmin()` (Bearer + kullanıcı adı = ADMIN_USERNAME) kontrolünden geçer;
  istemcideki `is_admin` yalnızca butonu göstermek içindir, yetki DEĞİLDİR.
- Giriş aynı ekrandan yapılır; giriş yanıtı ve `action:'account'` `is_admin` döner. Ben bölümünde `.admin-panel-btn`
  yalnızca yöneticide görünür; `AdminPanel.open()` tam ekran panel açar: Kullanıcılar / Kütüphane / İşlem Kaydı.
- Kullanıcı işlemleri: liste (e-posta, kayıt, son giriş `last_login_at`, kelime/ilerleme sayıları), kişisel ilerleme
  detayı (özel liste, zorlu, `word_progress`, skorlar), şifre belirle (oturumlar kapanır), yenileme maili (yalnızca
  doğrulanmış e-posta), oturumları kapat, dondur (`users.disabled` → giriş 403, `requireUser` reddeder), sil
  (kullanıcı adını yazarak onay; CASCADE). Yönetici kendini donduramaz/silemez; kütüphane sahibi panelden silinemez.
- Kütüphane işlemleri: listele / tekli-toplu ekle (aynı EN|TR atlanır, YDS sınıflandırması) / düzenle / sil —
  SQL her zaman `user_id = kütüphane sahibi` koşulludur; başka kullanıcının kelimesine dokunamaz (404 / 0 satır).
- Kütüphane sekmesi listeyi beklemeden açılır (`openLibrary`; ilk görünen liste `WordStore`'dandır ve eksiktir). Kelimeyi değiştiren, silen ya da dosyaya yazan her yeni işlem önce `await this.libraryReady()` çağırmalı.
- "Listeyi indir" (`exportLibrary`, yalnızca istemci): kütüphaneyi `kelime-listesi.json` olarak indirir; cümle bankasına cümle
  yazılırken anlamlar bu dosyadan alınır. Dosya repoya KONMAZ.
- Değişiklik yapan her işlem ve ilerleme görüntüleme `admin_log` tablosuna yazılır. Yanıtlarda şifre özeti asla yoktur.
- Panel stilleri `style.css` içindeki `.admin-*` sınıflarıdır (Tailwind'e bağımlı değil; dinamik eklenen DOM'da JIT gecikmesi olmasın).

## YDS sözlüğünden içe aktarma (`library_import`)

- Kaynak: kullanıcının yüklediği "YDS Kelimeleri Sözlüğü" PDF'i (bademci.com). Veri dosyası (`yds-sozluk-import.json`,
  `{format:1, entries:[{en, tr, syn, ant, core}]}`) **repoya konmaz** (repo herkese açık, içerik yayınevine ait);
  yönetici dosyayı Yönetim Paneli → Kütüphane → "Sözlükten içe aktar" ile kendisi yükler.
- PDF renkleri: kırmızı başlık = temel YDS kelimesi (`core:true`), siyah kalın = teknik terim (sözlük "ezber gerekmez"
  der; varsayılan olarak EKLENMEZ, kutucukla eklenebilir), mavi = eş anlamlı (`syn`), "zıt anl.=" sonrası = `ant`.
  Parantez içindeki "(örnek cümle = çeviri)" örnekleri alınmaz; "(fiil)/(isim)" ayrı girdiler tek kelimede birleştirilir.
- Birleştirme kuralı (kullanıcı isteği): kütüphanede OLMAYAN kelime eklenir; zaten olan kelimenin **anlamına dokunulmaz**,
  yalnızca eksik eş/zıt anlamlıları eklenir; aynıysa değişiklik yok. Eşleştirme küçük harf + boşluk normalize +
  parantez varyantı ("a great deal (of)" = "a great deal of"). Parantezli kısım ATILMAZ: "aim (at)" (hedeflemek) ile
  "aim" (hedef) ayrı kelimelerdir. İşlem idempotenttir.
- Veri temizliği (dosya üretilirken): PDF'te fiil/isim olarak iki kez geçen 248 başlık tek kelimede birleştirildi (tekrar
  eden anlamlar atıldı), 5 kopya birleştirildi (adapt oneself to→adapt to, recognise (as)→recognise, rid (oneself) of→rid of,
  split (into)→split, foetal→fetal), sözlükteki 2 eş/zıt çelişkisi (virtue/merit, evenly/uniformly) zıt listesinden çıkarıldı.
  Sonuç: 9.239 ayrı kelime (3.379 temel + 5.860 teknik), aynı başlık 0.
- **Eş anlamlılar YALNIZCA Kelime Kartları'nda ve Sözlük'ün kelime sayfasında gösterilir** (kullanıcı isteği: diğer oyunlarda sığmaz, kafa karıştırır).
  Başka ekrana eş/zıt anlamlı EKLEMEYİN.
- Edat farkı (`AdminPanel.splitSimilar`, istemci; varsayılan açık): "adequate for" varken **ortak Türkçe anlamı olan** "adequate"
  yeni kelime olarak eklenmez, yalnızca eş/zıt anlamlıları mevcut kayda gider. Anlamı farklıysa ("account" / "account for") eklenir.
- İngiliz/Amerikan yazımı ("favor"/"favour") ve ortak anlamlı tire/boşluk farkı da aynı kontrolle tekrar sayılır.
- "Fazlalıkları sil" (`findExtras`, Kütüphane sekmesinin en üstünde her zaman görünür, kendi dosya seçicisi var): dosya seçilince, o dosyadan eklenmiş teknik terimleri ve yazım tekrarlarını bulur. Yalnızca
  İngilizce + Türkçe **birebir** eşleşen VE ilk içe aktarmadan sonra eklenmiş (`library_list` → `after_import`) kayıtlar; iki koşulu da
  KALDIRMAYIN (eski listede ~190 kelime dosyadakiyle yalnızca büyük harfle ayrılır). Silmeden önce liste tazelenir, tekrarların eş/zıt
  anlamlıları kalan yazıma aktarılır, bağlantı koparsa kaldığı yerden sürer.
- Toplu silme: sayfa kutusu, Shift aralığı, "Arama sonucunun tümünü seç". Silmeden önce yedek (`silinen-kelimeler.json`, içe
  aktarılabilir) iner; 100+ kelimede "SİL" yazılır; istemci 1000'lik paketler (sunucu fazlasını sessizce keser).
- `dry_run:true` önizleme yalnızca sayar. İstek başına en çok 400 kayıt; istemci paketler. Yeni kelimeye otomatik örnek
  cümle YAZILMAZ (motor cümleleri güvenilir değil), YDS seviyesi `classifyWord` ile atanır. `admin_log`'a yazılır.
- `user_words.antonyms` (JSONB) eklendi; `turkish` TEXT'e genişletildi (uzun anlamlar kesilmez). `backfillYdsLevels`
  eş anlamlıları artık EZMEZ, mevcut listeyle birleştirir.
- Kelime Kartları'nda eş (en çok 5) ve zıt (en çok 3) anlamlılar Türkçeleriyle iki dalda görünür (bkz. Kelime Kartları). YDS listesi dosyasında `syn` ve `ant` alanlarıdır.

## Eş Anlamlılarla Çalış modu (`SynonymMode`, `synonym_mode_v1`)

- "Hangi kelimelerle?" panelinde "Eş anlamlısını sor" anahtarı (`#synonym-mode-toggle`, sayaç `#synonym-count-badge`).
- **Kapalıyken** eş/zıt anlamlılar YALNIZCA Kelime Kartları'nda ve Sözlük'ün kelime sayfasında görünür; veritabanında saklanır, başka hiçbir yerde gösterilmez.
- **Açıkken** Oyunlar bölümünde yalnızca `SYN_GAMES` listesindeki oyunlar görünür (`applySynonymModeToDashboard`, `.syn-hidden`
  sınıfı; kategori sekmelerinin `hidden` sınıfından bağımsız) + bilgi şeridi `#synonym-mode-banner` ("Kapat" butonu).
  Uygun oyunu olmayan kategori sekmeleri (Kolaydan Zora) de gizlenir. Filtreli havuzda eş anlamlısı olan kelime
  yoksa `launchGame` uyarı gösterir ve oyun normal sorularla açılır (sessizce değişmez).
  Şu an: flashcards, multiple-choice, review-center, fill-blanks, time-attack, matching.
  Bu oyunlar `synonymModeWords()` ile yalnızca eş anlamlısı olan kelimeleri kullanır ve `buildSynonymQuestion()` ile
  "kelime ≈ ?" sorar (doğru şık = eş anlamlılardan biri; çeldirici eş/zıt anlamlı veya ortak Türkçe anlamlı olamaz, şıklar
  aynı biçimde). Cevaptan sonra `synonymExplainText()` eş anlamlıyı ve anlamların TAMAMINI gösterir. Beceri: tanıma.
- **Kural:** Yeni bir oyun eklendiğinde veya mevcut biri güncellendiğinde eş anlamlı moda uygun mu diye değerlendirin;
  uygunsa soru üretimine `buildSynonymQuestion` ekleyip id'sini `SYN_GAMES`'e yazın (kullanıcı isteği). Uygun değilse
  listeye eklemeyin; mod açıkken o oyun görünmez.

## İnternetsiz açılış (`sw.js` + `OfflineCopy`)

- SW kurulumda yerel dosyaları ve yazı tiplerini saklar (adresler `index.html`'den okunur; biri inmezse kurulum bozulmaz). Ağ-önce sürer;
  saklı kopyası olan istek `SLOW_MS` (3 sn) içinde yanıtlanmazsa kopya verilir, istek arkada sürüp depoyu günceller. Kopya yoksa beklenir.
  Yerel dosyada 500/404 gelirse de kopya verilir.
  **Sayfa, `app.js` ve `style.css` ile bir bütün saklanır** (`savePage`): dosyası eksik sayfa depoya yazılmaz. Eski sürüm deposu yalnızca yenisi
  tamsa silinir (`cleanup`); yedek arama önce yeni, sonra eski depolarda.
  Yazı tipi (opak dahil) sürümden bağımsız `kelime-ezber-cdn` deposundadır ve silinmez. **`/api/` SW'ye hiç girmez.**
  Yerel dosya değişince `?v=` ve `CACHE_VERSION` artar.
- `OfflineCopy` (IndexedDB `wordplay_offline_v1`, uid başına): ham kelimeler, zorlu/yıldız listeleri, ilerleme, seviye. **Yalnızca
  sunucunun bildiği veri yazılır** (onaylanan cevap/işaretler `note()` ile eklenir); gönderilmemişler `progress_pending` / `ListSync`
  kuyruğunda durur ve açılışta üstüne uygulanır. Bellekteki `WordProgress.map`'i kopyaya yazmayın (`load` bekleyenleri "ulaşmış" sanıp siler).
  Yazma yalnızca o uid'nin oturumu açıkken yapılır; çıkışta ve 401'de silinir. IndexedDB yoksa sessizce devre dışı.
- `fetchUserWords({quiet})`: ağ hatası ya da sunucu hata kodu (401 hariç) → bellekte liste yoksa kopyadan açar (`degraded` = `'ag'`/`'sunucu'`,
  `#offline-strip`). Zorlu/yıldız listesinden biri okunamazsa kopyadaki kullanılır, boş sayılmaz. `wordState`: `yukleniyor` /
  `ulasilamadi` (`#words-state`, "Tekrar dene") / `hazir`; "Kelimeler henüz hazır değil" yalnızca `hazir` ve liste boşken.
  Her `await`'ten sonra oturumun aynı olduğu denetlenir.
- **Kopya beklemeden açılır** (kullanıcı: "Kelimeler yükleniyor" büyük sorun): bellekte liste yokken cihaz kopyası hemen gösterilir (`degraded='kopya'`, şerit yok), istek arkada sürer. `SLOW_MS` (10 sn)
  içinde yanıt gelmezse `'yavas'` olur ve şerit çıkar. Geç yanıt oyun açık değilse uygulanır, açıksa `deferred`. Kopya yoksa "yükleniyor" sürer. Sunucuyu yeniden bekletmeyin.
  Geç yanıt eski olabilir: bekleyen kuyruklar + istekten sonra onaylanan yıldız/zorlu (`ListSync.recent`) üstüne uygulanır.
- **Açılışta tek istek:** `/api/words` yanıtı `wrong_words` ve `study_list`'i de taşır (`null` = okunamadı; istemci o zaman kendi ucuna sorar). Vercel'de her uç uykudan ayrı uyanır (1-2 sn): açılışa sırayla beklenen yeni istek EKLEMEYİN.
- **Ortak kütüphane cihazda kalır** (`OfflineCopy.library`, özet `library_hash_v1`; kişisel değildir, çıkışta silinmez): istek `&lib=<özet>` taşır, sunucu aynıysa yalnızca kişisel kelimeleri gönderir (`library.same`). Kopya okunamazsa tamamı istenir. İçine kişisel kelime YAZMAYIN.
  `GET /api/words` sorguları aynı anda çalışır; sıraya dizmeyin. "Yükleniyor" yazıları `.late` ile ancak 1,2 sn sonra görünür.
- **Uyandırma** (`AuthStore.wake`): giriş ekranı açılınca `/api/words?wake=1` ve `login {action:'wake'}` çağrılır (en çok 4 dakikada bir; kimliksiz, veri dönmez).
- `degraded` iken görünür sayfada `RETRY_MS` (30 sn) aralıkla `reconnect()` (`_watch`, `renderWordState` kurar/kaldırır).
- **Yeni sürüm (`AppUpdate`):** telefonda uygulama kapanmadan durur, öne gelince eski sürümle sürerdi. Öne gelişte (`EVERY` 1 dk) `sw.js` yeniden sorulur; yeni sürüm kurulunca sayfa bir kez yenilenir: yalnızca oyun, pencere, yazı kutusu, karşılama ve panel
  kapalıyken ve ya öne gelişten sonraki `QUIET` (10 sn) içinde ekrana dokunulmamışken ya da uygulama arkadayken. Açık sayfa zaten yeniyse yenilenmez. Testte yeni sürüm: `/__yeni?v=99.1`.
- SW sorgulu sayfa açılışlarını (`?reset=`, `?verify_email=`) SAKLAMAZ (tek kullanımlık anahtar).
- `online` / öne gelme → `reconnect()`. Oyun açıkken liste değiştirilmez (`deferred`, `closeGame` sonrası çekilir).
- İnternetsiz çalışmayanlar: Kolaydan Zora dersleri (`/api/lessons`), kelime ekleme, giriş. Cümle bankası yalnızca daha önce açıldıysa.
- Test: `tests/oyunlar/internetsiz.js`.

## YDS sekmesi (`yds/`, kişisel sınav hazırlığı, ayrı ve kaldırılabilir)

- Kodun tamamı `yds/` + `api/_yds-sekme.js`; uygulamaya dışarıdan sarılarak bağlanır (`HomeScreen.render`, `WordProgress.record`, `AdminPanel.renderLibrary`). Kaldırma adımları `yds/OKU.md`. `app.js`'te YDS'ye özel kod YAZMAYIN.
- Ayarlar → "YDS sekmesini göster" (herkeste kapalı gelir). Açıkken menüde altıncı bölüm (beş bölüm kuralının tek istisnası) ve Bugün'de Sınav Takvimi kartı. Kapatmak kayıt silmez.
  Altı bölümde menü yazısı 12-13 pikseldir ve sütunlar yazıya göre genişler (`yds.css`); 320 pikselde de sığmalıdır.
- **Ekran (kullanıcı onayladı; sade kalsın, kaydırmadan sığsın):** üstte "Sınava N gün" ve dişli; gün paneli (`panelHtml`: ‹ gün ›, çubuk, "N öğrenildi / Kalan M", parça seçimi, TEK sarı düğme); "Pekiştirin" (Kartlar, Şıklar, Boşluk, Ağaç, Süre);
  "Sınava hazırlanın" (Paragraf, Deneme, Quiz). Geri kalan her şey dişlinin penceresindedir (`#yds-sheet`, `sheet(view)`: info / days / day / grid / play / pick / exam / how). Üstte sekme, beyaz kart, adım listesi ve yeni sayı kutusu EKLEMEYİN (hepsi reddedildi). Ekranda "eleme" değil "ayırma" yazar.
- **Gün:** N. gün = yüklenen listenin N. yüzlüğü (`dayWords`); sıra karıştırılmaz, seviye atlatılmaz. Gün takvimden bağımsızdır: çalışılan gün `s:gun` (`cur`), yalnızca bakılan gün `view`. Bakmak planı değiştirmez, o günden parça başlatmak ya da sürdürmek değiştirir. Atlanan gün kaybolmaz (`nextDay` sonda ona döner).
  Uygulama günlük sayıyı dayatmaz: hedef dolunca durma ve "100 bekleyen varsa yeni gün açılmaz" kuralı kaldırıldı; hedef ve öneri dişlidedir. Yanlış "Biliyorum" plandaki günde düzeltilir (`fix`). Bölüm başlıkları (`PARTS`) yalnızca 11.287 kelimelik listede yazar; liste değişirse güncellenir.
- **Parça (kullanıcı isteği):** günün kalan kelimelerinden 20/30/40/50/Hepsi (`s:boy`, kelimeleri `s:parca:<gün>`; önce yarım kalan `l` kelimeler). Sıra kelimelerden hesaplanır (`portion`): kart → oyun. **Sarı düğme doğrudan kartları açar;** "Biliyorum / Bilmiyorum" ayırma ekranı kendiliğinden ÇIKMAZ (kullanıcı reddetti), yalnızca "Bildiklerimi ayır" bağlantısıyla açılır (`sort`). Bakılan yeni kelime `l` olur (`scope.looks`). Kart tek başına tamamlamaz; dört oyundan biri tamamlar (Pekiştirin'deki Kartlar yalnızca bakmak içindir, o anda beyaz çerçeve almaz). "Biliyorum" tamamlanmış sayılır.
  Yarıda çıkınca bilinenler sayılır, kalan parçada durur. Oyuna `scope.part` ve `scope.left()` gider: kaçan kelime aynı oyunun sonunda en çok 3 kez daha sorulur, tek kalırsa araya başka kelimeler girer (`ScopeTour.REPEATS`, `between`; Şıklar `again`, Boşluk `q.again`), Ağaç "Sıradaki ağaç" ile sürer, Süre'de bilinmeyen parçada kalır.
  Sonda bilinen kelime `practice` olsa da `o` olur (`recorded`), hafıza aşaması ilerlemez. Yeni oyun eklenirse aynı kurala uymalı.
- **Kilit:** günün bütün kelimeleri tamamlanınca üç kutu o gün için KALICI açılır (`s:kilit:<gün>`, hesapta); kelime sonradan unutulsa da kapanmaz. Kilitli kutu dokununca nedenini söyler. Metni yazılmamış günün Paragraf'ı ile Deneme'si "Hazırlanıyor" der (`examNote`, `exam`).
- **Paragraf** (`YdsTextGame`, `.yp-*`, `yds/paragraf.json`): metin → kelimeye dokununca anlamı → 4 soru (ana fikir, ayrıntı, çıkarım, kelime) → cevabın geçtiği cümle boyanır → metnin Türkçesi. Kelime ilerlemesi YAZMAZ; en iyi sonuç `s:par:<gün>`.
  Metinler özgündür (Claude yazar; telifli içerik yok), 85-105 kelime (11. günden sonra en çok 120), o günün kelimelerinden en az 12'si geçer, bilgiler gerçek olmalıdır. **Yeni günlerin metinleri döngüyle gelir (kullanıcı isteği, her pakette sorulmaz):** `metin-yazari` ajanı 5 günü yazıp rapor verir, ana ajan her cümleyi, soruyu ve bilgiyi denetleyip düzeltir, dala ekler, ajanı sıradaki 5 gün için yeniden çağırır. Metinler ve karar PDF'i kullanıcıya gönderilir; canlıya yalnızca "Ana dala birleştir" ile geçer.
  **Metin zor olmasın, kelime havuzuna göre yazılsın (kullanıcı isteği):** o güne kadarki kelimeler ağırlıktadır; sonraki günlerden yalnızca konu için şart olan birkaç kolay kelime girer, soru ve şıklarda da öyle. Zor konu adı ya kullanılmaz ya da cümle içinde kolay kelimelerle açıklanır.
  Dosya: `gun[N] = {t, tt, p: [[[İngilizce, Türkçe]]], q: [[tür, soru, [doğru, 3 yanlış], dayanak cümlesi, açıklama]]}`; `d` = denemenin metni (aynı biçim ve kurallar, anlam tablosuna girmez); `w` / `f` = metindeki biçim → listedeki kelime ("saw" → see) ya da `[kelime, anlam]` (listede olmayanlar). Metindeki her kelimenin anlamı çıkmalıdır. Dosya değişince `yds.js`'teki `?v=` artar.
- **Deneme** (`YdsExamGame`, `MiniExamGame`'den türer; `.de-*`): günün kelimelerinden 16 cümle sorusu (listenin kendi çeldiricileri) + denemeye özel metinden 4 soru (`gun[N].d`; Paragraf'ın metni kullanılmaz, cevapları önceden bilinirdi), 20 dakika. Soru → optik form (boşlar görünür, dokununca o soruya gider) → sonuç (bölümlere göre) → cevaplar.
  Bitene kadar doğru/yanlış, anlam, çeviri gösterilmez. Boş varsa bitirmeden sorar. Yalnızca kelime soruları, bir kez, sonda yazılır; metin soruları ilerleme YAZMAZ. En iyi sonuç `s:den:<gün>` (yarıda çıkılırsa yazılmaz). Yeni denemede önce o oturumda sorulmamış kelimeler gelir (`asked`).
- **Quiz** (`YdsQuizGame`, `.qz-*`): her günde vardır, metin istemez. Günün kelimelerinden 10 karışık soru: 3 anlam, 2 İngilizce, 3 cümle (`context`), 2 dinleme; tür dolmazsa yerini anlam alır. Üstte numaralı kutular (✓ / kesik çizgili ✗).
  Doğru anlam ve İngilizce sorusu 1 sn sonra ilerler; yanlışta, cümlede ve dinlemede cevap kartta açılır, "Devam" beklenir. "Şu an dinleyemiyorum" o quizin dinleme sorularını aynı şıklarla yazılı yapar. Okunuşu başka kelimeyle aynı olanlar (`SAME`: see / sea) dinleyerek sorulmaz.
  Her cevap o anda, bir kez yazılır; en iyi sonuç `s:quiz:<gün>` (yarıda çıkılırsa yazılmaz). Sonda türlere göre sonuç ve kaçan kelimeler.
- **Eski kelimeler:** günün başında sarı düğme önce hatırlamadır; "Şimdilik geç" o gün için atlar (`s:atla`), dişliden yine açılır.
- **İkinci tekrar sistemi YOK:** aralık ve aşama `WordProgress`'indir. YDS yalnızca kararı tutar: `k` Biliyorum (7 gün sonra bir kez sorulur; doğru → `b` ve beceri `known`, yanlış → `l`), `l` öğrenilecek, `o` öğrenildi (becerisi 0'dan büyük, alıştırma olmayan doğru).
- Kaçan gün birikmez, tekrar günde en çok 300 (`REVIEW_MAX`; ekranda yazan sayı gerçekten sorulandır), sınavdan önceki 7 gün yeni kelime yok, borç ya da suçlama yazılmaz.
- Oyunlar kopyalanmaz: `launchGame(id, { scope: { words, all, skillOf, part?, left? } })` (`WordStore.scope`; `closeGame` kaldırır; filtre, günlük hedef ve eş anlamlı modu uygulanmaz). Pekiştirin'deki dört oyun HER durumda günün "Biliyorum" dışındaki BÜTÜN kelimelerini sorar (`dayGame`, `scope.day`, `scope.rank`: bakılıp tamamlanmayan → bakılmayan → öğrenilen).
  Kullanıcı: "Şıklar'da sürekli 5 kelime var, kalan kelimeleri göremiyorum"; "oyun yalnızca kartına bakılanı sorar" kuralına DÖNMEYİN. Oyunda ilk kez tanışılan kelime bilinirse `o`, bilinmezse `l` olur. Sarı düğme (`play(id, true)`) parçayı tamamlar; `MIN_DAY` (10) kelimeden azsa günün öteki kelimeleri araya girer. Bu oyunda az önce sorulan kelime sıranın sonuna geçer (`scope.asked`). Bakılmamış kelime kalmayınca günün çalışılmış kelimeleri sorulur.
  **Kartlar kutusu ayrıdır (`dayCards`):** hangi durumda olunursa olsun (parça, oyun bekleyen parça, hatırlama) ayar ekranı ÇIKMADAN günün BÜTÜN kartlarını açar: önce bakılmayanlar (parçanınkiler başta), sonra bakılanlar, en sonda bilinenler
  (kullanıcı iki kez bildirdi: "sürekli 5 kartta döndürüyor", "kartlar gözükmüyor"). Anlamına bakılan yeni kelime `l` olur ve öteki oyunlara da girer. Yön ve ses deste sonundaki "Ayarlar"dadır. Sınav haftasında yeni kelime göstermez.
  **Kendi seçtiğim kelimeler** (dişli; `pool`, `playWords`, `s:gunler`): bugün öğrenilenler, bütün öğrenilenler ya da istenen günler, beş oyunla. Sırası gelmemiş ve "Biliyorum" denmiş kelimede doğru cevap `practice`tir (`scope(…, true)`): plan ve 7 gün yoklaması değişmez.
  **YDS'den açılan oyunda mod ve soru/kart sayısı SORULMAZ (kullanıcı isteği), yön kalır.** Çoksa `ScopeTour` (`app.js`) en çok 60'lık eşit turlara böler; sorulanlar `scope.asked`'de durur.
  Kullanıcı istemedi, yapmayın: Bugün ekranının YDS'ye yönlendirmesi, YDS'den açılan Boşluk Doldurma'da cümlenin Türkçesini kapalı getirmek.
- Kayıt: `yds_v1_<uid>` + `yds_state` (`GET /api/words?yds=1&since=`, `POST {action:'yds'}`; son yazan kazanır). Liste: `yds_words`, yönetici panelden `yds_list` ile yükler; yüklemek kütüphaneye dokunmaz, `step: 'replace'` (onaylı düğme) kütüphane sahibinin kelimelerini listeyle değiştirir ve cümleleri `user_words.sentence`'a yazar (istemci `GET /api/words?sentences=1`, `sentences.json`'un önüne geçer); kararlar kelime adıyla durur, liste değişince kaybolmaz. Liste dosyası depoya KONMAZ.
- Cihazdaki liste sunucu beklenmeden açılır (`load(null, true)`); yenisi arkadan gelir, oyun açıksa kapanınca uygulanır (`next`). Panelden yükleme biter bitmez liste bu cihaza alınır (`download`).
- `yds/sira.json` yalnızca özet + sıra (CC BY-SA 4.0, kaynaklar `yds/OKU.md`). Sınav tarihleri yalnızca `yds/takvim.json`; gün Türkiye saatine göre.
- `yds/` dosyası değişince `index.html`'deki `?v=` ve `sw.js` `CACHE_VERSION` artar (`yds/…?v=` SW'de depodan verilir). Test: `tests/oyunlar/yds-sekmesi.js`.
