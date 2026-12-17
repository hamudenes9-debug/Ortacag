# Ortaçağ — tek HTML

Yeşil Vadi’de geçen, Türkçe bir ortaçağ keşif ve krallık yönetimi prototipi. Oyun tamamen **`index.html`** dosyasındadır; Three.js r172, CSS, JavaScript, görseller, ikonlar ve fontlar dosyanın içine gömülüdür. React, CDN veya harici dosya gerektirmez.

## Çalıştırma

`index.html` dosyasını doğrudan tarayıcıda açabilirsin. İnternet bağlantısı gerekmez.

İstersen yerel önizleme sunucusunu da kullanabilirsin:

```sh
npm install
npm run dev
```

Üretim derlemesi:

```sh
npm run build
```

Derleme çıktısı yalnızca `dist/index.html` dosyasıdır.

## Android APK

Android WebView kabuğu `android/` klasöründedir. Yerel derleme için Java 17 ve Android SDK 35 gerekir:

```sh
npm run android:debug
```

APK çıktısı: `android/app/build/outputs/apk/debug/app-debug.apk`. Güncel doğrudan indirme bağlantısı: [Ortacag-v1.3.0-debug.apk](https://github.com/hamudenes9-debug/Ortacag/releases/download/v1.3.0/Ortacag-v1.3.0-debug.apk). GitHub Actions da aynı APK’yi indirilebilir artifact olarak üretir. Ayrıntılar için `android/README.md` dosyasına bak.

APK içinde yakınlaştırma, çift dokunma zoom’u ve sistem metin ölçeklemesi kapalıdır; oyun içi dokunmatik kamera hareketi çalışır.

## Kontroller

- **W A S D / ok tuşları:** hareket
- **Shift:** koşu
- **Fare:** etrafına bakmak için tıkla ve sürükle
- **E:** yakınındaki kişi, kaynak veya hayvanla etkileşim
- **F / sol tık:** yakınındaki hayvana saldırı veya avlanma
- **1–5:** hızlı erişim
- **I:** envanter · **M:** harita · **J:** görevler · **K:** krallık
- **Esc:** menü / açık paneli kapat

Mobilde sol tarafta analog joystick, sağ tarafta etkileşim (E) ve koşu düğmesi gösterilir. Sağ tarafta sürükleyerek kamerayı döndürebilirsin; joystick ve kamera aynı anda kullanılabilir. Yatay/dikey dönüşte oyun alanı ve kontroller otomatik yeniden boyutlanır. İlerleme tarayıcının `localStorage` alanında saklanır.

## 3D modeller

Google Drive’daki modeller oyuna entegre edildi: kuzey şatosu, altı farklı ev/kule modeli, yabani çim, 109 silah, tavşan, geyik yavrusu, eşek, çoban köpeği, ogre, ejderha ve üç çam çeşidiyle orman/kaya zemini. Geyik yavrusu mevcut geyik görevini korur; yeni canlılarla E düğmesiyle etkileşime geçilebilir. Şato ve evler dünya yüklenirken otomatik görünür; çim ve çamlar performans için tekrar kullanılır. **Envanter → Ekipman → Silah modelleri** bölümünden silah arayabilir, kategorilere göre filtreleyebilir ve kılıç/yay slotlarına model seçebilirsin. Seçim bu cihazda saklanır; yalnızca görünümü değiştirir, oyun dengesi aynı kalır. Tüm modeller ve dokular `index.html` içinde olduğu için internet gerekmez.

Model hazırlama araçları `tools/` altında isteğe bağlıdır. Orijinal Drive dosyaları `google_drive/` içine indirildikten sonra `npm run models:extract`, `python tools/prepare-models.py`, `node tools/simplify-castle.mjs`, `python tools/build-model-assets.py`, `npm run models:new`, `npm run models:pack` ve `npm run models:embed` sırasıyla kullanılabilir. Python araçları için `numpy`, `Pillow`, `blender-asset-tracer`, `usd-core` ve `fast-simplification`; Node araçları için proje bağımlılıkları gerekir. Normal oyun/derleme için bu araçları çalıştırmak gerekmez. `npm run test:models` ve `npm run test:mobile` tek HTML dosyasını Chromium ile çevrimdışı test eder; gerekirse `CHROMIUM_PATH` ortam değişkeniyle tarayıcı yolu verilebilir. Model dosyalarının yeniden dağıtım lisansları doğrulanmadı; dışarıya yayımlamadan önce kontrol et.
