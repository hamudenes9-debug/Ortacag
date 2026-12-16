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

`Android APK` iş akışı, mevcut branch’e gönderilen değişikliklerde APK üretir ve **Ortacag-v1.1.0-debug** adlı indirilebilir artifact olarak yükler. GitHub, artifacti ZIP içinde sunar; içinden APK dosyasını çıkarabilirsin.

Bu APK, cihazlarda doğrudan kurulum ve test için debug imzalıdır; Google Play yayımlama anahtarı içermez. Android ayarlarında “Bilinmeyen uygulamaları yükle” izni gerekebilir.

## Zoom kilidi

- WebView zoom kontrolleri kapalıdır.
- HTML viewport `maximum-scale=1` ve `user-scalable=no` kullanır.
- Pinch, çift dokunma ve Ctrl/Meta zoom hareketleri engellenir.
- Oyun içi dokunmatik hareket ve kamera sürükleme çalışmaya devam eder.
