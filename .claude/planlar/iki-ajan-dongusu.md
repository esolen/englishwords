# Ajan düzeni (kullanıcı kararı, 30 Aralık 2026)

Sürekli dönen turların yerine geçti. **Ajan, yalnızca işi olduğunda, tek ve net bir soruyla çağrılır.** Karar ana ajanındır, onay kullanıcınındır.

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

Olay yoksa ajan çağrılmaz. Yazı ve renk gibi küçük işte de çağrılmaz.

## Kurallar
1. **Tek soru.** Görev bir soru cümlesiyle başlar, neyin cevap sayılacağı yazılır. "Uygulamayı incele" görev değildir.
2. **Kanıt.** Her bulguda: nasıl yinelenir, görüntü ya da ölçüm, kimi etkiler, kesin hata mı karar mı. Kanıtsız olan "şüpheli" diye tek satır yazılır.
3. **Ayrı göz.** Düzeltmeyi yapan, onu denetleyen olamaz. Kayıt, plan, soru seçimi, giriş ya da birden çok ekranı etkileyen düzeltme testlerden sonra `karsi-cikan`a gider: "Bu değişiklik neyi bozdu?" Düzeltmenin düzeltmesi de gider.
4. **Ortak hafıza.** `ajan-hafizasi.md` işe başlamadan okunur; oradaki konu yeni kanıt olmadan yeniden yazılmaz. Dosyayı yalnızca ana ajan günceller, her karardan sonra. `ogrenci` okumaz (kullanıcının bilemeyeceğini bilirdi); onun bulgularını ana ajan hafızayla karşılaştırır.
5. **Kısa rapor.** En çok 2 sayfa ve en önemli 5 bulgu; kalanlar tek satır. `dogruluk-denetcisi`nin hata tablosu bu sınırın dışındadır (tam olmalı), özeti 1 sayfadır. Kullanıcıya tek sayfalık karar + ek olarak ajan raporu gider.
6. **Boş tur döngüyü bitirir.** Genel taramada bir tur kesin ve önemli yeni hata çıkarmazsa yenisi başlamaz. Her durumda tur sonunda kullanıcıya sorulur.

## Akış
Olay → tek soru → ajan(lar) aynı anda → ana ajan iddiaları kendisi doğrular ve karar verir (**düzelt / sor / reddet / sonraya**) → kesin hata düzeltilir, test edilir, `karsi-cikan` bakar → hafıza güncellenir → kullanıcıya kısa karar.
Aynı konuda iki ajan çalışırsa birbirini görmeden başlar; yalnızca birinin gördüğü bulgu "şüpheli" sayılır, `denetci` ya da ana ajan doğrular.

## Sınırlar
- Kesin hata: uygulamanın kendi kuralına ya da açık amacına aykırı, yinelenebilen bozukluk. "Daha iyi olurdu" kesin hata değildir. Görünüm, oyun düzeni ve öğrenme kuralları SORULUR.
- Kelimelere ve anlamlara dokunulmaz; şüpheliler liste hâlinde sunulur. Canlıya yalnızca kullanıcının sözüyle geçilir.
- Yalnızca yerel sunucu. Raporlar depoya konmaz. "Ajan gitsin" ya da "durdur" denince hepsi durur.
