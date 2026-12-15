# Ortaçağ

Yeşil Vadi’de geçen, Türkçe bir ortaçağ keşif ve krallık yönetimi prototipi. React, Vite ve Three.js ile hazırlanmıştır. Ana ekran sinematik bir vadi manzarası sunar; **Keşfe devam et** düğmesi birinci şahıs oyun dünyasını açar.

## Çalıştırma

```sh
npm install
npm run dev
```

Üretim derlemesi:

```sh
npm run build
npm run preview
```

## Oynanış

- **W A S D / ok tuşları:** hareket
- **Shift:** koşu
- **Fare:** etrafına bakmak için oyun dünyasına tıkla ve sürükle; destekleyen tarayıcılarda fare kilidi kullanılır
- **E:** yakınındaki kişi, kaynak veya hayvanla etkileşim
- **F / sol tık:** yakınındaki hayvana saldırı veya avlanma
- **1–5:** hızlı erişim; kılıç, yay, iksir, ot ve harita
- **I:** envanter · **M:** harita · **J:** görevler · **K:** krallık
- **Esc:** menü / açık paneli kapat

Köy muhtarıyla konuş, şifalı otları topla, kaynakları demirci yükseltmelerinde kullan, yeni yapılar inşa et ve halkından vergi topla. İlerleme tarayıcının `localStorage` alanında otomatik kaydedilir. Ayarlar menüsünden yeni oyun başlatılabilir.

Bu depo oynanabilir bir web prototipidir; sunucu veya hesap bağlantısı gerektirmez.
