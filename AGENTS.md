# AGENTS.md — englishwords

Türkçe-İngilizce kelime öğrenme PWA'sı. Vanilla JS (tek `app.js`) + hazır üretilmiş Tailwind frontend,
Vercel serverless fonksiyonları (`api/*.js`) + Neon PostgreSQL backend.

## Mimari haritası

- `index.html` — tüm görünümler ve pencereler (`#dashboard-view` beş bölüm + `#app-nav`, `#game-play-view`, `#game-stage`, `#yds-sheet`). Asset cache-busting: `style.css?v=`, `app.js?v=`, `yds/…?v=`.
- `app.js` — tek dosya. Bölümler:
  - `WordStore` — kelimeler, `studyList` (yıldızlı), `scope` (oyunun belirli kelimelerle açılması), `getWords()` / `getAllWords()` / `recordMistake()` / `recordSuccess()`.
  - `AuthStore` — oturum (`wordplay_user_session_v1`), `recordStatToBackend()`.
  - `HomeScreen` — bölümler ve menü; Ana Menü ile Atölye'nin içini `yds/yds.js` çizer (aşağıya bakın). `Dictionary` — Sözlük bölümü (aşağıya bakın).
  - `GAMES{}` — modül kayıt tablosu. `launchGame(id)` / `closeGame()` yönlendirici.
  - `ReviewCenterGame` (`review-center`, "Günlük Tekrar") — hafıza motorunun tekrar oturumu.
  - `TimeAttackGame` (`time-attack`, İnfilak) — aşağıya bakın.
  - `WordProgress` — hafıza motoru (aşağıya bakın).
- `api/lessons/index.js` — (ekranı kaldırıldı; `set_level` ve eski kayıtlar için durur) GET `?overview=1` (seviye haritası) / `?level=N` (10 kelime); POST `complete` / `reset`.
- `api/_levels.js` + `api/_levels.json` — kelime zorluk seviyesinin TEK KAYNAĞI (aşağıda "Zorluk seviyeleri").
- `api/lessons/_engine.js` — SAF motor: `buildFiveLevels`, `nearestLevel`, tekrarsız seçim. **Hardcoded kelime dizisi
  içermez**; soru/şık/cümle üretmez (istemcinin işi), dış servis çağırmaz.
- `api/_yds.js` — **YDS sınıflandırma & zenginleştirme motoru** (saf, DB'siz):
  `yds_level` (1..5), `part_of_speech`, `synonyms`, YDS bağlamlı doğal `example_en/tr`.
  `classifyWord(word, allWords)` tek giriş noktasıdır.
- `api/_db.js` — `getPool`, `ensureTables`, `parseBody`, `backfillYdsLevels`, `ydsDistribution`.
- `api/_auth.js` — scrypt şifre, oturum anahtarı (`user_sessions`), `requireUser`, kaba kuvvet koruması (`auth_attempts`).
  `ensureTables` tabloları kilitle (`pg_advisory_xact_lock`) ve yalnızca betik değiştiyse kurar (`schema_mark`): aynı anda uyanan sunucular birbirini kilitleyip 500 veriyordu. Kilidi kaldırmayın. Elle silinen tablo ya da sütun kendiliğinden geri gelmez: önce `DELETE FROM schema_mark`. Test: `soguk-baslangic`.
- `scripts/backfill-yds.js` — kalıcı migrasyon: `DATABASE_URL=... node scripts/backfill-yds.js`
  (`--user`, `--force`, `--dry-run`). Hiçbir satırı SİLMEZ; yalnızca YDS alanlarını doldurur.

## Kritik kurallar

- **Her isteği onaylama (kullanıcı kuralı):** istek mantıklı değilse yapmadan önce söyle, nedenini kısaca yaz ve daha iyisini öner; sonra birlikte karar verilir.
  İstek mantıklı olsa bile **daha iyi bir yolu varsa başlamadan önce söyle** (kullanıcı o an aklına geleni söylemiş olabilir). Belirgin bir fark yoksa uzatmadan yap.
  **Değerlendirme övgü değildir (kullanıcı isteği):** "mantıklı", "haklısınız" diye başlamayın. İsteği uygulamaya göre tartın: öğrenmeye katkısı ne, kimin işine yarar, hangi eski kararı ya da ekranı bozar, daha basiti var mı? Sonra tek karar yazın: yapalım / şu değişiklikle yapalım / yapmayalım, ve nedeni.
  Söylenecek bir itiraz yoksa değerlendirme yazmadan yapın; itiraz uydurmayın. Kullanıcı sormasa da dışarıdan bakan biri gibi gördüğünüz büyük sorunu söyleyin.
- **Kütüphanedeki kelimeler ASLA silinmez (kullanıcı kuralı):** hiçbir özellik, düzeltme, temizlik ya da ajan önerisi kütüphaneden kelime silemez. Silme yalnızca yöneticinin panelde kendi eliyle başlattığı işlemdir; böyle bir işlem önerilmez de. Fotoğraf listesini silmek ya da listeden kelime çıkarmak kütüphaneye dokunmaz (`fotograftan` testi sayar).
- **Yalnızca ücretsiz (kullanıcı kuralı):** ücretli servis, abonelik, kredi ya da sonradan ücret çıkaran araç/model önerilmez, eklenmez.
- **Ticari kullanıma uygun olmalı:** uygulama Android'de para kazanmak için yayımlanacak. Dışarıdan kod, veri, görsel ya da ses eklenmeden önce lisansı
  okunur; lisansı olmayan, "ticari olmaz" (NC) diyen ya da kaynağı belirsiz olan kullanılmaz. Önce rapor, sonra kullanıcı onayı, en son ekleme.
- **Tasarımlar 2D (kullanıcı kararı):** yeni 3D sahne ya da 3D efekt EKLENMEZ. Uygulamada 3D sahne ve Three.js KALMADI; geri eklemeyin.
  Yeni ekranda `.claude/skills/` içindeki `frontend-design` (özgün görünüm), `motion-design` (hareket) ve `accessibility` (okunaklılık) becerilerine uyun; çelişkide bu dosyanın kuralları geçerlidir.
- **"İncele / araştır / eksiği var mı" (kullanıcı isteği):** yalnızca kod okunmaz, uygulama açılıp GÖRÜLEREK incelenir: `node tests/araclar/gez-sunucusu.js`, sonra `ui-ux-audit` (ölçme), `adversarial-ux-test` (kullanıcı gibi gezme),
  `improve-retention` (ilk gün, geri dönüş), `game-changing-features` (15-20 fikir, en iyi 5'i ayrıntılı). Ajan modu kapalıyken bunları ana ajan yapar. Skill seçimlerinin nedeni: `.claude/planlar/skill-kararlari.md`.
- **Menü (kullanıcı onayı; beş bölüm: Ana Menü, Atölye, Sözlük, İstatistik, Ben):** Android kuralına uyulur: telefonda altta 3-5 eşit önemde bölüm, geniş ekranda solda dikey. Yeni ekran uygulamanın geri kalanıyla uyumlu olmalı; taslak ana ekranla birlikte gösterilir.
- Kelime havuzu **her zaman** dinamik: `WordStore.getWords()` (kapsam açıksa onun kelimeleri). Sabit kelime dizisi / sabit indeks aralığı eklemeyin.
- "Zorlu Kelimeler" istatistiği **tek kaynak**: yanlış cevap anında `WordStore.recordMistake(id, game)`
  → `/api/words/wrong` + `AuthStore.recordStatToBackend()` → `/api/statistics/update`.
  Listeye yalnızca `/api/words/wrong` yazar; `update` yalnızca sayar (geç ulaşınca çıkarılan kelimeyi geri getiriyordu).
  Oyun sonunda tekrar kaydetmeyin (mükerrer sayım olur). Listeyi yazan üç uç `withUserLock` içindedir (aynı anda gelen istekler kelime düşürüyordu); yeni yazan uç da öyle olmalı.
- **İlk tanışma hata sayılmaz:** hiç görülmemiş kelimede yanlış, ilerlemeye yazılır (10 dk sonra yine sorulur) ama Zorlu listesine, istatistiğe ve `Confused`'a yazılmaz
  (`recordMistake` → `firstMiss`); ikinci karşılaşmada yazılır. Önce öğretip sonra soran oyun `{ taught: true }` gönderir (İkizler). Test: `tests/oyunlar/ilk-tanisma.js`.
- Kaldırılan oyunlar geri EKLENMEZ: **Kolaydan Zora** (`step-by-step-lessons`; yerini Atölye aldı), Oyunlar bölümü, Ekstra Oyunlar Odası, Düşen Kelimeler ve kullanıcının oyun sayısını azaltma kararıyla **Gece Kuryesi, Kelime Arenası, Kelime Bombası, Kelime Çarkı** (`word-wheel`)
  (bomba, kullanıcının isteğiyle İnfilak'ta elden ele olarak yaşar; ayrı oyun olarak dönmez). Eski kayıtlar (`word_arena_best_v1`, `night_courier_best_v1`, sunucudaki skorlar, kelime ilerlemesi) SİLİNMEZ.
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
- **Ajan düzeni (kullanıcı kararı):** `ogrenci` ve `denetci` arka planda **sürekli** döner, her turda **tek soruyla**. Ana ajan her 3 turda bir işlerine bakar, görevlerini ajanlarla konuşup düzeltir ("arada dursunlar" önerisini kullanıcı reddetti: vakti yok, arka planda gelişsin istiyor): sonuç vermeyen işi çıkarır, uygulamaya yarayan işi uygun ajana yaptırır, kullanıcıya tek kısa rapor verir. Başvuru şimdi yapılmaz ama her iş ileride Play Store'a çıkacağı düşünülerek yapılır ve raporlanır (kullanıcı isteği). Büyük karardan önce ve **önemli her düzeltmeden sonra, canlıya geçmeden** `karsi-cikan`. Kanıtsız bulgu yazılmaz, rapor en çok 2 sayfa ve 5 bulgudur.
  Hiçbiri kod YAZMAZ; ana ajan karar verir; sıradaki tur cevap beklemeden başlar. Sormadan yalnızca kesin hatalar düzeltilir; görünüm, oyun düzeni ve öğrenme kuralları sorulur. Kurallar: `.claude/planlar/iki-ajan-dongusu.md`. Reddedilen, bekleyen ve düzelen konular: `.claude/planlar/ajan-hafizasi.md` (her karardan sonra ana ajan günceller).
  Eski "hata arayan" ve "taslak hazırlayan" ajanların yerine geçti. **Oyunların bugünkü yapısı ve görünümü onaysız değişmez.**
- **Doğruluk denetçisi (üçüncü ajan, kullanıcı isteği):** kelimelerin anlamını, cümlelerini, şıklarını ve Paragraf/Deneme metinlerini 5 günlük paketler hâlinde (500 kelime + metinleri) denetler: önce soruyu cevabı görmeden çözer, sonra karşılaştırır; şüpheliyi internette sözlükten doğrular. Aramaya yalnızca tek kelime ya da genel bilgi yazılır, liste topluca dışarı gönderilmez.
  Kelime ve anlam değişikliği yalnızca liste hâlinde kullanıcıya sunulur, onaysız UYGULANMAZ. Rapor repoya konmaz.
- **Ek ajanlar (kullanıcı isteği; tasarım ajanı istemedi):** `sinav-uzmani` (YDS yapısı ve eksikler), `arastirmaci` (kaynaklı cevap), `dogruluk-denetcisi`, `karsi-cikan` (kararlar kullanıcıya sunulmadan önce itiraz arar). Hepsi yalnızca rapor yazar, ana ajana sunar. Bunlar sürekli dönmez: işi olan çağrılır.
- Mod, birleştirme kuralını değiştirmez: ana dala yalnızca kullanıcı "Ana dala birleştir" deyince geçilir.

## Telefonun geri tuşu (`BackButton`)

- Oyun açıkken geri tuşu `closeGame()` çağırır (uygulamadan çıkmaz). `launchGame` geçmişe tek kayıt koyar, `closeGame` geri alır; oyunlar bununla ilgilenmez,
  `history`'ye doğrudan DOKUNMAYIN. `history.back()` gecikmeli çalışır: `own` bayrağı "kapat + hemen yeni oyun aç" durumunda yeni oyunun kapanmasını önler.
- `own` en çok 3 sn bekler: tarayıcı bizim geri adımımızı bazen hiç yapmaz, süresiz beklenince kullanıcının ilk geri basışı boşa gidiyordu.
- Yarıda çıkışı sorması gereken oyun `onBack()` yazar: `true` = geri tuşunu kendim karşıladım (oyun açık kalır, `BackButton` geçmiş kaydını yeniler), `false` = çıkılsın. Şu an yalnızca Deneme'dedir.
- Test: `tests/oyunlar/geri-tusu.js`.

## Yan tutulan telefon

- Uygulama dik telefon içindir (`manifest` dik kilitler) ama tarayıcıda yan çevrilebilir. En çok 480 px boyda soru solda, şıklar sağdadır (Hatırlama'da biletler iki sütun); alt alta kalınca soru hiç görünmüyordu. Dik görünüm değişmez.
- Bilgisayarda oyun ortada dar sütundur: tekerlek yan boşlukta, ok / PageDown tuşları odak boştayken de listeyi kaydırır (`StageScroll`, tek yerde).
- Döndürülünce yazı yeniden sığdırılır (`MqScreen`'in üstündeki `resize` dinleyicisi; kendi `resizeHandler`'ı olan oyun hariç). Yeni soru ekranı eklenince `yatay-ekran` testine girer.

## Oyun sonu düğmeleri ve sayaç

- Bütün oyun sonları `endFoot({missed, study, home, again, label, tour})` ile basılır: kaçan varsa sarı "Kaçırdıklarımı çalış", altında "Bitir", altında bağlantı olarak yeni tur; kaçan yoksa sarı olan "Bitir"dir. YDS turu sürüyorsa sarı "Sıradaki tur"dur (`tour`).
  Seviyemi Bul'un sonu kendi düzenindedir. Çıkış düğmesi "Bitir" yazar; hiç başlanamayan (kelime yetmeyen, yüklenemeyen) ekranda "Geri dön". "Ana ekrana dön" YAZILMAZ: oyun açıldığı bölüme döner.
- Sayaç (`MqScreen._count`): toplam tur boyunca değişmez, tekrar soruları toplamı büyütmez. Araya giren tekrarda "Tekrar", sondakilerde "Tekrar 1/3" yazar (Atölye parçasında yalnızca "Tekrar": kaçan yeniden kaçabilir, toplam büyürdü); çubuk yalnızca asıl soruları sayar ve geri gitmez.

## Bozmadan ilerleme (kullanıcı isteği)

- Kodlamadan önce değişikliğin etkilediği bütün ekranlar aranıp yazılır; önce mevcut hatalar, sonra yenilik, ikisi aynı sürümde karışmaz.
- **Yayından önce** canlıdaki sürümle yeni sürüm yan yana oynatılır: `node tests/araclar/karsilastir.js http://localhost:ESKI http://localhost:YENI 360x640` (iki `gez-sunucusu`; eskisi `git worktree` ile canlıdaki commit'ten). Açıklanamayan fark, yeni kayma ya da taşma varsa yayımlanmaz.

## Çift dokunuş koruması (`TapGuard`, `TAP_GUARD_MS` 400)

- Dokunulan bölüm değişince 400 ms içindeki parmak/fare `click`'i sayılmaz (klavye, ekran okuyucu, kaydırma etkilenmez). Kartlar ve `MqScreen.frame` kendisi kurar; frame dışında altına yeni düğme getiren yer `TapGuard.arm(el)` çağırır, yeri değişmeyen çıkış düğmesi `data-tap-free`, art arda basılan kart okları `data-tap-fast` (250 ms) taşır: 400 ms hızlı geçişte her ikinci basışı yutuyordu.
- Test: `tests/oyunlar/cift-dokunus.js`. Testlerde `element.click()` beklemez; gerçek `click()`/`tap` yeni ekranda 400 ms bekler.

## Ekran okuyucu (`focusText`)

- Ekran değişince odak boşa düşmez, yeni yazıya taşınır: oyunda başlık, kartta kelime, çevrilince anlamlar, oyundan dönünce bölümün başlığı, kilit penceresinde başlık (oyun anlatımında "Başla": Enter açsın). Düğmeye verilmez (Boşluk / Enter kısayolu bozulur); çerçeve çizilmez (`[data-odak]`).
- ✓ / ✗ cevaptan SONRA düğmeye gizli yazı olarak da eklenir (`_markName`; `aria-label` değil, İngilizce şık Türkçe sesle okunurdu), önce hiçbir iz olmaz. Test: `coktan-secmeli` sonu.

## Pencereler ve bildirimler

- Pencereler `<dialog class="hs-sheet">`'tir ve `Sheet.open(d)` ile açılır (Atölye penceresi `#yds-sheet`, kelime kartı, Hesabım, şifre ve e-posta pencereleri). Açıkken geçmişte tek kayıt durur:
  geri tuşu yalnızca pencereyi kapatır. `modal-backdrop` yalnızca yönetim panelindedir.
- `showToast`: aynı anda TEK bildirim, hep üstte (oyunda üst çubuğun altında), dokunmayı geçirir; süre yazıya göre 2,5-6 sn. Üçüncü değer (`undo`) "Geri al" düğmesi koyar (6 sn, yalnızca o düğme dokunulur): yalnızca Zorlu listesinden çıkarmada kullanılır (`WordStore.relistHardWord`); cevaplarda KULLANMAYIN. Test: `tests/oyunlar/metin-bildirim.js`.

## Test / doğrulama

- Sözdizimi: `node --check app.js` (ve `api/**/*.js`).
- **Testler `tests/` içindedir**, kurulum: `cd tests && npm ci`. Hepsi: `bash tests/calistir.sh`; seçerek: `bash tests/calistir.sh kelime-agaci kayip-korumasi`.
  Yerel PostgreSQL ister (`PGHOST`/`PGPORT`, varsayılan `/tmp`, 5433); her test kendi geçici veritabanını açar. **Canlı veritabanına bağlanmaz**, e-posta göndermez.
  `PARALEL` (varsayılan 3) aynı anda çalışan test sayısıdır. Ekran görüntüleri `tests/.cikti/` içine düşer (repoya girmez).
- **Ekranları görmek için:** `node tests/araclar/gez-sunucusu.js` → `http://localhost:12300/?ekran=bugun` (`yds`, `kelimeler`, `istatistik`, `ben`, `giris`, `oyun:<GAMES kimliği>`). Hesaba kendisi girer, kapanınca geçici veritabanını siler.
- Kelime verisi `tests/ornek-sozluk.js`'te uydurulur (Türkçesi anlamsız heceler). Gerçek sözlük, kelime listesi ya da kullanıcı bilgisi teste KONMAZ (repo açık).
- **Tailwind ve simgeler dışarıdan inmez:** `vendor/tailwind.css` ve `vendor/ikonlar.js` (yalnızca kullanılan Lucide simgeleri) `cd tests && node araclar/stil-uret.js` ile üretilir.
  `index.html`/`app.js`'e yeni Tailwind sınıfı ya da `data-lucide` simgesi eklenince ÇALIŞTIRIN (`stil-dosyasi` testi denetler) ve `?v=` artırın. Sınıf adını parçadan kurmayın (`text-${renk}-300` üretilmez).
  `tailwind.css` sayfada `style.css`'ten sonra durur; sırayı değiştirmeyin. `vendor/…?v=` dosyaları SW'de depodan verilir: içerik değişince `?v=` artmazsa eskisi görünür.
- Bir oyunu/ucu değiştirince onun testini, kayıt sistemine dokununca `kayip-korumasi` ve `hafiza-motoru`'nu da çalıştırın; yeni davranışa test ekleyin.
- `tests/` ve `.claude/` siteye yüklenmez (`.vercelignore`).

## Öğrenci denemesi (`.claude/agents/ogrenci.md`)

- Görevde yazan düzeyde bir öğrenci gibi (yazmıyorsa İngilizcesi zayıf, küçük telefonlu) uygulamayı kullanan, kodu okumayan Sonnet ajanı; rapor verir, kod yazmaz. Kararı ana ajan verir. Yalnızca yerelde: `OGRENCI=1 node tests/araclar/gez-sunucusu.js`
  (istenirse `KELIME_LISTESI=dosya`) + `node tests/araclar/ogrenci.js` (telefon; `dokun`, `yaz`, `bak`, `boy`, `gun` komutları). Canlı sitede ASLA. Büyük ekran/öğrenme değişikliğinden sonra yeniden çalıştırılır.

## Ses (`AudioService.speak`)

- **Ses efekti YOKTUR, geri EKLENMEZ** (kullanıcı kararı): düğme, kart, doğru/yanlış, bitiş hiçbir yerde ses çıkarmaz; anahtarı da yoktur. Geri bildirim kısa hareket, işaret ve yazıyla verilir.
- **Hiçbir okunuş kendiliğinden çalmaz** (kullanıcı isteği): kelimeye dokunmak, kart açmak, soru gelmesi ses çıkarmaz; yalnızca hoparlör düğmesi (ya da klavyede R/S) okur. Tek istisna, kullanıcının Kelime Kartları ayarında kendisinin açtığı seslendirmedir (`say`, kapalı gelir). Quiz'in dinleme sorusu da dokununca okunur.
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
  yalnızca bozuk kayıtları ayıklar.
- Geri eklemeyin. **Kelime türü (fiil/isim/sıfat…) hiçbir ekranda GÖSTERİLMEZ** — veritabanındaki tür bilgisi önceki
  bir yapay zekâ ile üretildi ve güvenilir değil (kullanıcı isteği). `resolveWordPos()` yalnızca çeldirici seçiminde
  iç sıralama için kullanılır (doğruluğu etkilemez); `posLabelTr()` ile etiket basan kod EKLEMEYİN.

## Çoktan Seçmeli (`multiple-choice`, `.mq-*`, 2D)

- **Mektup ve uzun pullar** (kullanıcı seçti; sade kutuları "çok çirkin" bulmuştu; `.mc-*`): kelime zarfın üstünde, dört şık dört uzun pul, zarfta BOŞ pul yeri. Bu oyunda "Seviye N" yazılmaz: pul renkleri seviye renklerine benzer, ipucu sanılır (kullanıcı fark etti; renkler kalır). Soru satırı "Hangi pulla yola çıksın?".
  Pul renkleri ve resimleri sıraya bağlı süstür, kelimeyle ilgisi yoktur, cevabı ele vermez. Doğruda pul hemen zarfa yapışır ve ✓ damgası alır (`_stick`; bekletici hareket YOK, 1 sn sonra kendiliğinden ilerler); zarf ve pullar yerinden oynamaz.
  Yazısı zarftaki yere sığmayan pul resimli yapışır, anlam listede kalır. Yanlış = üstü çizilir + ✗, sonra zarfta doğru pul (anlamların tamamı), cümle ve "Seçtiğiniz pul". Tur sonu "Pul albümünüz": kaçanlar kesik çizgili boş yer. Kırmızı/yeşil doğru-yanlış rengi, 3D, ses yok.
  Şıklar `.mq-opt`; `.game-option-btn` KULLANMAYIN (eski kırmızı/yeşil stilleri bulaşır).
- Önce ayar ekranı (`renderSetup` → `start()`): mod (`FlashcardSettings.MODES`, `levelOf`), yön, 10/15/25/60 soru; `QuizSettings` (`mc_quiz_settings_v1`). Klavye ayarı yalnızca
  fareli cihazda görünür. Modda kelime yoksa düğmesi kapalıdır, "Rastgele" kullanılır.
- `seenSessionWordIds` ile görülmüş kelimeler atlanır ("Yeni test" = 0 kesişim); havuz bitince döngü baştan başlar, test tamamlanır.
- Soru YALNIZCA `_ensureQuestion()` ile üretilir; yıldız şıkları karıştırmaz. Çeldiriciler `pickDistractorWords()`.
- Doğruda kendiliğinden ilerler; yanlışta 0,65 sn sonra `_explain()`: anlamların tamamı (zarftaki pulda), `SentenceBank` cümlesi, seçilen şıkkın anlamı; **"Devam" beklenir**.
- **Tekrar turu alıştırmadır:** doğrular `practice`, yanlışlar yeniden `recordMistake` / `Confused.add` EDİLMEZ (eskiden iki tekrar kelimeyi Zorlu listesinden çıkarıyordu).
- Klavye 1-4 / A-D, R, Enter; Ctrl/Cmd/Alt'lı ve basılı tutulan (`e.repeat`) tuş cevap SAYILMAZ. TR→EN'de cevaptan önce ses verilmez.
- `fit()` yazıyı sığana kadar küçültür (kesilmez; sözcük harften bölünmez, `overflow-wrap: anywhere` eklemeyin: taşma ölçülemez, 360 px'te "concernin / g" çıkıyordu). Boşluklu cümle `gapHtml` ile basılır: nokta tek başına alt satıra düşmez. Ölçüm `mq-enter` giriş hareketi EKLENMEDEN yapılır; yoksa taşmış sanıp her kelimeyi küçültür.
- Puan: `10 * (1 + min(4, floor(seri/3)))`, sonuç ekranında gösterilir. Test: `tests/oyunlar/coktan-secmeli.js`.

## Boşluk Doldurma (`fill-blanks`, `.mq.fb`, 2D) ve cümle bankası

- **Seçim ekranı yoktur, doğrudan açılır** (kullanıcı onayı: Mini Deneme, Atölye'deki Deneme'nin küçüğüydü, kaldırıldı; geri EKLENMEZ).
- **Defter sayfası ve yapışkan notlar** (kullanıcı seçti; `.fb-page`, `.fb-note`, `.fb-card`): cümle çizgili defterde (Literata), boşluk yazının içinde, dört şık dört renkli not (2x2). Not rengi sıraya bağlı süstür, seviye ya da ipucu DEĞİLDİR; DOM'da cevaptan önce doğru şık işareti YOKTUR.
  Doğru not boşluğa **beklemeden** yapışır (uçma hareketi eklemeyin: kullanıcı bekletici ve yorucu hareket istemiyor). Cümle yerinden oynamaz: boşluk dört şıkkın en uzunu kadardır (`_gapWidth`, `--bos`), doğru not aynı yere oturur; altında aynı boyda Türkçesi (karşılığı `TrMark` ile boyalı) ve aynı renkte büyük notta kelime + anlamların tamamı (`_answerPage`; doğru ve yanlış aynı sayfadır, yanlışta "Seçtiğiniz" satırı eklenir). Tur sonunda bilinenler renkli not, kaçanlar kesik çizgili boş yer.
  Sığdırma `fit()`: not boyu → defter yazısı (`--s`; çizgi aralığı `--r` onunla daralır) → alt metin. Kelime bölünmez. Düzene dokununca gerçek listenin tamamıyla ölçün.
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

## Denemenin temeli (`MiniExamGame`)

- **Kendi ekranı yoktur, hiçbir yerden açılmaz;** Atölye'deki `YdsExamGame` bundan türer: seçim, süre, onay, çıkışta sorma ve tek kez yazma buradadır. `mini-deneme` testi bu davranışları doğrudan açarak sınar. `.mq.me`: üstte çıkış, kalan süre, "Bitir"; altında yatay kayan soru haritası; son soruda "Sonraki"nin yerini "Denemeyi bitir" alır. Onay ekran içi paneldir (arkası `inert`).
  Çerçeve deneme boyunca bir kez kurulur (hızlı gezinmeyi çift dokunuş koruması engellemesin). Çıkış oku ve telefonun geri tuşu cevap verildiyse aynı panelle sorar (`leave`, `onBack`; panel açıkken geri = Vazgeç); art arda iki denemede yeterli kelime varsa aynı kelime gelmez (`last`). Sonuçta önce yanlış ve boşlar. En çok 20 soru, yalnızca cümlesi olan kelimeler (aktif havuz + `WordProgress.order`, `context`); süreli (soru başına
  1 dk) ya da süresiz. 5'ten az cümleli kelime ya da cümle dosyası yoksa düğme pasif, nedeni yazılı.
- 4 şık = cevap + elle yazılmış 3 çeldirici; 5. şık eklemeyin, `pickDistractorWords` KULLANMAYIN (iki doğru şık). Cümle ve şık sırası soru başına bir kez.
- **Sınav:** bitene kadar doğru/yanlış, aşama, ipucu, çeviri, dinle, skor gösterilmez; DOM'da `data-correct` benzeri işaret OLMAZ.
  Seçim değiştirilebilir (aynı şık boşaltır), kendiliğinden ilerlemez. Soru haritası, "Sonra bak", ekran içi bitirme onayı. 1-4 / A-D, ←/→, M.
- Süre `Date.now()` + `endTime`; **sekme arkadayken de akar**, dolunca kendiliğinden biter.
- Süresi geçtikten sonra biten (arkada açık kalmış) denemenin cevapları sürenin bittiği anla yazılır (`at`): öteki cihazdaki sonraki çalışmayı geri almaz.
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
  `recordMistake` edilir; +3 sn ceza.
  **Yanlışta ekran AÇILMAZ, "Devam" beklenmez** (kullanıcı isteği): iki kart 0,9 sn ✗ gösterir, sıradaki dokunuş işareti hemen kaldırır. Anlamlar yalnızca bitişte, en çok karıştırılandan başlayarak listelenir (`missed` = `{pair, n}`).
- Bu turda karıştırılan kelimeler ve mecburen doğru olan son çift `practice` ile kaydedilir. Listeyle açılan Ağaç'ta (`scope.whole`) son ağacı dolduran, az önce sorulmuş kelime de öyledir (`dolgu`): yoksa Zorlu'dan aynı oturumda çıkıyordu.
- `_clash`: aynı kelime, ortak anlam ya da birbirinin eş anlamlısı olan iki kelime aynı turda olmaz (iki doğru cevap doğar).
- Eş anlamlı modunda (`SYN_GAMES`) kelime ≈ eş anlamlısı eşleştirilir; havuzda en az 6 uygun kelime yoksa normal açılır.
- Yazı sığana kadar küçülür (`_fitCard`; İngilizce en az 12, Türkçe en az 13 px), kesilmez, sözcük bölünmez. Telefonda sol sütun turun en uzun sözcüğüne göre açılır (`_columns`);
  çok uzun anlam yalnızca kendi satırını büyütür, gerekirse tahta kayar. Ölçüm `in` giriş hareketi eklenmeden yapılır.
- Bitişte `.mt-end`: tamamlanan resim, süre, karıştırılanların listesi. Skor `_save()` ile bir kez; listeyle açılan Ağaç (`scope.whole`) bitince "Bütün kelimeler soruldu" yazar.
- Kelimeye dokununca SES ÇIKMAZ; üstteki düğme (`#mt-sound`) son dokunulan İngilizce kelimeyi okur. Klavye: 1-5 / QWERT / Enter (harfler yalnızca fareli cihazda görünür). Sekme gizlenince süre durur.
- Test: `tests/oyunlar/kelime-agaci.js`.

## Ana Menü ve Atölye (`yds/yds.js`, çizimler `yds/cizim.js`, `.yol-*`, `.yds-*`, `.raf`)

- Beş bölüm: **Ana Menü / Atölye / Sözlük / İstatistik / Ben** (`data-page`: `bugun`, `yds`, `kelimeler`, `istatistik`, `ben`; altıncı bölüm EKLENMEZ, iç kimlikler değişmez). Eski Oyunlar bölümü, Kolaydan Zora, havuz filtreleri ve "Hangi kelimelerle?" paneli kaldırıldı.
- **Toplam kelime sayısı kullanıcıya YAZILMAZ (kullanıcı kararı: 11.000 göz korkutur):** listenin toplamı, kalan ya da hiç bakılmamış kelime sayısı hiçbir ekranda yazmaz. Yerine günün payı ("30 / 50"), gün sayısı ve öğrenilen kelime yazılır. Plan sınava yetişmiyorsa bu, sayı vermeden söylenir. Yönetim paneli dışındadır.
- **Çalışma düzeni** (`s:duzen`; Ben → Çalışma düzenim): `gun` = sınava göre gün gün, `durak` = tarihsiz, durak durak. Kelimeler, öğrenilenler ve bulunulan yer düzen değişince KAYBOLMAZ. İkisi aynı koddur; adlar `MODES`'tadır.
- **Bölümler** `s:bolum` = `[[ilk kelimenin yeri, boy], …]` (30-100). `id(no)` kilit ve sonuç kayıtlarının adıdır: yüzlük gün eski numarasıyla, ötekiler `başlangıç-bitiş` ile. Boy ya da düzey değişince yalnızca başlanmamış bölümler yeniden bölünür (`resize`, `split`): ileride çalışılmış bölüm `[yer, boy, atlanan düzey]` satırıyla kendi yerinde ve içeriğiyle kalır.
  Düzey düşünce geri gelen kelime çalışıldığı bölüme yazılır (`settle`, `s:geri:<kelime>`); yoksa yenileyince listedeki eski yerine, bitmiş günün içine dönüyordu. Bu dört kaydı değiştirince `calisma-duzeni` testini çalıştırın.
- **Plan** (`calc`, `choose`, `replan`): kalan çıkmış sınav kelimeleri / sınavdan 7 gün öncesine kadarki çalışma günleri, 5'in katına yukarı, 30-100 arası. Önceden çalışılmış kelime de bitmemiş günlerde yer tutar. Planı süren kişi aynı sınava dokunur ya da dokunmadan Kaydet derse hiçbir şey yazılmaz; önerilen sayıya dokunan otomatik kalır (plan sayfasından "kendim seçeyim" ile gelen de), elle seçen "Sayıyı uygulama ayarlasın" ile döner. Önerileni kullananda günde bir kez kalan güne göre yeniden hesaplanır, sayı değişirse o gün Ana Menü'de nedeniyle birlikte bir satırla söylenir ("sınava kalan güne göre"; hatırlama sırada iken yazmaz) (`s:yenisayi`; kalan ya da toplam yazılmaz); kendi sayısını seçende (`auto:false`) dokunulmaz. Hesaptaki kayıtlar o gün bu cihaza alınmadan `replan` yazmaz (`Store.fresh`): açılan ikinci cihaz ötekinde seçilen planı ezerdi.
  Sınav `yds/takvim.json`'dan ya da elle tarih. O dosyadaki `rol` ve `not` hesap sahibinin kişisel notudur, EKRANDA GÖSTERİLMEZ. Son 7 gün yalnızca tekrar (`finalWeek`); "Öğrendiklerimi hatırla" turu az önce sorulanları ve son 3 günde bilinenleri sona bırakır (`lastWeek`). O hafta "yetişmez", "Yeni sayı … başlar" ve açılamayacak kelimeler için "Kalan N" yazılmaz. Biten günde düğme sıradaki güne değil "Öğrendiklerimi hatırla"ya götürür. **Haftaya 30'dan az kelimeyle (`FEW`) girene yeni kelime açık kalır (kullanıcı onayı):** kural yalnızca `finalWeek()` / `openWeek()` içindedir; karar haftanın ilk açılışında `s:sonhafta` = `[sınav tarihi, açık mı]` olarak bir kez yazılır (`keepWeek`; hesabın kaydı alınmadan yalnızca "açık" kararı, zayıf kayıtla yazılır; hesabın kaydı alınmadan gönderilmez, öteki cihazda çalışılmışsa geçersizdir: `Store.weakWeek`), hafta içinde değişmez, o hafta günlük sayı 30 önerilir. Kaçan gün suçlanmaz, borç yazılmaz.
- Günlük sayı sayfasında öneri hep yazar, seçili sayı öneri olsa da ("Bu günlerle önerilen: 65 kelime."); yalnızca plan yetişmiyor ve seçili sayı zaten önerilense yerine "Sınavda en çok çıkanlar önce gelir." yazar: gün kapatınca sayı kendiliğinden artar, nedeni bu satırdır. "kelime" birimi kalsın, yanındaki "65 günde" ile karışıyordu. Dinlenme günü varsa "46 çalışma gününde biter" yazar: "günde" yazınca gün kapatan daha erken bitirecek sanılıyordu.
- Plan sayfasında gün seçme satırının altında "Her gün çalışamayacaksanız" yazar; gününü seçmişte, "aynı kalsın" düğmesi varken, kelimeler yetişmiyorken ve son haftada YAZMAZ (320 px'te ikinci düğmeyi sarının arkasına itiyordu).
- Kendi hızında'ya geçip dönen kişinin sınavı yeniden sorulmaz, kendi seçtiği sayı ve dinlenme günleri kalır (`YdsSetupPage.donus`); durağın boyu da planın günlük sayısıyla değişmez (`s:durakboy`). Bölüm, yeni kelimenin kesildiği son haftadan önce bitmiyorsa "Fenere N gün" yazılmaz. Seçilen sınav geçince sıradaki sınav onun adına SEÇİLMEZ (`Exams.mine`, `gone`): Ana Menü bir satırla söyler.
- **Giriş sorusu** (`ask` → `YdsSetupPage`): herkese bir kez, `s:duzen` yoksa Ana Menü'de sorulur. Yeni üye iki düzende de önce düzeyini seçer (`Welcome.begin`; sınava hazırlanan sonra sınavını seçer). Eski kullanıcıya "Günlük sayım aynı kalsın" çıkar; cevapsız kapatırsa eski düzeni sürer.
- Gün, o gün bittiyse ve hatırlama kalmadıysa Ana Menü'de düğmenin üstünde "1. gün bitti" yazar (gün sonu sayfasından dönülüp sıradaki güne geçilmişse de, o güne başlanana kadar) ("Bugünün işi" yazmayın: dünden kalan tek kelimeyle de biter) (`doneToday`, `s:bugunbitti`). Hatırlama beklerken ("Şimdilik geç") "gün bitti" değil "36. günün kelimeleri bitti" yazar, altına sıradaki güne çağrı satırı eklenmez (320 px'te sayfa kayıyordu); son haftada hatırlama beklerken ikisi de yazmaz; dinlenme günü satırı o gün hiç çalışılmadıysa her durumda çıkar; durak düzeninde ve ertesi gün yazmaz.
- **Ana Menü** (`home`): büyük çizim (gün: günbatımı + deniz feneri; durak: gündüz + adalar), tek sarı düğme (`#hs-start`), en çok iki satır iş. **Atölye** (`render`): ‹ N ›, çubuk, parça sayısı, tek sarı düğme; "Pekiştirin" rafı (beş oyun), "Sınava hazırlanın" rafı (Quiz, Deneme, Paragraf). İkisi de sırayı `now()`'dan okur.
  Kullanıcı reddetti, eklemeyin: iç içe kutular, küçük süzgeç düğmeleri, sayı kutuları, adım listesi, rozet, puan, gün serisi, sık bildirim.
- **"Günler" sayfası** (`gridHtml`): Deneme'si ve (metni varsa) Paragraf'ı çözülmüş güne ✓ konur, açıklaması ilk ✓ ile çıkar; Quiz sayılmaz. Çözülmemişe nokta KOYMAYIN (sınavı atlayanda her gün noktalanır, borç gibi okunur). Burada `lockLeft` çağrılmaz: kilit kaydı yazar.
- **Kilitler** (`LOCKS`): o bölümde 10 kelime öğrenilince Quiz, 20'de Deneme, 30'da Paragraf. `s:kilit:<id>` kalıcıdır (sayı; 1 = hepsi), kelime unutulsa da kapanmaz. Kilitli kutu nasıl açılacağını gösteren pencere açar. Quiz ve Deneme yalnızca **öğrenilmiş** kelimelerden sorar (`learnedOf`). Sınav haftasında kilit açılamayacağı için üçü en son açık olan günden gelir (`examDay`).
- **Sınav bağlantısı (kullanıcı onayı), ekran başına tek:** gün sonunda satır, Quiz ve Deneme sonucunda altta "Sırada Deneme var, 20 soru" (`nextExam`: açık ve çözülmemiş ilk sınav); kilitli kutuda önceki bölümün açık ve çözülmemiş sınavı (`openExam`). Durakta tempo sorusuyla birlikte de çıkar; sınavdan dönünce o sayfa yeniden açılır, soru cevapsız kalmaz (`again`). Hepsi çözüldüyse, liman denemesinde ve bölüm sonunda liman varken çıkmaz.
- Kartlarına bakılıp oyunla tamamlanmayan parçada Ana Menü de Atölye'nin cümlesini yazar (`partText`: "20 kelimeye baktınız. Bir oyunla tamamlayın.", kartlar yarımsa "Bakacağınız 12 kart kaldı.", bir kısmı bilindiyse "Bu turda 2 kelime kaldı. Oyunla tamamlayın."): sayaç 0'da durunca nedeni görünsün.
- Oyuna ilk dokunuşta kısa anlatım (`introHtml`, `s:bilgi:<oyun>`), sonra doğrudan açılır. "Nasıl çalışır?" sayfası `YdsHowPage`.
- **Bölümler, 10 gün / 10 durak (kullanıcı onayı):** Ana Menü yalnızca bulunulan bölümü gösterir (`chapter`, deniz adları `NAMES`; `CHAPTER` 10): fener = bölümün sonu, altında "Fenere 7 gün kaldı. Sınavınız 28 Mart'ta." Gün numarası bölüm değişince baştan başlamaz. Sınava 30 gün kalınca (`COUNTDOWN`) büyük yazı "N gün kaldı" olur. Bölüm bitince bir kez bölüm sonu sayfası (`YdsDonePage.chapterEnd`, `s:bolumsonu:<k>`).
- **Düzeye göre çok kolay kelimeler sorulmaz** (`cut`, `setEasy`, `s:kolay` = `[[yer, düzey], …]`): seçilen düzeyin en az İKİ basamak altı atlanır; hemen alttaki basamak sorulur (içinde "identify, claim" gibi sınav kelimeleri var). Atlanan kelime silinmez: Ben → "Kolay kelimeler" (`YdsEasyPage`; ara, "Ekle", kartlarla göz at; toplam yazılmaz, ilerleme yazmaz). Düzey düşünce atlananlar sonraki günlere en çok yarı yarıya karışarak döner; başlanmış gün değişmez.
  **Yalnızca düzeyini karşılamada seçen yeni üyelere uygulanır (kullanıcı kararı: kendi çalışması değişmesin).** Eski hesapta `s:kolay` yoktur; düzey ya da ölçüm değişse de sıra oynamaz. İsteyen Ben → Seviyem'deki "Çok kolay kelimeler sorulmasın" anahtarıyla açar (kapalı gelir). Açılınca KAPATILAMAZ (kapatmak düzeyi bozuyor, eski sıra geri gelmiyor: ölçüldü); anahtarın altı bunu ve günlük sayının azalabileceğini söyler. Eski hesaba kendiliğinden UYGULAMAYIN.
- "Bildiklerimi kısaca sor" (`YdsAskGame`, kelime kelime yoklama) KALDIRILDI: kullanıcı "bunu biliyor musun" diye sorulmasını istemiyor. Geri eklemeyin.
- Bölüm bitince `YdsDonePage` (bir kez, `s:bitti:<id>`): bilinenler, öğrenilenler; durakta tempo önerisi (çok kaçırana küçük, az kaçırana büyük; karar kullanıcının). On günde / on durakta bir **liman** (`YdsHarbourPage`): 30 kelime (son yanlışlar önce, `harbourWords`) + 20 soruluk deneme, isteğe bağlı; tur ya da deneme bitmeden uğranmış sayılmaz. "Şimdilik geç" hiçbir şey yazmaz: satır sıradaki limana kadar Ana Menü'de durur; kelime turundan sonra "Denemeyi çözmeden bitir" kapatır. Biten kelime turu `s:limantur`'da durur: yenileyince deneme sırada kalır.
- Ben'de ayrıca: çalışma günleri ve günlük sayı (tek satır: "Haftada 5 gün · 75 kelime", kullanıcı onayı: ikisi aynı sayfayı açıyordu, ayırmayın), sınav, "Eş anlamlısını sor", "Kendi seçtiğim kelimeler" (bugün / bütün öğrenilenler / Favorilerim / istenen bölümler; İnatçı ve Birbirine benzeyenler de burada), seviye.
- Görünüm düz **deniz mavisi** (`--hs-*`, zemin `#1f4468`, vurgu `#ffd062`; kullanıcı seçti, başka renge çevirmeyin). `theme-color` ve `manifest.json` aynı zemindir. Sarı **yalnızca** ana düğme ve seçili menüde. Dokunma alanı en az 44px; yazı `rem`.
- `style.css`'teki `:where(.hs…)` sıfırlama bloğu Tailwind geç yüklenince ya da yüklenmeyince bozulmayı önler; SİLMEYİN.
- **Geri tuşu:** Ana Menü dışındaki bölümde geçmişte tek kayıt durur (`HomeScreen.go`, `history.state.sayfa`); geri önce Ana Menü'ye döner. Oyundan geri, açıldığı bölüme döner.
- Test: `ana-ekran`, `calisma-duzeni`, `yds-sekmesi`. Deneme sunucusu düzeni kendisi seçer (durak; `/__gun?v=1` → gün); giriş sorusu için `/__karsilama?v=1`.

## Fotoğraftan kelimeler (`yds/foto.js`, `yds/foto-goz.js`, `vendor/oku-7/`, `.ft-*`)

- **Yalnızca yöneticinin açtığı hesapta görünür (kullanıcı isteği):** panel → kullanıcı → "Fotoğraftan kelimeler" (`set_photo`, kayıt `s:foto` = 1). Kodda kullanıcı adı YAZMAZ. Kapalı hesapta iz yoktur, kodu inmez. Herkese açılırsa `gizlilik.html`'e eklenir.
- Atölye'nin altındaki satır → fotoğraf çek / galeri (en çok 10) → "Kontrol edin" → liste sayfası → beş oyun. **Fotoğraf cihazdan çıkmaz:** okuyucu (Tesseract, Apache-2.0) cihazda çalışır, ilk kullanımda iner. Hız: tablo, okuyucu açılırken aranır; yön önce örnek hücrelerden (tablo yoksa sayfanın ortasından) anlaşılır, kararsızsa tamamına bakılır; güçlü telefonda (en az 6 çekirdek, 4 GB) her dilde ikinci okuyucu katılır (`Reader.each`). Uzaktan çekilen sayfa yaklaştırılır, eğik duran düzeltilir (`settle`, `pose`). "Okuyucu iner" notu yalnızca telefonda yokken yazar. Hız için sonuç DEĞİŞMEZ: değişiklikte aynı fotoğraflar eski ve yeni sürümle okunup satırlar karşılaştırılır. Klasör adındaki sayı sürümüdür: dosya değişirse klasör adı da (`DIR`, `sw.js`) değişir.
- `foto-goz.js` (işçi) tabloyu, sütunları, hücreleri bulur ve temizler; hücreler tek tek okunur (İngilizce `eng`, Türkçe `tur`). Tablo yoksa "kelime - anlam" satırları (`pairs`), o da yoksa düz metin (`textWords`: çekimli kelime ve deyim Sözlük'teki hâline döner; kolay kelime AYRILMAZ, kullanıcı bütün kelimeleri istiyor).
- Emin olunmayan satır fotoğraftaki hâliyle en üstte sorulur, tahmin sessizce listeye girmez. Sözlük'teki kelime kendi anlamıyla gelir; hocanın farklı anlamı yalnızca o listede sona eklenir. **Sözlük DEĞİŞMEZ.** Kaydedilmemiş liste yeni fotoğrafla silinmez, "Yarım kalan listeler"de durur (`FotoPage.kept`, `hold`); yalnızca "Kaydetmeden sil" kaldırır. **İki cihaz:** bu sayfa oyun sayıldığı için hesaptaki kayıtlar `sync` ile alınır; ad değiştirmeden ve düzenlemeyi kaydetmeden önce `latest` beklenir, öteki cihazda değişen ya da silinen listenin üstüne yazılmaz, ayrı liste olur.
- Listenin adı satırındaki kalemle yerinde değişir (`rename`); boş bırakılırsa eski ad kalır. "Listeleri birleştir" (en az iki liste varken; `merging`, `Lists.join`): seçilenlerin bütün kelimeleri yeni listeye girer, ortak kelime bir kez, farklı anlamıyla birlikte yazılır; eski listeler durur.
- Liste `s:foto:<kimlik>` = `{n, t, w}` (silinince 0; en çok 300 kelime). **Günlük plandan ayrıdır:** başlanmamış kelimeye `foto:` kimliği verilir, ne doğru ne yanlış cevap yazılır; çalışılmış kelime kendi kaydıyla pekişir.
- Oyun listenin hepsini sorar (`scope.rank`, `scope.whole`: Ağaç "Sıradaki ağaç" ile bitene kadar sürer), kapanınca listeye döner (`backToFoto`).
- Ders kitabı fotoğrafı ya da tablosu repoya KONMAZ; test görüntüleri uydurma kelimelerle üretilir. Test: `tests/oyunlar/fotograftan.js`, `fotograf-iki-cihaz.js`.

## Sözlük (`Dictionary`, `data-page="kelimeler"`, `.sz-*`, 2D)

- **Harf Rafı** (kullanıcı seçti). Bölümün görünen adı "Sözlük", iç kimliği `kelimeler`dir (değiştirmeyin). Üstte Favoriler / Zorlu sayıları (yeniden dokununca hepsi), arama, yatay harf rafı, iki harfli sıra. Harfle başlamayanlar "#"ta. Sarı yalnızca menüdedir.
- Liste parça parça çizilir (`parts`, `STEP`, `fill`); "daha fazla" düğmesi yoktur. Tek kaydırıcı penceredir; üst kısım yapışkandır ve **boyu hiç değişmez** (titreme olmasın), aşağı inince yalnızca başlık ve arama yukarı çekilir. `body.sozluk` yapışkanlık için şarttır.
  Favoriler ve Zorlu tek listedir: raf harfe götürür, seçili harf hep üstteki kelimenin harfidir.
- Satırda ve sayfada anlamların TAMAMI, her `;` grubu numaralı satırda. Uzun sözcük `--n` ile küçülür, bölünmez. Düzene dokununca gerçek listenin tamamını birkaç ekran boyunda ölçün.
- Arama (`find`): tam İngilizce → o harflerle başlayan → tam Türkçe anlam → içinde geçen. Yazılan Türkçe harf taşıyorsa ya da listede İngilizce kelime olmayan bir anlamsa tam anlam başa gelir ("su" → water). Sonuç yoksa en yakın yazım (`near`, en çok 5). Boş aramada son bakılan 10 kelime.
- Kelime sayfası (`#word-sheet`): eş/zıt anlamlının Türkçesi kartlardaki sırayla gelir (`ExtraMeanings.pair` → liste → `ExtraMeanings.get`), listede olan dokunulur. Geri: önceki kelime → listede kaldığı yer; geçmişte en çok `DEEP` (12) adım (`BackButton.sheetDeeper`).
- **İlerleme YAZMAZ.** Yer ve son bakılanlar yalnızca cihazda: `sozluk_v1_<uid>`. Liste arkadan tazelenince kullanıcı yerinden atılmaz (`render` aynı listeyi yeniden çizmez). Test: `tests/oyunlar/sozluk.js`.

## Çalışma havuzu (filtreler KALDIRILDI)

- "Sadece Seçtiğim / Zorlu Kelimelerle Çalış" filtreleri kaldırıldı (kullanıcı kararı; Favoriler ve Zorlu listeleri Sözlük'tedir). Oyunun belirli kelimelerle açılması yalnızca `launchGame(id, { scope })` ile olur (`WordStore.setScope`; `closeGame` kaldırır).
- `getWords()` → kapsam varsa onun kelimeleri, yoksa bütün geçerli kelimeler. `getDistractorPool()` → bütün geçerli kelimeler. `getQuizDistractorPool()` → önce kapsamınki, yetmezse genel havuz.

## "Zorlu listesinden çıkar" butonu

- **Yalnızca doğru cevapta çıkar** (kartlarda her zaman; Sözlük'ün kelime sayfasında `#word-hard`, yalnızca zorlu kelimede); yeni yanlış yapılan kelimenin açıklamasına EKLEMEYİN.
- `hardWordLearnButtonHtml(word)` yalnızca kelime zorlu ise buton HTML'i döner; `isWordInHardList()` kontrol eder.
- Tıklama → `learnHardWordHandler` → `WordStore.learnHardWord(word)`: yerel `wrongCount=0` +
  `ListSync` kuyruğu → `/api/statistics/remove-wrong`.
- Tüm oyunlara enjekte edilmiştir. Kelime sayfasının önceki / sonraki kelimesi sayfa açılırken belirlenir (`sides`): kelime listeden çıkınca sıra alfabeye kaymaz.

## Zorlu Kelimeler (oyun penceresi)

- **Ayrı kart ekranı (`difficult-words`, `DifficultWordsGame`) KALDIRILDI (kullanıcı kararı: fazlalık; listeyi azaltmıyordu), geri EKLENMEZ.** Sözlük → Zorlu → "Zorlu kelimeleri çalış" Favoriler'deki gibi beş oyunlu pencereyi "Zorlu kelimelerim" seçili açar (`playFavs('zorlu')`, `playWords('zorlu')`).
- Pencerede yalnızca Zorlu seçiliyken "Art arda iki kez doğru bildiğiniz kelime bu listeden çıkar." yazar. Kelime daha önce kaçırılmış, yani görülmüştür: sırası gelmemiş günün kelimesinde de doğru cevap gerçek sayılır (`free` kapalı), yoksa o kelime listeden hiç çıkamazdı.
- Çalışma listesinde olmayan kelime (kişisel, sonradan eklenen) `YdsTab.scope` ile havuza katılır; katılmazsa oyun onu sorar ama cevabı yazılmaz. Fotoğraf listesinin Sözlük'te olmayan kelimesi katılmaz (kayıt yazılmaz).
- Ölçüldü (tur 178): günde 30 hatırlayanda liste sınava kadar hep büyür. Test: `tests/oyunlar/zorlu-kelimeler.js`.

## Zorluk seviyeleri (`api/_levels.js`)

- Eski otomatik seviye (harf uzunluğu/ek) güvenilir değildi: edatlı her kelime 5, "sloth" 1 idi. Bütün liste elden geçirildi: 1 = A1-A2,
  2 = B1, 3 = B2, 4 = C1/YDS, 5 = nadir/ileri. Deyimde sözcüklerin kolaylığına değil anlama bakılır ("make off" = 5, "agree with" = 1).
- `_ease.json`: seviye içi kolaylık sırası (yalnızca özet; CEFR-J + NGSL + sınav sayımı, lisansı `yds/OKU.md`). `easeOf` → `/api/words` `ease`, `difficultyOf` → ders sırası. Seviyeyi değiştirmez.
- `_levels.json` seviye başına kolaydan zora SIRALI, kelimenin kendisi yerine FNV-1a özeti (7 karakter base36) tutar: kelime listesi repoya
  açık yazılmaz. Teknik terimler listede en az 4. seviyededir (elle gözden geçirilmedi).
- Seviye okunurken hesaplanır (`levelOf(satır)`), **veritabanına YAZILMAZ**. `yds_level` sütununu doğrudan istemciye göndermeyin; kelime dönen her uç
  `levelOf` kullanmalı (`/api/words`, `/api/lessons`, admin `library_list`). `_yds.js classifyLevel` yalnızca listede olmayan tek sözcükler için yedektir.
- Yönetici bir kelimenin seviyesini panelden değiştirirse `yds_level = 10 + seviye` yazılır ve listenin önüne geçer.

## Kolaydan Zora (KALDIRILDI)

- Ekranı ve oyunu silindi (yerini Atölye aldı), geri EKLENMEZ. `api/lessons`, `lesson_progress` tablosu ve kayıtlar durur: seviye (`set_level`, `lesson_level`, `level_ready`) oradan okunur. **Bir kelimenin seviyesi `levelOf(word)`'dür.**
- Bekleyen seviye sonucu yalnızca `LessonQueue` üzerinden gider (`lesson_pending_v1_<uid>`; tek gönderim, sırayla; açılışta ve bağlantı dönünce de). Sırada bekleyen `set_level`, sunucudaki seviyenin önüne geçer. Test: `hesaba-ozel`, `dersler`, `seviye-kaydi`.

## Seviyemi Bul (`level-test`, `LevelTestGame` + `LevelEstimator`)

- Kullanıcının seviyesini ölçer; Ben → "Seviyem" → "Sorularla ölçmek istiyorum" açar (karşılamada önerilmez). Listenin kelime sayısı yazılmaz.
- Ekranlar: giriş (üç kısa satır, "Başla") → soru (soru sayısı değişken: çubuk + "12. soru", toplam yazılmaz; "Bilmiyorum" şıklardan ayrı `.lt-idk`; cevapta doğrusu dolar, 0,7 / 1,4 sn sonra ilerler) →
  sonuç (seviye, tek cümle, seviye oranları `.ls-level`, bilinmeyenler; hiç doğru yoksa oran satırları GÖSTERİLMEZ). Kaydedilemezse `.ls-warn` + "Şimdi dene". Test: `tests/oyunlar/seviyemi-bul.js`, `seviyemi-bul-gorunum.js`.
- 18-30 soru, EN→TR, 4 şık + "Bilmiyorum" (5 tuşu). Zorluk cevaba göre değişir: `nextLevel` kararı en çok netleştirecek seviyeyi seçer.
  Seviye = bilinen oranı %80'in altına düşen İLK seviye; ekrandaki yüzdelerle aynı orandan seçilir. Simülasyon: ~24 soru, tam isabet ~%82,
  ±1 ~%99. Sabitleri (`MIN/MAX/SURE/GRID`) değiştirirseniz yeniden ölçün.
- **Yalnızca ölçer:** `recordMistake/recordSuccess` ÇAĞIRMAZ (zorlu listesi dolmasın). Bütün kelimeleri kullanır.
  Türkçesine benzeyen (`looksLikeTurkish`: doctor/doktor) ve uzun anlamlı kelimeler sorulmaz; çeldiriciler aynı seviyedendir.
- Sonuç `POST /api/lessons {action:'set_level'}` ile `level_number`'a yazılır; tamamlanan kelimelere dokunulmaz, seviyeler kilitlenmez. Bağlantı
  yoksa `lesson_pending_v1_<uid>` sırasında bekler (sonuç ekranında "Şimdi dene"). Son sonuç cihazda: `level_test_v1_<uid>`. Eş anlamlı moduna uygun değildir.

## Karşılama (`Welcome`, `#welcome-view`, `.wl-*`)

- **Soru sorulmaz, kişi düzeyini kendisi seçer (kullanıcı kararı):** "Kendi hızımda" → `Welcome.begin` → "Merhaba! Nereden başlayalım?" (`LEVELS`, beş düzey, Türkçe açıklama) → "Orta düzeyden başlıyoruz" → Ana Menü (sınava hazırlananda sınav seçimi). Metinli yerleştirme (`Placement`) KALDIRILDI, geri EKLENMEZ. İngilizce cümle, sayı, yüzde, "Seviye N" yazılmaz.
- "Kendi hızımda" + "Yeni başlıyorum" seçen yeni üyenin **yalnızca ilk durağı 30** kelimedir, sonrakiler 50 (`choose(…, {start})`). Hepsini 30 yapmayın: ölçüldü, ilk 12 durağın 5'inde Paragraf kalmıyor.
- Başlanmış bölümde düzey değişince o bölüm eski kelimeleriyle kalır (değiştirmek metinleri başka durağa kaydırıyordu); bildirim yeni kelimelerin nerede başlayacağını yazar. Kolayları ayırmayan hesapta yazılmaz.
- Yanlış seçim pahalı değildir: yalnızca çok kolay kelimeler atlanır, bölüm sonunda "Zor geldi, düzeyimi düşüreyim" vardır, düzey Ben'den her zaman değişir.
- Düzen (`s:duzen`) seçimle birlikte yazılır: seçmeden kapanırsa sonraki açılışta baştan sorulur; ayrı durum kaydı ve sunucuda yeni hesap sorgusu yoktur. En az 40 kelime ister; yönetici görmez.
- Seviye `LessonQueue` ile gider (`Welcome.setLevel`; bağlantı yoksa bekler), kelime ilerlemesi yazılmaz. Sonradan: Ben → Seviyem (`YdsSetupPage.duzey`), orada "Sorularla ölçmek istiyorum" Seviyemi Bul'u açar.
- Üslup: kibar "siz". Şıkka, sayfa açıldıktan 0,3 sn geçmeden dokunmak sayılmaz. Telefonun geri tuşu sayfadaki "Geri" ile aynıdır (`Welcome.back`, kayıt `BackButton`'dadır). İlk soruyu geri tuşuyla kapatan yeni üye, sarı düğmeye basınca soruyu yeniden görür (`unanswered`).
- Karakter (kullanıcı seçti): kahverengi susamuru, sarı fular; **şapka, gözlük, kıyafet, bıyık EKLENMEZ**, kürk rengi değişmez. `karakter/*.svg` (selam, merak, kitap, sakin, kutla) `.claude/planlar/karakter/son.py` ile üretilir;
  **Yalnızca karşılamada ve İstatistik'in haftalık özetinde görünür** (kullanıcı kararı: sürekli çıkarsa yorar): karşılamada selam verir, düzey seçilince vedalaşır. Oyun, Ana Menü, Atölye, bildirim ya da boş ekrana EKLEMEYİN.
  SVG içinde yazı tipi kullanmayın (`<img>` içinde yüklenmez).
- Testlerde açmak için `/__karsilama?v=1`. Test: `tests/oyunlar/karsilama.js`.

## İstatistik (`StudyDays`, `HomeScreen.renderStats`)

- Susamuru + haftanın tek cümlelik özeti (`weekText`), son 7 günün cevap çubukları, aşamalar ("Yeni" yazılmaz) (ad + tek satır açıklama, `WordProgress.STAGE_NOTES`), önümüzdeki 7 günün tekrarları. Üslup kibar "siz".
- Az çalışılan ya da boş hafta SUÇLANMAZ ("0 gün çalıştınız" yazılmaz); gün serisi (streak), rozet, bildirim YOK. Kayıt bu bölümle başladı: geçmiş tahmin edilmez.
- Kayıt tek yerde: `WordProgress.record` → `StudyDays.add` (cevap, ilk görülme, aşama atlama; ilk görülme "ilerleyen" sayılmaz). Cihazda `study_days_v1_<uid>` = `{mine, others}`, cihaz kimliği `study_device_v1` (rastgele).
- Sunucu: `study_days (user_id, day, device)`; `POST /api/words {action:'progress', days}` satırı en büyük değerle günceller (tekrar gönderim iki kez saymaz), `GET /api/words` ve `?progress=1` `days` döner
  (`null` = okunamadı). Cihazlar istemcide toplanır. Gün kaydı yazılamazsa ilerleme yine kaydedilir (`days_saved:false`, sonra yeniden gönderilir). Test: `tests/oyunlar/istatistik.js`.

## Yeni kelimelerin seviyesi (`LevelFocus`)

- Kapsamsız açılan oyunlarda yeni kelimelerin ~%70'i kullanıcının seviyesinden, %20'si bir üst, %10'u bir alt seviyeden gelir (`WordProgress.order` → `LevelFocus.arrange`). Yalnızca SIRA değişir. Atölye'den açılan oyunda (`scope`) uygulanmaz: kelimeler bellidir. Açma-kapama anahtarı kaldırıldı.
- Seviye bilinmiyorsa (`level_ready` false) ilk 100 kelimede seviye 1 sayılır, sonra görülen kelimelerin orta seviyesi (`reached`); `current()` 0 kalır.
- Seviye 1-2'de (`beginner`) soru soran oyun yeni kelimeyle başlamaz; yeniyi `WordProgress.TEACHES` verir. İnfilak en az 20 görülmüş kelime varsa yalnızca onları sorar.
- Destek (`rung`): 1 = ilk 100 kelime, 2 = seviye 1-2 (cümlenin Türkçesi yanında), 3 = desteksiz. Boşluk Doldurma'da kendiliğinden açılan Türkçe, kelime "Biliyor" olunca kalkar. Kart cümlesinin Türkçesi 1-2'de açık gelir.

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
  Sınır `auth.reserveAttempt` ile konur: deneme şifreye bakılmadan ÖNCE yazılır (aynı anda gelen istekler sınırı aşmasın), doğru girişte `releaseAttempt`. Önce sayıp sonra yazmaya dönmeyin. Hesap başına sınırda denemeler kilitle sıraya girer (kilitsiz aynı anda 13'e çıkıyordu); ağ başına (`_ip`) kilit yoktur, okul ağını bekletirdi. Şifre değiştirme ve hesap silme de sınırlıdır (15 dk'da 8).
- **E-postayla giriş:** `@` varsa doğrulanmış, sonra bekleyen adreslerde aranır; en çok 3 hesapta şifre denenir, yalnızca tutan açılır. Hatalar hem yazılana hem bulunan kullanıcı adlarına işlenir;
  kilitli hesap SESSİZCE atlanır, hata metni her durumda aynıdır (adresin hesabı olduğu belli edilmez). Giriş ekranı `.gate*` stilleridir, Tailwind'e bağlı değildir.
- Yanıtı yolda kaybolan kayıt aynı bilgilerle yinelenirse "alınmış" yerine o hesaba girilir (`_lostSignup`).
- Giriş/kayıt formunda tarayıcının uyarı baloncuğu KULLANILMAZ (`noValidate`; telefon diline göre İngilizce çıkıyor, düğmeyi örtüyordu): `fieldError` → `showGateError(metin, kutu)` ilk hatayı kutunun altında yazar. Kayıttan sonraki
  "doğrulama bağlantısı gönderdik" karşılamada bildirim değil, sayfa yazısıdır ve adresi de yazar (`Welcome.mailed`; yanlış yazan fark etsin). Test: `tests/oyunlar/ilk-gun.js`.
- Çıkış ve şifre değiştirme `POST /api/auth/login` içinde `action: 'logout' | 'change_password'` ile işlenir.
  **Vercel Hobby planı en fazla 12 sunucu fonksiyonuna izin verir** (şu an **12 — DOLU**: `_` ile başlayanlar sayılmaz);
  yeni dosya EKLEMEYİN; mevcut bir uca `action` ekleyin (yönetim işlemleri `api/admin.js` içinde).
- Kullanıcı içeriği (`w.en`, `w.tr`) HTML'e basılırken `escapeHtml()` kullanın.

## Hesap silme ve gizlilik (Play Store şartı)

- Ben → "Hesabımı sil" (`openDeleteModal`): şifre sorulur, ana düğme "Vazgeç"tir. `POST /api/auth/login {action:'delete_account'}`: hesap yalnızca oturumdan bulunur, yanlış şifre 403, 15 dk'da 8 deneme; yönetici ve kütüphane sahibi silinemez.
  `users` satırı silinince `user_id REFERENCES users ON DELETE CASCADE` tabloları boşalır; **kullanıcıya ait yeni tablo bu bağla kurulmalı** (test `user_id` sütunlu bütün tabloları sayar). `auth_attempts` ve `admin_log` ayrıca temizlenir (`auth.forgetUser`; yöneticinin sildiği hesapta da aynıdır, kayıtta ad ve e-posta kalmaz).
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
  `/api/words/add` bunun ve testlerin ucudur (istekte en çok 200, hesapta 2.000 kelime). Geri eklemeyin.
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
  Geri eklemeyin. "Zorlu Kelimeler" kartı yerine "Günlük Tekrar" kartı var; Zorlu listesi
  Sözlük'tedir.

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
  `{action:'progress', items}` (en fazla 300). İstemci ilk bekleyen kayıttan 2,5 sn sonra (yeni cevap sayacı baştan başlatmaz) / sekme gizlenince / çıkışta `flush()` eder.
  İlerleme kullanıcıya özeldir; çıkışta `WordProgress.reset()`.
- **Kayıp koruması:** her cevap önce `progress_pending_v1_<uid>`'e yazılır, sunucu onaylayınca silinir; açılışta `load()` bekleyenleri geri alır.
  Yıldız/zorlu işaretleri `ListSync` kuyruğundan (`list_pending_v1_<uid>`, kelime başına son işlem) gider; bu uçlara doğrudan `apiFetch` YAZMAYIN.
  Oturum yokken `record` hiçbir şey yazmaz (sonra giren hesaba geçerdi). `reset()` cihaz kuyruğunu SİLMEZ. Kuyruk yalnızca sahibinin oturumunda gönderilir. Çıkış önce gönderir (en çok 4 sn), sonra oturumu kapatır.
- **İki cihaz:** gönderilen kayıtta `base` (cevaptan önce bilinen `seen`), `bad` (arada yanlış var mı) ve `was` (yanıtı gelmemiş önceki kayıtlarımız, `[görülme, aşama, aralık]`: aşaması farklıysa araya öteki cihaz girmiştir; sayaçlar tek tek karşılaştırılır, toplamı değil; yoksa kendi cevabımız öteki cihaz sanılıp tek yanlış iki aşama düşürüyordu) bulunur; sunucuda `mergeProgress` çakışmayı
  birleştirir ve farklı yazılanları `merged` ile döner. Koşulsuz üzerine yazmaya dönmeyin. 10 dk'dan eski ilerleme, uygulama öne gelince
  `GET /api/words?progress=1` ile tazelenir; aynı yanıt favori ve Zorlu listesini de getirir (`takeLists`). Atölye kaydı öteki cihazda çalışıldığını gösterirse (`Store.foreign`) 10 dk beklenmez: yoksa biten tekrar ve kartlar yeniden soruluyordu. İlerleme okunamazsa sunucu `progress: null` döner (boş nesne "hepsi yeni" demektir).
- Skor/istatistik (`/api/statistics/update`) bu kuyruğun dışındadır; toplam arttırdığı için tekrar gönderilmez.
- **Aralık büyümesi:** Kelime, sorulan becerinin tavanındaysa (ör. "Biliyor" + tanıma) zamanında yapılan her doğruda aralık ikiye
  katlanır (3→6→12→…→120). "Zamanında" saate değil güne göredir: akşam çalışılan kelime üç gün sonra sabah bilinince de uzar. Bu olmadan "Biliyor" kelimeler sonsuza dek 3 günde bir gelir. `context` becerisini ipucusuz cümle soruları
  gönderir: Boşluk Doldurma ve Atölye'nin Quiz ile Denemesi, Günlük Tekrar; "Bağlamda"/"Usta" aşamaları oradan dolar.
- Günlük Tekrar (`ReviewCenterGame`, `.rv`, 2D, `MqScreen`): giriş ekranı (sayı + tek satır içerik, 10/20/30 `review_session_size_v1`, "Başla",
  altında İnatçı ve İkizler satırları; raf ve grafik YOK); zamanı gelen → zorlu (en çok %30, son 30 dk'da sorulanlar hariç) → order.
  "Biliyor"+ ve bankada cümlesi olan kelime boşluklu cümleyle sorulur (bankanın 3 çeldiricisi, ipucu yok, `context`, doğruda da "Devam",
  `Confused` yazılmaz; eş anlamlı modunda yok; cümle dosyası en çok 3 sn beklenir). Yanlış kelime 4 kart sonra aynı turda tekrar gelir (en çok 2;
  aynı tür, `practice`, ikinci yanlış sayılmaz). Yanlış: bkz. "Hatırlama ekranı". Cevaptan önce DOM'da doğru şık işareti ve aşama adı olmaz.
  Belirli kelimelerle (`new ReviewCenterGame(missed)`) açılınca giriş ekranı atlanır. Ortak parçalar `MqScreen`'dedir (`_mark`, `_showSentence`,
  `_chosenHtml`, `_missHtml`). Test: `tests/oyunlar/gunluk-tekrar.js`.
- **Hatırlama ekranı: tren penceresi** (kullanıcı seçti; `RoomWindow`, `.rw`, `.tp`; Günlük Tekrar ve Atölye'nin hatırlaması aynıdır, giriş ekranı ve İnatçı turu deniz mavisi kalır). Pencerede Ana Menü'nün denizi (gün düzeni: günbatımı + fener, durak: gündüz + ada), altında kelime kartı ve dört bilet.
  Seviye 1-2'de (`LevelFocus.rung` < 3) cümle sorusunda "Türkçesini göster" vardır (`_hint`, H; kullanıcı onayı): açılan soru `recall` yazılır. Şıkların yazısı küçülmez; önce cümle, çevirisi, sonra manzara daralır. Daha ileri düzeyde çıkmaz.
  Cümleler inerken yazı çıkmaz, perde kapalı bekler; Ana Menü'de hatırlama sıradaysa cümleler önceden iner.
  **Perde yalnızca tur başlarken açılır, tur bitince kapanır**; kelimeler arasında oynamaz (`this.back` katmanı bir kez kurulur). Kapalıyken BÜTÜN sahneyi örter; ilk kelime ve şıklar perde açılınca belirir. Yarıda çıkışta kapanmaz. Sonuç kapalı perdenin önünde yazar ("30 kelimenin 27'sini hatırladınız").
  **Yanlışta açıklama sayfası AÇILMAZ** (kullanıcı isteği; `_brief`): seçilen ✗, doğrusu ✓, 1,5 sn (`WRONG_SHOW`) sonra sıradaki, dokununca hemen; kelime aynı turda yine sorulur. Tur sonunda kaçanlar tek tek gelir (`_lookBack`: anlamlar, cümle, ilk seçilen; "Geç" sonuca götürür; perde açık kalır, puan bundan önce yazılır).
  İlk kez karşılaşılan kelimede (`q.met`) ve İnatçı turunda açıklama hemen açılır. Şıklar ve Boşluk Doldurma'da bu düzen UYGULANMAZ: orada yeni kelime öğrenilir.
  Tekne bilinen yere kadar yolda ilerler; **kelime kartı tekneyi ve yolu örtmez** (`--sahne`: önce yazı küçülür). Renkler kompartımanın sıcak tonlarıdır, lacivert/mavi yazı ve şerit koymayın; bilet renkleri süstür. Cümlede doğru cevap aynı sayfada `_page` ile açılır. Düzene dokununca gerçek listeyle ölçün.

## Zaten bilinen kelime (beceri `known`)

- Eskiden "Biliyorum" denmiş (`k`) kelime 7 gün sonra bir kez daha sorulur; doğruysa beceri `known`: "Biliyor" + 30 gün (`KNOWN_DAYS`), sonra 60, 120. Daha önce görülmüş kelimeyi zıplatmaz (sıradan doğru sayılır). Kelime gizlenmez.

## Günlük yeni kelime hedefi (`DailyGoal`)

- Ayarı ekranda yoktur (kaldırıldı; günlük sayı Atölye planındadır); kapsamsız oyunlar için sınır 30'dur (`daily_goal_v1_<uid>`; Atölye'den açılan oyunda sınır yok). Bugün ilk kez görülen kelime sayısı
  `daily_new_v1_<uid>` = `{day, count}`; yalnızca `WordProgress.record` artırır (`seen` 0 iken). Cihaz başınadır (iki cihaz ayrı sayar).
- Sınır tek yerde: `WordProgress.order`. Hedef dolunca boşluk bekleyen → öğrenilmekte olan → eski → az önce görülen ile dolar;
  hiçbiri yoksa yeni verilir (tur eksik kalmaz). Geciken tekrar 50'yi aşınca yeni payı %10. Kapsam açıkken sınır ve %10 yoktur.
- `size` = turda gerçekten sorulacak kelime sayısı (vars. `min(limit, 50)`); `limit`'i fazladan isteyen çağıranlar (çoktan seçmeli,
  Kelime Ağacı) `size` VERMELİ. Sıra: ilk `size` (karışık) → kalan görülmüş → hedefi aşan yeniler; bölümler arası karıştırmayın.
- Yalnızca Günlük Tekrar'da: hedef dolu ve kapsam yokken turda en az 5 görülmüş kelime varsa yeni kelime eklenmez (tur kısa kalır; `_pickSession`).
- 7 günlük tekrar çubukları İstatistik'tedir (`WordProgress.week`).
- Test: `tests/oyunlar/gunluk-hedef.js`.

## İnatçı kelimeler (`WordProgress.isStubborn`, `StubbornReviewGame`)

- İnatçı = `lapses >= 4 && stage < 3 && streak < 3`; tanım yalnızca `isStubborn`'da. Kelime askıya alınmaz/silinmez, diğer oyunların
  seçimi değişmez. Ekranda adı "En çok unuttuklarım"dır ("İnatçı" YAZILMAZ) ve satırı "Kendi seçtiğim kelimeler" penceresinde **yalnızca Zorlu seçiliyken** çıkar (kullanıcı onayı: ayrı liste sanılıyordu; ölçümde inatçıların hepsi zaten Zorlu'daydı). Yazdığı sayı turda sorulandır (en çok 10).
  Günlük Tekrar girişinde de aynı adla (n=0 ya da eş anlamlı modunda gizli); ayrı kart yok.
- Tur en çok 10 kelime (lapses çok → uzun süredir görülmeyen), 5'erli grup: öğretme kartları (`WkCard`, iki yüz açık; eş/zıt anlamlı yok) → aynı grubun TR→EN soruları (`recall`,
  `context` DEĞİL; son kart ilk soru olmaz; cümle sorusu yok). Öğretme kartı hiçbir şey kaydetmez.
- `Confused` (`confused_v1_<uid>`, yalnızca cihazda, en çok 200 çift): şıklı oyunlarda `recordMistake` edilen yerde seçilen yanlış
  KELİME yazılır. Eş anlamlı sorusu, süre dolması, tekrar kartı, Seviyemi Bul, elle yazılmış cümle çeldiricisi ve Kelime Ağacı yazmaz.
  Yeni şıklı oyun `Confused.add` çağırmalı. En az 2 kez karıştırılan çift öğretme kartında gösterilir ve (ortak Türkçe anlam yoksa) şıklara girer.
- Test: `tests/oyunlar/inatci.js`.

## Birbirine benzeyenler (`twin-bridge`, eski adı İkizler Köprüsü; ekranda yalnızca bu ad yazar, `TwinPairs` + `TwinBridgeGame`, `.tb`, 2D)

- Yazımı benzeyen kelimeleri ayırma. Oyunlar'da kendi satırı YOKTUR (kullanıcı kararı: oyun sayısı azaltıldı); yalnızca Günlük Tekrar giriş ekranındaki `#review-twin-btn` açar (`TwinPairs.ready`: benzer çift yoksa düğme çıkmaz). 20'den az kelime görülmüşken ve eş anlamlı modunda düğme çıkmaz.
- 8 çift, 4'erli grup: tanıtım kartları (kayıt YAZMAZ) → 8 kelime karışık, Türkçe anlam → iki köprü. Aynı çift arka arkaya gelmez.
- Çift seçimi `TwinPairs.find`: `Confused` çiftleri (yazımı benzemiyorsa en az iki kez karıştırılmışsa) → ikisi de görülmüş → biri görülmüş. **İkisi de yeni olan çift verilmez**; günlük yeni kelime hedefi aşılmaz.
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
  Soru ve şık seçen kod `quizMeanings` kullanır: "önce" ile "-den önce" aynı anlam sayılır. Parantez içindeki virgül ve `/` da orada anlamı bölmez (`whole`; "(TV/radyoda) yayımlamak" = "yayımlamak"); panelin tekrar ayıklaması bilerek eski `meaningSet`'te kalır.
- Şık üretimi yalnızca `pickDistractorWords(pool, word, count, side)` ile yapılır. Çeldirici; aynı İngilizce
  kelime olamaz, doğru kelimenin kayıtlı eş anlamlısı olamaz (iki yönde) ve onunla **ortak bir Türkçe anlam** taşıyamaz (aksi halde iki doğru şık olur).
  Havuz yetmezse tüm kelimelerden tamamlar; şık sayısı eksik kalmaz. Liste karışık sırayla taranır, biçimi, türü ve seviyesi uyan yeterli şık bulununca durulur: her soruda bütün listeyi taramaya DÖNMEYİN (zayıf telefonda 0,4 sn donuyordu). Sunucudaki `_engine.js buildOptions`
  aynı kuralı uygular. `shuffleArray(other).slice(0,3)` ile rastgele çeldirici SEÇMEYİN.
- **Şıkların biçimi eşlenir** (`verbForm`): doğru anlamın hepsi -mak/-mek ise çeldiriciler de öyledir, hiçbiri değilse fiil olmaz. Karışık anlamlı kayıt her soruda çıkabilir; dışarıda bırakmayın (yalnızca kendi sorusunda görünür, tek karışık şık %98 doğru cevap olurdu). Yoksa cevap ekinden bulunuyordu. Kelime türü bilgisi değildir, ekranda gösterilmez.
- Sıfatın yanına önce sıfat gelir (`isAdjTr`, `resolveWordPos`: tahmin Türkçe karşılığın ekinden ve eksiz sıfatlardandır; değiştirince her yönde ölçün: sıfatlar, adlar, -ly zarfları, listede tür bilgisi yoktur; ekranda gösterilmez). "psikolojik" yanında "sebze", "konserve" durunca cevap eleyerek bulunuyordu.
- **Bağlaç, edat, zamir, belirteç ve Türkçesi ekle başlayan kelimeler** (`gluePos`, `GLUE`) yalnızca kendi grubundan şık alır, sıradan kelimenin yanına gelmez: "although" yanında "bilgisayar, ülke" durunca cevap %78 biçimden bulunuyordu, şimdi %25. Aynı anlama gelebilen karşılıklar (`NEAR_TR`: "-e rağmen" / "-e karşın") aynı soruda çıkmaz; değiştirince gerçek listeyle ölçün ve örnek soruları okuyun.
- Çeldirici önce aynı ya da komşu seviyeden seçilir (kolay kelimenin yanında çok ileri kelime cevabı eleyerek buldurur).
- Boşluk Doldurma ve Günlük Tekrar'da yanlış tekrarları turu en çok yarısı kadar uzatır (`q.again`).
- Kelime Ağacı turunda aynı, ortak anlamlı veya eş anlamlı iki kelime birlikte seçilmez.
- Boşluk Doldurma'da cümlesi olmayan kelime TR→EN hatırlama sorusudur (tüm anlamlar gösterilir); harf sayısı ipucu cevabı ele
  verdiği için kaldırıldı. Eski anlamsız şablon cümleler ("I always cherish my ___") geri eklenmemeli.

## İnfilak (`time-attack`, `TimeAttackGame` + `BombRoom`, `.ta`, 2D)

- Zamana Karşı'nın yerine geçti (kullanıcı kararı: "Kelime Bombası'nı elden ele olarak yeniden tasarla", adını da kullanıcı seçti). Kimliği `time-attack` kalır; eski puan kayıtları (`time_attack_best_v1` içinde `60`, `can15`…) SİLİNMEZ.
- **Bomba sırayla dolaşır (kullanıcı isteği):** siz → Defne → Kerem → Can → siz (`holder`: `null`, 0, 1, 2). Her doğruda (`_pass`, 0,42 sn, fitil o arada bekler) bir sonrakine geçer ve **orada kalır**; her seferinde ortaya, size DÖNMEZ. Soruyu hep siz bilirsiniz, kelime ve şıklar yerinde durur.
  **Doğru cevap fitili SÖNDÜRMEZ.** Kablo / ip kesme eklemeyin (kullanıcı reddetti).
- **Üç hak ekibindir, tek kural (kullanıcı onayı): birinin elinde patladıysa hak gitmiştir.** Yanlışta ya da fitil bitince bomba kimdeyse onun elinde patlar, yeni bomba sıradakinden başlar. Son 4 saniyede (`PASS`) bilinirse kimsede değil, masanın ortasında boşta patlar ("Son anda! Boşta patladı."): hak gitmez, yeni fitil %8 kısalır (en az 8 sn). Üç bombada ya da 60 doğruda (`LIMIT`) tur biter.
  Doğru bilinen bombayı arkadaşta patlatmaya dönmeyin: "yanlış yaptım" sanılıyordu. Arkadaşların adı baş uçlarında yazar (`names`).
- Fitil: Kısa 12 / Orta 20 / Uzun 30 sn / Sürpriz (12-28, sayı yalnızca son 5 sn'de), `time_attack_sec_v1.bomba`. Tür seçimi yoktur, Başla beklemeden açar. Skor = kaç kez elden ele; rekor `bomba20` gibi anahtarla.
- Gerilim `data-p` ile (1 sakin, 2 tedirgin, 3 patlamak üzere): oda kararır, ışık alevi izler, bomba büyür ve çatlar, arkadaşlar korkar. **Kelime etiketi ve şıklar yerinden oynamaz, renkleri değişmez.** Ses yok, ekran sarsılmaz. Şık şeritlerinin rengi sıraya bağlı süstür.
- Yanlışta fitil durur, 0,55 sn sonra `_explain()`: anlamların tamamı + seçilenin anlamı, **"Devam" beklenir**; kelime 3, sonra 8 soru sonra tekrar (`practice`, en çok 2, arka arkaya gelmez). Turda kelime başına bir `recordMistake`; fitil bitişi `Confused`'a yazılmaz.
  Kelime geldiğinde fitil 6 sn'den (`FAIR`) azsa süre dolması YANLIŞ SAYILMAZ, kelime yine sorulur.
- Sahne `BombRoom` tek çerçevedir (`this.back`), soru değişince yeniden kurulmaz; `fit()` önce şıkları, sonra etiketi küçültür, sahne kalan yere oturur. Düzene dokununca gerçek listenin tamamını birkaç ekran boyunda ölçün.
- Kelimeler `WordProgress.order(uniqueWords(...))`; "Biliyor"+ kelimelerde %50 TR→EN (`recall`), diğerleri EN→TR (`recognition`). Uygulama arkaya geçince fitil durur; `e.repeat` yok sayılır. Bitişte "Kaçırdıklarımı çalış" → `new ReviewCenterGame(missed)`.
- `uniqueWords(list)`: aynı İngilizce kelimenin iki kaydı (kütüphane + kendi) turda bir kez sorulsun; oyun havuzlarında kullanın.
- Test: `tests/oyunlar/infilak.js`.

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
  `TrMark` anlamları cümlede ekli hâliyle arar (listede ~%97); emin değilse hiçbir yer boyanmaz. Parantez içindeki virgül anlamı bölmez ("(yılan, böcek) zehir" → zehir); değiştirince gerçek listenin bütün cümlelerinde eski ve yeni boyamayı karşılaştırın. Cümle yoksa düğme kapalı.
- **Sığdırma tek yerde: `fitCard`.** Kelime bölünmez, kendi yerine sığana kadar küçülür (en az 16); arka yüz uzunsa önce cümle yazısı, sonra kelimenin yeri daralır (`dar`), sığmayan Türkçe soru daha çok yer alır (`uzun`), yine olmazsa kart içi kayar ve alt kenar solar.
  Kart düzenine dokununca gerçek listeyle bütün kelimeleri birkaç ekran boyunda ölçün; örnek kelimeler yetmez.
- **"Tahmin edeyim" KALDIRILDI** (kullanıcı: hızlı geçmek istiyor, kart boğulmasın). Karta soru, yazı kutusu, tekrar kuyruğu eklemeyin; tahmin istenirse ayrı bir bölüm olarak düşünülecek.
- **Kart ölçmez:** anlamı açılıp geçilen kart `card` (yeni kelime Tanıdık; aşama düşmez, Zorlu değişmez), Açılmadan geçilen kart hiçbir şey kaydetmez. Çevrilmiş kartta çıkılınca o kelimeye de bakılmış sayılır (`keep`). Geri dönmek ikinci kez kaydettirmez (`saved`).
- **Geçişler kesintisiz ve tek uyumda** (kullanıcı: ekran sarsılmasın, kopma olmasın): hepsi `FlashcardsGame.MOVE` / `EASE` (CSS'te `--kd-t` / `--kd-e`). Yeni kart hemen altta durur, eskisi üstünden 28 px kayıp solar (`leave`, `.kd-ghost`); boş an olmaz.
  Anlam ↔ cümle ↔ eş anlamlı `show` ile değişir: kelime zıplamaz, yeni yerine kayar. Boy, çubuk ve düğmeler oynamaz. Kart savurma (`WkCard.fly`/`enter`) burada kullanılmaz. Değişen düğme `guard(id)` ile korunur, ← → bekletilmez. **Okla gelen yeni kart ilk dokunuşu hemen alır** (`moved`, `tapMoved`): 0,4 sn bekletmek hızlı geçen kullanıcının kartını çevirmiyor, "0 kelimeye baktınız" yazdırıyordu.
- **Eş / zıt anlamlılar** (kullanıcı seçti: "işaret ve not"): kartın altındaki sabit bağlantı (`#fc-syn-btn`, yeri baştan ayrılır) anlamların yerine iki dal açar: mavi ≈ "Anlamı yakın olan kelimeler", kiremit ↔ "Anlamı ters olan kelimeler". Satırda İngilizcesi ve Türkçesinin tamamı aynı boyda;
  Türkçe önce başlığa özel karşılıktan (`ExtraMeanings.pair`), sonra listeden, listede yoksa `vendor/ek-anlam.json`'dan (`ExtraMeanings`) gelir; ikisinde de yoksa ekranda UYDURULMAZ, yalnız İngilizcesi yazar. Zıddı yoksa her eş anlamlı ayrı dalda, ikisi de yoksa bağlantı yok. Zorlu kelimede açık kartta "Zorlu listesinden çıkar".
  **Ek anlam dosyası** (2.279 kelime; `{özet: türkçe}`, özet `api/_levels.js` ile aynı): yalnızca kartlar (ya da eş anlamlı sorusu) açılınca bir kez iner; inmezse kart çalışır, sonradan inerse açık satırlar dolar. Kelime listesi DEĞİLDİR, soru ve şıklara girmez.
  **Başlığa özel karşılık** (146 çift, kullanıcı onayı: "o kartlarda doğru karşılığı göster, listeme dokunma"): kelimenin listedeki anlamlarının hiçbiri o eş/zıt ilişkisine uymuyorsa (average ≈ mean) yalnızca o başlığın kartında ve eş anlamlı modu açıklamasında uygun anlam yazar;
  aynı dosyada, özet "başlık|ilişkili" metninindir. Başka kart, liste, soru ve şık DEĞİŞMEZ; dosya inmezse listedeki anlam yazar.
  Liste ya da eş/zıt anlamlılar değişince `node tests/araclar/ek-anlam-uret.js karsiliklar.json liste.json duzeltme.json` çalıştırılır (karşılığı olmayanı bildirir; girdiler repoya KONMAZ), `ExtraMeanings.URL`'deki `?v=` artar.
- Klavye: Boşluk/Enter çevirir, → sıradaki, ← / B önceki, S dinle. Basılı tuşta (`e.repeat`) ve Ctrl/Alt/Cmd ile sayılmaz; `pointercancel` cevap değildir.
- `WkCard` (boy, çizim, kaydırma, `fit`, `toggler`) İnatçı kartlarında da kullanılır; o eski yüzlü düzendedir (`WkCard.back/sentence`). `.wk-front` olmayan kartta `WkCard.size` çalışmaz.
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
  Kayıtlı adres (bekleyen dahil: yenileme bağlantısı ona da gider) varken `set_email` ve `remove_email` şifre ister (`emailGuard`; 403, sınır `change_password` ile ortak); hiç adresi olmayandan ve aynı bekleyen adrese yeniden gönderenden sorulmaz.
  Geçersiz bağlantıda yanıt `expired: true` taşır: pencerede "Şifremi kaydet"in yerini "Yeni bağlantı iste" alır. Sıfırlama bağlantısı 30 dk, doğrulama 24 saat geçerli. Telefonda başka hesap açıksa o hesap çıkıştaki gibi kapatılır (`_forget`, liste boşaltılır; bekleyen cevapları kuyrukta durur). Sıfırlama tüm oturumları siler, kilidi kaldırır, yeni oturum açar.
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
- Panelde düzeltilen Türkçe anlam `yds_words` listesine de geçer (`fixMeaning`), yoksa Atölye eskisini gösterirdi. İngilizcesi değişirse listedeki ad kalır: kararlar kelimenin adıyla durur. Silme ve ekleme listeye GEÇMEZ.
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

## Eş anlamlısını sor (`SynonymMode`, `synonym_mode_v1_<uid>`)

- Ben → "Eş anlamlısını sor". Ayar hesapla gelir (`s:es`; `synAccount`, `SynonymMode.take`; `at` 1 = eski cihaz ayarı, elle seçileni ezmez). **Kapalıyken** eş/zıt anlamlılar YALNIZCA Kelime Kartları'nda ve Sözlük'ün kelime sayfasında görünür.
- **Açıkken** Atölye'nin Pekiştirin oyunları, bölümün eş anlamlısı olan kelimelerini eş anlamlısıyla sorar (`dayGame` → `scope.syn`); yeterli kelime yoksa bunu söyler ve Türkçesini sorar. Önce çalışılmış kelimeler, sonra yeniler gelir. Şıklar, İnfilak ve Ağaç sonunda kaçanın yanında eş anlamlısı da yazar. Sarı düğme, Quiz ve Deneme etkilenmez. Ben yazısı ve oyun girişleri yalnızca eş anlamlısı olanların sorulduğunu söyler. Oyun kapanınca hesabın ayarı geri gelir.
- `SYN_GAMES`: flashcards, multiple-choice, review-center, fill-blanks, time-attack, matching. Bunlar `synonymModeWords()` ile yalnızca eş anlamlısı olan kelimeleri kullanır, `buildSynonymQuestion()` ile "kelime ≈ ?" sorar (çeldirici eş/zıt ya da ortak anlamlı olamaz; soruyla aynı edatlı şık tek kalmaz, soruyla aynı köklü eş anlamlı başkası varken sorulmaz: `sharedParts`; cevap biçimden bulunuyordu).
  Boşluk Doldurma'da cümle yalnızca sorulan eş anlamlı oradaki anlama uyuyorsa gösterilir (`synonymsFor`; "The object of the game" için protest doğru sayılıyordu), yoksa kelime cümlesiz sorulur.
  Cevaptan sonra `synonymExplainText()` eş anlamlıyı ve anlamların TAMAMINI gösterir. Beceri: tanıma. Yeni oyun uygunsa listeye eklenir.

## İnternetsiz açılış (`sw.js` + `OfflineCopy`)

- SW kurulumda yerel dosyaları ve yazı tiplerini saklar (adresler `index.html`'den, metin dosyasınınki `yds.js`'teki `TEXTS`'ten okunur; biri inmezse kurulum bozulmaz). Ağ-önce sürer;
  saklı kopyası olan istek `SLOW_MS` (3 sn) içinde yanıtlanmazsa kopya verilir, istek arkada sürüp depoyu günceller. Kopya yoksa beklenir.
  Yerel dosyada 500/404 gelirse de kopya verilir.
  Sınav takvimi kurulumda iner; kullanılınca inen `sentences.json` ve `ek-anlam.json` güncellemede eski depodan taşınır (`carry`).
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
- Kopyayla açıldıktan sonra sunucudan aynı liste gelirse `WordStore.words` dizisi değişmez (`_applyWords`), yalnızca Zorlu işaretleri güncellenir: yeni dizi Atölye'yi baştan kurdurup ekranı donduruyordu.
- **Kopya beklemeden açılır** (kullanıcı: "Kelimeler yükleniyor" büyük sorun): bellekte liste yokken cihaz kopyası hemen gösterilir (`degraded='kopya'`, şerit yok), istek arkada sürer. `SLOW_MS` (10 sn)
  içinde yanıt gelmezse `'yavas'` olur ve şerit çıkar. Geç yanıt oyun açık değilse uygulanır, açıksa `deferred`. Kopya yoksa "yükleniyor" sürer. Sunucuyu yeniden bekletmeyin.
  Geç yanıt eski olabilir: bekleyen kuyruklar + istekten sonra onaylanan yıldız/zorlu (`ListSync.recent`) üstüne uygulanır.
- **Açılışta tek istek:** `/api/words` yanıtı `wrong_words` ve `study_list`'i de taşır (`null` = okunamadı; istemci o zaman kendi ucuna sorar). Vercel'de her uç uykudan ayrı uyanır (1-2 sn): açılışa sırayla beklenen yeni istek EKLEMEYİN.
- **Ortak kütüphane cihazda kalır** (`OfflineCopy.library`, özet `library_hash_v1`; kişisel değildir, çıkışta silinmez): istek `&lib=<özet>` taşır, sunucu aynıysa yalnızca kişisel kelimeleri gönderir (`library.same`). Kopya okunamazsa tamamı istenir. İçine kişisel kelime YAZMAYIN.
  Özet veritabanında hesaplanır (`libraryStamp`): kopya güncelse kütüphane satırları HİÇ okunmaz (ücretsiz veritabanında aylık okuma sınırı var). Seviye hesabı ya da yanıt satırının alanları değişirse `_levels.js` `VERSION` başındaki sayı artar.
  `GET /api/words` sorguları aynı anda çalışır; sıraya dizmeyin. "Yükleniyor" yazıları `.late` ile ancak 1,2 sn sonra görünür.
- **Cümleler de cihazda kalır** (`SentenceBank._own`, `OfflineCopy.sentences`, anahtar `cumle:<uid>`; hesaba özeldir, çıkışta silinir): istek `&h=<özet>` taşır, sunucu aynıysa `same` döner (2,3 MB okunmaz, inmez). Yavaşsa en çok 3 sn beklenir, kopyayla başlanır; yoldaki istek yinelenmez, geç yanıt sonraki oyunda kullanılır (`asked`). Ulaşılamazsa kopya kullanılır, sonraki açılışta yeniden sorulur (`partial`).
- **Uyandırma** (`AuthStore.wake`): giriş ekranı açılınca `/api/words?wake=1` ve `login {action:'wake'}` çağrılır (en çok 4 dakikada bir; kimliksiz, veri dönmez).
- `degraded` iken görünür sayfada `RETRY_MS` (30 sn) aralıkla `reconnect()` (`_watch`, `renderWordState` kurar/kaldırır).
- **Yeni sürüm (`AppUpdate`):** telefonda uygulama kapanmadan durur, öne gelince eski sürümle sürerdi. Öne gelişte (`EVERY` 1 dk) `sw.js` yeniden sorulur; yeni sürüm kurulunca sayfa bir kez yenilenir: yalnızca oyun, pencere, yazı kutusu, karşılama ve panel
  kapalıyken ve ya öne gelişten sonraki `QUIET` (10 sn) içinde ekrana dokunulmamışken ya da uygulama arkadayken. Açık sayfa zaten yeniyse yenilenmez. Testte yeni sürüm: `/__yeni?v=99.1`.
- SW sorgulu sayfa açılışlarını (`?reset=`, `?verify_email=`) SAKLAMAZ (tek kullanımlık anahtar).
- `online` / öne gelme → `reconnect()`. Oyun açıkken liste değiştirilmez (`deferred`, `closeGame` sonrası çekilir).
- İnternetsiz çalışmayanlar: kelime ekleme, giriş; seviye sonucu bağlantıyı bekler. Cümle bankası yalnızca daha önce açıldıysa.
- Test: `tests/oyunlar/internetsiz.js`.

## Atölye'nin çalışma kuralları (`yds/`; düzen ve ekranlar: "Ana Menü ve Atölye")

- Kod `yds/yds.js`, `yds/cizim.js`, `yds/yds.css` + `api/_yds-sekme.js`; uygulamaya sarılarak bağlanır (`HomeScreen.render`, `WordProgress.record`, `AdminPanel.renderLibrary`). Aşağıda "gün", durak düzeninde "durak" demektir.
- **Bölümün kelimeleri** listenin sırasıyla gelir (`dayWords`); çalışılan bölüm `s:gun` (`cur`), yalnızca bakılan `view`. Bakmak ve kartları açıp çıkmak yeri değiştirmez; ilk kelimesine bakmak ya da cevaplamak değiştirir (`scope.move`). Atlanan bölüm kaybolmaz (`nextDay` sonda ona döner).
  Her yüzlüğün içinde metinde geçen kelimeler kendi ellisinin başına alınır (`arrange`, `textEnd`); yüzlüğün kelimeleri değişmez. Durakta seviye 1-2'de kolaylar önce gelir (`dayLeft`). Yanlış "Biliyorsunuz" listede düzeltilir (`fix`). Bölüm başlıkları (`PARTS`) yalnızca 11.287 kelimelik listede yazar.
- **Parça (kullanıcı isteği):** günün kalan kelimelerinden 20/30/40/50/Hepsi (sona 10'dan az kelime kalacaksa son parçaya katılır: 65 = 20+20+25, `partSize`; kilit penceresinin sayısı büyütülmez) (`s:boy`, kelimeleri `s:parca:<id>`; önce yarım kalan `l` kelimeler). Sıra kelimelerden hesaplanır (`portion`): kart → oyun. **Sarı düğme doğrudan kartları açar;** "Biliyorum / Bilmiyorum" ayırma ekranı KALDIRILDI (kullanıcı reddetti), geri getirmeyin. Bakılan yeni kelime `l` olur (`scope.looks`). Kart tek başına tamamlamaz; dört oyundan biri tamamlar (Pekiştirin'deki Kartlar yalnızca bakmak içindir). "Biliyorum" tamamlanmış sayılır.
  Yarıda çıkınca bilinenler sayılır, kalan parçada durur. Oyuna `scope.part` ve `scope.left()` gider: kaçan kelime aynı oyunun sonunda en çok 3 kez daha sorulur, tek kalırsa araya başka kelimeler girer (`ScopeTour.REPEATS`, `between`; Şıklar `again`, Boşluk `q.again`), Ağaç "Sıradaki ağaç" ile sürer, İnfilak'ta bilinmeyen parçada kalır. Parçanın oyun sonunda "Bütün kelimeler soruldu" yazmaz (gün bitti sanılıyordu).
  Sonda bilinen kelime `practice` olsa da `o` olur (`recorded`), hafıza aşaması ilerlemez. Yeni oyun eklenirse aynı kurala uymalı.
- **Metinler bölümlere kelimelerine göre düşer** (`textsOf`): elli kelimeye bir metin; bölümün ilk metni Paragraf'ın, ikincisi Deneme'nindir. İkiden çok metin düşen günün fazlası sıradaki günlere kayar. Metni olmayan bölümde Paragraf sıradaki metnin yerini söyler, Deneme yalnızca kelime sorar.
- **Paragraf** (`YdsTextGame`, `.yp-*`, `yds/paragraf.json`): metin → kelimeye dokununca anlamı (kelime sorusunda sorulan kelimeninki cevaba kadar söylenmez) → 4 soru (ana fikir, ayrıntı, çıkarım, kelime) → cevabın geçtiği cümle boyanır → kaçan sorular doğru cevabı, seçilen şık ve açıklamasıyla (Deneme'nin cevaplarındaki gibi), metnin Türkçesi. Kelime ilerlemesi YAZMAZ; en iyi sonuç `s:par:<id>`. Yarım kalan yer yalnızca bellektedir, hesap değişince silinir (`attach`).
  Metinler özgündür (Claude yazar; telifli içerik yok), 85-105 kelime (11. günden sonra en çok 120), o günün kelimelerinden en az 12'si geçer, bilgiler gerçek olmalıdır. **Yeni günlerin metinleri döngüyle gelir (kullanıcı isteği, her pakette sorulmaz):** `metin-yazari` ajanı 5 günü yazıp rapor verir, ana ajan her cümleyi, soruyu ve bilgiyi denetleyip düzeltir, dala ekler, ajanı sıradaki 5 gün için yeniden çağırır. Metinler ve karar PDF'i kullanıcıya gönderilir; canlıya yalnızca "Ana dala birleştir" ile geçer.
  **Metin zor olmasın, kelime havuzuna göre yazılsın (kullanıcı isteği):** o güne kadarki kelimeler ağırlıktadır; sonraki günlerden yalnızca konu için şart olan birkaç kolay kelime girer, soru ve şıklarda da öyle. Zor konu adı ya kullanılmaz ya da cümle içinde kolay kelimelerle açıklanır.
  Dosya: `gun[N] = {t, tt, p: [[[İngilizce, Türkçe]]], q: [[tür, soru, [doğru, 3 yanlış], dayanak cümlesi, açıklama]]}`; `d` = yüzlüğün ikinci metni (aynı biçim ve kurallar; Paragraf olarak da okunur, anlam tablosuna GİRER); `w` / `f` = metindeki biçim → listedeki kelime ("saw" → see) ya da `[kelime, anlam]` (listede olmayanlar). `o` = yalnızca dokununca çıkan anlam için, `f` ve `w`'nin önüne geçer (kalıp: "for good"; `left [side]` = yalnızca "side"dan önceki "left"); gün sırasını etkilemez, düzeltme buraya yazılır (`f`/`w`'ye eklemek kelimelerin gününü oynatır). Metindeki her kelimenin o cümledeki anlamı çıkmalıdır. Dosya değişince `yds.js`'teki `?v=` artar.
  Büyük yazı ayarında sayfa kayar, metin en az 5,5rem kalır, "Devam" altta durur; olağan boyda hiçbir metinde kaymaz. Düzene dokununca bütün metinlerle ölçün.
- **Deneme** (`YdsExamGame`, `MiniExamGame`'den türer; `.de-*`): bölümün öğrenilmiş kelimelerinden 16 cümle sorusu (listenin kendi çeldiricileri) + bölümün ikinci metninden 4 soru (Paragraf'ın metni kullanılmaz, cevapları önceden bilinirdi; metin yoksa 20 soru da kelimedir), 20 dakika. Soru → optik form (boşlar görünür, dokununca o soruya gider) → sonuç (bölümlere göre) → cevaplar.
  Bitene kadar doğru/yanlış, anlam, çeviri gösterilmez. Boş varsa bitirmeden sorar. Yalnızca kelime soruları, bir kez, sonda yazılır; metin soruları ilerleme YAZMAZ. En iyi sonuç `s:den:<id>` (yarıda çıkılırsa yazılmaz). Yeni denemede önce o oturumda sorulmamış kelimeler gelir (`asked`). Quiz'de az önce sorulanlar sona kalır. Quiz ve Deneme'de kaçanların destesi (`sourceWords`) günün öteki kartlarına geçmez: "Yeniden bak" / "Bitir".
- **Quiz** (`YdsQuizGame`, `.qz-*`): metin istemez. Bölümün öğrenilmiş kelimelerinden 10 karışık soru: 3 anlam, 2 İngilizce, 3 cümle (`context`), 2 dinleme; tür dolmazsa yerini anlam alır. Üstte numaralı kutular (✓ / kesik çizgili ✗).
  Doğru anlam ve İngilizce sorusu 1 sn sonra ilerler; yanlışta, cümlede ve dinlemede cevap kartta açılır, "Devam" beklenir. "Şu an dinleyemiyorum" o quizin dinleme sorularını aynı şıklarla yazılı yapar. Seviye 1-2'de cümle sorusunda "Türkçesini göster" vardır (`hint`, H); açılan soru `recall` yazılır. Okunuşu başka kelimeyle aynı olanlar (`SAME`: see / sea) dinleyerek sorulmaz. Uzun sözcük harften bölünmez: yalnızca kendi yazısı küçülür (`fitCard`, `--n`; `.qz-orta`'ya `overflow-wrap` eklemeyin, taşma ölçülemez).
  Her cevap o anda, bir kez yazılır; en iyi sonuç `s:quiz:<id>` (yarıda çıkılırsa yazılmaz). Sonda türlere göre sonuç ve kaçan kelimeler.
- **Eski kelimeler:** günün başında sarı düğme önce hatırlamadır; "Şimdilik geç" o gün için atlar (`s:atla`), Ana Menü'de satır olarak durur. Düğmede yazan sayı gerçekten sorulandır (en çok `TURN`, 30); o gün başlanmışsa "30 kelime daha hatırlayın" (`askText`) ve üstünde "Bugün 10 eski kelime soruldu" yazar: düğmedeki sayı aynı kalınca yapılan iş sayılmamış sanılıyordu. "Hatırladınız" yazmayın (sayıda yanlışlar da var), kalan ya da toplam yazılmaz. İlk turdan sonra düğme yeni kelimeye GEÇMEZ (ölçüldü: tekrar birikiyor).
- **İkinci tekrar sistemi YOK:** aralık ve aşama `WordProgress`'indir. YDS yalnızca kararı tutar: `k` Biliyorum (7 gün sonra bir kez sorulur; doğru → `b` ve beceri `known`, yanlış → `l`), `l` öğrenilecek, `o` öğrenildi (becerisi 0'dan büyük, alıştırma olmayan doğru).
- Kaçan gün birikmez, tekrar günde en çok 300 (`REVIEW_MAX`; ekranda yazan sayı gerçekten sorulandır), sınavdan önceki 7 gün yeni kelime yok (haftaya 30'dan az kelimeyle giren hariç), borç ya da suçlama yazılmaz.
- Oyunlar kopyalanmaz: `launchGame(id, { scope: { words, all, skillOf, part?, left? } })` (`WordStore.scope`; `closeGame` kaldırır; günlük hedef uygulanmaz; eş anlamlı yalnızca `scope.syn` ile). Pekiştirin'deki dört oyun HER durumda günün "Biliyorum" dışındaki BÜTÜN kelimelerini sorar (`dayGame`, `scope.day`, `scope.rank`: bakılıp tamamlanmayan → bakılmayan → öğrenilen).
  Kullanıcı: "Şıklar'da sürekli 5 kelime var, kalan kelimeleri göremiyorum"; "oyun yalnızca kartına bakılanı sorar" kuralına DÖNMEYİN. Oyunda ilk kez tanışılan kelime bilinirse `o`, bilinmezse `l` olur. Sarı düğme (`play(id, true)`) parçayı tamamlar; `MIN_DAY` (10) kelimeden azsa günün öteki kelimeleri araya girer. Bu oyunda az önce sorulan kelime sıranın sonuna geçer (`scope.asked`). Öğrenilmemiş kelime, az önce sorulmuş olsa da öğrenilmişlerin önündedir (`ScopeTour.sorted`). Bakılmamış kelime kalmayınca günün çalışılmış kelimeleri sorulur.
  **Kartlar kutusu ayrıdır (`dayCards`):** hangi durumda olunursa olsun (parça, oyun bekleyen parça, hatırlama) ayar ekranı ÇIKMADAN günün BÜTÜN kartlarını açar: önce bakılmayanlar (parçanınkiler başta), sonra bakılanlar, en sonda bilinenler
  (kullanıcı iki kez bildirdi: "sürekli 5 kartta döndürüyor", "kartlar gözükmüyor"). Anlamına bakılan yeni kelime `l` olur ve öteki oyunlara da girer. Yön ve ses deste sonundaki "Ayarlar"dadır. Sınav haftasında yeni kelime göstermez.
  **Kendi seçtiğim kelimeler** (Ben; `pool`, `playWords`, `s:gunler`): bugün öğrenilenler, bütün öğrenilenler, Favorilerim (`favWords`) ve Zorlu kelimelerim (ikisi de boşsa çıkmaz) ya da istenen günler, beş oyunla (Ağaç da seçilenlerin hepsini "Sıradaki ağaç" ile sorar, `playOwn`; kalan 200'den çoksa sonda sayı yazılmaz). Sözlük → Favoriler → "Favorileri çalış" aynı pencereyi açar (`playFavs`). Oyun kapanınca aynı pencereye dönülür (`backTo`, `reopen`). Sırası gelmemiş ve "Biliyorum" denmiş kelimede doğru cevap `practice`tir (`scope(…, true)`): plan ve 7 gün yoklaması değişmez.
  **YDS'den açılan oyunda mod ve soru/kart sayısı SORULMAZ (kullanıcı isteği), yön kalır; sarı düğmenin Şıklar'ında yalnızca bir kez sorulur (kullanıcı onayı), sonra `mc_quiz_settings_v1`'deki seçimle doğrudan açılır, Pekiştirin'deki Şıklar'dan değişir.** Çoksa `ScopeTour` (`app.js`) en çok 60'lık eşit turlara böler; sorulanlar `scope.asked`'de durur.
  Kullanıcı istemedi, yapmayın: Atölye'den açılan Boşluk Doldurma'da cümlenin Türkçesini kapalı getirmek.
- **Metin dosyası olmadan bölümler AÇILMAZ** (`loadTexts`): günün kelimeleri metinlere göre dizilir; dosyasız açılınca 60 günlük hesapta günün 55 kelimesinden 4'ü kalıyordu. Kopyası cihazdadır (IndexedDB `yds_v1`, `metin`; adresi `TEXTS`), kopya da ağ da yoksa beklenir. Yalnızca 404'te metinsiz açılır.
- **Oyun ya da sayfa açıkken de hesabın kaydı alınır** (`lookAgain`): yoksa oyundan çıkınca ekran eski kalıyor, öteki cihazda biten iş yeniden soruluyordu. Açık oyunun soruları değişmez. Açık kalan oyun ya da sayfa ötekinin ilerlediği günü, düzeyi geri almaz (`scope.from`, `YdsDonePage.move`, `shown`); yeni sayfa da açılıştaki değerle karşılaştırmalı. Kapanmayan: internetsiz sayı / düzey değişimi, yanıt gelmeden basmak. Test: `acik-kalan-oyun`.
- `Store.write` cihazdaki kaydı ezmez, birleştirir (iki sekme). `set` yazmayı dokunuşun sonuna bırakır (`soon`, mikro görev: bir cevap üç kayıt yazsa da cihaza bir kez yazılır; aylar sonra her dokunuş ağırlaşıyordu); `setTimeout`'a çevirmeyin, kayıp aralığı açılır. Gece yarısı ekranda açık duran sayfa yeni günle çizilir (`drawnDay`). Atölye isteği 20 sn'de bırakılır.
- Gönderilemeyen karar 30 sn'de bir yeniden denenir (`Store.again`; okuma başarısız olunca da), çıkışta da gönderilir.
- Kayıt: `yds_v1_<uid>` + `yds_state` (`GET /api/words?yds=1&since=`, `POST {action:'yds'}`; son yazan kazanır, ama en iyi sonuçlarda ve kilitte büyüğü kalır: `topOf` istemcide, `top` sunucuda). Liste: `yds_words`, yönetici panelden `yds_list` ile yükler; yüklemek kütüphaneye dokunmaz, `step: 'replace'` (onaylı düğme) kütüphane sahibinin kelimelerini listeyle değiştirir ve cümleleri `user_words.sentence`'a yazar (istemci `GET /api/words?sentences=1`, `sentences.json`'un önüne geçer); kararlar kelime adıyla durur, liste değişince kaybolmaz. Liste dosyası depoya KONMAZ.
- Cihazdaki liste sunucu beklenmeden açılır (`load(null, true)`); yenisi arkadan gelir, oyun açıksa kapanınca uygulanır (`next`). Panelden yükleme biter bitmez liste bu cihaza alınır (`download`).
- **Liste dosyası sorulmadan yayına girmez** (`askList`, `listDiff`): gün sınırları listenin sırasına bağlıdır. Çıkan ya da yeri değişen kelime varsa `YAYINLA` yazılır, anlamı değişenler sayılır; önce yayındaki liste `calisma-listesi-yedek.json` olarak iner (aynı yerden yüklenince birebir döner). `finish` yanıtı kaybolursa sürüm sunucuya sorulur.
- "Listeyle değiştir" `library_replace` kaydından önceki satırları "Fazlalıkları sil"e kapatır (`after_import`); adı değişen kelimenin yazılı cümlesi silinir (eski adı sorardı).
- `yds/sira.json` yalnızca özet + sıra (CC BY-SA 4.0, kaynaklar `yds/OKU.md`). Sınav tarihleri yalnızca `yds/takvim.json`; gün Türkiye saatine göre.
- `yds/` dosyası değişince `index.html`'deki `?v=` ve `sw.js` `CACHE_VERSION` artar (`yds/…?v=` SW'de depodan verilir). Test: `yds-sekmesi`, `calisma-duzeni`.
