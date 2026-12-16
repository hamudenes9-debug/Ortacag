# Sürüm notları

## v1.2.0 — 3D modeller ve Android APK

- Google Drive’daki kuzey şatosu, altı ev/kule modeli ve yabani çim oyuna eklendi.
- 109 silah modeli, envanterde arama ve kategori filtresiyle seçilebilir.
- Kılıç ve yay görünümleri cihazda kaydedilir; oyun dengesi değişmez.
- Modeller ve dokular tek HTML dosyasına gömüldü; oyun çevrimdışı çalışır.

## v1.1.0 — Android APK

- Tek HTML oyunu Android WebView içinde çalıştıran APK kabuğu eklendi.
- Pinch zoom, çift dokunma zoom’u ve Ctrl/Meta zoom kısayolları kapatıldı.
- Android 7.0+ cihazlar için debug imzalı, doğrudan kurulabilir APK üretimi eklendi.
- Mobil dokunmatik hareket ve kamera kontrolleri korundu.

## v1.0.0 — İlk oynanabilir sürüm

- Türkçe, sinematik Yeşil Vadi ana ekranı ve birinci şahıs 3D keşif dünyası.
- Köy muhtarıyla diyalog, görev takibi ve şifalı ot toplama.
- Avlanma, kaynak toplama ve mağara keşfi.
- Kılıç, yay, zırh, iksirler ve demirci yükseltmeleri.
- Etkileşimli harita ve hızlı seyahat.
- Köy evi, demirci ve nöbetçi kulesi inşası; vergi ve krallık yönetimi.
- Tarayıcıda otomatik kayıt, ses ve grafik ayarları.
- Mobil dokunmatik hareket ve etkileşim kontrolleri.

Bu sürüm bir web prototipidir. İlerleme yerel tarayıcıda saklanır; hesap veya çok oyunculu sunucu gerektirmez.

### Çalıştırma

```sh
npm install
npm run dev
```

Üretim derlemesi için `npm run build` komutunu kullanın. Derlenmiş statik sürüm `dist/` klasöründe oluşturulur. GitHub, kaynak kodunun ZIP ve tar.gz arşivlerini otomatik olarak ekler.
