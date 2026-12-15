# Order Kopyala v20 — stok ve muadil

Stokta olmayan tek ilaç artık bütün listeyi tek toplu istekte reddettirmez. Kaynak orderların stok bilgileri önce okunur. Stok yeterliyse aynı ilaç korunur; yetersizse FONET'in kendi muadil listesinden aynı depoda bulunan uygun ürün seçilir. Bulunamayan/doğrulanamayan satır gerekçesiyle atlanır; diğer uygun orderlar devam eder.

Muadil için FONET etken kodu (ve varsa etken listesi), adındaki güç/konsantrasyon, form, salım özelliği, kullanım yolu, birim ve birim çarpanı eşleşmelidir. Kombinasyon güçlerinin sırası korunur. Doz dönüşümü yapılmaz. Bilgisi eksik aday otomatik seçilmez. Aynı depodaki kalan ve rezerv miktarları kontrol edilir; aynı ürüne giden birden fazla satırın toplam miktarı hesaba katılır. Kaynak depoyu belirlemek için sabit varsayılan depo kullanılmaz.

Mevcut aktarım onayında `Eski ürün → Yeni ürün` değişiklikleri ve atlanacaklar gösterilir. Onay sonrası her satır ayrı taslak olarak gönderilir ve hedef tarihten tekrar okunur. Kesin reddedilen satır sonraki satırı engellemez. Kayıt sonucunun belirsiz olduğu bağlantı hatalarında tekrar gönderim yapılmadan kalan aktarım durur. Önceden aktarılmış ve reddedilmiş satırlar raporda ayrı kalır. E-imza ve Tedavi Uygula işlemi yapılmaz.

Stok/muadil sorguları FONET'in `stokMalzemeListesi` ve `stokMalzemeListesiEOrder` istemci kodundaki şu okuma sözleşmelerini kullanır:

- `GET /Stok/StokMalzemeListesi/getKayitMalzemeList/8/{depoId}`; `stokId IN [...]` filtresi.
- `GET /Stok/StokMalzemeListesi/getKayitMalzemeListMuadil/8/{depoId}`; `id = kaynakStokId` filtresi.
- `GET /Stok/EOrder/getKayitList`; sevk ve tarih kapsamı.
- Mevcut `PUT /Stok/EOrder/updateKayit` adresi; artık istek başına tek satır.

## Kontrol

`node --check fonet-order-kopyala.js`

`node tests/order-stock.cjs`

Testler sentetik veriler ve sahte API yanıtları kullanır; gerçek hasta üzerinde order oluşturmaz. Güncel FONET istemci kaynaklarında stok/muadil adresleri ve alanlar kontrol edilmiştir. Canlı stok yanıtı ve gerçek order kaydı bu sürüm için doğrulanmamıştır. Depo, etken veya eşleşme alanları sunucu tarafından verilmezse satır gerekçesiyle atlanır.
