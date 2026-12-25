---
name: sound-ear
description: Turns an audio file, a video's soundtrack or this app's own sound effects into a spectrogram, waveform and loudness/silence/onset facts that Claude can read. Use to check or compare sounds - "sesleri dinle", "kulak", "ses nasıl", "ses efektlerini kontrol et", mix or timing problems. Local only, free.
license: MIT
---

# sound-ear

Claude sesi duyamaz; bu beceri sesi görüntüye ve ölçüme çevirir. **Beğeni kararını kullanıcı verir:** "güzel duyuluyor" demeyin, ölçüleni yazın.

## Bu projede
- AGENTS.md'nin "Ses efektleri" kuralları üstündür (ahşap tını, `sawtooth`/`square` yok, nota 330 Hz altına inmez). Sonuç sade Türkçeyle yazılır; kullanıcı onaylamadan ses değiştirilmez.
- Ses hiçbir yere gönderilmez. Asıl projedeki `map` (Google Vertex, ücretli olabilir), CLAP, `transcribe`, `cymatics`, `loop` ve `setup.sh` ALINMADI; eklemeyin.
- Çıktılar repoya değil, geçici klasöre yazılır.

## Kullanım
```bash
node .claude/skills/sound-ear/bin/uygulama-sesleri.js <klasör>
bash .claude/skills/sound-ear/bin/hear.sh see <ses ya da video> <çıktı klasörü>
```
İlki uygulamanın efektlerini WAV yapar (her ses ayrı + `hepsi.wav`). İkincisi `report.md`, `spectrogram.png`, `waveform.png` üretir; ikisini de Read ile açın.
Gerekenler: ffmpeg, onset için numpy, ilk betik için Playwright.

## Okuma
- Yatay çizgi = ton, geniş leke = gürültü/hışırtı, alttaki kalın bölge = bas, çapraz = kayan ses.
- Ses düzeyi (LUFS) 0,4 sn'den kısa tek efektte güvenilmez; kısa efektleri "Peak" ile karşılaştırın.
- Onset yalnızca yaklaşık başlama anıdır: 120 ms'den yakın iki nota tek sayılır.

Kaynak: github.com/thetoyosibello/claude-sound-ear (MIT, `LICENSE`), bf644c3. `hear.sh` kısaltıldı, `onsets.py` aynen, `uygulama-sesleri.js` bu projede yazıldı.
