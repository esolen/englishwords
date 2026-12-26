# Skill kararları (25 Aralık 2026, kullanıcı onayladı)

59 arşiv ve skillsclau.de incelendi. Şart: ücretsiz ve ticari kullanıma uygun.

## Kurulu
| Skill | Görevi | Kaynak |
|---|---|---|
| ui-ux-audit | Ekranı açıp ölçer. Yalnızca inceleme; tasarım `frontend-design`'da | EnchStyle/ui-ux-audit-skill, MIT |
| adversarial-ux-test | Sabırsız kullanıcı gibi gezer, gerçek sorunu ayıklar | NousResearch/hermes-agent, MIT |
| game-changing-features | Geniş fikir üretir, puanlar | davila7/claude-code-templates, MIT |
| improve-retention | Kullanıcı neden bırakıyor; seri ve rozet önerileri burada geçersiz | wondelai/skills, MIT |
| sound-ear | Sesi görüntü ve ölçüme çevirir; yalnızca yerel `see`, uygulamanın efektleri için ek betik | thetoyosibello/claude-sound-ear, MIT |
| accessibility, core-web-vitals, performance, frontend-design, motion-design | Önceden kurulu, kaldı | |

Her `SKILL.md` başındaki "Bu projede" bölümü bizimdir; skill güncellenirse korunmalı.

## Sonra (şimdi KURULMADI)
- `kvkk-denetim` (zeusgromx/kvkk-audit, MIT): Play Store'dan önce.
- `launchworthy` (Wunderlandmedia, MIT): yayından hemen önce; `TYPESAFE_API_KEY` tanımlanmaz (kodu üçüncü tarafa gönderebilir).
- `playstore-review` (devsemih/appstore-review-skill, MIT): Android paketi oluşunca.
- `turkish-humanizer` (DevVettel, MIT): mağaza yazıları hazırlanırken.

## Alınmadı
Lisansı ticari kullanıma kapalı: deanpeters/Product-Manager-Skills, fanchengchen1/super-director. Lisansı yok: Kuldeeep18/fullstack-audit-skill. 3D: threejs-skills, threejs-game-skills. Ücretli servis ister: spritecast.

## Sesler (SON KARAR: efektlerin tamamı kaldırıldı, yalnızca kelime okunuşu kaldı; aşağısı eski karar)
Kullanıcı efektleri "Atari gibi" buluyor. Neden: `AudioService.playSfx` her sesi tek düz tonla üretiyor (yanlış cevap `sawtooth`). İki takım hazırlandı ve dinlemesi için gönderildi: A · Ahşap, B · Cam;
ikisi de kodla üretilir, dosya ve lisans gerekmez. Kullanıcı sonra "düzeltilsin, uygulamaya yakın olsun" dedi; ahşap uygulandı. "Kulak" skill'i (sound-ear) kullanıcı isteğiyle kuruldu.

## Ekranlara bakınca görülenler (düzeltilmedi, kullanıcıya soruldu)
- Kelime Kartları siyah ve soluk kırmızı; uygulamanın geri kalanı deniz mavisi ve sarı.
- Bildirimler üst üste binip listeyi örtebiliyor, aynısı iki kez çıkabiliyor (hızlı testte görüldü, elle doğrulanacak).
