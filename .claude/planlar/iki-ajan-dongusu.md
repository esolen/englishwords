# İki ajanlı inceleme döngüsü (kullanıcı kararı, 29 Aralık 2026)

| Kim | İşi |
|---|---|
| **Öğrenci** (`ogrenci`) | Uygulamayı gerçek kullanıcı gibi günlerce kullanır, kodu okumaz. "Ne yaşadım?" |
| **Denetçi** (`denetci`) | Aynı konuyu ölçer, nedenini bulur, öğrencinin bulgularını doğrular ya da çürütür. "Gerçekten öyle mi, neden?" |
| **Ana ajan** | Turu yönlendirir, önemli iddiaları kendisi de doğrular, karar verir, kullanıcıya raporlar. |
| **Kullanıcı** | Kararı onaylar, sıradaki konuyu seçer. |

## Bir tur
1. Ana ajan tek konu ve 3-5 somut soru yazar.
2. Öğrenci ve denetçi aynı anda, birbirini görmeden çalışır.
3. Denetçi öğrencinin bulgularını denetler. Yalnızca birinin gördüğü bulgu "şüpheli" sayılır, ana ajan bakar.
4. Ana ajan her bulguya karar verir: **düzelt / kullanıcıya sor / reddet / sonraya**; nedenini yazar.
5. `karsi-cikan` kararlara itiraz arar; ana ajan son kararı verir.
6. Kesin hatalar düzeltilir ve test edilir. Görünüm, oyun düzeni ve öğrenme kuralları SORULUR.
7. Kullanıcıya kısa rapor + PDF'ler. **Ajanlar kullanıcı cevap verene kadar bekler**; yeni tur sormadan başlamaz.

## Konu sırası
1. Öğrenme (akılda kalma, tekrar zamanı, sınava yetişme) 2. Hatalar ve takılmalar 3. Yeni kullanıcının gözü. Sonra kullanıcı seçer.

## Sınırlar
- Kesin hata: uygulamanın kendi kuralına ya da açık amacına aykırı, yinelenebilen bozukluk. "Daha iyi olurdu" kesin hata değildir.
- Kelimelere ve anlamlara dokunulmaz; şüpheliler liste hâlinde sunulur. Canlıya yalnızca "Ana dala birleştir" ile geçilir.
- Yalnızca yerel sunucu. Raporlar depoya konmaz. Reddedilen fikir sonraki turun görevine yazılır, yeniden önerilmesin.
- "Ajan gitsin" ya da "durdur" denince ikisi de durur.

## Otomatik gece çalışması (29-30 Aralık 2026, yalnızca o gece)
Kullanıcı kararları ana ajana bıraktı ve soru sorulmamasını istedi. Kararlar ayrı dalda, her biri ayrı kayıtla uygulanır; canlıya geçilmez, kelimeler değişmez, sabah tek özet verilir.
