/**
 * Turkish: the source language and the fallback. Every other language must
 * have exactly these keys (see `Messages`), so a missing key is a type error.
 *
 * - `{name}` placeholders are filled by `t(key, { name })`.
 * - Plural entries are objects; `t(key, { count })` picks the form.
 *   Turkish, Kazakh and Uzbek keep the noun singular after a number, so
 *   `one` and `other` are usually the same. Russian also uses `few` / `many`.
 * - Arrays (month names etc.) are read with `list('key')`.
 */
export type Plural = { one: string; few?: string; many?: string; other: string };

const p = (other: string, one = other): Plural => ({ one, other });

export const tr = {
  // tabs
  'tabs.scan': 'Okut',
  'tabs.herd': 'Sürü',
  'tabs.upcoming': 'Yaklaşan',
  'tabs.settings': 'Ayarlar',

  // shared words
  'common.continue': 'Devam',
  'common.save': 'Kaydet',
  'common.cancel': 'Vazgeç',
  'common.delete': 'Sil',
  'common.skip': 'Atla',
  'common.add': 'Ekle',
  'common.today': 'Bugün',
  'common.yesterday': 'Dün',
  'common.daysAgo': p('{count} gün önce'),
  'common.weekAgo': '1 hafta önce',
  'common.monthAgo': '1 ay önce',
  'common.female': 'Dişi',
  'common.male': 'Erkek',
  'common.note': 'Not',
  'common.notePlaceholder': 'Not yazın',
  'common.tagNumber': 'Küpe numarası',

  // settings tab (appearance keys are for the theme section)
  'settings.language': 'Dil',
  'settings.appearance': 'Görünüm',
  'settings.theme.system': 'Sistem varsayılanı',
  'settings.theme.light': 'Açık',
  'settings.theme.dark': 'Koyu',
  'settings.color': 'Renk',
  'settings.color.green': 'Yeşil',
  'settings.color.blue': 'Mavi',
  'settings.color.purple': 'Mor',
  'settings.color.orange': 'Turuncu',
  'settings.color.teal': 'Turkuaz',
  'settings.color.rose': 'Pembe',
  'settings.color.brown': 'Kahverengi',
  'settings.color.gray': 'Gri',
  'settings.records': 'Kayıtlar',
  'settings.backupSave': 'Yedek al',
  'settings.backupSaveHint': 'Bütün kayıtları bir dosyaya yazar. Dosyayı kendinize gönderin ya da bulutta saklayın.',
  'settings.backupRestore': 'Yedekten geri yükle',
  'settings.backupRestoreHint': 'Yedek dosyasını ya da size gönderilen dosyayı seçin.',
  'settings.backupEmpty': 'Yedeklenecek hayvan yok.',
  'settings.backupInvalid': 'Bu dosya bir Koyun Takip yedeği değil ya da bozuk.',
  'settings.backupNewer': 'Bu yedek uygulamanın daha yeni bir sürümüyle alınmış. Önce uygulamayı güncelleyin.',
  'settings.backupFailed': 'İşlem tamamlanamadı. Tekrar deneyin.',
  'settings.restoreTitle': 'Yedek geri yüklensin mi?',
  'settings.restoreReplace': 'Telefondaki bütün kayıtlar silinir, yerine yedektekiler gelir. Geri alınamaz.\n\nTelefondaki hayvan sayısı: {current}\nYedekteki hayvan sayısı: {count}',
  'settings.restore': 'Geri yükle',
  'settings.restoreDone': p('{count} hayvan geri yüklendi'),
  'settings.about': 'Hakkında',
  'settings.privacy': 'Gizlilik politikası',

  // dates
  'date.months': ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'],
  'date.monthsShort': ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'],
  /** Monday first */
  'date.weekdaysShort': ['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'],
  /** short date, e.g. "14 Ara 2026" */
  'date.pattern': '{d} {m} {y}',

  // ages and due dates
  'age.days': p('{count} gün'),
  'age.months': p('{count} ay'),
  'age.years': p('{count} yaş'),
  'due.tomorrow': 'Yarın',
  'due.yesterdayLate': 'Dün gecikti',
  'due.daysLate': p('{count} gün gecikti'),
  'due.inDays': p('{count} gün sonra'),
  'tone.overdue': 'Gecikmiş',
  'tone.thisWeek': 'Bu hafta',
  'tone.later': 'İleride',
  'tone.done': 'Tamamlandı',

  // animal status
  'status.active': 'Sürüde',
  'status.sold': 'Satıldı',
  'status.dead': 'Öldü',

  // scan tab
  'scan.permTitle': 'Kamera izni gerekli',
  'scan.permText': 'Küpe numarasını okutmak için kameraya izin verin.',
  'scan.openSettings': 'Ayarları aç',
  'scan.typeNumber': 'Numarayı elle gir',
  'scan.frame': 'Küpeyi çerçeveye getirin',
  'scan.knownTap': 'Kayıtlı · dokun',
  'scan.newTap': 'Yeni · dokun',
  'scan.searching': 'Numara aranıyor…',
  'scan.manual': 'Elle gir',

  // phone to phone: `send` is the phone showing the code, `receive` the one reading it
  'send.title': 'Başka telefona gönder',
  'send.hint': 'Yan yanaysanız kodla, uzaktaysanız dosyayla.',
  'send.empty': 'Gönderilecek hayvan yok.',
  'send.step1': 'Diğer telefonda Koyun Takip’i açın',
  'send.step2': 'Alttan {tab} sekmesine geçin',
  'send.step3': 'Kamerayı bu koda tutun',
  'send.note': 'Kayıtlar kendiliğinden geçer. Bitince diğer telefonda “{done}” yazar.',
  'send.noApp': 'Diğer telefonda uygulama yoksa: {url}',
  'send.file': 'Dosya olarak gönder',
  'send.fileHint': 'Telefon yanınızda değilse WhatsApp gibi bir uygulamayla gönderin. Karşı taraf dosyaya dokunup Koyun Takip ile açar.',
  'receive.reading': 'Kayıtlar alınıyor',
  'receive.percent': '%{n}',
  'receive.hold': 'Telefonu koda tutmaya devam edin',
  'receive.done': 'Kayıtlar alındı',
  'receive.added': p('{count} yeni hayvan eklendi'),
  'receive.updated': p('{count} hayvan güncellendi'),
  'receive.same': 'Bu kayıtların hepsi zaten bu telefonda var.',
  'receive.failed': 'Kayıtlar alınamadı',
  'receive.failedText': 'Diğer telefonda gönderme ekranını kapatıp yeniden açın, sonra tekrar okutun.',
  'receive.newer': 'Diğer telefondaki uygulama daha yeni. Önce bu telefondaki uygulamayı güncelleyin.',
  'receive.openHerd': 'Sürüyü aç',
  'receive.backToScan': 'Okutmaya dön',
  'open.found': p('Dosyada {count} hayvan var'),
  'open.keeps': 'Bu telefondaki kayıtlar silinmez. Aynı hayvan ikisinde de varsa son düzenlenen geçerli olur.',
  'open.add': 'Kayıtları ekle',
  'open.replace': 'Telefondakileri sil, bunları yükle',
  'open.unreadable': 'Dosya okunamadı. Dosyaya yeniden dokunun.',

  'a11y.back': 'Geri',
  'a11y.torch': 'Fener',
  'a11y.prevMonth': 'Önceki ay',
  'a11y.nextMonth': 'Sonraki ay',
  'a11y.pickYear': 'Yıl ve ay seç',

  // herd tab
  'herd.search': 'Küpe no ara',
  'herd.all': 'Tümü',
  'herd.gone': 'Çıkan',
  'herd.emptyNone': 'Henüz hayvan yok.\nOkut sekmesinden küpe okutarak ekleyin.',
  'herd.noResults': 'Sonuç yok',
  'herd.lambs': p('{count} kuzu'),

  // upcoming tab
  'upcoming.late': 'Gecikmiş',
  'upcoming.week': 'Bu hafta',
  'upcoming.soon': '3 hafta içinde',
  'upcoming.later': 'Daha ileri',
  'upcoming.toastNext': '{tag} · {title} yapıldı. Sonraki: {date}',
  'upcoming.toastDone': '{tag} · {title} yapıldı',
  'upcoming.emptyTitle': 'Önümüzdeki 3 haftada iş yok',
  'upcoming.emptyText': 'Aşı eklerken tekrar tarihi seçerseniz ya da dişiye katım tarihi girerseniz burada görünür.',
  'upcoming.hideLater': 'İleri tarihlileri gizle',
  'upcoming.showLater': p('{count} kayıt daha ileri tarihte · Göster'),
  'upcoming.lastDone': 'Son yapılan: {date}',
  'upcoming.done': 'Yapıldı',
  'upcoming.lambing': 'Tahmini doğum',

  // animal detail
  'animal.notFound': 'Bu küpe numarasıyla kayıt yok.',
  'animal.deleteTitle': '{tag} silinsin mi?',
  'animal.deleteText': 'Aşı ve doğum kayıtları da silinir. Geri alınamaz.',
  'animal.saved': 'Kaydedildi',
  'animal.overdueVaccines': p('{count} gecikmiş aşı'),
  'animal.addVaccine': 'Aşı ekle',
  'animal.addBirth': 'Doğum ekle',
  'animal.sex': 'Cinsiyet',
  'animal.birthDate': 'Doğum tarihi',
  'animal.matingDate': 'Katım tarihi',
  'animal.expected': 'Tahmini doğum {date}',
  'animal.breed': 'Irk',
  'animal.motherTag': 'Anne küpe no',
  'animal.status': 'Durum',
  'animal.vaccines': 'Aşılar',
  'animal.noVaccines': 'Henüz aşı kaydı yok',
  'animal.deleteVaccine': '{name} kaydı silinsin mi?',
  'animal.doneOn': 'Yapıldı: {date}',
  'animal.repeatDone': 'Tekrarı yapıldı',
  'animal.singleDose': 'Tek doz',
  'animal.births': 'Doğumlar',
  'animal.noBirths': 'Henüz doğum kaydı yok',
  'animal.deleteBirth': 'Doğum kaydı silinsin mi?',
  'animal.tip': 'Bir aşı ya da doğum kaydını silmek için üzerine basılı tutun.',
  'animal.delete': 'Hayvanı sil',

  // register flow
  'register.fixTitle': 'Numarayı düzeltin',
  'register.confirmTitle': 'Numara doğru mu?',
  'register.hint': 'Kayıtlıysa hayvanın sayfası açılır.',
  'register.known': 'Kayıtlı hayvan',
  'register.new': 'Yeni hayvan',
  'register.ok': 'Tamam',
  'register.correct': 'Doğru',
  'register.edit': 'Düzenle',

  // animal field steps
  'field.sexTitle': 'Dişi mi, erkek mi?',
  'field.birthTitle': 'Doğum tarihi',
  'field.birthHint': 'Tam bilmiyorsanız yaklaşık yaşı seçin.',
  'field.matingTitle': 'Koça verildiği tarih',
  'field.matingHint': 'Girerseniz tahmini doğum tarihi Yaklaşan listesine eklenir.',
  'field.expected': 'Tahmini doğum: {date}',
  'field.breedTitle': 'Irkı',
  'field.breedHint': 'Yazın ya da aşağıdan seçin.',
  'field.breedPlaceholder': 'Irk yazın',
  'field.motherTitle': 'Annesinin küpe numarası',
  'field.motherHint': 'Birkaç rakamını yazın, kayıtlı koyunlar çıkar.',
  'field.motherUnknown': 'Bu numarayla kayıtlı koyun yok. Yine de kaydedebilirsiniz.',
  'field.motherPlaceholder': 'ör. 1234',
  'field.notesHint': 'Hastalık, özellik, nereden alındığı…',
  'field.finishSave': 'Bitir ve kaydet',
  'field.statusTitle': 'Durumu',
  /** suggested breeds, most common in the region first */
  'field.breeds': ['Merinos', 'Akkaraman', 'Morkaraman', 'İvesi', 'Kıvırcık', 'Sakız', 'Karayaka', 'Romanov'],

  // edit one field
  'edit.tagTaken': 'Bu küpe numarası başka bir hayvanda kayıtlı',
  'edit.leaveEmpty': 'Boş bırak',

  // birth flow
  'birth.whenTitle': 'Ne zaman doğurdu?',
  'birth.countTitle': 'Kaç kuzu?',
  'birth.notesHint': 'ör. 1 erkek 1 dişi, zor doğum…',

  // vaccine flow
  'vaccine.whichTitle': 'Hangi aşı?',
  'vaccine.otherPlaceholder': 'Başka bir aşı yazın',
  'vaccine.whenTitle': 'Ne zaman yapıldı?',
  'vaccine.repeatTitle': 'Tekrarı ne zaman?',
  'vaccine.repeatHint': 'Seçtiğiniz tarih Yaklaşan listesine eklenir.',
  'vaccine.in1m': '1 ay sonra',
  'vaccine.in3m': '3 ay sonra',
  'vaccine.in6m': '6 ay sonra',
  'vaccine.in1y': '1 yıl sonra',
  'vaccine.otherDate': 'Başka tarih',
  'vaccine.noRepeat': 'Tekrar yok',
  'vaccine.customTitle': 'Tekrar tarihi',
  /**
   * Common vaccines / treatments, same order in every language: foot-and-mouth,
   * sheep pox, enterotoxemia, brucellosis, PPR, bluetongue, internal parasites,
   * external parasites. Saved to the database as shown.
   */
  'vaccine.common': ['Şap', 'Çiçek', 'Enterotoksemi', 'Brusella', 'PPR', 'Mavi dil', 'İç parazit', 'Dış parazit'],
} satisfies Record<string, string | Plural | string[]>;

type Source = typeof tr;
export type Key = keyof Source;
export type TextKey = { [K in Key]: Source[K] extends string ? K : never }[Key];
export type PluralKey = { [K in Key]: Source[K] extends Plural ? K : never }[Key];
export type ListKey = { [K in Key]: Source[K] extends string[] ? K : never }[Key];

/** Shape every translation must match: same keys, same kind of value. */
export type Messages = {
  [K in Key]: Source[K] extends string ? string : Source[K] extends string[] ? string[] : Plural;
};
