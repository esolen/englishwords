# Ajan düzeni (kullanıcı kararı, 30 Aralık 2026)

**Ajanlar arka planda sürekli döner** (kullanıcı isteği; "yalnızca iş çıkınca çağrılsın" düzeninin yerine geçti). Bir tur bitince sıradaki başlar; "ajan gitsin" ya da "durdur" denince durur. Her görev yine **tek ve net bir sorudur**. Karar ana ajanındır.

## Bir tur
1. `ogrenci` ve `denetci` aynı anda, birbirini görmeden, farklı birer soruyla çalışır. Konu sırası: yeni değişen yer → uzun süredir bakılmayan yer → kullanıcının en çok kullandığı akış.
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

## Her 2 turda bir denetim (kullanıcı isteği)
Ana ajan ajanların son iki turdaki işine bakar: kaç bulgu doğru, kaçı yanlış, kaçı zaten biliniyordu, uygulamada ne değişti?
- Kesin ya da işe yarar sonuç vermeyen iş **çıkarılır**; aynı konu yeni bir neden olmadan yeniden verilmez.
- Yerine uygulamaya en çok yarayacak iş, ona en uygun ajana verilir ve yaptırılır. Ajan boş kalmasın diye iş uydurulmaz: konu kalmadıysa o ajan o tur dinlenir.
- Görünümü ve kuralları değiştirmeyen iyileştirme dalda yapılır; değiştiren, taslak ya da ölçümüyle onaya sunulur.
- Kullanıcıya bu denetimde tek kısa rapor gider: ne düzeldi, hangi iş çıkarıldı, sırada ne var, neyin onayı bekleniyor. Ara turlarda rapor yağdırılmaz.

## Kim, ne zaman?
| Olay | Çağrılan |
|---|---|
| Yeni ya da değişen ekran | `ogrenci` |
| Kayıt, plan, tekrar, giriş ya da sunucu kuralı değişti; "neden böyle?" sorusu | `denetci` |
| Büyük karar verilmeden önce; önemli her düzeltmeden sonra, **canlıya geçmeden** | `karsi-cikan` |
| Kaynak isteyen tek soru | `arastirmaci` |
| Yeni metin ya da kelime paketi | `dogruluk-denetcisi` |
| Sınavın yapısı ya da hedef puan | `sinav-uzmani` |
| Büyük sürümden önce, kullanıcı isteyince | `ogrenci` + `denetci` ile genel tarama |

Döngüdekiler `ogrenci` ve `denetci`dir; ötekiler tablodaki olay çıkınca katılır.

## Kurallar
1. **Tek soru.** Görev bir soru cümlesiyle başlar, neyin cevap sayılacağı yazılır. "Uygulamayı incele" görev değildir.
2. **Kanıt.** Her bulguda: nasıl yinelenir, görüntü ya da ölçüm, kimi etkiler, kesin hata mı karar mı. Kanıtsız olan "şüpheli" diye tek satır yazılır.
3. **Ayrı göz.** Düzeltmeyi yapan, onu denetleyen olamaz. Kayıt, plan, soru seçimi, giriş ya da birden çok ekranı etkileyen düzeltme testlerden sonra `karsi-cikan`a gider: "Bu değişiklik neyi bozdu?" Düzeltmenin düzeltmesi de gider.
4. **Ortak hafıza.** `ajan-hafizasi.md` işe başlamadan okunur; oradaki konu yeni kanıt olmadan yeniden yazılmaz. Dosyayı yalnızca ana ajan günceller, her karardan sonra. `ogrenci` okumaz (kullanıcının bilemeyeceğini bilirdi); onun bulgularını ana ajan hafızayla karşılaştırır.
5. **Kısa rapor.** En çok 2 sayfa ve en önemli 5 bulgu; kalanlar tek satır. `dogruluk-denetcisi`nin hata tablosu bu sınırın dışındadır (tam olmalı), özeti 1 sayfadır. Kullanıcıya tek sayfalık karar + ek olarak ajan raporu gider.
6. **Aynı işi yineleme.** Bir konu iki tur üst üste yeni ve doğru bulgu vermezse bırakılır, başka konuya geçilir.

## Akış
Konu → tek soru → ajan(lar) aynı anda → ana ajan iddiaları kendisi doğrular ve karar verir (**düzelt / sor / reddet / sonraya**) → kesin hata düzeltilir, test edilir, `karsi-cikan` bakar → hafıza güncellenir → kullanıcıya kısa karar.
Aynı konuda iki ajan çalışırsa birbirini görmeden başlar; yalnızca birinin gördüğü bulgu "şüpheli" sayılır, `denetci` ya da ana ajan doğrular.

## Sınırlar
- Kesin hata: uygulamanın kendi kuralına ya da açık amacına aykırı, yinelenebilen bozukluk. "Daha iyi olurdu" kesin hata değildir. Görünüm, oyun düzeni ve öğrenme kuralları SORULUR.
- Kelimelere ve anlamlara dokunulmaz; şüpheliler liste hâlinde sunulur. Canlıya yalnızca kullanıcının sözüyle geçilir.
- Yalnızca yerel sunucu. Raporlar depoya konmaz. "Ajan gitsin" ya da "durdur" denince hepsi durur.
