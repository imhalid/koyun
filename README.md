# Koyun Takip

Kulak küpesini kameraya gösterince hayvanın kaydını açan basit sürü takip uygulaması (iOS + Android, React Native / Expo).

## Ekranlar

- **Okut**: kamera açılır, küpe çerçeveye girince numara canlı okunur. Aynı numara birkaç karede tekrar edince kayıt kendiliğinden açılır (kayıtlı küpede daha hızlı). Çıkan numaraya dokunarak beklemeden de açabilirsiniz. Fener düğmesi ve **Elle gir** seçeneği vardır.
- **Hayvan**: yeni küpede kayıt formu, kayıtlı küpede detay. Cinsiyet, doğum tarihi, katım tarihi (tahmini doğum = +150 gün), ırk, anne küpe no, not, durum (sürüde / satıldı / öldü). Aşı ve doğum kayıtları **Ekle** ile eklenir; silmek için kaydın üstüne basılı tutun.
- **Sürü**: arama, Dişi / Erkek / Çıkan süzgeçleri, her hayvanın sıradaki aşısı.
- **Yaklaşan**: gecikmiş, bu hafta, bu ay ve sonrası diye gruplanmış aşılar ile tahmini doğumlar. **Yapıldı** düğmesi aşıyı bugün yapılmış sayar ve bir sonrakini aynı aralıkla planlar.

Bütün veriler telefonda tutulur (SQLite). İnternet ya da hesap gerekmez.

## Çalıştırma

Kamera + yazı okuma native kod içerdiğinden **Expo Go'da çalışmaz**, geliştirme derlemesi gerekir.

```bash
npm install
```

Android (USB ile bağlı telefon ya da emülatör):

```bash
npx expo run:android
```

iOS için Xcode'lu bir Mac gerekir:

```bash
npx expo run:ios --device
```

Ya da Mac olmadan bulutta derlemek için EAS kullanılabilir:

```bash
npx eas-cli@latest build --profile development --platform ios
```

## Teknik

- Expo SDK 58, expo-router, expo-sqlite
- react-native-vision-camera 5 + react-native-vision-camera-ocr-plus (cihaz üstünde Google ML Kit, canlı kare işleme)
- Küpe numarası ayrıştırma ve oylama: `src/lib/tag.ts`
- Veritabanı şeması ve sorgular: `src/lib/db.ts`
