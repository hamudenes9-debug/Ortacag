# Android APK

Bu klasör, kökteki tek `index.html` dosyasını Android WebView içinde çalıştıran yerel Android kabuğudur. Derleme sırasında HTML dosyası `app/src/main/assets/index.html` konumuna kopyalanır; ayrı bir web sunucusu veya internet bağlantısı gerekmez.

## Yerel derleme

Android SDK 35, Build Tools 35.0.0 ve Java 17 gerekir.

```sh
cd android
./gradlew assembleDebug
```

APK çıktısı: `android/app/build/outputs/apk/debug/app-debug.apk`.

## GitHub Actions

`Android APK` iş akışı, mevcut branch’e gönderilen değişikliklerde APK üretir ve **Ortacag-v1.3.0-debug** adlı indirilebilir artifact olarak yükler. Aynı APK, [v1.3.0 GitHub Release](https://github.com/hamudenes9-debug/Ortacag/releases/download/v1.3.0/Ortacag-v1.3.0-debug.apk) üzerinden doğrudan indirilebilir. GitHub Actions artifacti ZIP içinde sunulur.

Bu APK, cihazlarda doğrudan kurulum ve test için debug imzalıdır; Google Play yayımlama anahtarı içermez. Android ayarlarında “Bilinmeyen uygulamaları yükle” izni gerekebilir.

## Zoom kilidi

- WebView zoom kontrolleri kapalıdır.
- HTML viewport `maximum-scale=1` ve `user-scalable=no` kullanır.
- Pinch, çift dokunma ve Ctrl/Meta zoom hareketleri engellenir.
- Oyun içi analog joystick, koşu ve kamera sürükleme çalışmaya devam eder; ekran döndüğünde WebView ve kamera yeniden boyutlanır.
