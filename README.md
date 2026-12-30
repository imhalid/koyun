<p align="center">
  <img src="docs/logo.png" width="128" alt="Koyun Takip logosu: sarı kulak küpesi">
</p>

<h1 align="center">Koyun Takip</h1>

<p align="center">
  Kulak küpesini kameraya gösterince hayvanın kaydını açan sade bir sürü takip uygulaması.<br>
  Aşı ve doğum takibi, internet ve hesap gerektirmez. Android ve iOS (React Native / Expo).
</p>

<p align="center">
  <a href="https://github.com/imhalid/koyun/releases/latest"><b>⬇️ Android APK'yı indir</b></a> · <a href="https://koyun.halid.dev"><b>🌐 koyun.halid.dev</b></a>
</p>

<p align="center">
  <img src="docs/screenshots/surum.png" width="240" alt="Sürü ekranı">
  <img src="docs/screenshots/ayarlar-acik.png" width="240" alt="Ayarlar, açık tema">
  <img src="docs/screenshots/ayarlar-gri-koyu.png" width="240" alt="Ayarlar, gri koyu tema">
</p>

## Özellikler

- **Okut**: kamera açılır, küpe çerçeveye girince numara canlı okunur. Aynı numara birkaç karede tekrar edince kayıt kendiliğinden açılır (kayıtlı küpede daha hızlı). Çıkan numaraya dokunarak beklemeden de açabilirsiniz. Fener düğmesi ve **Elle gir** seçeneği vardır.
- **Sürü** (açılış ekranı): arama, Dişi / Erkek / Çıkan süzgeçleri, her hayvanın sıradaki aşısı.
- **Hayvan**: yeni küpede adım adım kayıt, kayıtlı küpede detay. Cinsiyet, doğum tarihi, katım tarihi (tahmini doğum = +150 gün), ırk, anne küpe no, not, durum (sürüde / satıldı / öldü). Aşı ve doğum kayıtları **Ekle** ile eklenir; silmek için kaydın üstüne basılı tutun.
- **Yaklaşan**: gecikmiş, bu hafta, bu ay ve sonrası diye gruplanmış aşılar ile tahmini doğumlar. **Yapıldı** düğmesi aşıyı bugün yapılmış sayar ve bir sonrakini aynı aralıkla planlar.
- **Ayarlar**
  - **Görünüm**: Sistem / Açık / Koyu.
  - **Renk**: 8 tema (Yeşil, Mavi, Mor, Turuncu, Turkuaz, Pembe, Kahverengi, Gri).
  - **Dil**: Türkçe, English, Қазақша, Oʻzbekcha, Русский. İlk açılışta telefonun dili seçilir.
  - **Başka telefona gönder**: kayıtları ekranda hareketli bir QR kod dizisi olarak gösterir; diğer telefon (iPhone ya da Android) uygulamanın **Okut** sekmesini koda tutunca hepsini alır. İnternet ya da hesap gerekmez. Telefon uzaktaysa **Dosya olarak gönder** aynı kayıtları WhatsApp gibi bir uygulamayla yollar; karşı taraf dosyaya dokunup Koyun Takip ile açar ve **Kayıtları ekle**’ye basar. Alan telefondaki kayıtlar silinmez; aynı hayvan iki telefonda da varsa son düzenlenen geçerli olur. Sürü ekranının sağ üstündeki düğmeden de açılır.
  - **Yedekleme**: bütün kayıtları tek bir `.koyun` dosyasına (içi JSON) yazar ve paylaşır; dosyaya dokununca başka bir telefonda ya da yeni kurulumda uygulama açılır. **Yedekten geri yükle** kayıtları eklemeyi ya da telefondakilerin yerine koymayı sorar.
  - **Hakkında**: [gizlilik politikası](https://koyun.halid.dev/gizlilik).

Tasarım Material 3 Expressive çizgisinde: yüzen alt menü, gruplu kartlar, basınca şekil değiştiren yaylı düğmeler. Bütün veriler telefonda tutulur (SQLite).

## Kurulum (Android)

1. [Releases](https://github.com/imhalid/koyun/releases/latest) sayfasından `KoyunTakip-<sürüm>.apk` dosyasını indirin.
2. Telefonda açın. İlk seferde "bilinmeyen kaynaklardan yükleme" izni istenir.
3. Android 8.0 ve üzeri gerekir. Kamera izni yalnızca küpe okumak için kullanılır.

> APK şimdilik geliştirme (debug) anahtarıyla imzalıdır, bu yüzden Play Protect uyarı gösterebilir. Mağaza sürümü başka bir anahtarla imzalanır; ona geçmek için eski sürümü kaldırmak gerekir ve bu, telefondaki kayıtları siler. Kaldırmadan önce **Ayarlar › Yedek al** ile yedek alın, yeni sürümde **Yedekten geri yükle** ile açın.

## Geliştirme

Kamera ve yazı okuma native kod içerdiğinden **Expo Go'da çalışmaz**, geliştirme derlemesi gerekir.

```bash
npm install
npx expo run:android          # USB ile bağlı telefon ya da emülatör
npx expo run:ios --device     # Xcode'lu bir Mac gerekir
```

Mac olmadan iOS için bulutta derleme:

```bash
npx eas-cli@latest build --profile development --platform ios
```

Yerelde release APK:

```bash
npx expo prebuild --platform android
cd android && ./gradlew assembleRelease
# çıktı: android/app/build/outputs/apk/release/app-release.apk
```

### Mağaza derlemesi

Ayarlar `eas.json` içinde. İlk seferde `eas init` projeyi Expo hesabına bağlar ve `app.json` dosyasına proje kimliğini yazar.

```bash
npx eas-cli@latest init
npx eas-cli@latest build --profile production --platform all
npx eas-cli@latest submit --profile production --platform android   # Play: dahili test kanalı
npx eas-cli@latest submit --profile production --platform ios       # App Store Connect / TestFlight
```

### Tanıtım sayfası

[koyun.halid.dev](https://koyun.halid.dev) `site/` klasöründen yayınlanır (Cloudflare Workers, sadece statik dosyalar):

```bash
cd site && npm install && npx cf deploy
```

## Teknik

- Expo SDK 58, expo-router, expo-sqlite, expo-localization
- react-native-vision-camera 5 + react-native-vision-camera-ocr-plus (cihaz üstünde Google ML Kit, canlı kare işleme)
- react-native-reanimated 4 (yay animasyonları)
- Küpe numarası ayrıştırma ve oylama: `src/lib/tag.ts`
- Veritabanı şeması ve sorgular: `src/lib/db.ts`
- Yedek dosyası ve iki telefonun kayıtlarını birleştirme: `src/lib/backup.ts`
- Telefondan telefona aktarım: `src/lib/transfer.ts` (kod biçimi), `src/app/send.tsx` (gönderen), `src/app/(tabs)/scan.tsx` (alan)
- Dosyayla gönderme ve gelen dosyayı açma: `src/lib/backupFile.ts`, `src/app/open.tsx`; dosya adresi uygulamaya `src/app/+native-intent.tsx` üzerinden gelir, hangi dosyaların uygulamayla açılacağı `app.json` içindedir (`intentFilters`, `CFBundleDocumentTypes`). Uzantı `.koyun`, çünkü iPhone `.json` dosyasını uygulamada açmak yerine ham yazı olarak gösteriyor
- Diller: `src/lib/i18n/` (`tr.ts` kaynak; diğer diller TypeScript ile denetlenir, eksik anahtar derleme hatası verir); iOS kamera izni metinleri `locales/`
- Tema: `src/lib/theme.ts`, renk paletleri `src/lib/themes.ts` (`scripts/generate-themes.mjs` ile Material renk algoritmasından üretilir)
- Uygulama ikonu: `scripts/generate-icon.mjs`

## Lisans

[LICENSE](LICENSE)
