# 2D kararı ve ücretsiz kaynak araştırması (kullanıcı ilk üçünü onayladı)

**Kullanıcı kararı:** "3D hiç güzel olmuyor, 2D üzerinden devam edelim." Yeni tasarımlar düz 2D. `repo-kararlari.md` içindeki 3D araçları (5, 6, 7, 9, 10) artık geçersiz.
Mevcut 3D sahneler (8 adet) kendiliğinden silinmez; her oyun kendi sırası gelince kullanıcı onayıyla 2D'ye geçer.

| Kaynak | Lisans (dosyadan/npm'den okundu) | Öneri |
|---|---|---|
| addyosmani/web-quality-skills | MIT | Evet: erişilebilirlik ve hız denetimi. SEO bölümü gereksiz |
| lottiefiles/motion-design-skill | MIT | Evet: 2D hareket süreleri. Creator MCP önerisi kullanılmaz |
| tailwindcss (@tailwindcss/cli) | MIT | Evet: `cdn.tailwindcss.com` yerine hazır CSS dosyası; lucide da `@latest` yerine sabit sürüm |
| GoogleChromeLabs/bubblewrap | Apache-2.0 | Android aşamasında |
| GarethManning/education-agent-skills | CC BY-SA 4.0 | Yalnızca fikir; metni kopyalanmaz |
| open-spaced-repetition/ts-fsrs | MIT | Şimdi değil: hafıza motorunu değiştirmek bütün ilerlemeyi etkiler |
| canvas-confetti (ISC), @formkit/auto-animate (MIT) | | Gerek yok, CSS yetiyor |
| PlayableIntelligence/game-creator | Lisans dosyası YOK (README MIT, package.json ISC) | Hayır |
| Leonxlnx/taste-skill | MIT | Hayır: tanıtım sitesi için, 228 MB, her turda kendi betiğini çalıştırıyor |
| nextlevelbuilder/ui-ux-pro-max-skill, pbakaus/impeccable | Doğrulanamadı (depo açılamadı) | Karar verilmedi |

**Durum:** 1) iki beceri kuruldu (`.claude/skills/`: accessibility, performance, core-web-vitals, motion-design; lisansları yanında) · 2) Çoktan Seçmeli 2D taslağı onay bekliyor · 3) Tailwind + lucide sabitleme: sırada, YAPILMADI.
