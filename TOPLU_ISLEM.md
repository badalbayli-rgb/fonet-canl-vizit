# FONET Toplu İşlem 1.0.5

Pansuman, NG, Foley/mesane sondası ve mevcut apse yüzeyel işlemlerinde yapan uzman otomatik doldurulur. Her hastanın sorumlu doktoru kendi güncel klinik kaydından, `klinik.birimSevk.personel` alanından alınır. Personelin kimlik numarası değil FONET personel kayıt kimliği kullanılır. Oturum açan kullanıcı veya hasta listesinin ilk doktoru diğer hastalara atanmaz.

Doktor adı hasta satırında ve aktarım onayında gösterilir. `checkAddHastaHizmetList` ve `addHastaHizmetList` gövdelerinde ilgili hastanın `hastaHizmet.yapanPersonel.id` alanı doldurulur. Kayıttan önce sorumlu uzman yeniden okunur; ön kontroldeki uzmandan farklıysa o hasta için işlem durur. Uzman bulunamazsa, sevk/geliş kimliği eşleşmezse veya sunucu farklı personel döndürürse kayıt gönderilmez.

Sadece doldurulmuş doktor alanının zorunluluğu karşılanır; diğer zorunlu alanlar ve FONET kural kontrolleri korunur. Başka personel türü gerektiren işleme doktor atanmaz. Mevcut hasta/işlem seçimi, uygulandığına dair onay, Foley/NG için 72 saat ve günlük işlemler için mükerrer kontrolü devam eder.

Kontrol: `node --check fonet-toplu-klinik-islem-latest.js` ve `node tests/bulk-clinical.cjs`.

Testler sentetik hasta ve personel kimlikleriyle sahte API üzerinde çalışır. Dokuz kontrol grubu uzman atama, hastaların ayrılması, doktor değişikliği, eksik doktor, farklı personel türü, sunucu yanıtı ve mevcut işlem kurallarını kapsar. Canlı FONET'te sorumlu uzman okuma alanı doğrulanmış; gerçek hasta üzerinde hizmet kaydı yapılmamıştır.
