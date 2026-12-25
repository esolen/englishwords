# KARAR: yeni kullanıcı mantık hataları

Her maddeyi kodda doğruladım; tarayıcıda çalıştırmadım. Maddeler tek tek, her biri testiyle birlikte commit edilir. `app.js`, `index.html` ya da `style.css` değişince `?v=` ve `sw.js` `CACHE_VERSION` artar.

## 1. Filtreler hesaba özel olsun (raporda yoktu)
**Doğrulama:** `wordplay_filters_v1` (app.js:13) ve `synonym_mode_v1` (2782) cihaz geneli. Aynı telefonda açılan yeni hesap öncekinin filtresini alıyor ve ilk gün "Bu seçimde kelime yok" görüyor.
**KARAR:**
- Anahtarlara `_<uid>` eklenir. `_applyWords` içinde `WordStore.owner` değişince yüklenir, kutucuklar da eşitlenir (`syncFiltersFromDOM` kutuyu esas alıyor). Kayıt yoksa kapalıdır.
- Güncelleme anında açık oturum varsa eski değer bir kez ona taşınır, eski anahtar silinir.

**Test:** A filtre açar, çıkar; B kapalı görür; A dönünce açık.
**Risk:** düşük.

## 2. Bekleyen ders/seviye sonucu tek sıradan gitsin (raporda yoktu)
**Doğrulama:** `_sync()` yalnızca harita açılışı ve sonuç ekranlarında çağrılıyor (12299, 12761, 12800, 13075). İnternetsiz ölçülen seviye, uygulama yeniden açılınca sunucunun eski değeriyle eziliyor.
**KARAR:**
- `LessonQueue` nesnesi: aynı depo anahtarı, sabit uid, aynı anda tek gönderim (çift çağrı kayıt düşürmesin).
- `_fetchOnce` 0. adımında (var olan 3 sn sınırıyla) ve `resumeSync`'te çalışır.
- Sırada `set_level` varsa `_applyWords` sunucudakini değil onu kullanır.

**Test:** `kayip-korumasi`: internetsiz seviye → yenile → seviye korunur → bağlantı → sunucuda; eşzamanlı iki çağrı kayıt kaybetmez.
**Risk:** orta.

## 3. Seviyesi bilinmeyene kolay kelime
**Doğrulama:** `arrange` seviye 0'da listeyi aynen döndürüyor (339-341).
**KARAR:** Filtre kapalı, `level===0` ve `WordProgress.map.size < 100` ise 1. seviye gibi dizilir. `current()` değişmez. 100'den çok kelime görmüş eski kullanıcı etkilenmez.
**Test:** `seviyeme-gore-kelime`: yeni kullanıcıda ilk 15 yeni kelime 1-2. seviyeden (yeterince varsa); 100+ kelimelide eski düzen.
**Risk:** düşük.

## 4. Doğrudan ders, kaldığın yerden devam, doğru yazılar (10, 17, 24)
**Doğrulama:** `init` hep haritayı açıyor (12230). "Bugünkü tekrarın bitti" yalnızca `due===0` demek (1340). Kartlar kayıt yazmıyor; yarıda çıkınca iz kalmıyor.
**KARAR:**
- `launchGame(id, opts)` → `init(opts)`. Bugün'deki ana düğme ve `hs-lesson` `{lesson:true}` ile açar: sıra gönderilir → `overview` → `_last() || _suggest()` → `startLesson`. Bütün seviyeler bittiyse harita. Oyunlar'daki kart yine haritayı açar.
- Yarım ders `lesson_open_v1_<uid>`: seviye, kelime id'leri, kart sırası, `asked`, `missed`, filtre durumu, zaman. Kart ve cevap sonrası yazılır, `finish()`te silinir.
- 24 saat içinde ve filtre aynıysa Bugün'de tekrardan da önce gelir: "Dersin yarım kaldı" / **"Kaldığın yerden devam et"**. Tekrar varsa altında durur.
- Testte kalındıysa test baştan başlar ama `asked/missed` geri yüklenir: mükerrer kayıt olmaz. Kelimelerden biri artık yoksa kayıt atılır. İnternetsizde ve eş anlamlı modunda gösterilmez.
- Görülenlerin hepsi bugünse (`seen === DailyGoal.count()`): **"İlk 10 kelimen tamam"** (gerçek sayı) / "Zamanı gelince tekrar karşına çıkacaklar." Diğer durumlarda: **"Bekleyen tekrarın yok"**.

**Test:** `ana-ekran`, `kolaydan-zora`: 4 kart → çık → devam; testte çık → tek kayıt.
**Risk:** orta.

## 5. Karşılama
**Ne zaman bir kez:**
- `GET /api/words` yanıtına `fresh_account` eklenir. Şunların hiçbiri yoksa true: `word_progress`, `user_statistics`, `user_study_list`, kendi `user_words` kaydı, `lesson_progress`'te `level_set` / seviye > 1 / tamamlanmış kelime. Sorgu hata verirse false. Yeni sütun ve dosya yok.
- İstemci şartları: `fresh_account`, `degraded` yok, bellekte ilerleme yok, bekleyen kayıt yok, en az 40 kelime var, `welcome_v1_<uid>.done` yok.
- Eski kullanıcı görmez. Hiçbir iz bırakmamış eski hesap yeni sayılır.
- Seviye seçilince `set_level` → `level_set=true`: ikinci cihazda da açılmaz.
- "Şimdilik geç" yalnızca o cihazda `done` yazar; ders yapılmadan başka cihazda yeniden çıkabilir, kabul.
- 40'tan az kelimede açılmaz ve `done` yazılmaz.

**Ekranlar:** `#welcome-view`, tam ekran, 2D, `--hs-*`, menü gizli. `history`'ye dokunulmaz; ekranda "Geri" düğmesi var. Maymun için taslaktan ayrıntılı kod çizimi; `aria-hidden`.
1. "Merhaba {ad}! Ben sana yol göstereceğim." / "Kelimeleri kartla öğren, cümlede dene, unutmadan tekrar et." → **Başlayalım**
2. "Günde ne kadar vaktin var?" 5 dk · 10 yeni kelime / 10 dk · 20 / 20 dk · 30 → `DailyGoal.set`. "Sonra Ben bölümünden değiştirebilirsin."
3. "Nereden başlayalım?" **Kısa testle bul (önerilen)** / Yeni başlıyorum → 1 / Biraz biliyorum → 2 / İyi biliyorum → 3
4. Test: "Bilmiyorsan 'Bilmiyorum' de. Bu bir sınav değil."
5. "Başlangıç noktan: Seviye N" / "İlk derslerde bunu birlikte netleştireceğiz." → **İlk dersi başlat** (madde 4) / Ana ekrana git

Yüzde ve "şu kadar kelime biliyorsun" yazılmaz; 12 soru buna yetmez.

**Test ayarı:** `LevelEstimator.done(answers, {MIN, MAX, SURE} = this)`; karşılama `{10, 12, 0.85}` verir, Ben'deki uzun test 18/30 kalır. Kendi benzetimimde 1200 kişide tam isabet/±1: kısa %68/97, uzun %76/99. Yol haritasındaki 78/98'den düşük; bu yüzden madde 6 şart. Soru bankası ve soru üretimi `LevelTestGame`'den ortak statik işlevlere alınır. Test hiçbir ilerleme kaydı yazmaz.

**Saklama:** `welcome_v1_<uid> = {done, step, choice, answers:[{level,result}], lessons:0, asked:false}`. Yarıda kapanırsa aynı adımdan, test baştan.
**İnternet koparsa:** test cihazdaki kelimelerle biter, seviye sıraya girer. Düğme "Ana ekrana git" olur; "Seviyen kaydedildi, bağlantı gelince ders açılır."
**E-posta/şifre penceresi:** karşılamanın üstünde açılır. "Kayıt başarılı" bildirimi kalkar.
**Test altyapısı:** Otuz kadar oyun testi yeni hesap açıyor. `tests/sunucu.js`, `/__karsilama?v=1` çağrılmadıkça `fresh_account`'u yanıttan çıkarır. Canlı koda test anahtarı konmaz.
**Yeni test `karsilama.js`:** bir kez görünür; ilerlemesi/yıldızı/yanlışı olan görmez; ikinci cihaz; kopma; geç; 39 kelime; 320 px; klavye; testten sonra `word_progress` boş.
**Risk:** yüksek; ayrı commit.

## 6. İlk iki derste "önce sor"
**Doğrulama:** kartlar kayıt yazmıyor; bütün kayıt `answer()` ve `finish()` içinde.
**KARAR:**
- Yalnızca `welcome_v1` var, `lessons < 2`, filtre ve eş anlamlı kapalı, tekrar dersi değilse. Eski kullanıcı ve ikinci cihaz normal ders görür.
- Destede daha önce görülmemiş her kelime kartından önce EN→TR sorulur: 4 şık + **Bilmiyorum**, "Biliyor musun?"
  - Doğru: "Bunu biliyorsun, testte yine soracağım." → kart atlanır.
  - Yanlış/Bilmiyorum: doğru şık gösterilir, "Şimdi öğrenelim" → kendi kartı açılır.
- Bu soru **hiçbir şey kaydetmez**: `recordMistake/recordSuccess`, `Confused`, `DailyGoal`, skor yok. Kelime ders testinde yine sorulur; hafıza, günlük hedef ve `completed_words` eskisi gibi yalnızca oradan yazılır. Şans eseri bilinen kelime böylece tamamlanmış sayılmaz. Lessons API'si değişmez.
- "Teste geç" kalanı atlar. `lessons`, `finish()`te artar (geçse de kalsa da).
- Cevap `welcome_v1.answers`'a girer. `looksLikeTurkish` ve 70 karakterden uzun anlamlı kelime sorulur ama tahmine katılmaz.

**Seviye önerisi:** ders sonucunda, dersten en az 6 geçerli cevap varsa. P = `_starts` toplamı.
- **Yukarı: P(daha yüksek) ≥ 0,90 ve o derste bilinen ≥ %80.** Sunucu dersi seviyenin en kolay 25 kelimesinden seçiyor (`_engine.js` `WINDOW`); cevaplar iyimser çıkar, eşik bu yüzden yüksek.
- **Aşağı: P(daha düşük) ≥ 0,80 ve bilinen ≤ %40.**
- Hep bir basamak ve toplamda bir kez (`asked`). "Bu kelimelerin çoğunu biliyorsun. Seviye 3'e geçelim mi?" / "Seviye 1 şimdi sana daha rahat gelir. Geçelim mi?" → **Geçelim** / **Burada kalayım**. Geçelim: `set_level` + `lesson_last_level`; tamamlanan kelimelere dokunulmaz. Aynı derste `leveled_up` olduysa öneri çıkmaz.

Kodlamadan önce eşikler "en kolay 25" etkisiyle yeniden benzetilir. Kabul: yanlış öneri, bütün kullanıcıların %5'inden az; aşarsa eşik yükseltilir.
**Test:** kayıt sayısı normal dersle aynı; `daily_new` yalnızca testte artar; 3. derste sorulmaz; öneri bir kez.
**Risk:** orta.

## 7. "Kelime ekle" kullanıcıdan kalksın
**Doğrulama:** `open-db-modal-btn`, `empty-banner-import-btn`, `#word-db-modal`; `launchGame` boş listede bu pencereyi açıyor (1967).
**KARAR:**
- Düğmeler, pencere ve `setupModals`'taki yalnızca o bölüm silinir; filtre dinleyicileri aynı işlevde, kalır. Yönetici paneli ayrı yol (`library_add`), değişmez. Kendi kelimeleri görünmeye devam eder.
- Boş kütüphane: "Kelimeler henüz hazır değil" / "Biraz sonra yeniden dene." + **Tekrar dene**. "Listenize ekleyin" uyarıları: "Bu oyun için en az 6 kelime gerekiyor. Kelime seçimini değiştir."
- `/api/words/add` kalır: yalnızca kişinin kendi listesine yazar, testler de onu kullanıyor.

**Test:** `ana-ekran` güncellenir; eski kişisel kelime listede.
**Risk:** düşük.

## 8. Giriş kapısı (5, 9)
**Doğrulama:** giriş yalnızca `username` arıyor (login.js); kayıt sınırı ağ başına saatte 5 (register.js).
**KARAR:**
- Alan "Kullanıcı adı ya da e-posta". `@` varsa doğrulanmış, sonra bekleyen e-postalarda aranır; en çok 3 hesapta şifre denenir, yalnızca şifresi tutan açılır. Başarısız deneme hem yazılan kimliğe hem bulunan kullanıcı adlarına işlenir; ikisinin sınırı da denetlenir. Hata metni hesabın varlığını belli etmez.
- Kayıt modunda alan "Kullanıcı adı", altında: "3-30 karakter: küçük harf, rakam, nokta, tire, alt çizgi". Şifre kuralı da kutunun altında sürekli görünür.
- Kayıt sınırı saatte 30; şifre deneme sınırları değişmez.
- Açıklama: "YDS kelimelerini cümle içinde öğren, unutmadan önce tekrar et." Kart düz `--hs-*` renklerine geçer; ad değişmez.

**Test:** `sifre-yenileme`/`yonetim`: iki yazımla giriş, aynı e-postalı iki hesap, kilit e-postayla aşılamaz.
**Risk:** orta (güvenlik).

## 9. Arama ve kelime kartı (13, 14)
**Doğrulama:** `renderWords` düz `includes` kullanıyor.
**KARAR:** `foldTr()` ile ç/c, ğ/g, ı/i, ö/o, ş/s, ü/u ve şapkalılar iki tarafta eşitlenir. Satıra dokununca `<dialog>`: kelime, bütün anlamlar, örnek cümle ve çevirisi, Dinle, yıldız. Cümle dosyası ilk dokunuşta iner; inmezse cümle bölümü gizlenir. Kelime türü yazılmaz, hiçbir şey kaydedilmez.
**Test:** "vazgecmek", "İ/ı"; yıldız ve dinle kartı açmaz.
**Risk:** düşük.

## 10. Küçük tutarsızlıklar
- **Kapalı oyunlar (12):** 20'den az kelime görülmüşken İkizler ve Çark kartında "Birkaç dersten sonra açılır"; kesin sayı vaat edilmez (açılış benzer/uygun harfli kelimelere bağlı). Boş ekranda **"Derse başla"**.
- **"Bunu Öğrendim":** yanlış açıklamasından kalkar (3391, 4774, 6115, 9211, 10055); doğru cevapta kalır.
- **Seviye adı (19):** derslerdeki "YDS N" → "Seviye N"; kartlardaki "Zirve" modu → "Zor". Kayıtlı `id` değişmez.
- **Günlük hedef (23):** ayar yalnızca Ben'de; Günlük Tekrar'da sadece "Bugün 4/20 yeni".

**Test:** ilgili oyun testleri. **Risk:** düşük.

## 11. "Sen" dili (18)
En son, yalnızca metin: `app.js`, `index.html`, kullanıcıya dönen `api/` hataları. Yönetici paneli ve e-posta şablonları dahil değil. Testlerdeki metinler birlikte güncellenir, bütün testler çalışır.

## Yapmayalım
- **Üye olmadan deneme:** kullanıcı karşılamayı "üye olup giriş yaptıktan sonra" diye tarif etti.
- **"Önce sor" cevabını kaydetmek:** 1/4 şans payı hafızayı ve Zorlu listesini bozar.
- **Seviyeyi kendiliğinden değiştirmek:** yalnızca önerilir.
- **Skorları Ben'e taşımak (20), 3D seviye testini yeniden çizmek:** oyun yenilemesiyle birlikte.
- **Bu döngüde hesap silme:** veri siler. **Gizlilik sayfası:** iletişim bilgisi ve hukuki karar ister. **Simge, ad, para modeli:** kullanıcı seçer. Hepsi Play Store adımında sorulur.
- **Hatırlatma, sınav tarihi, haftalık özet:** önce ilk gün düzelsin.

## Durum
- [x] 1, 2, 3, 4, 5, 7, 8, 9, 10 (5'teki karakter geçici: kullanıcı susamuru seçecek)
