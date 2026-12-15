# Order Kopyala v21 — Etken Listesi ve seçili depo

Kontrol ve aktarım deposu panelde açıkça seçilir. Açık FONET ilaç seçim ekranındaki depo alınabilir; kullanıcı kendi seçimini yaptığında sonraki yenilemeler bunu değiştirmez. Önce seçilen depoda aynı ürünün stoğu kontrol edilir. Eski orderın farklı bir eczaneye bağlı olması, seçili eczanedeki stokun yok sayılmasına neden olmaz. Depo değişiklikleri aktarım onayında gösterilir.

Aynı ürün yoksa eski ürünün **Etken Listesi** bilgisi esas alınır; ticari ad veya SGK kodundan etken tahmini yapılmaz. FONET'in kaynak stok kimliğine göre etken filtresiyle dönen adaylarda Etken Listesi metninin tamamı, güç/konsantrasyon, form, salım özelliği, birim adı ve çarpanı karşılaştırılır. Ürünlere özel birim kayıt kimlikleri farklı olabilir. Kombinasyon güçlerinin sırası korunur. Eski orderın uygulama yolu korunur; adayın katalog yol bilgisi varsa ve farklıysa veya ürün adındaki açık yol ifadeleri farklıysa aday reddedilir. Stok listesi kullanım yolu alanını vermediği için bu alanın bulunmaması tek başına bütün muadilleri elemez. Ampul/tablet gibi farklı formlar eşleştirilmez; doz dönüşümü yapılmaz.

Etken bilgisi ilaç satırında gösterilir. Kaynak ürün seçilen depoda yoksa eski deposundaki veya kullanıcının erişebildiği depo listesindeki aynı stok kimliğinden etken metni okunabilir; başka depodan stok tüketilmez. Kaynak etken metni bulunamazsa satır bilinmeyen bilgi gerekçesiyle atlanır, stok yok diye yorumlanmaz. Seçili depodaki kalan ve rezerv miktarları ile aynı ürüne giden birden fazla satırın toplam miktarı kontrol edilir.

Mevcut aktarım onayında `Eski ürün → Yeni ürün` değişiklikleri ve atlanacaklar gösterilir. Onay sonrası her satır ayrı taslak olarak gönderilir ve hedef tarihten tekrar okunur. Kesin reddedilen satır sonraki satırı engellemez. Kayıt sonucunun belirsiz olduğu bağlantı hatalarında tekrar gönderim yapılmadan kalan aktarım durur. Önceden aktarılmış ve reddedilmiş satırlar raporda ayrı kalır. E-imza ve Tedavi Uygula işlemi yapılmaz.

Stok/muadil sorguları FONET'in `stokMalzemeListesi` ve `stokMalzemeListesiEOrder` istemci kodundaki şu okuma sözleşmelerini kullanır:

- `GET /Stok/StokMalzemeListesi/getKayitMalzemeList/8/{depoId}`; `stokId IN [...]` filtresi.
- Aynı stok listesinde `etkenMaddesiFiltrelenecekStokId = kaynakStokId` filtresi; ardından Etken Listesi ve ürün özellikleri karşılaştırması.
- `GET /Stok/StokUtils/getSiraliDepoList`; order hastası ve sevk kapsamında erişilebilir depo seçenekleri.
- `GET /Stok/EOrder/getKayitList`; sevk ve tarih kapsamı.
- Mevcut `PUT /Stok/EOrder/updateKayit` adresi; artık istek başına tek satır.

## Kontrol

`node --check fonet-order-kopyala.js`

`node tests/order-stock.cjs`

19 test grubu sentetik veriler ve sahte API yanıtları kullanır; gerçek hasta üzerinde order oluşturmaz. Farklı eski/hedef depo, stoklu orijinal ürün, Etken Listesi eşleştirmesi, farklı ürün birim kimlikleri, ampul/tablet ayrımı ve depo seçimini koruma senaryoları kapsanır. Canlı FONET'te eski ve seçili depo stok farkı ile etkene göre okuma sorgusu doğrulanmıştır. Gerçek order gönderimi yapılmamıştır. Depo, etken veya eşleşme bilgisi bulunamazsa satır gerekçesiyle atlanır.
