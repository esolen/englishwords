# Benzer uygulamalar: ajan bulguları (denetim notu en altta)

**Tur 1: kelime uygulamaları (araştırma tarihi 25.12.2026)**

**Özet:** Kullanıcılar en çok sonradan ücretli olan özelliklere, kaybolan ilerlemeye, biriken tekrarlara ve bildiği kelimenin tekrar tekrar sorulmasına kızıyor. Bizde en somut zayıflık, hiç görülmemiş kelimenin öğretilmeden sorulabilmesi ve yanlışın hata sayılması. Kanıtın gücü sınırlı: resmî sayfaların çoğu açılmadı, yalnızca Anki'nin kılavuzu doğrudan okundu.

**İşaretler**
- **[okundu]**: sayfa açıldı.
- **[arama]**: yalnızca arama özetinden. Cümlenin hangi bağlantıdan geldiği kesin değil. Sayfanın yayın tarihi çoğunlukla bilinmiyor. Hepsine 25.12.2026'da bakıldı.

## 1. Anki [okundu + arama]
- İyi: Önce yalnız soru gösterilir, cevap istenince açılır; her düğmede sonraki tekrar zamanı yazar. [okundu]
- İyi: Günlük yeni ve tekrar sınırı var; birikmişse yeni kelimeyi durdurmayı öneriyor, en çok bekleyeni öne alıyor. [okundu]
- İyi: Çok unutulan kart (varsayılan 8 kez) askıya alınır; kılavuz benzer kelimeleri ayrı zamanda çalışmayı önerir. Takvim ve gelecek yük grafiği var. [okundu]
- Kötü: Ara verince tekrarlar birikiyor; öğrenmesi zor bulunuyor. [arama]
- Kötü: iPhone sürümü ücretli, arayüz eski bulunuyor. [arama]
- Ders: Birikmiş tekrar günlük parçalara bölünmeli, o sırada yeni kelime azalmalı.
- Bizde: Var (geciken 50'yi aşınca yeni pay %10, `app.js:455-456`; inatçı kelime `app.js:633-634`). Zayıf olabilecek yer: Bugün başlığı bekleyenlerin tamamını yazıyor (`app.js:1409`).
- Kaynak: raw.githubusercontent.com/ankitects/anki-manual/main/src/ içinde `deck-options.md`, `studying.md`, `leeches.md`, `stats.md`; https://apps.apple.com/app/373493387 [arama]

## 2. Memrise [arama]
- İyi: Doğru cevapta aralık uzuyor (2022 yazısında 4 saatten 6 aya; eski olabilir).
- İyi: "Zor kelimeler" turu var; kullanıcı kelimeyi kendisi de işaretleyebiliyor.
- İyi: Kesinti yüzünden bozulan seriyi kullanıcının geri yükleyebilmesine izin vermiş (Temmuz 2025).
- Kötü: Topluluk kursları 2024'te ana uygulamadan çıkarıldı; 2025 başında yeni düzene tepki, eski sistemi isteyenler.
- Kötü: Yapay zekâ sohbeti tekrarlı ve seviyeye uymuyor bulunuyor; fiyat ve ücretli kilitler eleştiriliyor (kaynaklar fiyatta çelişiyor).
- Ders: Alışılmış akışı bir anda değiştirmek ya da içerik kaldırmak güveni bozuyor.
- Bizde: Zorlu ve yıldız listesi var. Oyun azaltma planı için uyarı: kalkan oyunun ilerlemesi korunmalı.
- Kaynak: https://memrise.com/blog/february-product-roundup ; https://www.memrise.com/blog/memrise-service-update ; https://languageappguide.com/app-reviews/memrise-review/

## 3. Quizlet [arama]
- İyi: Öğrenme modu çoktan seçmeliden yazılı cevaba doğru zorlaşıyor.
- İyi: Yazma modunda kaçırılanlar ikinci turda yeniden soruluyor.
- İyi: Kartlar ücretsiz kalmış; yanlış sayılan cevabı "doğruydu" diye düzeltmek mümkün.
- Kötü: Eskiden ücretsiz olan Öğrenme ve Test sınırlandı; en sık şikâyet bu (sınır sayıları kaynaktan kaynağa değişiyor).
- Kötü: Reklam ve abonelik iptali şikâyetleri.
- Ders: Ücretsiz verilen şey sonradan geri alınmamalı; para modeli yayından önce belirlenmeli.
- Bizde: Tanımadan hatırlamaya geçiş var ("Biliyor" üstünde TR'den EN'e). Para modeli belli değil.
- Kaynak: https://help.quizlet.com/hc/articles/360030986971 ; https://www.trustpilot.com/review/www.quizlet.com (Aralık 2025 yorumları) ; https://www.techlearning.com/how-to/what-is-quizlet-and-how-can-i-teach-with-it

## 4. Drops [arama]
- İyi: Kısa oturum (ücretsizde 5 dakika); bazı yorumlar bunu fayda sayıyor.
- İyi: İlk derste kelime hemen görülüp etkileşim başlıyor.
- İyi: Tekrar bölümü az sayıda kelimeden sonra açılıyor (14 deniyor; eski incelemeler 50).
- Kötü: Cümle ve kullanım öğretmiyor; yalnız kelime.
- Kötü: Her oturum sonunda ödeme isteği, seri kurtarmanın kısıtlanması (Haziran 2025 yorumu); ilk dersten önce uzun sorular ve ödeme ekranı.
- Ders: Ders sonu satış ya da kutlama ekranı yorar; ilk kelimeye giden yol kısa olmalı.
- Bizde: Cümle güçlü yanımız. Kayıt ve karşılama adımları ilk dersten önce geliyor (`index.html:66-78`, `app.js:13115-13146`).
- Kaynak: https://ie.trustpilot.com/review/languagedrops.com ; https://www.fluentu.com/blog/reviews/drops-language-app/ ; https://bootcamp.uxdesign.cc/case-study-the-onboarding-of-a-language-learning-app-dc70d7e467f8

## 5. WordUp [arama]
- İyi: Bilinen ve bilinmeyen kelimeleri gösteren "bilgi haritası" en çok övülen yanı.
- İyi: Başta küçük bir testle bilinen kelimeler işaretleniyor; kartta Biliyorum / Zor / Tekrar seçiliyor.
- İyi: Günlük hedef 5-20 kelime; inen içerik internetsiz kullanılabiliyor.
- Kötü: Abonelik fiyatı ve deneme sonrası ücret şikâyeti (Temmuz 2025'te yıllık 18,99'dan 69,99 avroya çıktığını yazan yorum).
- Kötü: Ücretliyken kilit kalması, beyaz ekran gibi hatalar; ücretsizde reklam ve can sınırı.
- Ders: "Ne kadarını biliyorum" sorusuna tek bakışta cevap vermek isteniyor.
- Bizde: Aşama sayıları var (`app.js:1453`). Zayıf yanı seviye seviye ne kadar bilindiğini göstermemesi.
- Kaynak: https://play.google.com/store/apps/details?id=co.wordupapp.app ; https://apps.apple.com/us/app/wordup-vocabulary-builder/id1365078730?see-all=reviews ; https://www.capterra.co.za/reviews/1042532/wordup

## 6. Vocabulary.com [arama; şirketin kendi anlatımı]
- İyi: Yanlışta doğru cevabın açıklaması gösteriliyor, kelime ek sorularla geri geliyor.
- İyi: Tek doğru "öğrendim" sayılmıyor; öğrenilen kelime de arada yoklanıyor.
- İyi: İlerleme sayfasında öğrenilen kelime ve doğru/yanlış sayıları var.
- Kötü: Ücretsiz sınır (günde 10 soru) ve ücret isteğine kızgınlık.
- Kötü: Donma, oturumdan atılma; telefon değişince ilerleme kaybı (son yorum eski).
- Ders: Açıklama ve aralıklı yoklama beğeniliyor; ilerlemenin kaybolması güveni bitiriyor.
- Bizde: Var (yanlışta tüm anlamlar ve cümle `app.js:3321-3345`, günde bir aşama, kayıp koruması).
- Kaynak: https://www.vocabulary.com/help/the-basics/introduction-to-the-vocabtrainer/ ; https://www.vocabulary.com/help/tracking-progress/what-does-it-take-to-master-a-word/ ; https://play.google.com/store/apps/details?id=com.vocab.app

## 7. Magoosh Vocabulary (GRE) [arama]
- İyi: Kaçırılan kelime bilinene göre daha sık geliyor.
- İyi: Cevaptan sonra tanım ve örnek cümle gösteriliyor; seslendirme beğeniliyor.
- İyi: Basit üç bölüm (temel, orta, ileri); puanları mağazada yüksek (yaklaşık 4,6-4,8).
- Kötü: "Biliyorum" denen kelime bir daha gelmiyor; bazıları ise iyi bildiği kelimenin ısrarla sorulmasından yakınıyor.
- Kötü: Örnek cümleler bazen tuhaf; arama ve tam kelime listesi eksik.
- Ders: "Biliyorum" kelimeyi sonsuza dek gizlememeli, ama aralığı hızla açmalı.
- Bizde: Var (aralık ikiye katlanır, en çok 120 gün). Kelime başına tek cümle olması zayıf yan (`.claude/planlar/yeni-oyunlar.md`).
- Kaynak: https://play.google.com/store/apps/details?id=com.magoosh.flashcards.gre ; https://apps.apple.com/us/app/gre-vocabulary-flashcards/id672962658 ; https://brightlinkprep.com/magoosh-gre-vocabulary-flashcards-review-are-they-enough/

## 8. MosaLingua [arama; kanıt en zayıf uygulama]
- İyi: Aralıklı tekrar yöntemi kalıcı öğrettiği için övülüyor.
- İyi: İade süresi ve ömür boyu satın alma seçeneği var (üçüncü taraf bilgisi).
- İyi: Trustpilot puanı yüksek görünüyor (4,8 civarı; doğrudan açılıp bakılmadı).
- Kötü: Abonelik ve platform yapısı kafa karıştırıyor; deneme sonrası kendiliğinden yenileme.
- Kötü: Arayüz eski ve tekrarlı; program dışında toplu çalışmaya izin vermediği yazılıyor.
- Ders: Kullanıcı sınav öncesi "bugün fazladan çalışayım" diyebilmeli.
- Bizde: Var ("Yine de çalış" düğmesi, `app.js:1420-1422`).
- Bilinmiyor: ilk 5 dakika, seviye bulma, biriken tekrar, yanlış cevap akışı.
- Kaynak: https://www.fluentu.com/blog/reviews/mosalingua/ ; https://www.trustpilot.com/review/www.mosalingua.com ; https://langio.com/en/mosalingua-review

## Ortak çıkan 5 ders

**1. Yeni kelimeyle ilk karşılaşma sınav gibi olmamalı.**
- Kartla çalışan uygulamalarda (Anki, WordUp) kişi önce cevabı görüp kendini değerlendiriyor. Bu dersin dayanağı kısmen bizim koddaki bulgu.
- Bizde dersler önce öğretiyor, ama Günlük Tekrar "Yeni kelime" etiketiyle doğrudan şıklı soru soruyor (`app.js:9015`).
- Yanlışta `recordMistake` çağrılıyor (`app.js:9099-9102` civarı), yani kelime Zorlu listesine düşebilir.
- Oyunlar da yeni kelimeyi aynı seçiciden alıyor (`app.js:673-720` civarı).
- Kodu okudum, tarayıcıda çalıştırmadım. Satır numaraları yaklaşık, doğrulanacak.

**2. Biriken tekrar gözü korkutmamalı.**
- Sınır ve parçalama bizde var.
- Gösterilen sayı ise toplam (`app.js:1409`).

**3. İlerleme görünür olmalı.**
- Bizde aşama sayıları ve yalnızca *gelecek* 7 gün var (`app.js:1448-1456`, `week` fonksiyonu `app.js:659-671`).
- Geçmiş çalışma kaydı yok: `app.js`, `sw.js` ve `api/` içinde `study_days` aradım, bulunamadı.
- Planlanan İstatistik bölümü bunu kapatır. `github-fikirleri.md` madde 5 ile aynı iş, iki kez yapılmamalı.

**4. Güven en kolay ücret ve kayıpla kırılıyor.**
- Sonradan kilitlenen özellik, kaldırılan içerik ve kaybolan ilerleme en sert şikâyetler.
- Kayıp koruması bizde var. Para modeli ve oyun azaltma bu gözle yapılmalı.

**5. Sık araya giren satış ve seri baskısı yoruyor.**
- Bizde bildirim yok (`Notification`, `PushManager` araması boş) ve ders sonu satış yok; bu korunmalı.
- Hatırlatma eklenirse isteğe bağlı ve suçlamasız olmalı.

**Görev metniyle kod arasında fark:** Metin "seviye bulan karşılama"yı sırada gösteriyor, oysa kodda bir karşılama zaten var (`app.js:13115`). Son commit'lerde yeni yerleştirme taslağı olduğu için yenisi kastediliyor olabilir; bilinmiyor. Mevcut ekranda "yaklaşık 2 dakika" yazıyor (`app.js:13119`); ölçülüp ölçülmediği bilinmiyor.

## Bakamadıklarım
- Şu adresler açılmadı: `docs.ankiweb.net`, `help.quizlet.com`, `www.vocabulary.com`, `play.google.com`, `apps.apple.com`. Bu oturumun ağ ayarında izinli değiller; doğrudan okunacaksa oturum ayarlarından izin verilmeleri gerekir. Bunlardan sonra yeni site denemedim.
- Hiçbir uygulama kurulup denenmedi.
- Mağaza yorumları tek tek okunmadı. "En az iki kez geçen konu" ölçütü yalnızca arama özetlerine dayanıyor ve kesin sayılamaz.
- Eksik kalan sorular:
  - Üye olmadan ne yapılabildiği (hiçbirinde güvenilir bilgi yok).
  - MosaLingua ve Magoosh'un seviye bulma ve yanlış cevap zamanlaması.
  - Quizlet'in tekrar aralığı.
  - Bildirimlerin etkisi.
- İnceleme sitelerinin bir kısmı satış ortaklığı ya da rakip sitesi.
- Bilimsel çalışma taranmadı.
- Hiçbir dosya değiştirilmedi.

---

**Tur 2: Türkiye ve alışkanlık (25.12.2026)**

**Özet:** Türkiye'deki YDS uygulamaları için güvenilir yorum çok az; görülen yakınmalar yanlış anlam, cümle olmaması, değerinden pahalı bulunma ve güncellemeyle bir şeylerin kaybolması. Büyük uygulamalarda ise en çok seri kaybı, enerji sınırı ve beklenmedik ücret öne çıkıyor. Bu turda hiçbir sayfa açılamadı, aşağıdaki her şey **[arama]** (yalnızca arama özeti) sayılmalı.

Ağ notu: `play.google.com` ve `eksisozluk.com` açılmadı (oturumun izinli adreslerinde yok). Doğrudan okunacaksa ağ ayarlarından izin verilmeleri gerekir. İkinci engelden sonra başka sayfa açmayı denemedim. Yayın tarihi belirtilmeyenlerin tarihi bilinmiyor; hepsine 25.12.2026'da bakıldı.

## A. Play Store'daki YDS / YÖKDİL uygulamaları [arama]

**1. DilZeka**
- İyi: Kelimeler çıkmış sınav ve kitapçıklara göre sıklıkla sıralanmış (geliştiricinin beyanı). Okuma metinlerinde cümleye dokununca çeviri açılıyor. Reklamsız ve izleme aracı yok diyor.
- Kötü: Sayfada denemeler için hem "yakında" hem "var" anlamı çıkıyor. Kullanıcı yorumu bulunamadı.
- Ders: "Reklam yok, takip yok" açıkça söylenebilecek bir güven unsuru.
- https://play.google.com/store/apps/details?id=app.dilzeka

**2. Vokabül**
- İyi: Aralıklı tekrar. Kullanıcı kendi destesini kuruyor. Premium tek seferlik, abonelik değil (üçüncü taraf özeti).
- Kötü: Ücretsizde kelime sınırı ve reklam. Görünen tek yorum sesli okuma istiyor.
- Ders: Tek seferlik ödeme, para modeli seçilirken düşünülebilir.
- https://chrome-stats.com/d/com.vokabul

**3. YDS Kelime Öğren & Soru Çöz**
- İyi: Konuya göre soru bankası (YDS ve YÖKDİL).
- Kötü: Aralıklı tekrar sayfada geçmiyor. Uygulama içi satın alma var. İndirme az görünüyor (100+).
- Ders: Kullanıcı kelimeyi soruyla birlikte istiyor olabilir; bu bir çıkarım, yorumla doğrulanmadı.
- https://play.google.com/store/apps/details?id=com.ydspro.app

**4. YDS - YÖKDİL İngilizce Kelime (ydsdil)**
- İyi: 2500'den fazla kelime vaat ediyor. Diğer yanları bilinmiyor.
- Kötü: Reklam ve uygulama içi satın alma. Yorum bulunamadı.
- https://play.google.com/store/apps/details?id=com.ydsdil.vocabbuilder&hl=en_US

**5. Kelime Ezberi: YDS & YÖKDİL**
- İyi: 1000+ kelime, sesli okuma, örnek cümle.
- Kötü: Yorum bulunamadı; tekrar yöntemi bilinmiyor.
- https://play.google.com/store/apps/details?id=com.nevereverstudio.ydskelimeezberi&hl=en_US

**6. YDS YÖKDİL Kelime Ezberle (mgsoft) ve Lexicon**
- İyi: İlkinde sesli dinleme ve kelime sıralama güncellemeleri; Lexicon tekrar ve mini quiz anlatıyor.
- Kötü: İkisi için de yorum ya da puan bilinmiyor.
- https://play.google.com/store/apps/details?id=com.mgsoft.ingilizcekelimeler&hl=en_US
- https://play.google.com/store/apps/details?id=com.ozgun.yokdilyds&hl=tr

**Ek: Türk kullanıcı sesi (App Store; Play'de olup olmadıkları bilinmiyor)**
- "YDS KELİME" (2,8; 46 oy): bazı anlamların yanlış olduğu yazılmış (2018-2019, eski olabilir). https://apps.apple.com/tr/app/yds-keli-me/id1367974488?l=tr
- "Kelime+" (4,6; 1.627 oy): bir yorum, cümlesiz çeviri listesinin havada kaldığını söylüyor. https://apps.apple.com/tr/app/kelime-yds-y%C3%B6kdi-l-haz%C4%B1rl%C4%B1k/id1547166351?l=tr
- "Kelime Hocam" (4,0; 26 oy): parasına değmediği, listelerin küçük olduğu ve güncellemeyle ayrı listelerin kaybolduğu yazılmış. https://apps.apple.com/tr/app/kelime-hocam-yds-y%C3%B6kdi-l-ydt/id6670598880
- "Tunadil" (2,9; 28 oy): Ağustos 2025 yorumu yalnızca eş anlamlıların açıldığından yakınıyor. https://apps.apple.com/us/app/tunadil-yds-y%C3%B6kdi-l-yks-kelime/id1582519650

## B. Alışkanlık uygulamaları [arama]

**Duolingo**
- İyi: Ücretsiz öğrenmeye izin vermesi övülüyor. Dersler kısa. Oyunlaştırma ve başlangıca uygunluk övülüyor.
- Kötü: Seri sıfırlanması ve seri dondurmanın çalışmaması (Şikayetvar'da birkaç kayıt, biri Şubat 2026). Enerji sınırı, reklam ve satış ekranları (İngilizce kaynaklar, 2025).
- Kötü: Deneme sonrası habersiz ücret şikâyeti; dilbilgisi açıklaması zayıf bulunuyor.
- Ders: Seri bir kez değerli hale gelince kaybı güven sorunu oluyor. Türkçe kursa özgü yorum bulunamadı.
- https://www.sikayetvar.com/duolingo/duolingo-serimi-geri-istiyorum
- https://www.classcentral.com/report/duolingo-breaks-hearts-for-energy/
- https://www.hazirliksinifi.com/post/duolingo-1

**Busuu**
- İyi: Aralıklı kelime tekrarı; kelimeler zayıf / orta / güçlü diye ayrılıyor. Ana dili konuşanların hızlı düzeltmesi.
- Kötü: Türkiye'de operatör faturasından ya da izinsiz abonelik ücreti ve iptal edememe (Şikayetvar, çok sayıda kayıt; doğrulanmamış).
- Kötü: Tekrar ve dilbilgisi araçları ücretli; seviye testi için görüş ikiye bölünmüş.
- Ders: Sürpriz ücret, öğretim kalitesini tamamen gölgeliyor.
- https://www.sikayetvar.com/busuu/iptal
- https://www.studyfrenchspanish.com/busuu-review/ (inceleme sitesi, satış ortaklığı olabilir)

**Voscreen (Türkiye'de geliştirildi)**
- İyi: Kısa video ve soru; dinleme, okuma, izleme birlikte. Ücretsiz olarak tanıtılıyor.
- Kötü: Açılmama şikâyetleri (Aralık 2025) ve 2024'te güncelleme sonrası aynı videonun tekrar etmesi.
- Kötü: Ekran okuyucu desteği olmadığı yazılmış (yorum tarihi bilinmiyor).
- Ders: Tek soruluk kısa döngü seviliyor; bozuk güncelleme hemen fark ediliyor. Seviye, seri ve tekrar düzeni bilinmiyor.
- https://eksisozluk.com/voscreen--3508892?p=20 (açılamadı, arama özeti)
- https://apprecs.com/android/com.voscreen.voscreenapp/voscreen-learn-english-with

## Türkiye'deki rakiplerin ortak eksikleri (fark yaratabileceğimiz yer)
Bu liste mağaza tanıtımlarına ve az sayıda yoruma dayanıyor; "onlarda yok" kesin değil.
- **Kelime cümle içinde:** Cümlesiz liste yakınması var. Bizde güçlü (`SentenceBank`, `FillBlanksGame`, `MiniExamGame`); yeni iş gerekmiyor.
- **Anlam doğruluğu:** Yanlış anlam yakınması var (tek ve eski kaynak). Bizde kullanıcının hatalı anlamı bildireceği bir yol bulamadım (`app.js`, `index.html`, `api/` içinde arandı). Tur 3 adayı: kelime kartında küçük bir "Hata bildir". Veriyi değiştirmez; yeni dosya değil, mevcut uca `action` yeterli olmalı (doğrulanacak).
- **Reklamsız ve ücret sürprizsiz çalışma:** Birkaç rakipte reklam ya da sınır var; DilZeka reklamsız diyor, yani tek başına fark yaratmaz.
- **İlerlemenin korunması ve internetsiz çalışma:** Bizde var (`WordProgress`, `ListSync`, `OfflineCopy`); rakip tanıtımlarında nadiren geçiyor.
- **Sıklığa göre sıralama bizde yok** (DilZeka'da var). Güvenilir ve hakkı temiz bir veri olmadan önermiyorum.

## Bilimsel başlık 1: hatırlama sorusu ve aralıklı tekrar [arama]
- Karpicke ve Roediger 2008 (Science): yabancı kelimede öğrendikten sonra tekrar tekrar test etmek gecikmeli hatırlamayı belirgin artırdı, yalnız yeniden çalışmak artırmadı. https://pubmed.ncbi.nlm.nih.gov/18276894/
- Kim ve Webb 2022 (48 deney, ikinci dil): aralıklı çalışma toplu çalışmadan iyi; eşit ve giderek uzayan aralık arasında anlamlı fark yok. https://doi.org/10.1111/lang.12479
- Adesope ve ark. 2017: deneme testi, yeniden çalışmaktan yararlı. https://education.wsu.edu/documents/2018/01/rethinking-use-tests.pdf/
- Bizim için: mevcut hatırlama soruları ve aralıklar doğru yönde; aralık formülünü değiştirmek için gerekçe çıkmadı.

## Bilimsel başlık 2: seri ve bildirim [arama]
- Silverman ve Barasch 2023 (7 çalışma): kesilmemiş seri devamı artırıyor, kırılan seri hevesi düşürüyor; onarma imkânı zararı azaltıyor. https://udspace.udel.edu/items/42ce576b-8e1f-429a-8541-e29e48dbcfbb
- Bell ve ark. 2023 (alkol azaltma uygulaması, dil değil): bildirim sonraki bir saatte açılmayı artırdı, ama 30 günde bildirim düzeni kullanımı ya da bırakma süresini iyileştirmedi (doğrulanacak). https://mhealth.jmir.org/2023/1/e38342
- Bizim için: seri ve bildirim kalıcı alışkanlık garantisi değil; eklenmemesi kayıp sayılmaz.

## Ortak çıkan 5 ders
1. **Kelime cümlesiz kalmasın.** Bu bizde var; kelime listesi yenilenirken cümle kapsaması korunmalı.
2. **Güven içerikte başlar.** Yanlış anlam ve bozuk güncelleme hemen fark ediliyor; kullanıcıya kolay bir hata bildirme yolu düşünülmeli.
3. **Gün serisi eklemeyelim.** Planlanan İstatistik'te "bu hafta çalıştığın günler" gösterilebilir; kaçan gün sıfırlama ya da suçlama doğurmaz. Geçmiş çalışma kaydı Tur 1'de bizde bulunamamıştı.
4. **Para modeli yayından önce belirlensin.** Sürpriz yenileme, sonradan kilitlenen özellik ve kaybolan liste en sert şikâyetler.
5. **Bildirim şart değil.** Bizde yok (`Notification`, `PushManager` araması boş). Eklenecekse isteğe bağlı, seyrek ve suçlamasız olmalı.

## Bakamadıklarım
- Hiçbir mağaza sayfası, yorum listesi ya da makale açılmadı; uygulama da kurulup denenmedi. Makalelerin birincil metni okunmadı.
- `apps.apple.com` Tur 1'de açılmamıştı, bu turda yeniden denemedim.
- Play'deki YDS uygulamalarının çoğunda puan, yorum, fiyat, ilk 5 dakika, seviye bulma ve yanlış cevap akışı bilinmiyor.
- "Aynı şikâyet en az iki kez" ölçütü YDS uygulamalarında karşılanmadı.
- Duolingo, Busuu ve Voscreen için seviye bulma, ilk ders ve haftalık özet ayrıntıları toplanmadı ya da eksik.
- Şikayetvar kayıtları tek taraflıdır ve genel bir oran göstermez.

Hiçbir dosya değiştirilmedi.

---

## TUR 3 raporu

**Özet:** En önemli iş, ilk kez görülen kelimedeki yanlışın "Zorlu" sayılmaması. Bunu proje dışındaki bir kopyada uygulayıp testleri çalıştırdım; 7 testte kırılma, eski kurala dayanan senaryolarda çıktı. İkinci iş, çok biriken tekrarın büyük bir sayı olarak gösterilmemesi. Seviye tablosu ve "Hata bildir" daha zayıf adaylar; yarısı silinecek olsa bu ikisi gider.

## Karşılaştırma

| Konu | İyi örnek (Tur 1-2, çoğu yalnızca arama özeti) | Biz | Fark |
|---|---|---|---|
| Yeni kelimeyle ilk karşılaşma | Anki, WordUp: önce cevabı görür, kendini değerlendirir | Dersler önce öğretir; oyunlar ve Günlük Tekrar öğretmeden sorar, yanlışı Zorlu'ya yazar | Gerçek açık |
| Biriken tekrar | Anki: sınır ve parçalama | Parçalama var, gösterilen sayı toplam | Küçük açık |
| İlerlemeyi görme | WordUp: bilgi haritası | Aşama sayıları var, seviye kırılımı yok | Küçük açık |
| Yanlış anlam | Türk uygulamalarında yakınma (tek ve eski kaynak) | Bildirme yolu yok | Planda, karar bekliyor |
| Cümle, kayıp koruması, internetsiz | Rakiplerde zayıf | Var | İş gerekmiyor |

## Puanlar (öğrenme x3, geri gelme x2, kolaylık x2, fark x1)

| # | Öneri | Öğr. | Geri | Kolay | Fark | Toplam |
|---|---|---|---|---|---|---|
| 1 | İlk tanışma hata sayılmasın | 5 | 4 | 5 | 2 | 35 |
| 2 | Birikmiş tekrar korkutmasın | 2 | 5 | 4 | 2 | 26 |
| 3 | İstatistik'te seviye tablosu | 2 | 3 | 4 | 3 | 23 |
| 4 | Hata bildir | 2 | 2 | 4 | 3 | 21 |

---

### 1. İlk tanışmadaki yanlış Zorlu listesine yazılmasın (Hata)
- **Faydası:** Hiç görmediğiniz kelimeyi bilememek "zorlandınız" sayılmaz.
- **İlham:** Anki/WordUp. Ayrıca `play-store-yol-haritasi.md:15` aynı ilkeyi karşılama için zaten söylüyor ("yanlış SAYILMAZ").
- **Şu anki durum (kesin):** `WordStore.recordMistake` (`app.js:184`) her yanlışta `wrongCount++`, `syncWrongWord` ve `recordStatToBackend` yapıyor. `ReviewCenterGame.render` yeni kelimeyi "Yeni kelime" etiketiyle doğrudan soruyor.

**Tek ortak nokta `WordStore.recordMistake`.** `WordProgress.record` doğru yer değil: Zorlu listesine o yazmıyor.

**Adımlar**
1. `recordMistake(wordId, gameType, skill, { taught = false } = {})`. Başta `this.firstMiss = ''`.
2. `WordProgress.record` çağrılmadan önce:
   `const p = WordProgress.get(word); const first = !taught && !(p && p.seen) && !(word.wrongCount > 0);`
3. `record` aynen çalışsın. `first` ise `this.firstMiss = WordProgress.key(word); return;` (`wrongCount`, `syncWrongWord`, `recordStatToBackend` atlanır).
4. `Confused.add(asked, chosen)` en başa: `if (WordStore.firstMiss && WordStore.firstMiss === WordProgress.key(asked)) return;`. Şıklı oyunların hepsi `add`'i `recordMistake`'ten hemen sonra çağırıyor, oyunlara dokunmak gerekmez.
5. Öğrettikten sonra soran iki yer `{ taught: true }` göndersin: `StepByStepLessonsGame.answer` (`app.js:12762`) ve `TwinBridgeGame` yanlış dalı (`app.js:8047`, skill için `''`).
6. `ReviewCenterGame._showBack`: `WordStore.firstMiss === WordProgress.key(word)` ise "✗ Yanlış" yerine "İlk tanışma" ve kısa not ("Zorlu listenize eklenmedi; birazdan yine soracağım."). `correct` iken `firstMiss`'e bakmayın; eski değer kalmış olabilir. Diğer oyunların ekranı değişmesin.

Adım 1-5'in denenmiş hâli kopyada duruyor (6 yok): `diff /tmp/claude-0/s/843316303209/scratchpad/taban/app.js /tmp/claude-0/s/843316303209/scratchpad/kopya/app.js`

**Etkilenen oyunlar**

| Oyun (fonksiyon, satır) | Sonuç |
|---|---|
| Günlük Tekrar (`ReviewCenterGame._answer`, 9179) | etkilenir |
| Çoktan Seçmeli (`_handleAnswer`, 3380) | etkilenir |
| Boşluk Doldurma (`FillBlanksGame._answer`, 4763) | etkilenir |
| Mini Deneme (`MiniExamGame._commit`, 5140) | etkilenir (karar 1) |
| Kelime Kulesi (`MatchingGame._miss`, 4317) | etkilenir |
| Kelime Bombası (`registerMiss`, 6125) | etkilenir |
| Kelime Arenası (`_wrong`, 7386) | etkilenir |
| Zamana Karşı (`TimeAttackGame` cevap, 10044) | etkilenir |
| Gece Kuryesi (kapı çözümü, 11410) | etkilenir |
| Kelime Çarkı (`_fill`, "Göster", 8603) | etkilenir |
| Kelime Kartları (`answer`, "Zorlandım", 2561) | etkilenir (karar 2) |
| İkizler Köprüsü (8047) | `taught`, değişmez |
| Kolaydan Zora (12762) | `taught`, değişmez |
| İnatçı kelimeler, Zorlu kelimeler | yalnızca görülmüş kelime, değişmez |
| Seviyemi Bul, Karşılama | kayıt yazmıyor |

**Kayıtlara etkisi (koddan)**
- `word_progress`: eskisi gibi yazılır (`seen`, `wrong`+1, aşama 0, 10 dakika sonra zamanı gelir). İkinci karşılaşmadaki yanlış Zorlu'ya girer.
- `lapses` ve inatçı tanımı: değişmez (aşama 0'da `lapses` zaten artmıyor).
- `DailyGoal` ve `StudyDays`: aynı.
- Zorlu listesi ve sunucudaki `wrong_words`: ilk tanışmada yazılmaz. Sonucu: Bomba'da o kelime patron olmaz, Zorlu filtresinde görünmez.
- `Confused`: ilk tanışmadaki yanlış seçim sayılmaz (rastgele tahmindir).
- İlerleme hiç okunamamışsa (`progress: null`, cihaz kopyası da yoksa) görülmüş ama Zorlu olmayan kelime "ilk" sanılabilir. Veri silinmez, yalnızca bir Zorlu işareti eksik kalır.
- Mevcut Zorlu listeleri temizlenmez.

**Test sonuçları (çalıştırdım; kopya, yerel veritabanı)**
- Yamayla geçen: `genel`, `gunluk-tekrar`, `kelime-kartlari`, `kelime-kulesi`, `inatci`, `kelime-carki`, `ikizler-koprusu`, `gece-kuryesi`, `es-anlamli-modu`, `istatistik`, `kolaydan-zora` (üç dosya), `gunluk-hedef`, `internetsiz`, `hesaba-ozel`.
- `zamana-karsi`: paralel koşuda "arka planda süre durur" kontrolü bir kez kaldı, tek başına 21/21 geçti.
- **Yamayla kırılan, yamasız geçen 7 test:**
  - `ana-ekran.js:131` (`delay` Zorlu'ya girmiyor)
  - `hafiza-motoru.js:32` (`brief`)
  - `bosluk-doldurma.js:46` (`wrongCount===1`)
  - `coktan-secmeli.js:78` (`R.every(wrongCount>0)`)
  - `kayip-korumasi.js:42-43` (`fragile`)
  - `kelime-bombasi.js` patron bombası (Zorlu kelime bulamıyor)
  - `mini-deneme.js:86` (yanlış kelime istatistiği 3 bekliyor)
- Düzeltme önerisi (denemedim): eski kuralı sınayan senaryoda kelime önce görülmüş yapılsın, örneğin yanlıştan önce `WordStore.recordSuccess(id,'multiple-choice','practice')`. `practice` aşamayı değiştirmeden `seen` yazar. Beklentiler gevşetilmez.
- `kelime-arenasi`, `-mantik`, `-gorunum`: **yamasız kopyada da** aynı `page.click` zaman aşımıyla kalıyor. Arena üzerindeki etki doğrulanmadı.
- `karsilama.js` ve `kelime-kulesi.js`'i ana ajan kopyayı aldıktan sonra değiştirmiş görünüyor (`git status`); yeniden koşulmalı.

**Yeni testler**
- Yeni kelimede yanlış: `wrongCount` 0, `/api/words/wrong` isteği yok, `progress.seen>0`, `wrong===1`, `Confused` boş.
- Aynı kelime sonraki turda yanlış: Zorlu'ya girer, `Confused` yazılır.
- `wrongCount>0` ama ilerlemesi olmayan eski kayıt: artmaya devam eder.
- Derste yeni kelimede yanlış: eskisi gibi Zorlu'ya girer.
- Günlük Tekrar'da "İlk tanışma" yazısı; "Devam" ve aynı turda tekrar sürer.

- **Boyut ve risk:** küçük kod, test güncellemesi gerektirir; risk orta (ortak nokta).
- **Ne sadeleşir:** Zorlu listesi yalnızca gerçekten zorlanılan kelimeleri toplar.
- **Kararlar:**
  1. Mini Deneme: öneri, aynı kural. `taught` gönderilirse o test değişmeden geçer ama tutarsız olur.
  2. Kartlarda ilk kez "Zorlandım": öneri, aynı kural. Kullanıcı kendi söylediği için Zorlu'da kalsın da denebilir (o zaman `taught: true`).
  3. Tekrarda yeni kelimeye önce öğretme kartı (`StubbornReviewGame._renderTeach` var): öğrenmeye daha uygun ama dokunma artırır. Önce bu küçük düzeltme yapılsın.

### 2. Birikmiş tekrar büyük sayıyla karşılamasın (İyileştirme)
- **Faydası:** Ara verip dönen kişi yüzlerce kelimelik bir borç görmez.
- **İlham:** Anki (birikeni parçalara bölmek). Kullanıcılarımızdan bu yönde kanıt yok.
- **Şu anki durum (kesin):** `HomeScreen.renderToday` başlığı `due`'nun tamamını yazıyor. Aynı sayı `#review-due-count`, `#hs-review-sub`, `weekText` ve `ReviewCenterGame.renderIntro` ("Bu turdan sonra N tekrar daha bekliyor") içinde de var.

**Adımlar**
1. Yalnızca `due > WordProgress.BACKLOG_LIMIT` (50) iken devreye girsin. 50 ve altında bugünkü hâli kalsın; kişi sayının azaldığını görür.
2. Başlık "Tekrar zamanı geldi", alt yazı "Kısa turlarla ilerleyebilirsiniz; hepsini bugün bitirmeniz gerekmiyor."
3. `#hs-review-sub` ve `#review-due-count`: "50'den fazla bekliyor".
4. `renderIntro`: "Kalanlar sonraki turlarda gelecek."
5. `weekText`: `due > 50` ise sayı yazmasın.

- **Test:** `due` 50: eski metin. `due` 51: sayı yok, düğme Günlük Tekrar'ı açar. `ana-ekran.js:60` ve `:95` 18 kelime kullandığı için etkilenmemeli (doğrulanacak).
- **Boyut ve risk:** küçük, düşük. **Kalkan:** büyük sayı.
- **Karar:** İstatistik'teki "Önümüzdeki 7 günün tekrarları" Bugün çubuğunda toplamı yine gösterir; 3. öneriyle birlikte çözülebilir.

### 3. İstatistik'te seviye seviye tablo (Yeni özellik, isteğe bağlı)
- **Faydası:** Hangi seviyede ne kadar yol aldığınız tek bakışta görünür.
- **İlham:** WordUp.
- **Şu anki durum (kesin):** `HomeScreen.renderStats` (`app.js:1525`) yalnızca beş aşamanın toplamını ve gelecek 7 günü gösteriyor; `ydsLevel` her kelimede var.
- **Adımlar**
  1. `renderStats` içinde `uniqueWords(WordStore.getAllWords())` üzerinden seviye başına görülen ve `stageOf >= 2` sayısını hesaplayın.
  2. `index.html` `#hs-progress` içine beş düz satır: "Seviye 1: 40 tanıştınız, 12 biliyorsunuz". Yüzde, renk ve grafik yok.
  3. Yerine `#hs-week` (gelecek 7 gün) ve başlığı kaldırılsın; aynı görünüm Günlük Tekrar girişinde var (`_weekHtml`).
- **Korunacaklar:** Ders seviye atlaması `completed_words` ile hesaplanıyor, bu tablo aşamayla. "Tamamlandı" sözü kullanılmasın, iki farklı ölçü karışır.
- **Test:** yeni kullanıcıda bölüm gizli; iki seviyede cevap sonrası sayılar doğru; aynı kelimenin iki kaydı bir sayılır. `ana-ekran.js:145` `#hs-week`'i sınıyor, kaldırılırsa güncellenmeli.
- **Boyut ve risk:** küçük, düşük.
- **Karar:** "biliyorsunuz" iki ayrı günde doğru ister; ilk günlerde 0 görünür. İstatistik şu an yapıldığı için eklenip eklenmeyeceği sizin kararınız.

### 4. "Hata bildir" (Yeni özellik, planda karar bekliyor)
- **Faydası:** Yanlış bir anlam gören kişi tek dokunuşla haber verir.
- **Şu anki durum:** kodda yok. `kelime-yol-haritasi.md:15` "karar bekliyor" diyor, `:25` ise "Onaylananlar" başlığı altında sayıp "kullanıcının sözünü bekliyor" diye bitiriyor; çelişkili. Yeni fikir olarak sunmayın.
- **Uygunluk:** `api/words.js` POST'u yalnızca `progress` kabul ediyor, yeni action eklenebilir. Yeni dosya gerekmez.
- **Adımlar**
  1. `_db.js` `ensureTables`: `word_reports (user_id FK ON DELETE CASCADE, word_key VARCHAR(255), created_at, PRIMARY KEY (user_id, word_key))`.
  2. `api/words.js`: `action:'report'`, yalnız `{word}`. Serbest metin yok. Kelime ortak kütüphanede yoksa reddet; kullanıcı başına üst sınır (örneğin 50); tekrar gönderim yok sayılır.
  3. `api/admin.js`: `report_list` (kelime, sayı, ilk tarih; kullanıcı adı dönmez) ve `report_clear` (`logAction`). Ad `library_` ile başlamasın, o dal ayrı işleniyor.
  4. `#word-sheet`'e küçük "Hata bildir" bağlantısı, yalnızca `isLibrary` kelimede. Hatada "Şu an gönderilemedi".
  5. `AdminPanel.renderLibrary` üstüne "Bildirilen kelimeler (n)" listesi.
- **Test:** iki kez bildirim tek sayılır; yönetici olmayan listeyi alamaz; kullanıcı silinince satırı gider; bilinmeyen kelime reddedilir; çevrimdışıyken mesaj çıkar.
- **Boyut ve risk:** orta, düşük.
- **Karar:** Kart arka yüzüne de konsun mu? Öneri: önce yalnız kelime kartı. Temiz liste yayına girmeden yapılması yeterli.

## Yapmayalım
1. **Gün serisi:** kırılınca heves düşüyor (Tur 2 araştırması, yalnızca arama özeti); Duolingo'da yakınma konusu.
2. **Bildirim:** kalıcı etkisi için kanıt yok, rahatsız etme riski var.
3. **Sıralama tablosu, lig:** başkasının bilgisini gösterir.
4. **Aralık formülünü değiştirmek:** araştırmada gerekçe çıkmadı.
5. **Sıklığa göre sıralama:** hakkı temiz veri yok.
6. **Yeni yazma modu ya da oyunu:** oyun sayısı azaltılıyor.
7. **"Biliyorum" deneni kalıcı gizlemek ya da zor kelimeyi askıya almak:** kelime sessizce kaybolur; inatçı turu zaten var.
8. **Ders sonu kutlama ya da satış ekranı:** akışı böler.
9. **Mevcut Zorlu listelerini otomatik temizlemek:** hangisinin ilk tanışmadan geldiği bilinmiyor.

## Denetim ve bakamadıklarım
- Yeni internet araştırması yapmadım; dış dünya iddiaları Tur 1-2'ye dayanıyor ve çoğu yalnızca arama özeti.
- Proje dosyalarını değiştirmedim; deneme yalnızca geçici klasördeki kopyada yapıldı. Testler sırasında `cdn.tailwindcss.com` ve `unpkg.com` ağ ayarında engelliydi; testler bunları yerel dosyayla değiştiriyor.
- Arena testlerindeki zaman aşımının nedenini araştırmadım.
- 2-4. önerileri çalıştırmadım. Gerçek telefonda deneme yok.
- `AGENTS.md` ana ekranı dört bölüm yazıyor, kodda İstatistik ile beş (`HomeScreen.PAGES`); belge güncellenmeli.

Dosyalar: `/home/user/englishwords/app.js`, `/home/user/englishwords/api/words.js`, `/home/user/englishwords/api/admin.js`, `/home/user/englishwords/api/_db.js`, `/home/user/englishwords/index.html`; test çıktıları `/tmp/claude-0/s/843316303209/scratchpad/yamali.txt` ve `/tmp/claude-0/s/843316303209/scratchpad/taban.txt`.
