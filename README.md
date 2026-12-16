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

APK çıktısı: `android/app/build/outputs/apk/debug/app-debug.apk`. GitHub Actions da aynı APK’yi indirilebilir artifact olarak üretir. Ayrıntılar için `android/README.md` dosyasına bak.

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

Mobilde dokunmatik yön ve etkileşim düğmeleri gösterilir. İlerleme tarayıcının `localStorage` alanında saklanır.
