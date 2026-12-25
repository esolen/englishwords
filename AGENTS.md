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
  - `HomeScreen` — ana ekran ve menü (aşağıya bakın).
  - `GAMES{}` — modül kayıt tablosu. `launchGame(id)` / `closeGame()` yönlendirici.
  - `StepByStepLessonsGame` + `MountainScene3D` — "Kolaydan Zora" (harita → kartlar → 4 şıklı test).
  - `WordBombGame` (Kelime Bombası) — bağımsız modül; TÜM aktif havuzu kullanır (uzun kelimeler/kalıplar dahil).
    kelimelik İngilizce kelimeleri (ve aktifse study-list filtresini) kullanır.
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
- **Yalnızca ücretsiz (kullanıcı kuralı):** ücretli servis, abonelik, kredi ya da sonradan ücret çıkaran araç/model önerilmez, eklenmez.
- **Ticari kullanıma uygun olmalı:** uygulama Android'de para kazanmak için yayımlanacak. Dışarıdan kod, veri, görsel ya da ses eklenmeden önce lisansı
  okunur; lisansı olmayan, "ticari olmaz" (NC) diyen ya da kaynağı belirsiz olan kullanılmaz. Önce rapor, sonra kullanıcı onayı, en son ekleme.
- **Yeni tasarımlar 2D (kullanıcı kararı):** yeni 3D sahne ya da 3D efekt EKLENMEZ. Aşağıda anlatılan mevcut 3D sahneler, oyun sırası gelip kullanıcı onaylayana kadar olduğu gibi durur.
  Yeni ekranda `.claude/skills/` içindeki `frontend-design` (özgün görünüm), `motion-design` (hareket) ve `accessibility` (okunaklılık) becerilerine uyun; çelişkide bu dosyanın kuralları geçerlidir.
- **Menü (kullanıcı onayı):** Android kuralına uyulur: telefonda altta 3-5 eşit önemde bölüm, geniş ekranda solda dikey. Yeni ekran uygulamanın geri kalanıyla uyumlu olmalı; taslak ana ekranla birlikte gösterilir.
- Kelime havuzu **her zaman** dinamik: `WordStore.getWords()` (filtre aktifse yalnızca study-list).
  Sabit kelime dizisi / sabit indeks aralığı eklemeyin.
- "Zorlu Kelimeler" istatistiği **tek kaynak**: yanlış cevap anında `WordStore.recordMistake(id, game)`
  → `/api/words/wrong` + `AuthStore.recordStatToBackend()` → `/api/statistics/update`.
  Oyun sonunda tekrar kaydetmeyin (mükerrer sayım olur).
- **İlk tanışma hata sayılmaz:** hiç görülmemiş kelimede yanlış, ilerlemeye yazılır (10 dk sonra yine sorulur) ama Zorlu listesine, istatistiğe ve `Confused`'a yazılmaz
  (`recordMistake` → `firstMiss`); ikinci karşılaşmada yazılır. Önce öğretip sonra soran oyun `{ taught: true }` gönderir (ders, İkizler). Test: `tests/oyunlar/ilk-tanisma.js`.
- "Ekstra Oyunlar Odası" (arcade) ve "Düşen Kelimeler" **kaldırıldı**; geri eklemeyin.
  Kelime Bombası ana ekranda bağımsız bir oyundur ve **4 şıklı hızlı yarış** mekaniğiyle
  çalışır (fitil + 3 can + 2x2 şık paneli). Oyun açılışta **fitil süresi seçim ekranı** gösterir
  (Hızlı 10 sn / Normal 15 sn / Uzun 20 sn / Rahat 25 sn); fitil çubuğu ve sayaç seçilen süreye
  ölçeklenir. Eski harf dizme/kutucuk arayüzünü geri eklemeyin.
- Seviye ilerlemesi yalnızca sunucu `leveled_up` döndüğünde (ilgili seviyenin TÜM kelimeleri
  tamamlanınca) yükselir; başarılı ama eksik testte aynı seviyede sonraki 10 kelime gelir.
- Test/quiz sırası Fisher-Yates ile karıştırılır; şık sırası da her soruda karışır.
- Kelime Bombası fitili **`Date.now()` bazlı geri sayım** kullanır (`startFuse`): `endTime = now + süre*1000`.
  Süre asla `step = duration * (tickMs/1000)` gibi çarpılarak hesaplanmaz — bu eski hata tüm süreleri
  ~1 saniyede bitiriyordu. Seçilen süre `selectedFuseDuration`'da tutulur ve her soruda sıfırlanır.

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
- Test: `tests/oyunlar/geri-tusu.js`.

## Test / doğrulama

- Sözdizimi: `node --check app.js` (ve `api/**/*.js`).
- **Testler `tests/` içindedir**, kurulum: `cd tests && npm ci`. Hepsi: `bash tests/calistir.sh`; seçerek: `bash tests/calistir.sh kelime-kulesi kayip-korumasi`.
  Yerel PostgreSQL ister (`PGHOST`/`PGPORT`, varsayılan `/tmp`, 5433); her test kendi geçici veritabanını açar. **Canlı veritabanına bağlanmaz**, e-posta göndermez.
  `PARALEL` (varsayılan 3) aynı anda çalışan test sayısıdır. Ekran görüntüleri `tests/.cikti/` içine düşer (repoya girmez).
- Kelime verisi `tests/ornek-sozluk.js`'te uydurulur (Türkçesi anlamsız heceler). Gerçek sözlük, kelime listesi ya da kullanıcı bilgisi teste KONMAZ (repo açık).
- **Tailwind ve simgeler dışarıdan inmez:** `vendor/tailwind.css` ve `vendor/ikonlar.js` (yalnızca kullanılan Lucide simgeleri) `cd tests && node araclar/stil-uret.js` ile üretilir.
  `index.html`/`app.js`'e yeni Tailwind sınıfı ya da `data-lucide` simgesi eklenince ÇALIŞTIRIN (`stil-dosyasi` testi denetler) ve `?v=` artırın. Sınıf adını parçadan kurmayın (`text-${renk}-300` üretilmez).
  `tailwind.css` sayfada `style.css`'ten sonra durur; sırayı değiştirmeyin. `vendor/…?v=` dosyaları SW'de depodan verilir: içerik değişince `?v=` artmazsa eskisi görünür.
- Bir oyunu/ucu değiştirince onun testini, kayıt sistemine dokununca `kayip-korumasi` ve `hafiza-motoru`'nu da çalıştırın; yeni davranışa test ekleyin.
- `tests/` ve `.claude/` siteye yüklenmez (`.vercelignore`).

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

## Kelime Türü Filtresi (KALDIRILDI)

- Global "Kelime Türü" filtresi (`WordStore.posFilter`, `#global-pos-filter`, `global_pos_filter_v1`)
  **tamamen kaldırıldı** — istek üzerine. `getWords()` artık kelime türüne göre filtreleme yapmaz;
  yalnızca bozuk kayıtları ayıklar ve "Sadece Seçtiğim Kelimelerle Çalış" filtresini uygular.
- Geri eklemeyin. **Kelime türü (fiil/isim/sıfat…) hiçbir ekranda GÖSTERİLMEZ** — veritabanındaki tür bilgisi önceki
  bir yapay zekâ ile üretildi ve güvenilir değil (kullanıcı isteği). `resolveWordPos()` yalnızca çeldirici seçiminde
  iç sıralama için kullanılır (doğruluğu etkilemez); `posLabelTr()` ile etiket basan kod EKLEMEYİN.

## Çoktan Seçmeli (`multiple-choice`, `.mq-*`, 2D)

- **Tam ekran, ana ekranla aynı görünüm** (`--hs-*` deniz mavisi; kullanıcı eski koyu zeminli, seviye renkli hâlini "uygulama ile alakası yok" diye reddetti). Çerçeve Kelime Kartları'nın `.wk` sınıfındandır;
  seviye rengi KULLANILMAZ, "Seviye N" yazar. Dört şık çerçeveli kutudur. Gölge, derinlik, 3D ve kırmızı/yeşil YOK: doğru = kutu beyaza dolar + ✓, yanlış = üstü çizilir + ✗ + "Yanlış" yazısı. Vurgu sarısı yalnızca ana düğmede.
  Şıklar `.mq-opt`; `.game-option-btn` KULLANMAYIN (eski kırmızı/yeşil stilleri bulaşır). `.mc3d-*` stilleri başka oyunlarındır, SİLMEYİN.
- Önce ayar ekranı (`renderSetup` → `start()`): mod (`FlashcardSettings.MODES`, `levelOf`), yön, 10/15/25 soru; `QuizSettings` (`mc_quiz_settings_v1`). Klavye ayarı yalnızca
  fareli cihazda görünür. Modda kelime yoksa düğmesi kapalıdır, "Rastgele" kullanılır.
- `seenSessionWordIds` ile görülmüş kelimeler atlanır ("Yeni test" = 0 kesişim); havuz bitince döngü baştan başlar, test tamamlanır.
- Soru YALNIZCA `_ensureQuestion()` ile üretilir; yıldız şıkları karıştırmaz. Çeldiriciler `pickDistractorWords()`.
- Doğruda kendiliğinden ilerler; yanlışta 0,65 sn sonra `_explain()`: anlamların tamamı, `SentenceBank` cümlesi, seçilen şıkkın anlamı; **"Devam" beklenir**.
- **Tekrar turu alıştırmadır:** doğrular `practice`, yanlışlar yeniden `recordMistake` / `Confused.add` EDİLMEZ (eskiden iki tekrar kelimeyi Zorlu listesinden çıkarıyordu).
- Klavye 1-4 / A-D, R, Enter; Ctrl/Cmd/Alt'lı ve basılı tutulan (`e.repeat`) tuş cevap SAYILMAZ. TR→EN'de cevaptan önce ses verilmez.
- `fit()` yazıyı sığana kadar küçültür (kesilmez). Ölçüm `mq-enter` giriş hareketi EKLENMEDEN yapılır; yoksa taşmış sanıp her kelimeyi küçültür.
- Puan: `10 * (1 + min(4, floor(seri/3)))`, sonuç ekranında gösterilir. Test: `tests/oyunlar/coktan-secmeli.js`.

## Boşluk Doldurma 3D (`fill-blanks`) ve cümle bankası

- Açılışta seçim ekranı: **Alıştırma** / **Mini Deneme** (aşağıda). Belirli kelimelerle açılış (`new FillBlanksGame(missed)`), "Yeni Tur"
  (`{practice:true}`) ve Eş Anlamlılarla Çalış modu ekranı atlayıp doğrudan alıştırmaya girer.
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
- Alıştırma turu 15 soru: önce cümlesi olan kelimeler (`order`, skill `context`), yetmezse anlamdan (TR→EN, `recall`). Cümle
  yüklenemezse hepsi anlamdan sorulur. İpucu (cümlenin Türkçesi) alınırsa soru `recall` sayılır.
- Cümle sorusunda doğruda da "Devam" beklenir. Yanlış kelime 4 soru sonra tekrar (`practice`). Eş anlamlı modunda cümledeki
  işaretli kelimenin eş anlamlısı sorulur. 3D: `.fb3d-*`; seçilen blok boşluğa uçar. `destroy()` zamanlayıcıları temizler.

## YDS Mini Deneme (`MiniExamGame`, Boşluk Doldurma seçim ekranından)

- Ayrı kart yok. En çok 20 soru, yalnızca cümlesi olan kelimeler (aktif havuz + `WordProgress.order`, `context`); süreli (soru başına
  1 dk) ya da süresiz. 5'ten az cümleli kelime ya da cümle dosyası yoksa düğme pasif, nedeni yazılı.
- 4 şık = cevap + elle yazılmış 3 çeldirici; 5. şık eklemeyin, `pickDistractorWords` KULLANMAYIN (iki doğru şık). Cümle ve şık sırası soru başına bir kez.
- **Sınav:** bitene kadar doğru/yanlış, aşama, ipucu, çeviri, dinle, skor gösterilmez; DOM'da `data-correct` benzeri işaret OLMAZ.
  Seçim değiştirilebilir (aynı şık boşaltır), kendiliğinden ilerlemez. Soru haritası, "Sonra bak", ekran içi bitirme onayı. 1-4, ←/→, M.
- Süre `Date.now()` + `endTime`; **sekme arkadayken de akar**, dolunca kendiliğinden biter.
- Kayıt yalnızca `_commit()` ile, bir kez: bitiş, yarıda çıkış (`destroy`; `handleLogout` da önce oyunu kapatır), `pagehide` (`persisted` değilse). Doğru `recordSuccess`, yanlış
  `recordMistake` (ikisi de `context`), boş kayıtsız; `Confused.add` yok. Denemeyi başlatan uid oturumda değilse HİÇBİR ŞEY yazılmaz.
  Skor (`recordStatToBackend`, doğru başına 15) yalnızca bitişte.
- Test: `tests/oyunlar/mini-deneme.js`.

## Kelime Kulesi (`matching`, eski Eşleştirme, 3D)

- Zorluk: kolay 6 / orta 10 / zor 14 çift = kule katı. Rekor (en kısa süre) `matching_best_times_v1`; eksik turda yazılmaz.
- Tahtada en çok 6 çift durur; 2 yer boşalınca 2 yeni çift gelir (`_refill`; tek çift gelirse eşi belli olur). Telefonda kart + kule
  kaydırmadan sığmalı. Tahta bir kez kurulur (`_frame`), her eşleşmede yeniden çizilmez; uçuş sürerken oynanabilir (`gone`).
- **Aynı sütundan ikinci kart yanlış SAYILMAZ**, seçim değişir. Yanlışta yalnızca ilk seçilen (sorulan) kelime, turda bir kez
  `recordMistake` edilir; süre durur, +3 sn ceza, iki kelimenin tüm anlamları "Devam" denene kadar kalır.
- Cevabı açıklamada görülen kelimeler (`revealed`) ve mecburen doğru olan son çift `practice` ile kaydedilir.
- `_clash`: aynı kelime, ortak anlam ya da birbirinin eş anlamlısı olan iki kelime aynı turda olmaz (iki doğru cevap doğar).
- Eş anlamlı modunda (`SYN_GAMES`) kelime ≈ eş anlamlısı eşleştirilir; havuzda en az 6 uygun kelime yoksa normal açılır.
- İngilizce kart seçilince seslendirilir (`matching_speak_v1`). Klavye: 1-6 / QWERTY / Enter. Sekme gizlenince süre durur.
- 3D: `TowerScene3D` (Three.js; yalnızca çizer: `add/wrong/finish/attach`; tuval bitiş ekranına taşınır) + CSS `.mt3d-*`.
  WebGL yoksa kule gizlenir, oyun çalışır. Skor `_save()` ile bir kez; `destroy()`/`_reset()` zamanlayıcı ve sahneyi temizler.

## Dashboard kart düzeni

- `DashboardLayout` (`dashboard_card_order`, `dashboard_locked_cards`) + `DashboardLayoutUI` (DnD + touch). Kartlar Oyunlar bölümündeki satırlardır
  (`#game-modules-grid .game-card[data-game]`).
- Düzenleme modu (Sırala / Bitti) kapalıyken satıra dokunmak oyunu açar; açıkken `editing` guard açmayı engeller, tutamaç ve kilit görünür.
  Oyun yalnızca kendi bölümü içinde taşınır. "İlk sıraya dön" `DEFAULT_CARD_ORDER`'a göre dizer.
- `DEFAULT_CARD_ORDER` **index.html DOM sırasıyla birebir** olmalı (11 kart, üç grup):
  Öğren: step-by-step-lessons, flashcards, twin-bridge · Pekiştir: review-center, multiple-choice, fill-blanks ·
  Oyna: matching, word-wheel, time-attack, word-bomb, word-arena.
  Kayıtlı eski düzende kaldırılmış id'ler olabilir; yok sayılır.

## Ana ekran ve menü (`HomeScreen`, `.hs-*`)

- Beş bölüm, aynı anda biri görünür: **Bugün / Oyunlar / Kelimeler / İstatistik / Ben** (`data-page`: `bugun`, `oyunlar`, `kelimeler`, `istatistik`, `ben`; altıncı bölüm EKLENMEZ). `#app-nav` telefonda altta,
  900px'ten genişte solda; oyun açıkken gizli (`body.in-game`).
- **Bugün'de tek ana düğme** (`#hs-start`): uygulama sıradaki işi seçer, kullanıcı karar vermek zorunda kalmaz (kullanıcı "daha sade" istedi). Sıra (`renderToday`):
  seçimde kelime yok → paneli aç; yarım ders → devam; hiç çalışılmamış → ilk ders; bekleyen tekrar → Günlük Tekrar; yeni kelime hakkı ve yeni kelime varsa → sıradaki ders;
  yoksa "Yine de çalış" (tekrar). Ders eş anlamlı sormaz ve sunucu ister: eş anlamlı modunda ve `degraded` `'ag'`/`'sunucu'` iken önerilmez (yerine kartlar).
  50'den çok birikmiş tekrar sayıyla yazılmaz (`WordProgress.dueText`: "50+", "Tekrar zamanı geldi"): borç gibi görünmesin.
  Ölçülmemiş süre ya da uydurma sayı yazılmaz ("10 kelime" yalnızca filtresiz ve en az 10 kelime varken).
- Kelime havuzu düğmesi (`#hs-pool-note`, Oyunlar'da `#hs-pool`) açık olan seçimi yazar; dört anahtarın tamamı `#pool-sheet` panelindedir.
- Oyunlar açıklamalı satırlardır (yeni oyun eklerken bir satırlık açıklama ve lucide simgesi verin). Kelimeler: arama, Hepsi / Seçtiklerim / Zorlu; aşama adı
  kelimenin yanında ("Yeni" yazılmaz), anlamların tamamı. Ben yalnızca ayardır: seviye, günlük hedef,
  ses, yönetim paneli (yalnız yönetici), şifre/e-posta, çıkış.
- Kelimeler: arama `foldTr()` ile Türkçe harf farkını saymaz; satıra dokununca kelime kartı (`#word-sheet`, `openWord`) açılır, hiçbir şey kaydetmez. 20'den az kelime görülmüşken İkizler ve
  Çark satırında "Birkaç dersten sonra açılır" yazar (`data-text` asıl açıklamadır). Günlük hedef yalnızca Ben'de ayarlanır; Günlük Tekrar girişi yalnızca sayıyı yazar.
- Görünüm düz **deniz mavisi** (`--hs-*`, zemin `#1f4468`, vurgu `#ffd062`; kullanıcı 24 renk arasından seçti, başka renge çevirmeyin). `theme-color` ve `manifest.json` aynı zemindir. Vurgu rengi (`--hs-vurgu`) **yalnızca** ana düğme, günün sayısı ve seçili menüde (yükleme hatasındaki ve boş kütüphanedeki
  "Tekrar dene" o ekranın ana düğmesidir); bağlantılar vurguyla yarışmaz. Geçiş, parlama, desen yok. Dokunma alanı en az 44px; yazı `rem` (büyük yazı ayarı).
- `style.css`'teki `:where(.hs…)` sıfırlama bloğu Tailwind geç yüklenince ya da yüklenmeyince bozulmayı önler; SİLMEYİN.
- **Geri tuşu:** Bugün dışındaki bir bölümde geçmişte tek kayıt durur (`HomeScreen.go`, `history.state.sayfa`); geri önce Bugün'e döner. Oyundan geri, açıldığı bölüme döner.
- Test: `tests/oyunlar/ana-ekran.js`.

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

## "Bunu Öğrendim (Zorlu Listesinden Çıkar)" butonu

- **Yalnızca doğru cevapta çıkar** (kartlarda her zaman); yeni yanlış yapılan kelimenin açıklamasına EKLEMEYİN.
- `hardWordLearnButtonHtml(word)` yalnızca kelime zorlu ise buton HTML'i döner; `isWordInHardList()` kontrol eder.
- Tıklama → `learnHardWordHandler` → `WordStore.learnHardWord(word)`: yerel `wrongCount=0` +
  `ListSync` kuyruğu → `/api/statistics/remove-wrong`.
- Tüm oyunlara ve `StepByStepLessonsGame` (kart + test aşaması) enjekte edilmiştir. DifficultWordsGame'in
  kendi butonu (`#diff-mastered-btn`) da `learnHardWord` kullanır.

## Zorluk seviyeleri (`api/_levels.js`)

- Eski otomatik seviye (harf uzunluğu/ek) güvenilir değildi: edatlı her kelime 5, "sloth" 1 idi. Bütün liste elden geçirildi: 1 = A1-A2,
  2 = B1, 3 = B2, 4 = C1/YDS, 5 = nadir/ileri. Deyimde sözcüklerin kolaylığına değil anlama bakılır ("make off" = 5, "agree with" = 1).
- `_levels.json` seviye başına kolaydan zora SIRALI, kelimenin kendisi yerine FNV-1a özeti (7 karakter base36) tutar: kelime listesi repoya
  açık yazılmaz. Teknik terimler listede en az 4. seviyededir (elle gözden geçirilmedi).
- Seviye okunurken hesaplanır (`levelOf(satır)`), **veritabanına YAZILMAZ**. `yds_level` sütununu doğrudan istemciye göndermeyin; kelime dönen her uç
  `levelOf` kullanmalı (`/api/words`, `/api/lessons`, admin `library_list`). `_yds.js classifyLevel` yalnızca listede olmayan tek sözcükler için yedektir.
- Yönetici bir kelimenin seviyesini panelden değiştirirse `yds_level = 10 + seviye` yazılır ve listenin önüne geçer.

## Kolaydan Zora · Zirve Tırmanışı (`step-by-step-lessons`, 3D)

- Akış: harita (5 seviye) → 10 öğrenme kartı → 10 soru → sonuç. Kartlar öğretir, ilerleme YAZMAZ; test `recordMistake/recordSuccess` ile yazar.
- Test: bankada cümlesi olan kelime cümle içinde (`recall`; cümle az önce kartta görüldüğü için `context` GÖNDERMEYİN), diğerleri yarı yarıya
  EN→TR (`recognition`) / TR→EN (`recall`). 4 şık. Yanlışta ve cümle sorusunda "Devam"; yanlış kelime sonda bir kez daha (`practice`, puansız).
- Geçme: ilk seferde ≥%80. Yalnızca ilk seferde bilinen kelimeler `completed_words` olur; kaçırılanlar yeni derste gelir. Kalınca AYNI 10
  kelime tekrar edilir (önce kaçırılanların kartları); ikinci denemenin doğruları `practice`.
- Ders seçimi seviye içinde de kolaydan zora: bitmemişlerin en kolay 25'inden 10'u (yanlış yapılmışlar öncelikli). Seviyenin son dersi, bitmiş
  kelimelerden tekrarlarla 10'a tamamlanır (`new_words`). Hafızada "Biliyor"+ olan (ve zorlu olmayan) kelimeye kart gösterilmez, testte sorulur.
- Harita en son çalışılan seviyeyle açılır (`lesson_last_level_v1_<uid>`); seviyeler kilitli değildir.
- **Bir kelimenin seviyesi `levelOf(word)`'dür, filtreye göre değişmez.** Seviye atlama TÜM kelimelere göre hesaplanır (filtreli küçük havuz
  bitince seviye atlanmaz). Kelime hangi seviye altında kayıtlı olursa olsun tamamlanmış sayılır (`completedSetOf`, eski kayıtlar için).
- GET hiçbir ilerlemeyi silmez: bitmiş seviye `review` (tekrar) dersi verir. Silme yalnızca kullanıcının onayladığı `reset` ile olur.
- Bugün'deki düğme `launchGame('step-by-step-lessons', {lesson:true})` ile haritayı atlar. **Yarım ders** `lesson_open_v1_<uid>`'de durur (24 saat, aynı filtre): kartta kalındıysa o karttan,
  testte kalındıysa testin başından sürer; `asked`/`missed` geri geldiği için cevap iki kez yazılmaz. `finish()` siler.
- Filtreli havuz < 10 kelime ise mini ders; istenen seviye boşsa en yakın dolu seviye (eşitlikte yukarı).
- Sonuç gönderilemezse `lesson_pending_v1_<uid>`'de bekler, haritada/"Şimdi dene"de gönderilir; kaydedilmeden "seviye açıldı" denmez.
- Bekleyen sonuçlar yalnızca `LessonQueue` üzerinden gider (tek gönderim, sırayla; açılışta ve bağlantı dönünce de). Sırada bekleyen `set_level`, sunucudaki seviyenin önüne geçer. Test: `tests/oyunlar/hesaba-ozel.js`.
- `run` sayacı geç gelen yanıtların başka oyunun üstüne yazmasını önler. Ana ekran rozeti `/api/words` → `lesson_level`.
- 3D: `MountainScene3D` yalnızca çizer (`map/camp/climb/slip/celebrate/attach/detach`); 50 basamak = 5 seviye x 10, 8. basamak altın (geçme
  çizgisi). WebGL yoksa `#ls3d-view` gizli kalır, oyun çalışır. Eş anlamlı moduna uygun değildir (öğretme modülü), `SYN_GAMES`'e eklenmez.

## Seviyemi Bul (`level-test`, `LevelTestGame` + `LevelEstimator`)

- Kolaydan Zora'nın başlangıç seviyesini ölçer. Ana ekranda ayrı oyun satırı YOK: Ben bölümündeki `#level-test-btn`,
  yeni kullanıcıya Bugün'deki `#hs-find-level` ve haritadaki `#lesson-test-btn` açar. `StepByStepLessonsGame`'den türer; sonuçtan sonra aynı nesne harita/ders olarak sürer.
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

- Susamuru + haftanın tek cümlelik özeti (`weekText`), son 7 günün cevap çubukları, üç sayı (çalışılan gün / yeni / ilerleyen), aşamalar, önümüzdeki 7 günün tekrarları. Üslup kibar "siz".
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
- Seviyesi ölçülmemiş ve 100'den az kelime görmüş kullanıcıda (`newcomer`) yeni kelimeler 1. seviyedeymiş gibi dizilir; `current()` 0 kalır.
- Özel / Zorlu filtresi açıkken devre dışıdır (kullanıcı kelimesini kendi seçmiştir). Anahtar cihazda: `level_focus_v1_<uid>` (varsayılan açık).
- Kelime Arenası'nın süreyle artan zorluğu bu seviyeden başlar (`(LevelFocus.current() || 1) + floor(t/45)`).

## Kelime Arenası (`word-arena`, 3D hayatta kalma)

- `WordArenaGame` = mantık (dünya birimi, ada yarıçapı `R=17`); `ArenaScene3D` (Three.js, InstancedMesh düşmanlar) yalnızca durumu okuyup
  çizer, olaylar `fx(type, d)`. WebGL yoksa `ArenaScene2D` (kuş bakışı) aynı oyunu çizer. Yavaş cihazda ışıma/gölge kendiliğinden kapanır.
- **Kelime anı** (`wave`): üstte kelime + renkli şıklar, adada aynı renk/numarada daireler; düşmanlar %32 hıza iner. Cevap dairede `HOLD`
  (0,6 sn) DURARAK verilir; üstünden geçmek cevap SAYILMAZ (eski hata). Şıkka dokunmak / 1-4 karakteri oraya yürütür (`walkTo`).
- Yanlış / süre dolması: oyun durur, tüm anlamlar + "Devam"; −15 can (tek başına öldürmez); kelime 3 soru sonra tekrar (en çok 2).
  Turda ikinci kez sorulan kelime `practice`. `recordMistake` kelime başına turda bir kez.
- Seviye atlama kelime anıyla üst üste binmez. Önce güç seçilir, SONRA kelime sorulur (kartta kelime gösterilmez). "Biliyor"+ kelimelerde yarı
  yarıya TR→EN (`recall`). Eş anlamlı modunda tüm sorular "≈ ?".
- Her duraklamadan dönüşte `resume()`: yakın düşmanlar itilir, 1,6 sn koruma. Temas hasarı saniyede en çok 42.
- Hedef YDS seviyesi süreyle artar (45 sn'de bir; başlangıç için `LevelFocus`). Denge (simülasyon): orta oyuncu ~2,5-3,5 dk; sayıları değiştirirseniz yeniden ölçün.
- **Görünüm:** gökyüzü adası (taş meydan, ağaçlar, fenerler, bulut denizi), kâşif ve dört düşman türü. Bütün biçimler kodla çizilir; dışarıdan model/doku
  alınmaz. Ada parçaları `_merge` ile tek geometride (köşe rengi + dip gölgesi), düşmanlar InstancedMesh; kanat/kol hareketi `limb` özniteliğiyle ekran
  kartında. Sınır: telefonda ≤150 çizim, ≤300 bin üçgen (şu an ~70 / ~170 bin). Parlama düşük, renkler yumuşak kalsın (göz rahatlığı).
- "Animasyonları azalt" (`arena_calm_v1`, giriş ve duraklatma ekranında): sallanma/sarsıntı durur, oyunun hızı DEĞİŞMEZ.
- Dururken sahne yeniden çizilmez (pil). Yavaşlık tur boyunca ölçülür (`goLow`: ışıma/gölge kapanır, leke gölge). WebGL bağlamı kaybolursa oyun durur,
  `rebuildScene` sahneyi yeniden kurar; ilerleme `WordArenaGame`'de olduğundan kaybolmaz.
- Kural tuzakları (testi var): duraklatma koruması 10 sn'de bir; yanlış cevap canı artıramaz; doğru cevaptan sonra güç ekranı 1,4 sn bekler (`levelAt`);
  güç sorusundan sonra kelime anı en az 2,5 sn sonra; aynı kelime arka arkaya sorulmaz (`lastKey`, tekrarlar dahil); bitişte her kelime bir kez sayılır.
- Skor/rekor `_save()` ile bir kez (yarıda çıkılırsa da); rekor `word_arena_best_v1` tam saniye. `cleanupRun()` sahne, dinleyici, zamanlayıcıyı temizler.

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
- Çıkış ve şifre değiştirme `POST /api/auth/login` içinde `action: 'logout' | 'change_password'` ile işlenir.
  **Vercel Hobby planı en fazla 12 sunucu fonksiyonuna izin verir** (şu an **12 — DOLU**: `_` ile başlayanlar sayılmaz);
  yeni dosya EKLEMEYİN; mevcut bir uca `action` ekleyin (yönetim işlemleri `api/admin.js` içinde).
- Kullanıcı içeriği (`w.en`, `w.tr`) HTML'e basılırken `escapeHtml()` kullanın.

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
  Kelimeler → Zorlu → "Zorlu kelimeleri çalış" ile açılır.

## Hafıza motoru (`WordProgress`, aralıklı tekrar)

- Aşamalar: 0 Yeni, 1 Tanıdık 🥉, 2 Biliyor 🥈, 3 Bağlamda 🥇, 4 Usta 🏆. Aralıklar 1/3/7/21 gün (en çok 120).
- Günde en fazla **bir** aşama atlanır (`advDay`). Yanlış cevap: aşama −1 (en az 1), tekrar 10 dk sonra,
  o gün yeniden atlama yok.
- Beceri tavanı (`skillFor`/`GAME_SKILL`): kart & zorlu (self) ≤1, tanıma ≤2, hatırlama (TR→EN, boşluk) ≤2,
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
  katlanır (3→6→12→…→120). Bu olmadan "Biliyor" kelimeler sonsuza dek 3 günde bir gelir. `context` becerisini yalnızca
  Boşluk Doldurma'nın ipucusuz cümle soruları (Alıştırma ve Mini Deneme) gönderir; "Bağlamda"/"Usta" kutuları oradan dolar.
- Günlük Tekrar: açılışta plan ekranı (10/20/30 kelime, `review_session_size_v1`); zamanı gelen → zorlu (en çok %30, son 30 dk'da
  sorulanlar hariç) → order. Yanlış kelime 4 kart sonra aynı turda tekrar gelir (en çok 2; `practice` ile kaydedilir, ikinci yanlış
  sayılmaz). Yanlışta "Devam" beklenir. 3D: `.rv3d-*` + ortak `.mc3d-*`; kart yeni aşamasının hafıza kutusuna uçar.
  Belirli kelimelerle (`new ReviewCenterGame(missed)`) açılınca plan ekranı atlanır.

## Günlük yeni kelime hedefi ve 7 günlük görünüm (`DailyGoal`)

- Hedef 10/20/30/50/sınırsız (`daily_goal_v1_<uid>`, varsayılan 30, Günlük Tekrar girişinde). Bugün ilk kez görülen kelime sayısı
  `daily_new_v1_<uid>` = `{day, count}`; yalnızca `WordProgress.record` artırır (`seen` 0 iken). Cihaz başınadır (iki cihaz ayrı sayar).
- Sınır tek yerde: `WordProgress.order`. Hedef dolunca boşluk bekleyen → öğrenilmekte olan → eski → az önce görülen ile dolar;
  hiçbiri yoksa yeni verilir (tur eksik kalmaz). Geciken tekrar 50'yi aşınca yeni payı %10. Özel / Zorlu filtresinde sınır ve %10 yoktur.
- `size` = turda gerçekten sorulacak kelime sayısı (vars. `min(limit, 50)`); `limit`'i fazladan isteyen çağıranlar (çoktan seçmeli,
  kule) `size` VERMELİ. Sıra: ilk `size` (karışık) → kalan görülmüş → hedefi aşan yeniler; bölümler arası karıştırmayın.
- Kuyruktan sırayla almayan seçim (Arena'nın seviye süzgeci) hedef doluyken sondaki yeni kelimelere atlamamalı.
- Giriş ekranındaki 7 çubuk `due` değerlerinden, yerel güne göre (bugün = gecikenler dahil).
- Test: `tests/oyunlar/gunluk-hedef.js`.

## İnatçı kelimeler (`WordProgress.isStubborn`, `StubbornReviewGame`)

- İnatçı = `lapses >= 4 && stage < 3 && streak < 3`; tanım yalnızca `isStubborn`'da. Kelime askıya alınmaz/silinmez, diğer oyunların
  seçimi değişmez. Günlük Tekrar girişinde "İnatçı kelimeler (n)" (n=0 ya da eş anlamlı modunda gizli); ayrı kart yok.
- Tur en çok 10 kelime (lapses çok → uzun süredir görülmeyen), 5'erli grup: öğretme kartları → aynı grubun TR→EN soruları (`recall`,
  `context` DEĞİL; son kart ilk soru olmaz). Öğretme kartı hiçbir şey kaydetmez. Cümle dosyası en çok 3 sn beklenir.
- `Confused` (`confused_v1_<uid>`, yalnızca cihazda, en çok 200 çift): şıklı oyunlarda `recordMistake` edilen yerde seçilen yanlış
  KELİME yazılır. Eş anlamlı sorusu, süre dolması, tekrar kartı, Seviyemi Bul, elle yazılmış cümle çeldiricisi ve Kule yazmaz.
  Yeni şıklı oyun `Confused.add` çağırmalı. En az 2 kez karıştırılan çift öğretme kartında gösterilir ve (ortak Türkçe anlam yoksa) şıklara girer.
- Test: `tests/oyunlar/inatci.js`.

## Kelime Çarkı (`word-wheel`, `WheelMaker` + `WordWheelGame`, 3D)

- Harf çarkından kelime kurup küçük çapraz bulmacayı doldurma; ipucu her zaman Türkçe anlamların tamamı (`askTr`). 3 bölüm, bölüm başına 3-5 kelime, süre yok. Oyunlar'da kendi satırı var.
- `WheelMaker.make`: çarkın harfleri bütün kelimelerden (harf kaynağı, sorulmaz); SORULANLAR görülmüş kelimeler. Bölüm başına en çok 2 yeni kelime (seviyeye kadar,
  günlük hedefi aşmadan; ilk harfi açık). Filtre açıkken yalnızca filtredeki kelimeler sorulur. Yalnızca boşluksuz 3-7 harfli kelimeler; tahta en çok 8x6 (telefon).
- Kayıt: açık ipucunun kelimesi `recall` (yeni kelimede `self`); "Harf aç" ile ya da başka ipucu açıkken bulunan `practice`. Yanlış dizilim hata DEĞİLDİR; yalnızca
  "Göster" `recordMistake` yazar ("Devam" beklenir). Havuzdaki başka kelime bonustur (5 puan, kayıtsız). `Confused` yazılmaz.
- `WordWheelScene3D` (`TwinBridgeScene3D`'den) yalnızca çizer; z=0 düzlemi piksellerle çakışır, harfler HTML'dir. Yerleşim tek yerde: `_layout()`. WebGL yoksa düz görünüm.
- Eş anlamlı moduna uygun değil (`SYN_GAMES`'te yok). Test: `tests/oyunlar/kelime-carki.js`.

## İkizler Köprüsü (`twin-bridge`, `TwinPairs` + `TwinBridgeGame`, 3D)

- Yazımı benzeyen kelimeleri ayırma. Oyunlar'ın Öğren grubunda kendi satırı (`#twin-bridge-btn`) ve Günlük Tekrar giriş ekranında `#review-twin-btn` var. Eş anlamlı modunda gizli.
- 8 çift, 4'erli grup: tanıtım kartları (kayıt YAZMAZ) → 8 kelime karışık, Türkçe anlam → iki köprü. Aynı çift arka arkaya gelmez.
- Çift seçimi `TwinPairs.find`: `Confused` çiftleri → ikisi de görülmüş → biri görülmüş. **İkisi de yeni olan çift verilmez**; günlük yeni kelime hedefi aşılmaz.
  `likeness`: harf farkı 1-2; aynı kökün ekli hâlleri ve İngiliz/Amerikan yazımı ikiz değildir. `clash` (ortak anlam, eş anlam, anlamda ortak sözcük) iki doğru cevabı
  engeller, KALDIRMAYIN. Kodda sabit çift listesi yoktur.
- Beceri `self` (iki şıkta şans %50: en çok Tanıdık), "Biliyor"+ kelimede `practice`. Yanlış: turda bir `recordMistake` + `Confused.add`; 4 soru sonra tekrar (`practice`).
  Çiftin ikisi de ilk seferde bilinirse `Confused.ease` sayıyı bir azaltır.
- `TwinBridgeScene3D` (`ArenaScene3D`'den türer) yalnızca çizer: `ready/cross/fall`; dururken kare istemez (pil). Arena sahnesinin ortak araçları değişirse bunu da deneyin.
- Test: `tests/oyunlar/ikizler-koprusu.js`.

## Çok anlamlı kelimeler ve şık güvenliği (ZORUNLU)

- Kullanıcı bir kelimenin anlamlarını `turkish` alanına virgül/noktalı virgülle girer ("doğru, kesin; tam").
  Ekranda **her zaman tamamı** gösterilir: `split(',')[0]` gibi ilk anlamı alan ya da karakter sayısıyla
  kesen (`…`) kod EKLEMEYİN. 
- Soru ve şıklarda Türkçe metin `askTr(word)` ile basılır: "(çoğul: diagnoses) teşhis" gibi parantezlerde İngilizce kelimenin kendisi "…"
  olur (cevabı ele vermesin). Açıklama, liste ve kart arkasında her zaman `w.tr` (tamamı).
- `meaningSet(tr)` anlamları yalnızca KARŞILAŞTIRMA için ayrıştırır (virgül, `;`, `/`, parantez içi yok sayılır).
- Şık üretimi yalnızca `pickDistractorWords(pool, word, count, side)` ile yapılır. Çeldirici; aynı İngilizce
  kelime olamaz ve doğru kelimeyle **ortak bir Türkçe anlam** taşıyamaz (aksi halde iki doğru şık olur).
  Havuz yetmezse tüm kelimelerden tamamlar; şık sayısı eksik kalmaz. Sunucudaki `_engine.js buildOptions`
  aynı kuralı uygular. `shuffleArray(other).slice(0,3)` ile rastgele çeldirici SEÇMEYİN.
- Kelime Kulesi turunda aynı, ortak anlamlı veya eş anlamlı iki kelime birlikte seçilmez.
- Boşluk Doldurma'da cümlesi olmayan kelime TR→EN hatırlama sorusudur (tüm anlamlar gösterilir); harf sayısı ipucu cevabı ele
  verdiği için kaldırıldı. Eski anlamsız şablon cümleler ("I always cherish my ___") geri eklenmemeli.

## Zamana Karşı (`time-attack`, 3D kum saati)

- 30/60/90/120 sn seçimi + 3-2-1; sayaç `Date.now()` bazlı (`endTime`), `setInterval` ile saniye düşürülmez.
- Kelimeler `WordProgress.order(uniqueWords(...))`; "Biliyor"+ kelimelerde %50 TR→EN (`recall`), diğerleri EN→TR (`recognition`).
- Seri çarpanı `1 + floor(seri/3)` (en çok x4), her 5'li seride +2 sn. Yanlış: −3 sn, sayaç durur ve `#ta-explain` (tüm anlamlar +
  seçilen yanlış kelimenin anlamı) **"Devam" denene kadar** kalır; kelime 3 soru sonra aynı turda tekrar (`practice`).
  Sıra önemli: önce `pauseClock()`, sonra `addTime(-3000)`; tersi olursa son 3 saniyede açıklama görünmeden tur biter.
- Yanlış kelime turda yalnızca 1 kez `recordMistake` edilir. Rekor `time_attack_best_v1` (süre bazlı); skor/rekor `_save()` ile bir kez,
  yarıda çıkılırsa da yazılır. Bitişte "Kaçırdıklarımı Çalış" → `new ReviewCenterGame(missed)`. 1-4 tuşları şık seçer;
  `e.repeat` yok sayılır (basılı tuş sonraki soruları cevaplamasın). Sekme arka plana geçince süre durur.
- 3D: `HourglassScene3D` (Three.js; yalnızca çizer: `set/flow/burst/flip`; `dispose()` şart) + CSS 3D dört yüzlü blok (`.ta3d-*`).
  Sahne `_frame()` ile turda bir kez kurulur; yeni soru `_roll()` ile sonraki yüze yazılır, uzun anlamda blok büyür (metin kesilmez).
  `data-heat` = çarpan (renk). WebGL yoksa kum saati gizlenir, blok tam genişlik olur; süre çubuğu her zaman vardır.
- `uniqueWords(list)`: aynı İngilizce kelimenin iki kaydı (kütüphane + kendi) turda bir kez sorulsun; oyun havuzlarında kullanın.

## Kelime Bombası · Bomba İmha (3D sahne)

- Mekanik: fitil süresi seçimi, `Date.now()` fitili, 3 can, 4 şık = 4 renkli kablo (`--wire`, `WordBombGame.WIRE_COLORS`).
- Görüntü `BombScene3D` (Three.js, `vendor/three-bundle.min.js`, `NightCourierGame.loadThree()` ile yalnızca oyun açılınca iner).
  Sahne yalnızca çizer: `reset(boss)` / `fuse(oran, sn)` / `hover(i)` / `cut(i)` / `defuse()` / `explode()`; oyun mantığını sahneye
  taşımayın. Three.js/WebGL yoksa SVG bomba (`#bomb-scene svg`) yedektir, SİLMEYİN. Yeni doku/geometri `_keep()` ile kaydedilir;
  `dispose()` WebGL bağlamını kapatır (oyun sonu, yeni tur ve `destroy()`).
- Yanlışta/süre dolunca önce patlama, 0,7 sn sonra `#bomb-explain` (tüm anlamlar + kesilen kablodaki kelimenin anlamı) gelir ve
  **"Devam" beklenir** (Enter/Boşluk; R dinle). Kelime 4 bomba sonra aynı turda geri gelir (en çok 2 kez, `practice`).
- "Biliyor" ve üstü kelimelerin yarısı TR→EN sorulur (`recall`); bu yönde dinle butonu gizlenir (cevabı verir).
- Sekme/uygulama arka plana geçince fitil durur, dönünce kaldığı yerden sürer (`visibilityHandler`, `startFuse(leftMs)`).
- Zorlu kelime (wrongCount>0) **patron bombası**dır: kırmızı dikenli gövde, 2x puan. Her 8 etkisiz bombada seviye
  atlanır (+50×seviye bonus). Puan: `(10 + zamanBonusu + min(5,seri)*5) * (patron ? 2 : 1)`.
- Skor/rekor `_save()` ile tur başına bir kez yazılır; oyun ortasında çıkılırsa da kaydedilir. Zamanlayıcılar `_later()` ile
  kurulur, `destroy()` hepsini temizler (eskiden "Oyun Bitti" ekranı başka oyunun üstüne yazabiliyordu).
- Yanlış kelime turda bir kez `recordMistake` edilir. Aynı İngilizce kelimenin iki kaydı (kütüphane + kendi) olabilir:
  turda "aynı kelime" karşılaştırması `WordProgress.key()` ile yapılır, `id` ile değil (Zamana Karşı ve Gece Kuryesi dahil).
- Telefonda kelime + bomba + 4 kısa şık kaydırmadan görünmeli.

## Gece Kuryesi (`night-courier`, Zamana Karşı'nın 3D modu)

- Zamana Karşı süre ekranında **Klasik / Gece Kuryesi** seçimi var (`time_attack_mode_v1`). Ayrı dashboard kartı YOK
  (kart düzeni korunur); `GAMES['night-courier']` doğrudan açılırsa seçim ekranına yönlendirir.
- Mantık `NightCourierGame`'de: 3 şerit, kapılar mantıksal `z` (ZFAR=120 → 0) ile yaklaşır; kapı geçerken oyuncunun
  şeridi cevaptır. Kurallar Zamana Karşı ile aynı (`Date.now()` sayaç, 5'li seride +2 sn, yanlışta −3 sn, doğru
  cevap "Devam" denene kadar kalır, kelime 3 kapı sonra tekrar, turda kelime başına 1 `recordMistake`). Şıklar `pickDistractorWords`
  (1 doğru + 2 çeldirici), seçenekler TÜM anlamlarıyla hem kapı panelinde hem alttaki şerit kartlarında gösterilir.
- Engeller: baca (↑ zıpla) / çamaşır ipi (↓ eğil), çarpma −2 sn; paralar +2 puan. Kontroller: ←→/A-D, ↑/W/Boşluk, ↓/S,
  1-3 tuşları, kaydırma, canvas'a veya şerit kartına dokunma. Rekor `night_courier_best_v1` (süre bazlı).
- Görüntü `CourierScene3D` (Three.js r188, `vendor/three-bundle.min.js`; three + EffectComposer/RenderPass/
  UnrealBloomPass/OutputPass esbuild ile tek dosya). Yalnızca bu oyun açılınca `import()` ile yüklenir. Sahne sadece
  durumu okur/çizer; oyun mantığını sahneye taşımayın. Olaylar `fx(type, data)` ile gider (gate/correct/wrong/hit/
  dodge/coin). İlk ~2 sn yavaşsa bloom kapanır, çözünürlük düşer. Three.js yüklenemez/WebGL yoksa 2D canvas yedeği çalışır.
- `cleanupRun()` sahneyi `dispose()` eder (WebGL bağlamı, doku/geometri). Yeni doku/geometri `this.track()` ile kaydedilmeli.

## Kelime Kartları (`flashcards`, `.wk-*`)

- **Tam ekran, seviye renginde tek kart** (CSS 3D). `#wk` `position: fixed`; `main` `:has(.wk)` ile üst menünün önüne alınır, sayfa kaymaz, bildirimler üste taşınır.
  Kolaydan Zora'nın öğretme kartı hâlâ eski `.fc3d-*` stillerini kullanır; SİLMEYİN.
- Renkler `.wk [data-level]` (1 koyu yeşil, 2 mavi, 3 kahve, 4 gül, 5 mor): ölçülerek seçildi (beyaz yazı ≥4,8:1, renk körlüğünde ayrışır). Tek renk değiştirmeyin,
  beşini birlikte ölçün. Renk tek işaret değildir: "Seviye N" yazısı KALIR. Manzara, desen, parlak geçiş yok (kullanıcı: göz yorar).
- Yazı: Atkinson Hyperlegible Next (OFL, `vendor/atkinson-*`; "burn/bum", "I/l" karışmaz). Harf arası SIKIŞTIRILMAZ. `sw.js` önceden saklar.
- **Önce "Cevabı gör":** Zorlandım / Geri / Biliyorum, kaydırma ve ← → yalnızca arka yüz açıkken çalışır (`answer()` da denetler). Boşluk/Enter = çevir, S = dinle
  (TR→EN'de cevap görülmeden susar), B = önceki. Basılı tuş (`e.repeat`), Ctrl/Alt/Cmd'li tuş ve `pointercancel` cevap SAYILMAZ. Gizli yüz `inert`.
- Arka yüz: kelime + anlamların TAMAMI + `SentenceBank` cümlesi (yoksa boş) + eş (5) / zıt (3) anlamlılar; Türkçesi olan çipe dokununca anlamı kartın içinde yazar.
  Uzun metin `fit()` ile küçülür, sığmazsa kart içinde kayar; kayan alanlarda `touch-action: pan-y` şart (yoksa parmakla kaydırma çalışmaz).
- **Modlar** (`FlashcardSettings.MODES`): Isınma = seviye 1-2, Tempo = 3, Zor (`zirve`) = 4-5, Rastgele (varsayılan). Deste yalnızca `modeWords()`'ten kurulur (aktif havuz + `levelOf`);
  seçili modda kelime yoksa düğme kapalıdır ve "Rastgele" kullanılır. "Zorlandıklarım" destesi moda bakmaz.
- Ayar ekranı (`FlashcardSettings`, `flashcards_settings_v1`): yön `en-tr` / `tr-en` / `mixed`, deste 10/20/30/50, otomatik seslendirme. Aynı İngilizce kelime destede bir kez.
- "Zorlandım": kart 4 kart sonra tekrar kuyruğa girer (en çok 3 kez); tekrarda "Biliyorum" → `practice` + `learned`. **Geri dönüp aynı kararı vermek ikinci kez
  kaydedilmez** (`saved`). İlk karar Biliyorum'a dönerse bekleyen tekrarlar silinir. Beceri `self` (en çok Tanıdık). Skor = ilk seferde bilinenler.
- `new FlashcardsGame(words, {skipSetup})` belirli kelimelerle açar ("Zorlandıklarım"). Test: `tests/oyunlar/kelime-kartlari.js`.

## E-posta ve "Şifremi unuttum"

- Gönderim `api/_mail.js` (nodemailer, SMTP). Vercel ortam değişkenleri: `SMTP_USER`, `SMTP_PASS` (Gmail uygulama şifresi),
  isteğe bağlı `SMTP_HOST` (vars. smtp.gmail.com), `SMTP_PORT` (465), `MAIL_FROM`, `APP_URL`. Kimlik bilgileri ASLA koda yazılmaz.
  Bağlantılar `APP_URL`'den üretilir; `Host` başlığı kullanılmaz (sıfırlama bağlantısı zehirlenmesi).
- `users`: `email` (yalnızca doğrulanmış), `email_verified`, `pending_email`, `email_prompted`. Tablo `email_tokens`:
  yalnızca SHA-256 özet, tek kullanımlık (`consumeEmailToken` atomik), yeni bağlantı eskisini geçersiz kılar.
- `POST /api/auth/login` action'ları: `account`, `set_email`, `remove_email`, `verify_email`, `request_reset`, `reset_password`.
  `request_reset` her durumda AYNI genel mesajı döner (hesap var/yok sızdırılmaz) ve yalnızca DOĞRULANMIŞ e-postaya gönderir.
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
- **Eş anlamlılar YALNIZCA Kelime Kartları'nda gösterilir** (kullanıcı isteği: diğer oyunlarda sığmaz, kafa karıştırır).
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
- Kelime Kartları cevap yüzünde eş (en çok 5) ve zıt (en çok 3) anlamlılar yalnızca İngilizce çip olarak görünür; havuzda
  Türkçesi olan çipe dokununca anlamların tamamı kartın içinde gösterilir (kart dönmez).

## Eş Anlamlılarla Çalış modu (`SynonymMode`, `synonym_mode_v1`)

- "Hangi kelimelerle?" panelinde "Eş anlamlısını sor" anahtarı (`#synonym-mode-toggle`, sayaç `#synonym-count-badge`).
- **Kapalıyken** eş/zıt anlamlılar YALNIZCA Kelime Kartları'nda görünür; veritabanında saklanır, başka hiçbir yerde gösterilmez.
- **Açıkken** Oyunlar bölümünde yalnızca `SYN_GAMES` listesindeki oyunlar görünür (`applySynonymModeToDashboard`, `.syn-hidden`
  sınıfı; kategori sekmelerinin `hidden` sınıfından bağımsız) + bilgi şeridi `#synonym-mode-banner` ("Kapat" butonu).
  Uygun oyunu olmayan kategori sekmeleri (Kolaydan Zora) de gizlenir. Filtreli havuzda eş anlamlısı olan kelime
  yoksa `launchGame` uyarı gösterir ve oyun normal sorularla açılır (sessizce değişmez).
  Şu an: flashcards, multiple-choice, review-center, fill-blanks, time-attack (yalnızca klasik; Gece Kuryesi seçeneği gizlenir), word-bomb, matching, word-arena, word-wheel.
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
- Zayıf bağlantı: bellekte liste yokken `SLOW_MS` (4 sn, başlangıçtaki `ListSync.flush` dahil) içinde liste gelmezse kopyadan açılır
  (`degraded='yavas'`), istek iptal edilmez; geç yanıt oyun açık değilse uygulanır, açıksa `deferred`. Kopya yoksa "yükleniyor" sürer.
  Geç yanıt eski olabilir: bekleyen kuyruklar + istekten sonra onaylanan yıldız/zorlu (`ListSync.recent`) üstüne uygulanır.
- `degraded` iken görünür sayfada `RETRY_MS` (30 sn) aralıkla `reconnect()` (`_watch`, `renderWordState` kurar/kaldırır).
- SW sorgulu sayfa açılışlarını (`?reset=`, `?verify_email=`) SAKLAMAZ (tek kullanımlık anahtar).
- `online` / öne gelme → `reconnect()`. Oyun açıkken liste değiştirilmez (`deferred`, `closeGame` sonrası çekilir).
- İnternetsiz çalışmayanlar: Kolaydan Zora dersleri (`/api/lessons`), kelime ekleme, giriş. Cümle bankası ve Three.js yalnızca daha önce açıldıysa.
- Test: `tests/oyunlar/internetsiz.js`.
