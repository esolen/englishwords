# Oyunların 3D yenilenmesi

Kural: oyunlar tek tek. Önce taslak görüntü, kullanıcı beğenirse yapım, test, AGENTS.md, sonra sıradaki için izin. Soru kuralları ve kelimeler değişmez.
Kaynak beceriler (fikir için, ikisi de MIT, lisans dosyaları okundu): CloudAI-X/threejs-skills, majidmanzarpour/threejs-game-skills.
Ücretli görsel/ses/model üretimi KULLANILMAZ; bütün biçimler kodla çizilir.

## 1. Kelime Arenası: TASLAK HAZIR, kullanıcı onayı bekleniyor
- `taslak/arena-sahne.js` = `ArenaScene3D` taslağı (oyuna bağlı DEĞİL); `dene.html` + `cek.js` ekran görüntüsü alır (`cek.js` içindeki yollar geçici klasöre göredir).
- Onaydan sonra: `project`, `fx`, `burst`, `ring`, parçacık/halka güncellemesi, sarsıntı, otomatik kalite, `dispose` taslağa taşınır; `app.js`'teki sınıfın yerine geçer.
- Eklenecek: "Animasyonları azalt" anahtarı, WebGL bağlamı kaybolunca toparlanma, gölge kapalıyken sahte gölge.
- Ölçüm (taslak): çizim çağrısı 53-70, üçgen ~170 bin (beceri önerisi telefonda en çok 150 / 300 bin). Gerçek telefonda hız ölçülmedi.
