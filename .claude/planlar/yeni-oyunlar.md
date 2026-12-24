# Yeni öğretici oyunlar: tasarım (durum aşağıda)

Ajan 11 aday araştırdı; ana ajan denetledi. Bilimsel kaynakların çoğu yalnızca arama özetinden, ÖSYM kılavuzu açılamadı: sayı verirken "ikincil kaynak" denir.
Denetimde düzeltilen: "ters boşluk" (bir kelimenin yanlış şık olduğu cümleler) GÜVENLİ DEĞİL. 50 örnek okundu, birkaçında kelime cümleye uyuyor
(bright/dim light, recently/originally a church). Bu yüzden "Cümle Avcısı" elendi, Cümle Dedektifi Türkçe çeviriyle birlikte tasarlandı.

## 1. İkizler Köprüsü (yeni veri yok; ilk öneri)
- Yazımı benzeyen iki kelime (affect/effect). Önce iki kelime yan yana, farklı harfleri işaretli öğretme kartı (kayıt yok); sonra Türkçe anlam gelir, doğru köprü seçilir.
- Çift seçimi: `Confused` çiftleri → havuzdaki yazım benzerliği (eski bankada 3.221 çift). Ortak Türkçe anlamı olan (`meaningsOverlap`) ve aynı kökten türeyen çift alınmaz.
- Yalnızca daha önce görülmüş kelimeler (yeni benzerleri birlikte öğretmek karıştırmayı artırabilir); yetmezse öğretme kartı uzun tutulur.
- 10 çift; her kelime bir kez sorulur, ikisi de bilinirse köprü geçilir. Beceri `recognition` (2 şık: şans yüksek, tek doğru aşama atlatmaz).

## 2. Cümle Dedektifi (yeni veri yok)
- Türkçeleriyle 3 İngilizce cümle; birinin kelimesi kendi elle yazılmış çeldiricisiyle değiştirilmiş. Sahte kelimeye dokun, sonra 4 şıktan doğrusunu koy.
- Çeviri göründüğü için çeldirici cümleye uysa bile cevap tektir. Beceri `recall` (çeviri görünür, `context` GÖNDERİLMEZ). Yalnızca sahte cümlenin kelimesi kaydedilir.
- Sahte cümle hemen onarılır ve doğrusu "Devam" denene kadar kalır.

## 3. Edat Kilidi (küçük ek veri)
- Edatlı kalıplar (eski bankada edatı cümlede görünen 781 kayıt). Üç halkalı sandık; her doğru edat bir halkayı açar. Beceri `recall`.
- Yanlış edatlar elle yazılıp denetlenmeli (agree with/on/to: iki doğru riski). Yeni kelime listesi bitince yapılması daha doğru, yoksa iş iki kez yapılır.

## Sonraya: Metin Kasası (paragrafta 5 boşluk; YDS cloze karşılığı). Metinlerin tamamı yeni yazılacak; liste bitince.
## Elenen: eşdizim köprüsü, eş anlam ağı, kök-ek atölyesi, yakın cümle, kulak avı (iki doğru riski, zayıf kanıt ya da YDS'ye az katkı).

## Kullanıcıya sorulacak ayrı konu
- Her kelimenin tek cümlesi var; "Usta" aşamasına cümle ezberlenerek ulaşılabilir. Yeni listede kelime başına 2. cümle bunu çözer ama yazım işini büyütür.

# Durum ve ikinci grup
- **İkizler Köprüsü YAPILDI** (dalda, ana dala alınmadı).
- Kullanıcı şunları istedi: Kelime Çarkı (Words of Wonders fikri), Zirve Yarışı (Milyoner fikri), Snake, Adam Asmaca, Düşen Kelimeler. Son ikisini daha önce kendisi
  kaldırtmıştı; yeni biçimde geri gelmelerini kendisi istedi. İlk taslaklar gösterildi, kod için oyun oyun onay beklenir. Sırayla, tek tek.
- Ad, görsel, müzik, bölüm alınmaz; yalnızca oyun fikri. Bütün görseller kodla çizilir.

1. **Kelime Çarkı** (`recall`): 6-7 harfli çark, küçük bulmaca, her kelimenin ipucu Türkçe anlamı. Ölçüm (eski banka): 7 harfli 888 kelimenin 790'ından en az 4 havuz
   kelimesi kurulabiliyor. Yalnız görülmüş kelimelerle yetmiyor (300 görülmüş → 4 çark); kullanıcının seviyesine kadar olan kelimelerle tamamlanmalı, yeni kelime hedefi
   korunmalı. Yalnızca boşluksuz tek kelimeler. Çarkta kurulan başka havuz kelimesi yanlış sayılmaz, bonustur.
2. **Zirve Yarışı** (EN→TR `recognition`, TR→EN `recall`): 12 basamak, `levelOf` ile zorlaşır, 4 ve 8 kamp (düşünce oraya inilir). Üç yardım: 50:50, cümlede gör, soruyu
   değiştir. Yardımla bilinen `practice`. Para dili yok. `pickDistractorWords` ile şıklar; yanlışta tüm anlamlar + Devam.
3. **Balonu Kurtar** (Adam Asmaca yerine; `recall`): Türkçe anlam verilir, harfler tahmin edilir, her yanlış harf balonun bir ipini koparır. Darağacı yok. Anlamsız harf
   tahmini öğretmez; bu yüzden anlam hep görünür, yalnız görülmüş kelimeler sorulur, sonunda kelime + anlam + cümle gösterilir.
4. **Harf Yılanı** (`recall`): Türkçe anlam verilir, İngilizce kelimenin harfleri sırayla yenir. Yavaş, duvarlar geçirgen; yanlış harf turu bitirmez. El becerisi hatası
   (kendine çarpma) kelimeyi yanlış SAYMAZ.
5. **Düşen Kelimeler** (`recognition`): birkaç kelime birden iner, üç anlam sepeti. Zamana Karşı / Bomba ile en çok örtüşen budur; en sona.

Yer: beş oyun mevcut kartların içine sığmaz. Öneri: her biri kendi kartı; 9 kart kuralı ve `DEFAULT_CARD_ORDER` o zaman kullanıcı onayıyla değişir.

# Son durum
- Kelime Çarkı YAPILDI. Kullanıcı "sisteme yükle, diğerlerini beklet, Kelime Kartları'na geçelim" dedi: Arena + İkizler + Çark ana dala alındı; sırada Kelime Kartları (önce taslak).
  Zirve Yarışı, Balon, Yılan, Düşen beklemede: kullanıcı söyleyene kadar (Zirve Yarışı, Balon, Yılan, Düşen) BAŞLANMAZ.
