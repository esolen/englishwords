# Ajanların ortak hafızası

İşe başlamadan okunur. Buradaki konu, **yeni kanıt yoksa** yeniden yazılmaz. Yalnızca ana ajan günceller. Son güncelleme: 31 Aralık 2026 (canlıda v4.3.23).
Kalıcı kurallar `AGENTS.md`'dedir; burası onun kısa tamamlayıcısıdır. Depo herkese açık: kişisel bilgi ve düzeltilmemiş güvenlik konusu buraya YAZILMAZ, ana ajana ayrıca söylenir.

## Reddedildi (yeniden önerme)
- Ajanların yalnızca değişiklik olunca çalışması (31 Aralık): kullanıcının vakti yok, döngü sürsün istiyor.
- "Geride olduğum söylensin" (tur 19): kaçan gün suçlanmaz. Zorlu kartlarına soru; her yanlışta "Zorlu'ya eklendi" yazısı (tur 18).
- Kullanıcı reddetti: gün serisi, rozet, puan, sık bildirim, ses efekti, kendiliğinden okunuş, 3D, widget, tasarım ajanı, kaldırılan oyunlar, metinli yerleştirme, "bunu biliyor musun" yoklaması, toplam ya da kalan kelime sayısı, kartlardan önce ayırma ekranı, kartta soru/tahmin, adım listesi, sayı kutuları, küçük süzgeçler, iç içe kutular.
- Atölye'den açılan oyunda mod ve soru sayısı sorulmaz. Ağaç ve Hatırlama'da yanlışta açıklama sayfası açılmaz.
- Atölye'den açılan Boşluk Doldurma'da cümlenin Türkçesini kapalı getirmek.

## Tartıldı, yapılmayacak
- Tur 29-31: başlanmış durağın kelimelerini düzeye göre değiştirmek; Seviyemi Bul'u kaldırmak; Zorlu kartlarıyla İnatçı turunu birleştirmek; İnatçı'yı ana ekrana taşımak; metinleri üst düzeyde yeniden dağıtmak; biten günü Ana Menü yolunda göstermek.
- Yeni başlayana kelimeleri kolaydan zora dizmek (tur 27, ölçüldü): zorlar sonraki durakta yığılıyor (50'de 35), 10 durakta 1-3 metin kayboluyor. Yalnızca `dayLeft` sırasını değiştirmek de son parçayı kolaylaştırmıyor.
- Bölüm sonundaki "yeni kelime öğrendiniz" yazısı; yarıda kalan liman turunun baştan başlaması (cevaplar kayıtlı); kayıtta "Sınava hazırlanıyorum"un seçili gelmesi; kartta görülen kelimenin ilk yanlışta Zorlu'ya girmesi (tur 26-27).
- "Devam" düğmesinin bekleme süresini uzatmak (hızlı çalışanı yavaşlatır).
- Cümle sorularına daha zor yanlış şık (iki doğru cevap doğurabilir).
- Oyunların yalnızca kartına bakılan kelimeyi sorması (kullanıcı tersini istedi).
- "Hangi pulla yola çıksın?", perde, tekne, tur sonunda kaçanların tek tek gelmesi: kullanıcının seçtiği düzen.
- Sayfa yenilenince yarım Deneme'yi sürdürmek; saat geri alınınca sayaç; panelde geri tuşu; Favoriler'de ayrı arama.
- "Bekleyen tekrar 30'u aşınca günlük sayı kendiliğinden yükselmesin": ölçüldü, hatırlanan kelime değişmiyor (en çok %1,4), ara veren yüzlerce kelimeyi hiç görmüyor. Geri çekildi.

## Kullanıcının onayını bekliyor (yeniden bulgu yazma, yeni ölçüm varsa ekle)
- Eş anlamlı açıkken eş anlamlısı olmayan kelimeler; gün listesinin kısalması; Deneme sonucunda "Kaçırdıklarımı çalış"; Paragraf sorusunun Türkçesi cevaptan sonra; Hatırlama sonunda kalan tekrar satırı.
- Play Store hazırlık listesi `play-store-denetimi.md`'dedir; oradaki eksikleri yeni bulgu diye yazma, yeni kanıt varsa ekle.
- İnternetsiz (tur 16): çıkışta uyarı olmaması; açık uygulamada bağlantı kopunca işaret çıkmaması.
- İlk gün (tur 14-15): az kelime kalınca turun bilinenlerle dolması; sınav listesinde "tarihim belli değil" olmaması. Denemeden kayıt istenmesi Play Store hazırlığında tartışılacak.
- Tur 21 (eş anlamlı açıkken): Şıklar'da doğruda da "Devam" beklensin.
- Tur 23: cümle sorularının yanlış şıklarını ilk 5 günde o günün kelimelerinden yeniden yazmayı denemek.
- Tur 23, bekletildi: küçük telefonda Deneme metninin kutuda kayması ve sonuç listesinin dar olması (yer açmak şıkları küçültür; düzen değişikliği taslakla sorulur). Yapılmaz: kelime anlamı şeridinin metnin altını örtmesi, durakta "bugünlük yeter".
- **Paragraf ve Deneme metin sorularının yanlış şıkları** (karar: önce 5 günün 20 sorusu denenip yan yana gösterilecek, hepsi birden değişmez) (31 Aralık, 226 metin, 904 soru, ana ajan yineledi): ana fikirde "en uzun şık" %48, ayrıntıda "metinle en çok ortak sözcüklü şık" %56-58 tutuyor (şans %25). Öneri: yalnızca ana fikir ve ayrıntının yanlış şıkları (452 soru) yeniden yazılsın; iki taktik de, "en kısa şık" da %35'i geçmesin. Tur 34 denemesi: 20 soru yazıldı (en uzun şık %59 → %21, en çok ortak sözcük %54 → %18 civarı), ama metni okumayan güçlü okur yeni şıklarda da 19/20 buluyor: biçim ipucu kalktı, anlam ipucu kalkmadı. Ana ajan kararı: 452 soru topluca YAZILMAZ; kural yalnızca yeni metinlerde.
- Sınav başvurusu açıkken Ana Menü'de tek satır (bugün yalnızca sınav seçme sayfasında yazıyor).
- **Açık, yinelenemedi:** 320 px'te Hatırlama'da bir kez 22 px kayma görüldü; 3.300 soruda ve 9 temiz karşılaştırmada çıkmadı. Bulan görüntü ve soruyla yazsın.
- **Tur 38 (dört gün ara):** ilk ekran anlaşılıyor, "geride kaldım" hissi yok. Belirsiz olan kaç hatırlama turu kaldığı (bekleyen "kalan tekrar satırı" maddesine yeni kanıt). Elendi: "Hepsi bugün bitmek zorunda değil, yeni kelimelere geçin" yazısı ve düğme adı (atlamayı özendirir; ölçüldü, tekrar birikiyor).
- **Tur 37:** (1) en büyük eksik cümle yapısı ve bağlaç (dil bilgisi: onaysız yapılmaz); küçük deneme: 40 bağlaca 2'şer uzun cümle, önce 10 örnek gösterilecek. (2) Paragraf: metin anlaşılıyor, takılan yer soru ve şıklar; "sorunun Türkçesi" maddesinin yeni hâli: cevaptan SONRA soru ve şıklardaki kelimelere de dokununca anlamı çıksın (taslakla sorulacak). (3) Yeni metin kuralı: doğru şıktaki kelimeler o güne kadarki listeden ya da çok temel olur.
- **Tur 36:** elendi: Deneme sonucunda "Kaçırdıklarımı çalış" (sarı "Cevapları incele" zaten o düğmenin durduğu sayfaya götürüyor; önce cevabını görmek daha öğretici). Quiz sonucu anlaşılıyor.
- **Tur 35:** 360x640'ta Ağaç sonunda "En çok karıştırdıklarınız" listesi düğmelerin arkasında başlıyor, kaydırmayan anlam görmüyor (taslağı görüntüyle gösterilecek). Elendi: Şıklar'da tekrar sayacı, "20 öğrenildi" yazısı, Ağaç ile Şıklar'ın düğme farkı (bilinen kurallar).
- **Tur 33 (elle, 1-2. gün):** parça bitince dört ara dokunuş (Şıklarla tamamla, yalnızca "Yön" soran boş ekran, albümde "Bitir", Ana Menü'de devam). Öneri: Yön bir kez seçilsin, sonra hatırlansın; albümün sarı düğmesi sıradaki parçayı açsın. Son 5 kelimelik parça öncekine katılsın (bugün 10'a tamamlanıp bilinenler yeniden soruluyor). Hatırlamada toplam baştan yazmıyor (30, 30, 5). Plan, günlük sayının ne kadar iş olduğunu söylemiyor. Yapılmaz: çevrilmeyen kartın sayılması, hatırlama bitmeden yeni kelime. Tur 34 itirazı: "Yön" ekranı yalnızca parçada ve seçim kayıtlıyken atlansın (`start()` da kaydetmeli); küçük kuyruk kuralı tek yerde `partSize`'da olsun; albümde sıradaki parça düğmesi yalnızca 4 dokunuş kazandırıyor ve kaçan kelimeyi ezebiliyor: önerilmez.
- Tur 20: sınav geçince günlük sayının 100'de kalması.
- Tur 18-19: aramada ekli hâl (books → book); İnfilak'ta süre dolunca aşama düşmesi ve Zorlu'ya yazma; İstatistik çubuğunun birimi, "Biliyor"un ertesi gün geldiği, "Bugün" tekrar sayısının Ana Menü'de sorulmayanı da sayması; favoriden çıkarmada "Geri al"; ara dönüşünde planın yenilendiğinin geç söylenmesi.
- Küçük yazılar: "Şıklar" / "Çoktan Seçmeli"; biten günde "sonra bir oyun oynayın"; sınav haftasında "Kalan 30". Kelime önerileri listesi.

## Ölçüldü (yeniden ölçme, üstüne ekle)
- Sınava kadarki 88-89 gün hızlandırılmış benzetimle denendi (dört öğrenci tipi, bellek modeli varsayım). Bugünkü kuralda bekleyen tekrar 300 sınırını 4-6. haftada aşıp erimiyor. "Bekleyen 300'ü aşınca yeni kelime yarıya insin" kuralı dört tipte de bugünkünden iyi çıktı, ama plan bitmiyor; öğrenme kuralı olduğu için uygulanmadı. Ara verende (tur 16: 7 ve 14 gün) takastır: iyi hatırlayan daha çok kelime hatırlar, zayıf hatırlayanda fark yok, ama 1.000-3.300 kelime hiç görülmez. **Karar: uygulanmıyor**, yeniden ölçmeyin. Ölçüm kapandı, sorun çözülmedi: gerçek kullanıcının bekleyen sayısı büyürse yeniden açılır.
- İnfilak'ın süresi (tur 18, benzetim): 6 sn'den hızlı cevaplayanda bilinen kelime süre yüzünden yanlış yazılmaz (%1'den az); 3-9 sn'de cevaplayanda %2-7.
- Çok kullanıcı (tur 15): ücretsiz sınırlar kabaca günde 40-175 kullanıcıda dolar; sırasıyla çağrı sayısı, ilerleme okuması, işlemci. Sıcak sunucuda 100 eşzamanlı açılışta hata yok.
- Quiz/Deneme (tur 23, 3.600 cümle sorusu): cümle sorularının %96'sında yanlış şıkların hiçbiri o bölümün kelimesi değil; cümleyi anlamadan yalnızca bugünün kelimesini tanıyan çoğunu bilir. "En uzunu seç" %38-40. Anlam, İngilizce ve dinleme sorularında ipucu yok; şık yeri dengeli. Çözümü veri işi, kullanıcı kararı bekliyor.
- İlk 30'luk hatırlamadan sonra yeni kelimeye geçmek (tur 24, benzetim, 88 gün, üç unutma modeli): kalan tekrar yapılmazsa bekleyen her gün ~60 artıp 4.000'i geçer; akılda kalan çoğu durumda belirgin az (iki modelde yarıdan az). Yalnızca kalanı gerçekten yapıp süresi yetende zararsız. Bugünkü sıra kalır.
- Her sınav kelimesinin tek cümlesi var; yanlış şıkların seviye farkı en çok 1.

## Onaylandı ve yapıldı (canlıda, v4.3.23)
- Mini Deneme kalktı, Boşluk Doldurma doğrudan açılır; başlanmış durakta düzey değişince nerede başlayacağı söylenir; "Birbirine benzeyenler"; Seviyemi Bul'un giriş cümlesi; limanda "Şimdilik geç" bir şey yazmaz; Quiz cümlesinde seviye 1-2'ye "Türkçesini göster"; "Yeni başlıyorum" diyenin yalnızca ilk durağı 30; "Bu turda N kelime kaldı. Oyunla tamamlayın."

## Onaylandı ve yapıldı (canlıda, v4.3.7)
- İnfilak'ta bomba sırayla dolaşır (siz, Defne, Kerem, Can), kimdeyse orada kalır. Üç hak ekibindir; son anda bilinen bomba boşta patlar; adlar yazar. Yeni kelimenin İnfilak'ta sorulması kullanıcının kararıdır (oyunlar günün bütün kelimelerini sorar).
- Ana Menü'de sayacın neden 0 durduğu; doğrulama yazısında adres; durak sonunda tempo sorusuyla birlikte sınav bağlantısı.
- "1. gün bitti" satırı (yalnızca gün düzeninde, o gün); gün sonu, sonuç ve kilitli kutudan sıradaki sınava tek bağlantı; seviye 1-2'de Hatırlama cümlesinde "Türkçesini göster". 360x600'den küçük ekranda uzun cümlenin kartı kendi içinde kayar.

## Düzeltildi (yeniden bozulursa yaz)
- Dalda (v4.3.29): güncellemede sınav takvimi, cümleler ve ek anlamlar cihazdan silinmez (`sw.js` `carry`).
- Canlıda (v4.3.28): aynı anda gelen yanlışlar Zorlu listesinden kelime düşürüyordu (Deneme sonu); üç uç `withUserLock` ile sıraya girer.
- Canlıda (v4.3.27): arkada yarım kalan süreli Deneme öne gelince eski cevapları şimdiki anla yazıp öteki cihazın ilerlemesini geri alıyordu (`_commit`, `at`). Öne gelişte yazmayı topluca bekletmek GEREKMEZ (36. turda ölçüldü).
- Canlıda (v4.3.26): arka planda eski kalmış ikinci cihaz son haftada hesaba yeni kelime açamaz (`Store.weakWeek`; karar hesabın kaydı alınmadan gönderilmez).
- Canlıda (v4.3.25): sarı düğmenin Şıklar'ında yön bir kez sorulur, sonra hatırlanır; sona 10'dan az kalan kelime son parçaya katılır (65 = 20+20+25).
- Tur 34: v4.3.7'ye göre 440 cevapta ilerleme, gün ve Atölye kayıtları aynı; iki cihaz ve internetsiz çalışma gerçekten denendi, doğru.
- Canlıda (v4.3.24): eş anlamlı açıkken edatı az bulunan kelimede (478 kelime) soru zayıf telefonda takılıyordu (v4.3.12 bozmuştu; ortanca 109 → 37 ms, işlemci 6 kat yavaş). Tur 33: v4.3.7'den beri başka bozulma bulunmadı (kayma, taşma, klavye, geri tuşu, şık seçimi); iki cihaz, internetsiz ve son hafta yalnızca koddan okundu.
- Canlıda (v4.3.23): bilgisayarda oyun listesinin yan boşluktan ve tuşlarla kaymaması, Deneme'de A-D (tur 31); çıkıştan sonra giriş formunun sıfırlanması (tur 32). Şıklar'da cevap verince pulların bir satır kayması (v4.3.22'nin gizli okuyucu yazısı şıkta yer kaplıyordu; bütün oyunlarda düzeldi).
- Canlıda (v4.3.22): ekran okuyucuda odağın kartta, tur başında ve oyundan dönüşte kaybolması; ✓ / ✗'in okunmaması; kilit penceresinde başlığın atlanması (tur 28, erişilebilirlik ağacıyla ölçüldü, gerçek TalkBack ile değil). Açık: Hatırlama'da yanlışın duyurusu 1,5 sn'de kesilebilir, gerçek telefonda denenmeden dokunulmaz.
- Canlıda (v4.3.21): bağlaç, edat ve ekle başlayan anlamlarda yanlış şıklar cevabı ele veriyordu (862 kelime; biçimden bulma %78 → %25), kendi grubundan seçiliyor (tur 26).
- Canlıda (v4.3.20): "Eş anlamlısını sor" hesapla gelir; yeni şifre penceresinde Göster ve Yeni bağlantı iste (kullanıcı onayı).
- Canlıda (v4.3.19): Şıklar, İnfilak ve anlam soran öteki oyunlarda her soruda zayıf telefonda 0,4-0,9 sn donma (şık seçimi 419 → 13 ms, işlemci 6 kat yavaş); açılışta düğme çıktıktan sonraki takılma 0,65 → 0,39 sn (tur 25). Yeni telefona geçiş ve şifre yenileme sorunsuz.
- Canlıda (v4.3.18): ilk turdan sonra "30 kelime daha hatırlayın"; "2 kelime kaldı. Kısa bir turla tamamlayın."; Paragraf sonunda kaçan sorular doğru cevabıyla; Deneme sonucunda sorulan kelime.
- Canlıda (v4.3.17): dar telefonda Şıklar'da uzun kelimenin harften bölünmesi; büyük yazıda Quiz'de noktanın alta düşmesi, Ağaç sonunda okun yazıya, Ana Menü'de fenerin başlığa binmesi, Sözlük aramasında yazının kesilmesi (tur 24). %130 yazıyla ilk gün bitirilebiliyor. Bilerek: planın sayısı 10'dan az değişince gün boyu aynı kalır, plan sayfası yeni öneriyi (85) gösterir, Ben eskisini (90).
- Canlıda (v4.3.16): anlam sorusunda kayıtlı eş anlamlının yanlış şık olması (iki doğru cevap; 1.260 soruda 1); bir Denemede cevabı aynı sözcük olan iki soru seyrekleşti (havuz çok küçükse yine olabilir; tur 23).
- Canlıda (v4.3.15): iki cihazda biten tekrarın ve kartların öteki cihazda yeniden sorulması; favori ve Zorlu listesinin açık duran uygulamaya gelmemesi (tur 22). Bilerek bırakıldı: internetsiz yapılan favori/Zorlu işleminin sonradan yapılanı ezmesi (seyrek; sunucuda kelime başına zaman ister). Gerisi iki cihazda sağlam.
- Canlıda (v4.3.14; kullanıcı onayladı): son haftaya 30'dan az kelimeyle girene yeni kelime açık (`s:sonhafta`); eş anlamlı oyununda önce çalışılmış kelimeler; Şıklar ve İnfilak sonunda eş anlamlısı; limanda biten turun hatırlanması; "Kendi seçtiğim kelimeler"den açılan oyundan aynı pencereye dönüş (tur 20-21).
- Canlıda (v4.3.13): eş anlamlı açıkken Boşluk'ta cümledeki anlama uymayan kelimenin doğru sayılması (6.773 kelimenin 397'sinde yalnızca uyanı sorulur, 611'i cümlesiz sorulur); oyun anlatımı eş anlamlıyı söyler (tur 21).
- Canlıda (v4.3.12): eş anlamlı sorusunda cevabın edattan, kökten ya da kalıp oluşundan belli olması (edat %6,1 → %1,9; tek kalıp şık %1 → 0; 20.319 soru) ve Ağaç'ta karışan çiftler (tur 21). İki doğru şık yok denecek kadar az, yeniden ölçmeyin.
- Canlıda (v4.3.10-11; itirazcı baktı): sınav geçtiği hatırlama beklerken de yazar; küçük ekranda bölüm sonu yazısı kesilmez; sınav haftasında raf yazısı; dinlenme günü satırı gün yarımken de çıkar; sayı değişince bugünün neden değişmediği söylenir (tur 20). Bölüm sonu sayıları, liman, geri sayım, düzensiz haftada dönüş sağlam.
- Canlıda (v4.3.8-9): Favorilerden çalışma (Ben ve Sözlük; doğru cevap sırası gelmemiş kelimede alıştırmadır, bilerek); kaybolan geri adımından sonra ilk geri basışının yutulması; İstatistik cümlesi yalnızca Ana Menü'nün sorduğu tekrarı sayar; silinen favori sayıda kalmaz; kart sonunda "Yeni tanıştığınız" önceden görüleni saymaz; sınav değiştirirken "Günlük sayım aynı kalsın". Öteki sayaçlar iki düzende ve iki cihazda tuttu (tur 19).
- Ben'deyken yenileyince ayarların çizilmemesi. Kopan bağlantıda kart, oyun, Quiz, favori ve ayar kaybı yok (tur 16).
- Metin dosyası inmeyince günün değişmesi; düzey ya da sayı değişince çalışılmış günlerin dağılması; ikinci cihazın planı ezmesi; gönderilemeyen kararlar.
- Şıkların biçiminden cevabın belli olması (`verbForm`, `isAdjTr`); sınav haftasında kilitli kutular; yan tutulan telefon; Quiz'de kaçanın yerine bütün kartların gelmesi; Atölye ve kaçanlar destesinin sonundaki "Ayarlar".

## Kullanıcı buldu, ajanlar kaçırdı
- İnfilak'ta bombanın her seferinde kullanıcıya dönmesi (30 Aralık). Neden kaçtı: yazılı kurala uyuyordu, "oyuncuya mantıklı mı" diye sorulmamıştı.

## Tur defteri (31 Aralık'ta başladı; 1-31: yaklaşık 135 düzeltme, son 8 turda 17)
| Tur | Ajan | Soru | Düzelen | Sorulan | Elenen |
|---|---|---|---|---|---|
| 32 | ogrenci | aynı telefonda iki kişi | 1 | 0 | 0 |
| 33 | denetci | düzeltmeler neyi bozdu (v4.3.7'den beri) | 1 | 0 | 0 |
| 33 | ogrenci | ilk iki günde nerede oyalanılıyor | 0 | 3 | 2 |
| 34 | denetci | kayıtlar, iki cihaz, internetsiz, son hafta | 1 | 0 | 0 |
| 35 | ogrenci | yarısını yanlış yapanın günü | 0 | 1 | 3 |
| 36 | denetci | eski kalmış cihaz öne gelince ne yazıyor | 1 | 0 | 1 |
| 36 | ogrenci | kötü geçen Quiz ve Deneme'den sonra ne yapacağım | 0 | 0 | 3 |
| 37 | sinav-uzmani | 60+ için en büyük eksik | 0 | 1 | 0 |
| 37 | ogrenci | ilk Paragraf anlaşılıyor mu | 0 | 1 | 3 |
| 38 | denetci | aynı anda gelen istekler Zorlu listesinde kelime kaybettiriyor mu | 1 | 0 | 0 |
| 38 | ogrenci | dört gün ara verip dönen | 0 | 1 | 2 |
| 39 | denetci | eski hesap yeni sürüme geçince kayıt değişiyor mu | 1 | 0 | 0 |
| 40 | denetci | kelimeler sınava kadar cümle aşamasına çıkıyor mu | 0 | 1 | 1 |
| 41 | ogrenci | bölüm sonu ve liman anlaşılıyor mu | 0 | 2 | 3 |
| 42 | denetci | sırası gelmemiş gün çözülünce doğru gün yazıyor mu | 0 | 1 | 1 |
| 48 | denetci | yılbaşı gece yarısı gün, plan, kayıt yanlış oluyor mu | 0 | 0 | 1 |
| 49 | ogrenci | 40. gün: tekrar çok birikmişken günün işi anlaşılıyor mu | 0 | 2 | 1 |
| 55 | denetci | bekleyen birikmişken dün yanlış yapılanı öne almak ne kazandırır, ne götürür | 0 | 1 | 1 |
| 56 | karsi-cikan | Deneme'nin kaldığı yerden sürmesi: plan neyi bozar (kod yok) | 0 | 0 | 0 |
| 57 | ogrenci | günde yalnızca birkaç kısa boşluğu olan biri iş bitirebiliyor mu | 0 | 0 | 2 |
| 58 | denetci | Ana Menü'ye önerilen yeni satırlar küçük ekranda ve büyük yazıda neyi sıkıştırıyor | 0 | 0 | 0 |
| 59 | ogrenci | başka yerde gördüğü kelimeye bakıp sonra çalışabiliyor mu (Sözlük) | 0 | 1 | 3 |
| 60 | karsi-cikan | yarım gün satırı ve "Öğrendiklerimi hatırla" planı neyi bozar (kod yok) | 0 | 0 | 0 |
| 61 | denetci | canlıdaki v4.4.5'ten v4.4.7'ye geçerken yarım iş ve gönderilmemiş cevap kayboluyor mu | 0 | 0 | 0 |
| 62 | ogrenci | Pekiştirin'deki beş oyundan hangisini ne zaman açacağım belli mi | 0 | 0 | 4 |
| 63 | denetci | v4.4.7 cevapları daha sık gönderiyor: ücretsiz sunucu sınırlarına yaklaşıyor mu | 0 | 0 | 0 |
| 64 | ogrenci | ileri günlerin Paragraf metni (40. gün ve sonrası) okunuyor mu | 0 | 1 | 3 |
| 65 | dogruluk-denetcisi | Paragraf'ta dokununca çıkan anlam o cümleye uyuyor mu (1-60. gün) | 97 satır | 0 | 0 |
| 66 | dogruluk-denetcisi | aynı soru, 61-113. gün | 136 satır | 0 | 0 |
| 67 | karsi-cikan | v4.4.8 (Paragraf anlamları, tekne yazısı) neyi bozar | 4 küçük | 0 | 0 |
| 68 | denetci | v4.4.5'ten v4.4.8'e geçen telefonda bir şey kaybolur mu | kayıp yok | 0 | 0 |
| 69 | karsi-cikan | Paragraf'ta sorulan kelimenin anlamını cevaba kadar saklama planı neyi bozar | iki küçük değişiklikle yapılsın | onay bekliyor | 0 |
| 70 | dogruluk-denetcisi | Örnek cümlede boyanan Türkçe sözcük gerçekten o kelimenin karşılığı mı | 62 cümle yanlış | düzeltildi (v4.4.9) | 0 |
| 71 | karsi-cikan | v4.4.9 boyama düzeltmesi neyi bozar | kalsın, 1 eski hata | düzeltildi | 0 |
| 72 | karsi-cikan | Parantezli anlam düzeltmesinden sonra şıklar: iki doğru şık kaldı mı, cevap biçimden bulunuyor mu | yayımlanabilir | 0 | 0 |
| 73 | denetci | Quiz'in dinleme sorusunda okunuşu aynı olan iki kelime kalıyor mu | 55 kelime eksik | eklendi (v4.4.10) | 0 |
| 74 | ogrenci | Eş anlamlısını sor açıkken 40. günde ne sorulduğu anlaşılıyor mu | anlaşılıyor, 2 yazı eksik | 0 | 0 |
| 75 | denetci | v4.4.5'ten v4.4.10'a geçiş: durak düzeni ve sınav haftasında bir şey kaybolur mu | kayıp yok | 0 | 0 |
| 76 | karsi-cikan | Eş anlamlı ayarındaki iki yazının planı neyi bozar | değişiklikle yapılsın | onay bekliyor | 0 |
| 77 | dogruluk-denetcisi | Kartta eş/zıt anlamlının yanında yazan Türkçe o ilişkiye uyuyor mu | 38 satır | 36 satır onay bekliyor | 0 |
| 78 | dogruluk-denetcisi | Aynı soru, okunmamış 6.980 eş anlamlı satırı | 15 satır onay bekliyor | 0 | 0 |
| 79 | dogruluk-denetcisi | Örnek cümlede kelime, kartta yazmayan bir anlamda mı kullanılmış | 11.287'de 2 kesin | sonraki listeye | 0 |
| 80 | denetci | Zayıf telefonda v4.4.10 canlıdakinden yavaş mı (açılış, şık, Paragraf) | yalnız Paragraf +24 ms | düzeltildi | 0 |
| 81 | ogrenci | Yeni üye, kendi hızında, yeni başlayan: ilk günde takılmadan ilk durağı ilerletiyor mu (v4.4.10) | takılmıyor | 0 | 2 |
| 82 | karsi-cikan | 51 satırlık karşılık düzeltmesi eş anlamlı sorusunda ya da kartta neyi bozar | bozmuyor | 0 | 0 |
| 83 | denetci | v4.4.10 güncellemesi yarım Paragraf ve Quiz'in ortasında gelirse iş bozulur mu | bozulmuyor | 0 | 0 |
| 84 | dogruluk-denetcisi | Paragraf ve Deneme metin sorularında iki doğru ya da yanlış cevap var mı, 1-40. gün (kör çözüm) | 320/320 uyuştu | 0 | 0 |
| 85 | dogruluk-denetcisi | Aynı soru, 41. günden sona | 584/584 uyuştu | 0 | 0 |
| 86 | ogrenci | 40. günde Deneme'yi baştan sona çözen biri sonuçtan neyi çalışacağını anlıyor mu | anlıyor | 1 (onay bekliyor) | 3 |
| 87 | karsi-cikan | Metin kutusuna "devamı var" oku eklemek neyi bozar | ok değil, daha basiti | onay bekliyor | 0 |
| 88 | denetci | Ara vermeden uzun çalışınca (20 oyun üst üste) uygulama ağırlaşıyor mu | ağırlaşmıyor | 0 | 0 |
| 89 | denetci | Altta gizli kalıp belli olmayan yazı ya da düğme başka hangi ekranda var (360x600, 360x640) | 3 hafif yer | 0 | 3 |
| 90 | ogrenci | Telefonun yazısı büyük (%150) olan biri bir günün işini bitirebiliyor mu | takılmıyor | 1 (düzeltildi, v4.4.11) | 2 |
| 91 | karsi-cikan | v4.4.11'deki Quiz sözcük sığdırması neyi bozar | kalsın | 0 | 1 |
| 92 | ogrenci | Yarısı favori eklenmiş, kendi seçtiği kelimelerle bir hafta çalışan biri listelerini kaybetmeden sürdürebiliyor mu | sürdürüyor | 1 (düzeltildi, v4.4.12) | 2 |
| 93 | karsi-cikan | v4.4.12: çevrilen kartta çıkınca kaydetmek neyi bozar | 2 itiraz haklı | düzeltildi | 0 |
| 94 | karsi-cikan | 93'ün iki düzeltmesinin son hâli | kalsın | 0 | 0 |
| 95 | denetci | oturum düşünce ya da hesap değişince başka oyun ya da ekran önceki hesabın cevabını ikinciye yazıyor mu | hayır | 0 | 1 |
| 96 | denetci | şifre sıfırlama bağlantısıyla hesap değişince ilk hesabın cihaz kopyası kalıyor mu | düzeltildi (v4.4.13) | 1 | 0 |
| 97 | karsi-cikan | v4.4.13'ün iki satırı neyi bozar | kalsın | 0 | 0 |
| 98 | denetci | canlıdan (v4.4.5) v4.4.13'e geçiş: kart destesinin ortasında ve bekleyen cevapla güncelleme | temiz | 0 | 0 |
| 99 | karsi-cikan | 11. maddenin planı: kendi seçtiği kelimelerle açılan Ağaç bitene kadar sürsün | plan değişti | 1 | 0 |
| 100 | denetci | telefonun saati ya da saat dilimi yanlışken çalışılırsa tekrarlar, gün ve kayıtlar kalıcı bozuluyor mu | yalnızca ileri saatte | 1 (sonraki sürüm) | 3 |
| 101 | arastirmaci | yeni kelimeyi sınavdan 7 gün önce kesmek doğru süre mi, araştırmalar ne diyor | 7 gün kalsın | 0 | 0 |
| 102 | ogrenci | sürekli unuttuğu ve karıştırdığı kelimeleri İnatçı ve Birbirine benzeyenler ile toparlayabiliyor mu | kısmen: ikisi de Ben → Kendi seçtiğim kelimeler içinde, orada ayrımları net | İnatçı sorusunda "Zorlu" yazıyor, yanlış şıklar öğretilen kartlardan gelmiyor | 12. madde olarak sorulacak |
| 103 | karsi-cikan | 12. madde (İnatçı turunda etiket ve şıklar) neyi bozar | plan uygun, iki değişiklikle | şıkların 2'si gruptan (henüz sorulmamış önce), 1'i dışarıdan | 12. madde onay bekliyor |
| 104 | denetci | limandaki "en zorlanılan 30 kelime" ve 20 soruluk deneme doğru kelimelerden mi | 30 kelime çoğu zaman bugün zorlanılanlar değil | oturmuş kelime dün yanlış yapılanın önünde (`weakest`) | 13. madde olarak sorulacak |
| 105 | karsi-cikan | 13. madde: limanın 30 kelimesini bugünkü zayıflığa göre seçmek neyi bozar | bir değişiklikle yapılsın | eşit zayıflıkta en son görülen önce | 13. madde onay bekliyor |
| 106 | ogrenci | yoğun bir haftada günlük sayıyı düşürüp dinlenme günü ekleyen, sonra eskiye dönen biri planını anlıyor mu | büyük ölçüde anlıyor, iş kaybolmuyor | plan sayfası baştan başlıyormuş gibi yazıyor, seçtiği sayı değişiyor | 14. madde olarak sorulacak |
| 107 | karsi-cikan | 14. madde: planı olan kişide sınav sayfası (yazılar, seçilen sayının kalması) neyi bozar | plan basitleşti: aynı sınavda sayfa açılmasın | (b) yazıldığı gibi olsa elle seçen "auto"ya dönemezdi | 14. madde onay bekliyor |
| 108 | arastirmaci | takvim.json'daki 2027 sınav ve başvuru tarihleri ÖSYM'nin güncel takvimiyle aynı mı | fark yok (yalnızca arama özetleri) | bir kaynak YDS/1 için 4 Nisan yazıyor | takvim değişmez; başvurudan önce ÖSYM sayfasından elle bakılacak |
| 109 | karsi-cikan | bekleyen 2-14. maddeler birbirini bozar mı, hangi sırayla ve kaç sürümde yapılmalı | hepsi birden yapılmasın | beş çakışma (`weakest`, Ana Menü iki satır, `s:bugunbitti`) | liste kısaldı, sıra aşağıda |
| 110 | denetci | aynı günün Quiz'ini birkaç kez çözen biri o günün bütün öğrenilmiş kelimelerini görüyor mu, hep aynılar mı geliyor | aynı oturumda dönüyor, yeniden açınca rastgele; hiç gelmeyen kelime yok | kaçan kelime ertesi gün Hatırlama'da | dokunulmadı |
| 111 | sinav-uzmani | Deneme'nin 20 soru / 20 dakikası gerçek sınavın temposuna hazırlıyor mu | süre aynı kalsın | kanıt zayıf (arama özetleri, tahmin) | dokunulmadı |
| 112 | ogrenci | bilgisayarda (1366x768, fare ve klavye) bir günün işini bitirebiliyor mu | evet, takılma yok | küçük pürüzler (Tab, kısa pencere) | dokunulmadı |
| 113 | denetci | planın önerdiği günlük sayı doğru mu, söylediği günde gerçekten bitiyor mu | yeni üyede doğru; eskiden çalışmış hesapta günlük sayı düşük | önceden çalışılmış kelime günde yer tutuyor, `calc` saymıyor | 15. madde, itiraza gönderildi |
| 114 | karsi-cikan | 15. madde: `calc` önceden çalışılmış kelimeleri de saysın; neyi bozar | bir değişiklikle yapılsın | yalnızca bitmemiş günlerdeki hazır kelimeler sayılır | 15. madde onay bekliyor (v4.4.14) |
| 115 | denetci | sınavı ya da elle seçtiği günlük sayıyı birkaç kez değiştirip dönen kişide günler, kilitler, öğrenilenler yerinde kalıyor mu | sürüyor | | |
| 54 | denetci | son 7 günde sorulan kelimeler doğru kelimeler mi (zayıflar ve sınavda çok çıkanlar) | 0 | 2 | 1 |
| 53 | ogrenci | son 7 gün: ~5.000 kelime çalışmış öğrenci ne yapacağını biliyor mu | 0 | 2 | 3 |
| 52 | denetci | iki gün internetsiz çalışınca kayıt eksik kalıyor mu | 0 | 0 | 0 |
| 51 | ogrenci | vakti bol bir günde iki günü üst üste bitirmek (12. gün) | 0 | 1 | 2 |
| 50 | denetci | 80. gün: çok kelime çalışılmışken uygulama zayıf telefonda yavaşlıyor mu | 1 | 0 | 1 |
| 47 | denetci | telefon uygulamayı birden kapatırsa son cevaplar kayboluyor mu | 1 | 0 | 1 |
| 46 | ogrenci | uygulama ortada kapanınca işim duruyor mu | 0 | 1 | 2 |
| 45 | denetci | karta bakmak günü gelen tekrarı düşürüyor mu | 1 | 0 | 1 |
| 43 | ogrenci | fotoğraf listesi takılmadan kullanılıyor mu | 1 | 0 | 0 |
| 44 | denetci | fotoğraf listesi öteki kayıtları bozuyor mu, liste kayboluyor mu | 1 | 2 | 1 |
| 39 | ogrenci | ara verip dönünce Hatırlama ve gün sonu | 1 | 1 | 0 |
| - | karsi-cikan | fotoğraf sürümü ve giriş sınırı neyi bozar | 3 | 0 | 0 |

## Dersler
- "Ara sıra kalan" test yeniden çalıştırılıp geçilmez: biri gerçek bir kaymaydı ve canlıdaydı (31 Aralık). Görünmeyen öğe de yer kaplar mı, ölç.
- Tur 40: "günlük sayı düşerse cümlede bilinen kelime artar" sonucu varsayıma bağlı çıktı (`karsi-cikan`), kullanıcıya öneri yapılmadı. Bekleyen 300'ü aşınca "Biliyor" önce sırası, kullanıcının bekleyen tekrar sayısını bilince yeniden bakılacak.
- Benzetim "kaç kelime akılda kalır"ı söylemez, yalnızca iki kuralı karşılaştırır. Ajanın "%70 hatırladım" demesi ölçüm değildir.
- Ölçülmemiş öğrenme kuralı kullanıcıya önerilmez; önce `denetci` ölçer. Yeni ajan ya da ölçüm önermeden önce eski raporlara bakılır.
- Bir düzeltmenin yan etkisi aynı sınıftan türeyen ekranda çıktı: `FlashcardsGame` değişikliği `YdsCardsGame`'i ("Ayarlar") bozdu. Türeyen sınıflara da bak.
- Kelime kuralı bir türde ölçülüp ötekinde bozuldu (önce sıfatlar, sonra zarflar). Bütün türlerde, gerçek listeyle ölç.
- Yarıda kesilen testin sunucusu açık kalır ve sonraki koşuda aynı kapıyı tutar: testi durdurunca `node sunucu.js` artıklarını da kapat.
- `waitForFunction(async …)` beklemez; test sessizce yanlış geçer ya da kalır.

- Tur 39 öğrenci: gün sonu sayfasından dönünce "N. gün bitti" yazmıyordu; v4.3.30'da düzeldi (dalda). Hatırlama'da kaçıncı turda olunduğu bilinmiyor: taslakla kullanıcıya sorulacak.
- "Fotoğraftan kelimeler" (v4.4.0, dalda; kullanıcı isteği, yalnızca açılan hesapta). `karsi-cikan`: ciddi hata yok; çalışılmamış kelimenin yanlışı karıştırılanlara yazılıyordu ve güncellemede kodu cihazdan siliniyordu, ikisi düzeldi. Herkese açılırsa `gizlilik.html`'e eklenecek. CANLIDA (v4.3.30 ve giriş sınırı düzeltmesiyle, 31 Aralık).
- Giriş sınırı aynı anda gelen denemelerde aşılıyordu (ara sıra kalan `yonetim` testi yakaladı, canlıda da vardı); düzeltildi, `karsi-cikan`: engel yok, ağ başına kilit onun önerisiyle kaldırıldı.
- Fotoğraf okuma hızlandı (v4.4.1, CANLIDA): satırlar eski sürümle aynı; yan ya da ters, az yazılı sayfa ~1 sn yavaşladı (`karsi-cikan`, engel değil). `yds-sekmesi` ara sıra kalıyordu: gün sonu sayfası açılmadan kapatılıyordu, test düzeldi.
- "Fotoğraftan okuma" (metin fotoğrafında kelimeye dokununca anlam, isteyince cümle çevirisi; Lens benzeri istek): taslağı gösterildi, kullanıcı "kalsın" dedi. Kendiliğinden yeniden önerilmez.
- Tur 41: liman anlaşılıyor, takılma yok. Bekleyen küçük yazılar (denetim özetinde sorulacak): limanda denemenin süreli olduğu yazmıyor; bölüm sonundan limana düğme yok; Ana Menü satırı 30 kelime ve denemeyi söylemiyor. v4.4.2 (liste adı, liste birleştirme) CANLIDA. Sırası gelmemiş gün çözülünce Ana Menü cümlesi: tur 42.
- Tur 42 (denetçi): ileri gün çözülünce Ana Menü'nün yazısı doğru. Ama yarım bırakılıp ileri geçilen gün, listenin sonuna kadar yeniden önerilmiyor ve 1. limanı da kapatıyor, nedeni hiçbir ekranda yazmıyor. Kullanıcıya sorulacak: bir satırla hatırlatılsın mı.
- Fotoğraf (v4.4.3): kullanıcı kolay kelimelerin ayrılmasını istemedi, kalktı. Uzaktan ve eğik çekimde tablo bulunamıyordu, sayfa yaklaştırılıp düzeltiliyor. Bulanık fotoğrafta kelime kaçıyor.
- Tur 43 (öğrenci, fotoğraf bölümü): bölüm takılmadan kullanılıyor. Kesin hata: yeni fotoğraf (ve kayıtlı listeyi düzenlemek) kaydedilmemiş listeyi siliyordu, fotoğraf kesiti okunmuyordu; ikisi v4.4.4'te düzeldi (CANLIDA, 31 Aralık). Yapılmadı: birleştirmede ✓, listenin içinde kalem, satırın Atölye'de yukarı alınması (küçük, kullanıcı isterse).
- KULLANICI KURALI: kütüphanedeki kelimeler asla silinmez. Silen, ayıklayan ya da listeyi değiştiren hiçbir işlem önerilmez.
- Ara sıra kalan `internetsiz` testi: uygulamada hata yok. İlk açılışın temizliği (`activate`) sürerken test eski depoyu kuruyordu; `controller` beklenerek düzeldi. İlk iki açıklama yanlış çıktı, neden ancak yük altında adım kaydıyla bulundu: yarış aranırken boş makinede yineleme yetmez.
- 41-43. tur denetimi: 41 küçük yazı, 42 bir karar (yarım gün), 43 iki kesin hata. Yeni çıkan özelliği hemen denemek en verimli iş oldu; sıradaki (44) aynı bölümün kayıt yanı.
- Tur 44 (denetçi): fotoğraf listesiyle çalışmak kütüphaneyi, favorileri ve günün yerini değiştirmiyor. Kesin hata: aynı hesap iki cihazdayken eski kalmış cihaz listenin yeni hâlini eziyor ya da silineni geri getiriyordu; v4.4.5'te düzeldi (dalda). Sorulacak: Zorlu'daki hiç bilinmemiş kelime fotoğraf oyununda bilinince Zorlu'dan çıkmıyor; "Yarım kalan listeler" sayfa yenilenince siliniyor.
- v4.4.5'e `karsi-cikan` baktı: engel yok, ama kayıt yoldayken "düzenle"ye basılınca liste yine eziliyordu; bu ve üç küçük durum aynı sürümde kapandı (testi var). Bilinen sınır: bağlantı yoksa ya da yanıt 2,5 sn'yi aşarsa eldeki hâl yazılır.
- Tur 45 (denetçi): günü gelen kelimenin kartı çevrilip geçilince o günkü hatırlamadan düşer, ertesi gün aynen gelir; aşama ve aralık değişmez (30 kelimenin 30'u döndü). Kural böyle, DEĞİŞTİRİLMEDİ: hemen sorulsa cevap az önce görülmüş olur. Kesin hata (seyrek): öteki cihazda yanlış yapılan kelimenin 10 dk'lık tekrarı, eski kalmış cihazda karta bakınca siliniyordu; `mergeProgress` düzeldi (dalda, v4.4.5'ten sonra).
- 41-45 denetimi yapıldı (4 gerçek hata, hepsi düzeldi; PDF'ler kullanıcıya gitti). `mergeProgress` düzeltmesine `karsi-cikan`: engel yok; yanıt kaybolup aynı istek yinelenirse koruma aşılabiliyor (çok seyrek, eskiden de vardı, bırakıldı). Sırada tur 46: yeni üye ilk gün bitince ertesi gün ne yapacağını biliyor mu DEĞİL (33'te soruldu); konu yeni özellik ya da kullanıcının bildirdiği yer olmalı.
- v4.4.5 ve `mergeProgress` düzeltmesi CANLIDA (31 Aralık). Yarım gün satırı ("3. gün yarım kaldı", Ana Menü, tek satır, dokununca Atölye o günü açar; başka satır varken çıkmaz) taslağı kullanıcıya gösterildi, onay bekliyor.
- Tur 46 (öğrenci): uygulama ortada kapanınca kartlar, Şıklar ve Hatırlama kaldığı yerden tek dokunuşla sürüyor. Quiz, Deneme ve Paragraf baştan başlıyor, yarım kaldığı yazmıyor. Kullanıcıya sorulacak: Deneme kaldığı yerden sürsün mü. Yapılmadı: sayaçların 1'den başlaması ve "Bu turda 8 kelime kaldı" / Şıklar 1/10 (10'a tamamlama kuralı) küçük; Quiz (cevaplar o anda yazılır) ve Paragraf (kısa) için gerek yok.
- Tur 47 (denetçi): arkaya atılınca kayıp yok (Deneme hariç). Hiçbir olay çalışmadan ölürse: art arda hızlı cevapta 2,5 sn'lik sayaç hep baştan başlıyor, sunucuya hiçbir şey gitmiyordu (15 karttan 0'ı kalıyordu); v4.4.6'da düzeldi (dalda; `scheduleFlush`, `Store.set`: kurulmuş gönderim ertelenmez). Cihaz deposunun diske geç yazılması tarayıcının davranışı, dokunulmadı. Gerçek Android'de ölçülmedi.
- v4.4.6 `karsi-cikan`: engel yok; önerisiyle yanıttan sonraki yeniden gönderim 2,5 sn oldu (hızlı cevapta istek yarıya indi).
- v4.4.6 dersi: `calisma-duzeni` ikinci cihazı ilkinin kayıtları gitmeden açıyordu; ilk açıklama eksikti, hesaptaki kayıt yazdırılınca bulundu. "Hemen gönder" (`Store.push` istek yoldayken) `more` ile 0,3 sn kalır.
- v4.4.6 son eklemesine (`more`) ikinci bakış: engel yok; 3000 rastgele sırada gönderilmeden kalan 0. Yayın kullanıcı onayı bekliyor.
- Tur 48 (denetçi): yıl değişirken gün, plan, kayıt doğru (kayıp ve çift sayım yok; gece yarısını kesen Deneme çalıştırılmadı). Gece yarısından önce çalışılan kelime 00:00'da tekrar olur ve aynı gece ikinci aşamayı alabilir: her gece böyle, takvim günü kuralının sonucu; ölçülmeden değiştirilmez. Küçük kesin hata, sıradaki sürüme: ekranda açık kalan Ana Menü gece yarısı yeniden çizilmiyor, düğme yazandan başka iş açıyor (kayıt zararı yok).
- 46-48 denetimi yapıldı (1 gerçek hata; PDF'ler kullanıcıya gitti). Denetçi soruyu gerçek kullanım anlarından alır; itiraz ajanı düzeltmenin son hâline bakar.
- Tur 49 (öğrenci, 40. gün, 417 bekleyen): ne yapılacağı anlaşılıyor, "Şimdilik geç" ile yeni kelimeye ulaşılıyor, takılma yok. Sorulacak (sıradaki denetimde, ikisi de taslakla): İstatistik'te "Bugün 50+" yazarken yarın 482 yazıyor, çubuk gerçek boyda (öğrencinin "kısa" demesi yanlış) ama yazı yanıltıyor; bekleyen tekrar varken günün yeni kelimeleri bitince Ana Menü "N. gün bitti" demiyor (kural: yalnızca hatırlama kalmadıysa).
- `ogrenci.js` komutu `{"hazirGun":[40,300]}`: 40. günü ve bekleyen 300 tekrarı tek istekte kurar (öğrencinin isteği; elle kurmak turun çoğunu yiyordu). Önce düzey ve plan seçilir. Ajan kendi açtığı telefonu kapatmadan bitiyor: tur sonunda `pgrep -af araclar/` ile bakılır.
- Tur 50 (denetçi): 80. günde (5.135 kelime) cevaba dokunuş zayıf telefonda ~2,5 kat ağır (34-44 → 92-98 ms, işlemci 6 kat yavaş); açılış ve çizimler aynı, depo sınırın %5'i. Neden: her cevapta Atölye kaydının tamamı 2-3 kez yazılıyordu; v4.4.7'de bir kez (dalda). Açılışta bütün ilerlemenin inmesi (45 KB) bilerek bırakıldı. Aynı sürümde gece yarısı açık duran Ana Menü de düzeldi.
- v4.4.7 HAZIR, yayın onayı bekliyor (v4.4.6'yı içerir): takım 50/50, canlıyla karşılaştırma aynı (360x640'ta bir karede fark çıktı, iki yinelemede yok: kendiliğinden geçiş anına denk gelen görüntü). Aynı düzenekle ölçüldü, 80. gün: Hatırlama 88-99 → 43-45 ms, Şıklar 86-88 → 43-45 ms. `karsi-cikan`: engel yok; iki sekmede günün sayacının eksik sayması onun bulgusuyla düzeldi.
- Tur 51 (öğrenci): bir günde iki gün bitirilince ertesi gün doğru yerden sürüyor, takılma yok. "Ne kadar kaldı" sorusu üçüncü kez çıktı (39, 49, 51). Bırakılanlar: dünkü kelimelerin hatırlamada sona kalması (en geciken önce; sıra ölçülmeden değişmez), "Fenere N gün"ün takvim günü sanılması.
- 49-51 denetimi yapıldı. Taslağı gösterildi, ONAY BEKLİYOR: (1) bir turdan fazla iş varken "Bugün 185 kelime bekliyor."; (2) İstatistik'te "50+" yerine gerçek sayı; (3) bekleyen tekrar varken "36. günün kelimeleri bitti".
- Tur 52 (denetçi): iki gün internetsiz 600 cevap; bağlantı dönünce ilerleme, Atölye, gün kayıtları, favori ve Zorlu cihazla tek tek aynı, eksik ya da çift yok, dokunuş yavaşlamıyor. Favori/Zorlu kelime başına bir istekle gider (197 istek ~1 dk), bilerek bırakıldı.
- Tur 53 (öğrenci, son hafta): takılma yok, hatırlama açık. Sıradaki denetimde taslakla sorulacak: son haftada Ana Menü Deneme'den söz etmiyor (Quiz, Deneme, Paragraf yalnızca Atölye'de, ekranın altında); yarım kalan günde Atölye "Kalan 35" ile "yeni kelime açılmıyor"u birlikte yazıyor. Küçük, bekler: "Şimdilik geç" sonrası iki benzer hatırlama düğmesi; sınav sabahı liman satırı; "21 gün sonra" yazısı.
- Tur 54 (denetçi, son hafta, beş kurulum; dağılım varsayım): sıra yalnızca "en geciken önce". Bekleyen, yapılandan çoksa dün yanlış yapılan kelime sıranın sonuna düşüp hafta içinde hemen hiç dönmüyor (kural her gün geçerli, yalnızca son haftada değil). Bekleyen bitince "Öğrendiklerimi hatırla" haftada 30-37 farklı kelimeyi döndürüyor (`weakest`: `lapses+wrong` hiç azalmaz; `lastWeek`). "Hepsi zayıf önce" önerilmez: farklı kelime sayısı üçte bire iniyor. Karar tur 55 ölçümünden sonra kullanıcıya; 52-55 denetimi birlikte.
- Tur 55 (denetçi, 88 gün, birkaç unutma modeli): dünkü yanlışları öne almak DEĞİŞTİRİLMEDİ. Pay 5 etkisiz, 10'da kazanç modele bağlı (bazılarında bilinen %1,5-6 azalıyor), 15 zararlı. Yeniden önermeyin, yeniden ölçmeyin. ONAY BEKLİYOR: "Öğrendiklerimi hatırla"da son 3 günde sorulanlar sona kalsın (haftada farklı kelime 30-37 → 180-210; bilinen kelimeye etkisi ölçülmedi).
- 52-55 denetimi yapıldı. Öğrenme kuralı önerisi iki tur ister: önce sorun, sonra çözümün zararı.
- Tur 56 (karşı çıkan, Deneme'nin sürmesi; kod yok, ONAY BEKLİYOR). Yazılırsa plan şöyle: taslak `den_yarim_v1_<uid>` anahtarında, metni ve soruları içinde, yalnızca cihazda; `pagehide` cevap yazmaz, yalnızca taslağı saklar; `_commit` önce taslağın kimliğini siler, sonra yazar (iki sekme); son seçimden sonra başka yerde çalışılmış kelime atlanır, `at = min(son seçim, süre sonu)`; kelimeler, YDS kaydı ve ilerleme gelmeden yazılmaz; süre dolduysa dokunuş beklenmeden bir kez yazılır. Atölye kutusunda "Yarım kaldı" yerine Ana Menü'de tek satır (kutu görülmeyebiliyor, limanın kutusu yok). 10 maddelik test listesi raporda.
- Tur 57 (öğrenci, kısa boşluklar): her açılışta 1 dokunuşla işe başlanıyor, yarıda kesilen sayılıyor, cevaplanan baştan sorulmuyor. Doğrulanan küçük görüntü hatası: 360x640'ta alt panel uzunken (bölümün ilk günleri) teknenin "12. gün" etiketinin alt yarısı panelin arkasında (`.yol-ust` 200 px, panel 20 px biner). v4.4.7 sınanmış olduğu için ona EKLENMEDİ; sıradaki küçük sürümde düzeltilir. İki oturumda biten destenin sonunda yalnızca son oturumun kelimeleri: bırakıldı.
- Tur 58 (denetçi, onay bekleyen Ana Menü yazıları): %130 yazıya kadar sığıyor. Etiket düzeltmesi: `.yol-ust .yol-cizim { height: calc(100% - 20px); }` (9.360 durumda ölçüldü). Yazılırsa: en çok iki satır, sıra yarım Deneme (süre > 0) > eski kelimeler > liman > yarım gün (yalnızca başka satır yoksa) > sınav planı; hatırlama sayısı yalnızca > 30 iken ve dinlenme günü yazısı yokken, `p.reviews.length` (en çok 300); İstatistik aynı sayı, fazlası "300+" (iki ekran çelişmesin); "N. günün kelimeleri bitti" durakta ve sıradaki güne başlanınca çıkmaz; %200 yazıda düğmeyi iten yazı gösterilmez.
- 56-58 denetimi yapıldı. Onay bekleyen iş varken ajanlar önce onun planını sınar.
- Tur 59 (öğrenci, Sözlük): 8 aramanın 7'sinde 2 dokunuşta anlam, favoriler duruyor, yalnız favorileri çalışmak 5 dokunuş, takılma yok. Sıradaki denetimde sorulacak tek küçük yazı: "Kendi seçtiğim kelimeler" penceresinde "Günlük planınız değişmez". Bırakılanlar: favorileri güne göre ayırmak, Sözlük satırına "Öğreniliyor" etiketi, aşama yazısı.
- Tur 60 (karşı çıkan; iki plan, kod yok, ONAY BEKLİYOR). Yarım gün satırı: gün düzeni, `no < cur`, bitmemiş, kalan var, `known+learned > 0`, son haftada gizli; satırdan açılan günde çalışmak `s:gun` ve `s:bugunbitti`'yi YAZMASIN (yoksa kullanıcı bulunduğu günden çıkar). "Öğrendiklerimi hatırla": 3 gün bekletme yalnızca `streak > 0` kelimeye, bekletilenler kendi içinde en eski sorulan önce (yoksa az kelimede aynı tur arka arkaya gelir). 180-210 yalnızca günde 3 turda; günde 1 turda 38 → 99 (benzetim).
- Tur 61 (denetçi, yayın öncesi): v4.4.5 → v4.4.7 geçişinde (hazır yükleme, `AppUpdate`, eski + yeni sekme, geri alma) kayıp ya da çift yok: yayımlanabilir. Bakılmayan: Deneme ortasında güncelleme, fotoğraf listeleri. Her yayından önce geçiş sınanır.
- 59-61 denetimi yapıldı. "Öğrendiklerimi hatırla" yalnızca son haftada ya da bütün günler bitince çıkar (kullanıcıya düzeltildi). ONAY BEKLİYOR: "Kendi seçtiğim kelimeler" penceresine "Sırası gelmemiş kelimeler günü gelince yine sorulur." ("Günlük planınız değişmez" YAZILMAZ: bugünün kelimesi bilinince sayaç artar).
- Tur 62 (öğrenci, Pekiştirin): beş oyunun ne yaptığı anlatımdan anlaşılıyor, takılma yok. Hangisinin ne zaman açılacağı yazmıyor: bırakıldı (sıradaki işi sarı düğme seçer, raf serbesttir; öneri yazısı ekranı kalabalıklaştırır). Puan ve süre oyunun kendi sonucudur, rozet değildir. Raftaki "beyaz çerçeve" artık yoktur; AGENTS.md'den çıkarıldı.
- Tur 63 (denetçi, ücretsiz sınırlar): v4.4.7 yayına engel değil; istek yalnızca cevap arası 2,5 sn'den kısaysa artıyor, tavan aynı. Kişi başı en yoğun ay: ~32 bin çağrı, ~115 MB veritabanı okuması (çoğu açılışta inen ilerleme). Resmî sınırlar (1 Ocak 2027'de okundu): Vercel Hobby 1 milyon çağrı, 4 saat işlemci; Neon Free 5 GB aktarım, 100 CU-saat, 1 GB. Kaba hesap: çağrı ~30, aktarım ~40 yoğun kullanıcıda dolar. Bugün sorun değil; mağazadan önce ele alınır (gönderim beklemesini 10 sn'ye çıkarmak, açılışta yalnızca değişen ilerlemeyi indirmek).
- Tur 64 (öğrenci, 40-42. gün Paragraf): okunuyor, iki doğru gibi şık yok, takılma yok. Kodda doğrulanan iki şey: (1) deyim tek tek kelime sayılıyor ("for good" → good "iyi, güzel"); çözümü metin dosyasındaki öbek tablosu `f`, kelime listesine dokunmaz. (2) "Kelime" sorusunda sorulan kelimeye cevaptan önce dokununca anlamı çıkıyor (cevabı ele veriyor): sıradaki denetimde sorulacak. Paragraf aynı oturumda kaldığı sorudan sürer (`YdsTextGame.half`), uygulama kapanınca sürmez.
- Tur 65-66 (doğruluk denetçisi, Paragraf'ta dokununca çıkan anlam, 226 metin): 245 yerde anlam cümleye uymuyordu (left side → ayrılmak, quite a few → oldukça az, Turkey → hindi). Ana ajan 233 satırın hepsini okudu; `paragraf.json`'da yeni `o` tablosu (yalnızca okuma ekranı bakar, gün sırası oynamaz). Kelime listesi değişmedi. Bütün metinlerde sınandı: 24.507 dokunuşun hepsinde anlam var, bütün satırlar yerini buluyor. v4.4.8'de, canlıda değil.
- Tur 67 (karşı çıkan, v4.4.8): gün sırası ve metin dağılımı `o` ile ve `o`'suz aynı. Dört küçük itirazın hepsi düzeltildi (kalıbın yuttuğu "vigilant" ve komşu sözcükler köşeli biçime geçti; köşeli biçim artık sözcük sınırına bakar).
- Denetim 62-67 (1 Ocak 2027): v4.4.8 yayına hazır (50/50 test; karşılaştırmada yeni kayma ya da taşma yok), onay bekliyor. Yeni soru: Paragraf'ın kelime sorusunda sorulan kelimenin anlamı cevaptan sonra açılsın mı (taslağı gönderildi). Oyunların ne zaman açılacağını yazmak: yapılmayacak.
- Tur 68 (denetçi, v4.4.5 → v4.4.8 geçişi): yayımlanabilir; gün sırası, kayıtlar ve bekleyen cevaplar aynı, internetsiz ve ekran açıkken geçiş de temiz. Güncelleme anında metin inemezse yeni anlamlar sonraki açılışta gelir (dokunulmayacak). Denenmedi: gerçek telefon, durak düzeni, son hafta.
- Tur 69 (karşı çıkan, sorulan kelimenin anlamını saklama planı): yapılsın; kelime ilk çift tırnaktan alınır, `data-k` yerine dokunulan yazıyla sözcük sınırlı iki yönlü eşlenir ("grapple with"), `say` da susturulur. Kullanıcı onayı bekliyor, v4.4.8'e karışmaz.
- Tur 70 (doğruluk denetçisi, örnek cümlede boyanan Türkçe sözcük): 10.781 boyalı cümlenin 62'si yanlıştı (venom'da "Yılan" boyanıyordu). Parantez içindeki virgül artık anlamı bölmüyor, fiilden türemiş ad (silgi, süpürge) fiil sayılmıyor, tek başına "vermek" gibi yardımcı fiil geri planda. Ana ajan değişen 115 boyamanın hepsini okudu. Kelime, anlam ve cümle değişmedi. v4.4.9'da, v4.4.8'e karışmaz (v4.4.8'in yayın noktası b9b488a). Kalan ~17 kayıt eş anlamlıdan: dokunulmayacak.
- Tur 71 (karşı çıkan, v4.4.9): boyama düzeltmesi kalsın. Eski hata bulundu ve düzeltildi: soru ve şık seçen kod da parantez içindeki virgülden bölüyordu (164 kelime; ana ajan ölçtü: 502 kelime çifti ortak anlamlı sayılmıyordu, aynı soruda iki doğru şık olabiliyordu; 102 fiil "karışık" sayılıyordu). Panelin tekrar ayıklaması bilerek değişmedi.
- v4.4.9 (f690fb3): 50/50 test; canlıyla karşılaştırmada yeni kayma ya da taşma yok, yalnızca fiil sorularının yanlış şıkları değişti (beklenen). 72. turdan sonra yayına hazır sayılır, v4.4.8'i de içerir.
- Tur 72 (karşı çıkan): v4.4.9 yayımlanabilir; 164 kelimede ortak anlamlı şık 53 → 0, biçim ipucu artmadı. "birini / bir şeyi" önekli 4 çift 22.574 soruda 1 kez: dokunulmayacak.
- Tur 73 (denetçi, dinleme sorusu): okunuşu başka kelimeyle aynı 55 kelime daha (holy / wholly) artık dinleyerek sorulmaz, öteki türlerde sorulur. Yakın sesli şık ihmal edilebilir. v4.4.10'da; v4.4.9'un yayın noktası ce22b1e.
- Tur 74 (öğrenci, "Eş anlamlısını sor" açık, 40. gün): ne sorulduğu anlaşılıyor, sarı düğmenin etkilenmemesi karıştırmıyor. Sorulacak (onaysız yazılmadı): eş anlamlısı olmayan kelimelerin o oyunda sorulmadığı yazmıyor; Şıklar'ın "Yönü Atölye'deki Şıklar'dan değiştirebilirsiniz" yazısı ayar açıkken yanlış, çünkü orada yön yok.
- v4.4.10 (334a0b8): 50/50 test; canlıyla karşılaştırmada yeni kayma ya da taşma yok, yalnızca yanlış şıklar değişti. Yayın noktası b0151d2.
- Tur 75 (denetçi): v4.4.5 → v4.4.10 geçişi durak düzeninde, limanda ve son haftada (açık ve kapalı karar) kayıpsız; Deneme ortasında gelen sürüm denemeyi kesmiyor. Denenmedi: gerçek telefon, yarım Paragraf/Quiz sırasında güncelleme. v4.4.10'un yayın öncesi bütün kontrolleri bitti.
- Tur 76 (karşı çıkan, eş anlamlı yazıları; ONAY BEKLİYOR): ek cümle yerine Şıklar ve İnfilak girişindeki satır "“Eş anlamlısını sor” açık: yalnızca eş anlamlısı olan kelimeler, eş anlamlısıyla sorulur." olur; aynı bilgi Ben'deki ayarın altında; bildirim ve `s:bilgi` yok. Yön yazısı saklı ayara bakarak kalkar (sarı düğmede `on` false'tur). Tur sonunda "Bütün kelimeler soruldu" yerine "Eş anlamlısı olanların hepsi soruldu".
- Tur 77 (doğruluk denetçisi, kartta eş/zıt karşılıkları): 2.620 zıt ve 1.838 şüpheli eş satırı okundu, 38 sorunlu; ana ajan 36 satırı uygun buldu, kullanıcı onayı bekliyor (başlığa özel karşılık; liste ve çiftler değişmez). Ek anlam dosyasında kesin yanlış yok. Denetim 74-77 gönderildi.
- Tur 78: kalan eş anlamlı satırlarından 15 sorunlu (release ≈ free "ücretsiz"); ana ajan hepsini uygun buldu. 77 ile birlikte 51 satır, tek liste hâlinde kullanıcı onayı bekliyor.
- Tur 79 (doğruluk denetçisi, örnek cümledeki anlam): boyanmayan 487 cümlenin tamamı ve şüpheli boyalılar okundu; 2 kesin (debit, keep an eye out for), 3 tartışmalı. Cümleler kullanıcının yüklediği listede durduğu için tek başına yükletmeye değmez; kullanıcı listeyi bir daha yüklerse birlikte sorulur. Yeniden taramayın.
- Tur 80 (denetçi, zayıf telefon): v4.4.10 canlıdaki kadar hızlı; tek fark Paragraf açılmasıydı (70 → 94 ms), neden `wordsHtml`'in her cümlede tabloyu baştan kurmasıydı. Ana ajan tabloyu bir kez kurdu (`YdsTextGame.marks`): 1.952 cümlede HTML birebir aynı, 404 → 14 ms.
- v4.4.10 son hâli (5024db8): 50/50 test, canlıyla karşılaştırma temiz. Yayın noktası bu kayıttır.
- Tur 81 (öğrenci, yeni üye ilk gün): takılmadan ilk durağı bitirdi. "9 kelime kaldı" iken 1/10 görmek: bilerek (MIN_DAY), dokunulmayacak. Pul albümü üstü sıkışık: dokunulmayacak.
- Denetim 78-81 gönderildi. Kelime, cümle, eş anlamlı, boyama ve Paragraf anlamı taramaları bitti, yeniden yapılmaz; ajanlar onay bekleyen maddelerin planını sınar.
- Tur 82 (itiraz, 51 satır): hepsi kalsın; `synonymsFor` sonucu bozulmuyor. Uygularken üreticiyi eksik girdiyle ÇALIŞTIRMAYIN (dosyayı baştan yazar): var olan `vendor/ek-anlam.json`'a 51 özet eklenir, eski 2.374'ünün durduğu sayılır; ek-anlam, app.js ve SW sürümleri birlikte artar.
- Tur 83 (denetçi): güncelleme yarım Paragraf ve Quiz'i bozmuyor; veritabanında her kelime tam bir kez, sonuç bir kez yazıldı. Yarım Paragraf'ın yeri yalnızca bellektedir (bilinen, dokunulmayacak).
- Tur 84 (doğruluk denetçisi): 1-40. günün 320 metin sorusu kör çözüldü, hepsi anahtarla aynı; iki doğru şık yok. 30D-3'teki "at first" küçük not, dokunulmadı.
- Tur 85: 41-113. günün 584 metin sorusu da kör çözüldü, hepsi uyuştu (toplam 904). İçerik taramaları bitti; yeni metin ya da liste gelmedikçe doğruluk denetçisi çağrılmaz. Denetim 82-85 gönderildi.
- Tur 86 (öğrenci, 40. günde Deneme): ne çalışacağını anlıyor. ONAY BEKLİYOR (taslak gönderildi): 360x640'ta metin sorularının 452'sinin 62'sinde metin kutusu tam paragraf arasında bitiyor, solma işareti görünmüyor, ikinci paragraf fark edilmiyor; öneri kutunun altına küçük aşağı ok (`.yp-text.alt::after`; 740 px ve üstünde sorun yok). Not: bitmiş Denemenin cevaplarına geri dönülmüyor (kutu yeni Deneme açar); yeni Denemede metin aynı (bölümün tek deneme metni var); ikisi de kullanıcı isterse.
- Tur 87 (itiraz): ok ortak `.yp-text`'te Paragraf'ın metnini örtüyordu, vazgeçildi. ONAY BEKLİYOR (yeni taslak gönderildi): yalnızca `.de .yp-text p + p { margin-top: 4px; text-indent: 1.5em }`; ana ajan dokuz ekran boyunda ölçtü, işaretin boşluğa denk geldiği soru 62/27/2 → 0.
- Tur 88 (denetçi): 50 açılışta bellek 23,8 → 28,5 MB ve durdu, dinleyici ve zamanlayıcı birikmiyor, süreler aynı. Sızıntı yok, yeniden ölçmeyin.
- Tur 89 (denetçi, gizli kalan içerik): hafif üç yer (Sözlük'te zıt anlamlı, Paragraf sonunda "Metnin Türkçesi", Seviyem'in altı). Karar: kaydırılan sayfalar, işaret eklenmeyecek; yeniden önermeyin. Denetim 86-89 gönderildi.
- Tur 90 (öğrenci, %150 yazı): takılma yok. Quiz uzun sözcüğü harften bölüyordu; ana ajan ölçtü: 360x640'ta normal yazıda da en uzun 500 kelimenin 177'si (canlıda da var). Düzeltildi (v4.4.11): beş ekran/yazı boyunda kartta 0. Paragraf'ta dokunulan 4.843 kelimede 0, Deneme'de yalnızca %130+ yazıda 400'de 1-2 (dokunulmadı).
- Tur 91 (itiraz, v4.4.11): kalsın. Küçük ve eski: telefon döndürülünce Quiz'de açık cevabın yazısı küçük kalıyor (`--k` sıfırlanmıyor); sıradaki Quiz işinde düzeltilir. v4.4.11: ilk koşuda 49/50 (`sozluk-aktarma` sunucuya bağlanamadı, tek başına 4/4 geçti; olası neden `PORT_BASLANGIC=35000`'in işletim sisteminin geçici port aralığına, 32768+, düşmesi; kanıtlanmadı). Port başlangıcı 32000'in altında seçilmeli. Canlıyla karşılaştırma temiz (1 px yuvarlama).
- Tur 92 (öğrenci, favoriler): takılma yok. Hata: kart çevrilip ok basılmadan çıkılınca kelime bakılmamış kalıyor, sonra Favoriler'de bilinse de sayılmıyordu (canlıda da var); düzeltildi (v4.4.12, `FlashcardsGame.keep`). Sorulabilir: Favorilerle açılan Ağaç 12 kelimenin 10'unu sorup "tamamlandı" diyor.
- Tur 93 (itiraz): (1) oturum düşünce kart kaydı bellekte kalıp aynı sekmede giren ikinci hesaba yazılıyordu (yayımlanmadan yakalandı): oturum yoksa yazılmaz; (2) çevirip ← ile dönünce de kaydedilmiyordu: `back()` de `keep` çağırır. İkisinin testi `kelime-kartlari`'nda.
- Tur 95 (denetçi): oturum düşünce ya da hesap değişince sekiz oyunda, yoldaki isteklerde ve sıfırlama bağlantısında ilerleme karışmıyor; yeniden ölçmeyin. Sonraki sürüme: `WordProgress.record` başında oturum yoksa yazma. Bırakıldı: İnfilak ve Ağaç rekoru cihazda ortak. Onay bekleyen 11. madde: Favorilerle açılan Ağaç `scope.whole` ile bitene kadar sürsün. Denetim 90-95 gönderildi.
- Tur 96 (denetçi): sıfırlama bağlantısıyla hesap değişince önceki hesap çıkıştaki gibi kapatılır; `record` oturum yokken yazmaz (v4.4.13). Testleri `hesaba-ozel`'de.
- v4.4.13 (kod 74964a4) yayına hazır: 50/50, tur 97 kalsın, tur 98 geçiş temiz, canlıyla karşılaştırmada (360x640) yalnızca bilinen iki fark (Şıklar ve Hatırlama'nın uzun anlamlı soruları: şık seçimi düzeldiği için). Kullanıcı onayı bekliyor.
- Tur 99 (itiraz, 11. madde): yalnız `scope.whole` yetmez, `_pickPairs` sorulanı `rank` yokken işaretlemiyor, ağaç hiç bitmezdi. Yeni plan: `whole` yalnız Ağaç'a; `_pickPairs` `whole` iken sorulmamışları `WordProgress.order` sırasıyla öne alıp işaretler; öteki dört oyunun sırası değişmez.
- Tur 100 (denetçi, yanlış saat): geri saat ve yurt dışı dilimi temiz; ileri saatin zararı ileri süre kadar. Sonraki sürüme tek satır: `yds.js days(from)` ileri tarihli günleri saymasın. Öteki üçü (ileri `seen`, ileri `at`, erken `s:sonhafta`) Play Store'dan önce yeniden bakılır. Denetim 96-100 gönderildi.
- Tur 101 (araştırmacı): yeni kelimeyi sınavdan 7 gün önce kesmeyi değiştirecek kanıt yok; süreyi sınayan çalışma bulunamadı, sayılar yalnızca arama özetinden. Kural değişmez, yeniden sormayın.
- Tur 102 (öğrenci, yarı elle): İnatçı ve Benzeyenler çalışıyor. Onaya sunulacak 12. madde: İnatçı sorusunda "Zorlu" / "Tekrar zamanı" yerine "İnatçı"; yanlış şıkların bir kısmı aynı gruptaki kartlardan; Ben satırına alt yazı. Yapılmayacak: Benzeyenler sonuna "yine gelir" yazısı (ertesi gün zaten başa geliyor), yerlerini değiştirmek.
- Tur 103 (itiraz, 12. madde): etiket "İnatçı" ("Bir daha" kalır); grup bilgisi kuyrukta değil kelime → grup eşlemesinde; eksik şık bugünkü yolla dolar; Ben alt yazısı yalnızca inatçı sayısı > 0 iken, Benzeyenler yazılmaz (`TwinPairs.ready` pahalı). Ölçüm: "az önce gördüm" ile bilme %100 → %50. Denetim 101-103 gönderildi.
- Tur 104 (denetçi, liman; uydurma geçmiş): `weakest` ömür boyu yanlışa bakıyor; dört kurulumda dün yanlış yapılanlardan 30'a giren 0. 13. madde (onay ister, öğrenme kuralı): yalnızca limanda yanlışı olanlar önce, aşaması düşük önce; hiç görülmemiş "Biliyorum" sona. Yapılmaz: Deneme'nin 20 sorusunu o 30 kelimeden kurmak (ölçü olmaktan çıkar), zor kelime 30'dan azken başlığı değiştirmek. İkinci liman birincinin kelimesini getirmiyor, öğrenilmemiş kelime sormuyor: yeniden ölçmeyin.
- Tur 105 (itiraz, 13. madde, benzetim): sıra = yanlışı olan → görülmüş → düşük aşama → çok yanlış → yanlışı olanda en SON görülen, yanlışsızda en eski. 100 eski tek yanlış + 20 dünkü yanlışta 30'a giren dünkü 0 yerine 20. Yalnızca liman; `weakest` ve `lastWeek` değişmez. "Aşama" tek başına yetmez.
- Tur 106 (öğrenci, yoğun hafta): 14. madde adayı: planı sürende aynı sınava dokununca "1. - 58. gün" / "Planı başlat" yerine sürdüğünü söyleyen yazı; kendi seçtiği sayı sarı düğmeyle değişmesin. Yapılmaz: dinlenme günü eklenince önerilen sayının artmasına uyarı (sayı aynı sayfada görünüyor), "Sayıyı değiştir" adı, çalışılmış günde dinlenme satırı. Denetim 104-106 gönderildi.
- Tur 107 (itiraz, 14. madde): planı süren kişi (gün düzeni + `s:plan`) seçili sınava dokununca plan sayfası açılmaz, hiçbir şey yazılmaz, "Planınız aynen sürüyor."; Ben → Günde'ye `auto:false` iken "Sayıyı uygulama ayarlasın"; "Yeni kelimeler 1. - N. gün" satırı herkes için kalkar; başka sınavda düğme "Kaydet", önerilen sayı ve "aynı kalsın" bugünkü gibi; seçili sayı listede yoksa eklenir. "Önümüzdeki N gün" yazılmaz (çalışma günüdür).
- Tur 108 (araştırmacı, 1 Ocak 2027): `takvim.json` ikincil kaynaklarla aynı; resmî sayfa bu ağdan açılmıyor, doğrulanmadı. Listede olmayan e-YDS numaraları başka diller. 3 Şubat'a kadar yeniden araştırmayın.
- Tur 109 (itiraz, bekleyen maddelerin hepsi): ana ajan kabul etti. Sıra (kullanıcı onayıyla): v4.4.13 → 4.4.14: `days(from)` + 14 → 4.4.15: 7, 8, 9, 10 (ve 6) → 4.4.16: 5, 11, 13 → 4.4.17: 4c. 13 yalnızca limanda ayrı sıralama (`weakest` değişmez); 5'te bekletilen grup `seen` artan. Öneriden çıkarıldı: 3 (yarım gün satırı), 4a, 4b, 12 (ertelendi), 2'nin sürdürme ve satırlı hâli (küçük hâli ötekilerden sonra yeniden tartılır). Denetim 107-109 gönderildi.
- Tur 110 (denetçi, 100 tekrar): günün bütün kelimeleri 65'lik günde aynı oturumda 12, her seferinde açılışla 27 Quiz'de görülüyor. Kalıcı "soruldu" kaydı eklenmez (Hatırlama 4 günde 65/65 soruyor). Küçük: döngü sonunda kalan sorulmamışlar öne alınmıyor (yds.js 1739, 1920); sıradaki Quiz işinde düzeltilir. Yeniden ölçmeyin.
- Tur 111 (sınav uzmanı): Deneme 20 soru / 20 dakika kalır; kısaltmak yavaş okuyanın metin sorularını boş bırakır. Gerçek sınav temposunu öğretmez (sınavda kelime soruları az, metinler uzun): tam denemeler uygulama dışında çözülür. Ekranda "gerçek sınav temposu" yazılmaz.
- Tur 112 (öğrenci, 1366x768): bilgisayarda bir günün işi bitiyor. Dokunulmadı: Paragraf kelimesine klavyeyle ulaşılamaması (erişilebilirlik işi olarak Play Store'dan önce yeniden bakılır), 600 px pencerede sıkışıklık. Denenmedi: Ağaç, İnfilak, Deneme, Safari/Firefox. Denetim 110-112 gönderildi.
- Tur 113 (denetçi, 1 Ocak - 28 Mart benzetimi, bütün cevaplar doğru): temiz hesapta plan söylediği günde bitiyor, çift ya da eksik sayım yok, "yetişmez" uyarısı doğru günde; yeniden ölçmeyin. Hata (yds.js:374 ile 454): kararı olmayan ama aşaması 1+ olan kelime günün boyuna sayılıyor, kalan hesabına katılmıyor; sınav kelimelerinin %25'i böyleyse söylenen gün sonunda 311 kelime kalıyor. 15. madde, onay ister (günlük sayı yükselir); `cut()` değişmez (metin günleri kayar).
- Tur 114 (itiraz, 15. madde): bulgu doğru. `calc` çalışılan günden itibaren yalnızca BİTMEMİŞ günlerdeki hazır kelimeyi de saysın ("sonraki hepsi" 80 yerine 90 veriyor); güncelleme sabahı satırı "sıradaki günden" desin (`begun` ölçüsü `resize`'daki gibi). Yeni üyede fark 0, 100 tavanında erken uyarı yok. 14 ile aynı sürüm, ayrı commit.
