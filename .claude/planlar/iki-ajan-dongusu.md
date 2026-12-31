# Ajan düzeni (kullanıcı kararı, 30 Aralık 2026)

**Ajanlar arka planda sürekli döner** (kullanıcı isteği; "yalnızca iş çıkınca çağrılsın" düzeninin yerine geçti). Bir tur bitince sıradaki başlar; "ajan gitsin" ya da "durdur" denince durur. Her görev yine **tek ve net bir sorudur**. Karar ana ajanındır.

## Bir tur
1. `ogrenci` ve `denetci` aynı anda, birbirini görmeden, farklı birer soruyla çalışır. Konu sırası: **kullanıcının bildirdiği şey → yeni değişen yer → öğrenme ve sınav puanı soruları → uzun süredir bakılmayan yer**. Mağaza hazırlığı taramaları (bilgisayar, tablet, büyük yazı) yalnızca o ekran değişince.
   Görevde **"cevap şöyleyse şunu yaparım"** yazar; hiçbir cevabın kararı değiştirmeyeceği soru sorulmaz. Sorulacak yararlı soru yoksa o ajan dinlenir.
2. Ana ajan her iddiayı kendisi doğrular: **düzelt / sor / reddet / sonraya**.
3. Kesin hata düzeltilir, testi yazılır; önemliyse `karsi-cikan` bakar. Hafıza güncellenir, sıradaki tur başlar.

## Play Store'u düşünerek çalışma (kullanıcı isteği)
Uygulama **ileride** Play Store'a yüklenecek; başvuru şimdi yapılmaz, geliştirme sürer. Her görev ve her rapor bunu hesaba katar:
- Raporun sonunda tek satır: **"Play Store açısından: engel / risk / uygun / ilgisi yok"** ve nedeni. Zorlama bulgu yazılmaz; ilgisi yoksa öyle denir.
- `ogrenci`: mağazadan yeni indirmiş, uygulamayı hiç bilmeyen biri gibi bakar (ilk dakika, anlaşılmayan yazı, takılma, silip gitme nedeni; telefon ve tablet boyu, büyük yazı).
- `denetci`: çok kullanıcıda ne durur (veri okuma, istek, e-posta sınırı), yavaş telefon, internetsizlik, Android'in geri tuşu ve ekran kenarları, saklanan bilginin `gizlilik.html` ile uyuşması.
- `karsi-cikan`: değişiklik yeni izin, yeni saklanan bilgi, dış hizmet, lisansı belirsiz içerik, ödeme ya da çocuklara yönelik görünüm getiriyor mu?
- Yeni iş şimdiden mağazaya uygun yapılır; hazırlık listesi `play-store-denetimi.md`'dedir ve her ilgili işten sonra ana ajan günceller.
- Paket, geliştirici hesabı, sunucu taşıma, ödeme ve mağaza görselleri kullanıcı isteyene kadar BAŞLAMAZ.

## Bozmadan ilerleme (kullanıcı isteği, 31 Aralık)
Bir düzeltme çalışan başka bir yeri bozmamalı. v4.3.22'nin ekran okuyucu yazısı Şıklar'da pulları kaydırmıştı; bir daha olmasın diye:
1. **Kodlamadan önce etki yazılır:** değişen sınıf, kural ya da işlevi kullanan bütün ekranlar aranıp sayılır (ortak CSS kuralı, `MqScreen`, `ScopeTour`, türeyen sınıflar). Etkisi geniş ve yararı küçük olan yapılmaz.
2. **Yayından önce karşılaştırılır:** `tests/araclar/karsilastir.js` canlıdaki sürümle yeni sürümü aynı sorularla oynar (360x640, 390x844, 320x568). Açıklanamayan tek fark, yeni kayma ya da taşma varsa yayın YOK.
3. **Önce mevcut hatalar, sonra yenilik.** İkisi aynı sürümde karışmaz; sürümler küçük tutulur.
4. Ara sıra kalan test yeniden çalıştırılıp geçilmez, nedeni bulunur.

## Her 3 turda bir denetim ve ajanlarla konuşma (kullanıcı isteği)
- **35. tur konuşmasının kararları:** (1) Küçük düzeltmeler dalda birikir, karşılaştırmadan geçmiş tek paket olarak günde en çok bir kez önerilir; kayıt kaybı ya da çalışmayı engelleyen hata beklemez. (2) Öğrenciye "kaç kez, nerede" değil "anladı mı, ne yapacağını bildi mi" sorulur; sayım `denetci`nin işidir. Görev bir oyun ve ertesi gün kadardır. (3) Seyrek köşe durumları azalır, sınav başarısını ve öğrenmeyi yanıltan şeyler öne geçer. (4) Ajan durmaz (kullanıcı kararı); sorusu tükenen ajan dinlenmez, sırası başka ajana ya da konuya geçer.
- Sıradaki sorular: 36 denetci: bir gün eski kalmış cihaz öne gelince dokunmadan ne yazıyor; 36 ogrenci: yarısını yanlış yapan, ilk Quiz ve Deneme sonucunda ne yapacağını anlıyor mu; 37 ogrenci: ilk Paragraf'ta metni ve soruyu anlıyor mu; 37 sinav-uzmani: eski raporlardan sonra 60+ için en büyük eksik; 38 denetci: aynı anda gelen istekler Zorlu listesinde kelime kaybettiriyor mu; 38 ogrenci: 3-4 gün ara verip dönen.
Ana ajan son üç turun işine bakar: kaç bulgu doğru, kaçı yanlış, kaçı zaten biliniyordu, uygulamada ne değişti? Sonra ajanlara sorar: "Görevinde ne eksik, ne fazla, hangi soruyu sormalıydık?" Ajan yönlendirir, **karar ana ajanındır**; görev dosyaları ona göre düzeltilir.
- Kesin ya da işe yarar sonuç vermeyen iş **çıkarılır**; aynı konu yeni bir neden olmadan yeniden verilmez.
- Yerine uygulamaya en çok yarayacak iş, ona en uygun ajana verilir ve yaptırılır. Ajan boş kalmasın diye iş uydurulmaz: konusu kalmayan ajanın sırası o tur başka ajana ya da konuya geçer, döngü durmaz.
- Görünümü ve kuralları değiştirmeyen iyileştirme dalda yapılır; değiştiren, taslak ya da ölçümüyle onaya sunulur.
- Onay bekleyenler her denetimde elden geçer: yararı küçük olan elenir, kalanlar toplu sorulur. Yeni öneri ancak öğrenmeye ya da sınav puanına dokunuyorsa listeye girer.
- Tur defteri (`ajan-hafizasi.md`) doldurulur: tur, ajan, soru, düzelen, sorulan, elenen.
- Kullanıcıya bu denetimde tek kısa rapor gider: ne düzeldi, hangi iş çıkarıldı, sırada ne var, neyin onayı bekleniyor. Ara turlarda rapor yağdırılmaz.

## Kim, ne zaman?
| Olay | Çağrılan |
|---|---|
| Yeni ya da değişen ekran | `ogrenci` |
| Kayıt, plan, tekrar, giriş ya da sunucu kuralı değişti; "neden böyle?" sorusu | `denetci` |
| Büyük karar verilmeden önce; önemli her düzeltmeden sonra, **canlıya geçmeden** | `karsi-cikan` |
| Kaynak isteyen tek soru | `arastirmaci` |
| Yeni metin ya da kelime paketi | `dogruluk-denetcisi` |
| Paragraf, Deneme ya da Quiz'in yapısı değişti; hedef puan | `sinav-uzmani` (metin paketini `denetle.py` ölçer, ajan gerekmez) |
| Büyük sürümden önce, kullanıcı isteyince | `ogrenci` + `denetci` ile genel tarama |

Döngüdekiler `ogrenci` ve `denetci`dir; ötekiler tablodaki olay çıkınca katılır.

## Kurallar
1. **Tek soru.** Görev bir soru cümlesiyle başlar, neyin cevap sayılacağı yazılır. "Uygulamayı incele" görev değildir.
2. **Kanıt.** Her bulguda: nasıl yinelenir, görüntü ya da ölçüm, kimi etkiler, kesin hata mı karar mı. Kanıtsız olan "şüpheli" diye tek satır yazılır.
3. **Ayrı göz.** Düzeltmeyi yapan, onu denetleyen olamaz. Kayıt, plan, soru seçimi, giriş ya da birden çok ekranı etkileyen düzeltme testlerden sonra `karsi-cikan`a gider: "Bu değişiklik neyi bozdu?" Düzeltmenin düzeltmesi de gider.
4. **Ortak hafıza.** `ajan-hafizasi.md` işe başlamadan okunur; oradaki konu yeni kanıt olmadan yeniden yazılmaz. Dosyayı yalnızca ana ajan günceller, **her karardan hemen sonra; yayın beklenmez** (`.claude/` siteye gitmez). Kullanıcının bulduğu hata "Kullanıcı buldu" bölümüne yazılır: hangi tur kaçırdı, neden. `ogrenci` okumaz (kullanıcının bilemeyeceğini bilirdi); onun bulgularını ana ajan hafızayla karşılaştırır.
5. **Kısa rapor.** En çok 2 sayfa ve en önemli 5 bulgu; kalanlar tek satır. `dogruluk-denetcisi`nin hata tablosu bu sınırın dışındadır (tam olmalı), özeti 1 sayfadır. Kullanıcıya tek sayfalık karar + ek olarak ajan raporu gider.
6. **Ajan insan değildir.** Kalıcılık, sıkılma, ertesi gün geri dönme ajanla ölçülmez; böyle bir sayı yazılmaz. Bunlar kullanıcıya sorulur ya da gerçek kişilerle denenir.
7. **Aynı işi yineleme.** Bir konu iki tur üst üste yeni ve doğru bulgu vermezse bırakılır, başka konuya geçilir.

## Akış
Konu → tek soru → ajan(lar) aynı anda → ana ajan iddiaları kendisi doğrular ve karar verir (**düzelt / sor / reddet / sonraya**) → kesin hata düzeltilir, test edilir, `karsi-cikan` bakar → hafıza güncellenir → kullanıcıya kısa karar.
Aynı konuda iki ajan çalışırsa birbirini görmeden başlar; yalnızca birinin gördüğü bulgu "şüpheli" sayılır, `denetci` ya da ana ajan doğrular.

## Sınırlar
- Kesin hata: uygulamanın kendi kuralına ya da açık amacına aykırı, yinelenebilen bozukluk. "Daha iyi olurdu" kesin hata değildir. Görünüm, oyun düzeni ve öğrenme kuralları SORULUR.
- Kelimelere ve anlamlara dokunulmaz; şüpheliler liste hâlinde sunulur. Canlıya yalnızca kullanıcının sözüyle geçilir.
- Yalnızca yerel sunucu. Raporlar depoya konmaz. "Ajan gitsin" ya da "durdur" denince hepsi durur.
