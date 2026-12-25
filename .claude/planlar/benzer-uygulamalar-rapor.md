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
