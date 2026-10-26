# Matematik Atölyesi

## Grup Yarışı ve Seviye 0

- Ana ekranın **Grup Yarışı** kartı, üst çubuktaki **🏁 Grup Yarışı** düğmesi veya konunun Oyna alanından ayrı yarış sayfası açılır. Şampiyonlar Turnuvası ve Kapışma da kullanılmaya devam eder.
- Öğretmen konu, seviye, grup başına **1–100 soru** ve **Aynı sorular / Farklı sorular** seçer. İki farklı sınıf grubu veya özel takım adları kullanılabilir. Aynı sorularda iki gruba birebir aynı soru dizisi gelir. Farklı sorularda aynı soru kalıbında yalnız sayılar değişir; soru metninin yapısı, işlem türü ve görseldeki adlandırmalar korunur. Cevaplar ve çizimler mevcut üreticilerle yeni sayılara göre hesaplanır. İki grup aynı sırada, kendi hızında ilerler.
- Her takım seçilen **sabit soru sayısını** çözer. Doğruda sonraki soruya geçilir; aynı soruda art arda yanlışlar **10, 15, 20 saniye** bekletir, üçüncü yanlışta soru geçilir. Geçilen soruların yerine ek soru gelmez. Bitiren takım diğerini bekler; son sorunun cezası da bitirme süresine dahildir.
- İki takım da bitirince veya yarış süresi dolunca sonuç gösterilir. Önce **doğru sayısı**, eşitlikte **soruların tamamını bitirme süresi** karşılaştırılır. Bunlar da eşitse berabere kalınır. Süre dolarken ikisi de bitirememiş ve doğruları eşitse de berabere kalınır; sıfır doğru durumunda da sonuç ekranı gösterilir. Yarış sonucu sınıf kaydında korunur, öğrenci/sınıf puanına otomatik ödül eklenmez.
- Yarış saati, soru ilerlemesi ve ceza sayaçları gösterilir. Sayfadan ayrılma veya sekmeyi gizleme yarışı duraklatır; soru biçimi, kalan ceza, cevap taslakları ve ilerleme sınıf kaydıyla saklanır. Soru gövdeleri yerine tekrar üretilebilir tohumlar tutulur; iki grubun sorusu yeniden açılışta değişmez. Eski yarış kayıtları Aynı sorular olarak devam eder. Dokunmatik iki tuş takımı birbirinden bağımsız çalışır.
- **İki kişi aynı anda dokunabilir:** tuş takımı, seçenekler ve cevap gönderme her temas için ayrı çalışır; ilk parmak kalkmadan ikinci kişi de giriş yapabilir. Bir tarafın soru/ceza güncellemesi diğerinin dokunuşunu veya yazısını kesmez. Oyun tuşları üzerinde kaydırma, yakınlaştırma ve metin seçimi devreye girmez; dokunuştan gelen ek tıklama ikinci kez işlenmez. Ekrandaki sayı tuşları kullanılır, cihazın sanal klavyesi açılmaz; fiziksel klavye ve klavyeyle düğme kullanımı da desteklenir.
- Bütün **42 konunun** Oyna ekranının en altında **Seviye 0** alanı vardır. Yalnız 7. sınıf **Rasyonel sayıları karşılaştırma ve sıralama** konusunda hazırdır; diğer konular öğretmenin soru biçimlerini belirlemesi için boş bırakılmıştır.
- Hazır Seviye 0 havuzunda 20 dengeli kalıp bulunur: eş pay/payda ve farklı paydalarla karşılaştırma; tam sayılar, ondalıklar, mutlak değer ve tam sayılı kesirler; eşit kesirler; sıkı tam sayı sınırları; çift/tek ve basamak koşulları; eşitsizlikte eksik pay/payda; çubuklar; donma sıcaklığı; ısı akışı ve fanuslardan kesir sıralaması. Her soruda ipucu ve çözüm vardır. Doğru cevap **5 puandır**. Bu ayrı havuz soru bankası seçiliyken de sınırsız üretir ve Grup Yarışı'nda da seçilebilir.
- Eski rastgele seviye korunur; Seviye 0'ın iç kimliği `foundation` olarak ayrıdır. Doğrudan bağlantı: `#oyun-m7-siralama-temel`; yarış sayfası: `#grup-yarisi` (sınıf açık olmalı).

Kontroller: `node tests/foundation.cjs` ve `node tests/group-race.cjs`.

## Ana ekran ve hızlı oyun

- **Şimdi tahtada** kartının altında küçük **Öğrenci seç / Grup** kontrolü bulunur. Çekilişte yoklamada bulunan bütün isimler hızlıca gösterilir; sonucu herkese sıra ve grup kuralları belirler. 120 kişilik sınıfta da isim atlanmaz.
- **Hızlı oyun** panelinde tüm konular veya işaretlenen konular arasından rastgele konu, açık seviyelerden rastgele seviye ve tek soru seçilir. Konu seçimi her sınıf için ayrı saklanır. Öğrenci seçilmemişse önce çekilir; öğrencisiz kullanım puansızdır.
- **Seviyeler** menüsü konuların hemen altındadır. Bir veya daha fazla seviye işaretlenir; hızlı sorular yalnız seçili konu ve seçili açık seviyelerden gelir. Konu ve seviye filtreleri sınıfa göre hatırlanır. Boş seçimde oyun başlamaz; kapalı üst seviyeler seçili olsalar da havuza katılmaz.
- **Usta, Efsane, Prestij** ayrı anahtarlarla açılır veya kapatılır. Ayar hem hızlı oyunda hem konuların normal seviye seçiminde geçerlidir; kapalı seviyeler rastgele havuzuna katılmaz. Soru bankası ilk beş seviyede kalır.
- Hızlı sorunun puanı, istatistiği ve tur kaydı cevap verildiğinde yazılır. Sonraki soruya aynı öğrenciyle veya sıradaki öğrenciyle geçilebilir; otomatik öğrenci değişimi, süre, yoklama ve antrenman ayarları uygulanır.
- Konu kartları kompakt düzen kullanır. Sağ panelde tur ilerlemesi, açılır ayarlar/yoklama ve ilk beş öğrencinin puan kartları bulunur; **Tümü** tam sıralamayı açar.

Akış ve kalıcılık kontrolü: `node tests/verify.cjs`.

## Dönem puanları ve şifreli sıfırlama

- Sağ paneldeki ve tam sıralamadaki **Günlük / Haftalık / Aylık / Toplam** seçenekleri öğrenci ve grup puanlarını gösterir. İstanbul saati kullanılır; gün gece yarısında, hafta pazartesi, ay takvim ayının başında yenilenir. Oyun, hızlı oyun, görsel oyun ve öğretmenin elle verdiği puanlar sayaçlara işlenir. Antrenmanda puan yazılmaz.
- Önceden birikmiş puanların tamamı Toplam'da korunur. Eski puanların kazanılma tarihleri bulunmadığından dönem sayaçları bu güncellemeden sonra birikmeye başlar. Son 60 turluk raporun silinmesi dönem puanlarını etkilemez.
- **🔒 Puanları sıfırla** menüsünde günlük, haftalık, aylık ve tüm puanlar için ayrı işlemler vardır. Bir dönemi sıfırlamak diğer sayaçları değiştirmez; tüm puanları sıfırlamak dört sayacı da temizler. İşlem mevcut sınıfa uygulanır; grup yönetimindeki menü yalnız grupları sıfırlar.
- İşlem öğretmenin mevcut Firebase hesabı şifresiyle doğrulanır. Sayı, Türkçe küçük/büyük harf, sembol ve boşluk tuşlarıyla giriş yapılır. Şifre alanı/formu oluşturulmaz, şifre kaydetme akışı açılmaz; şifre yerel veya bulut kayıtlarına yazılmaz. Hatalı şifrede puanlar korunur. Doğrulama bulut hesabıyla giriş gerektirir.
- Eski genel puan, grup puanı ve puan+istatistik sıfırlama düğmeleri de aynı doğrulamayı kullanır.

Sayaç sınırları, seviye filtresi ve şifreli sıfırlama kontrolü: `node tests/scoreboard.cjs`.

## Şampiyonlar Turnuvası

Ana ekrandaki büyük turnuva kartından veya üstteki **🏆 Turnuva** düğmesinden açılır. Öğretmenin yönettiği ortak ekranda çalışır. Yoklamada bulunan öğrenciler katılır. Öğretmen konu seçer; eleme, son 32/16, çeyrek final, yarı final ve final için ayrı süre (5–300 saniye) ve Keşif–Prestij arası ayrı seviye belirler. Turnuva sırasında sorular arasında **Aşama ayarları** düğmesiyle sonraki soruların ayarları değiştirilebilir.

- Elemede herkes sırayla seçilen seviyenin sorusunu cevaplar. Varsayılan cevap biçimi dört büyük seçenek düğmesidir; öğretmen sayı girişi de seçebilir. Açılır cevap menüsü kullanılmaz. Önce doğruluk, sonra 0,01 saniye hassasiyetindeki süre sıralanır. Yanlış/boş cevaplar süre sınırında değerlendirilir; tam eşitlik başlangıç kurasıyla çözülür.
- Öğrenci sayısını aşmayan en büyük 2 kuvveti kullanılır: 13 kişiden 8, 25 kişiden 16, 33 kişiden 32 ilerler. Sayı zaten 2, 4, 8, 16, 32 veya 64 ise eleme atlanır, doğrudan kura çekilir. Eski sürümde başlamış turnuvaların tablosu korunur.
- Yaklaşık üç saniyelik kura animasyonu rakipleri belirler. Sonraki turlar ağacın sırasını izler. Kapışmalar sayı girişiyle oynanır: üç sütunlu büyük tuş takımı, Sil, geri sil ve yeşil cevap kontrol düğmesi. 7. sınıf soruları için eksi, ondalık ve kesir tuşları da bulunur.
- Maçta ilk doğru cevap bir puandır; iki puana ulaşan hemen kazanır. Yanlış ve süre aşımı dahil **üç soru** sayılır. Üçüncü sorudan sonra önde olan öğrenci (1–0 dahil) ilerler. 0–0 veya 1–1 durumunda **süresiz uzatma** başlar: ilk doğru cevap kazanır. Uzatmada iki yanlış olursa yeni soru açılır; süre sınırı uygulanmaz.
- **Turnuva ağacı** düğmesi ağacı ayrı görünümde açıp kapatır. Sorunun altında ağaç gösterilmez. Soru sırasında ağacı açmak sayacı durdurur; geri dönüp Devam et denildiğinde süre ve yazılan cevap korunur.
- Şampiyon bir turnuva yıldızı alır. Her üç yıldız bir kupa kazandırır; toplam yıldızlar korunur. Ödüller ve devam eden turnuva mevcut sınıf kaydıyla Firestore'a, yerel modda tarayıcıya kaydedilir. Antrenmanda ödül verilmez.
- Her turnuvanın kayıt defteri, antrenmanda da, Firestore'da `teachers/{uid}/tournamentLogs/{sınıfId}_{turnuvaId}` belgesine eklenir: başlangıç, eleme cevapları, kura, maçlardaki her soru ve iki tarafın cevabı/süresi, maç sonuçları, şampiyon ve bitiş. Sitede gösterilmez; Firebase konsolundan okunur, uygulama silemez. Firestore dizi içinde dizi saklamadığı için iç diziler `{__list: [...]}` olarak yazılır.
- Ekrandan ayrılmak veya sekmeyi gizlemek soruyu duraklatır. Turnuva ekranından devam edilebilir. Ödüller ayrıca sınıf sıralamasında gösterilir.
- Oyunlar ve turnuva için tarayıcıda üretilen ritmik fon müziği bulunur. **♫ Müzik** düğmesi tercihi hatırlar; ders ekranına dönünce müzik durur.

Turnuva akış kontrolü: `node tests/tournament.cjs`. Bulut kaydı (iç içe diziler, kayıt defteri): `node tests/cloud.cjs`. Tüm 42 konu ve sekiz seviyede sayı girişi/dört seçenek kontrolü: `node tests/tournament-questions.cjs`.

Başlatmak için `index.html` dosyasını tarayıcıda açın. Önceden açık sayfada güncellemeleri görmek için Ctrl+F5 kullanın.

- 20 konu, konu başına 75 farklı soru; 5 seviyenin her birinde 15 soru, toplam 1.500 soru.
- Keşif 10, Alıştırma 20, Problem 35, Meydan okuma 50, Özel zor 80 puan. Doğru/yanlış soruları yalnız ilk iki seviyede bulunabilir ve her zaman 5 puandır. Ekranda sorunun gerçek puanı gösterilir.
- Üst iki seviyede ters işlem, birden fazla koşul, sayma, maliyet ve en iyi çözümü bulma soruları vardır. Her sorunun çözümü ve ipucu bulunur.
- Öğrenci seviyeyi seçebilir veya şansına bırakabilir. Rastgele modda her soru öncesinde önce seviye belirlenir, ardından o seviyenin sorusu açılır.
- Öğretmen soru başına süre veya süresiz oyun seçebilir. Özel süre 5–3600 saniyedir. Sayaç yalnız soru açılınca başlar; öğrenci çekilişinde durur ve öğretmen tarafından duraklatılabilir.
- Turlar 1, 5, 10 veya 15 sorudur. 1 soruluk tur sınıftaki öğrencilerin sırayla oynaması için kullanılabilir. Tur sırasında da öğrenci değiştirilebilir.
- Aynı konu ve seviyedeki 15 soru gösterilmeden soru tekrarlanmaz. Havuz bitince yeniden karıştırılır. Kullanılan sorular tarayıcı kapansa da hatırlanır.
- Yanlış cevap ve sürenin dolması puan silmez. Puan yalnız cevabı veren öğrenciye, dolayısıyla grubuna yazılır.
- Üstteki “Başlangıç” düğmesi öğrenci eklenmemişken ve tahta modunda da konu haritasına döner.

Sorular `matematik5-1-web-promtu.txt` ile `matematik5-1.pdf` kapsamı temel alınarak özgün hazırlanmıştır. Özel zor seviye, temel kazanımları birleştiren ek muhakeme ve sayma görevleri içerir.

Kontrol komutu: `node tests/verify.cjs`. Harici bağımlılık olmadan 1.500 sorunun kimliklerini, tekrarlarını, cevap biçimlerini, 5 puanlık doğru/yanlış kuralını, 100 tam turu, puanlamayı, süreyi, duraklatmayı ve kalıcılığı doğrular.

## Sınıf sistemi (Firebase)

- Tek kullanıcı vardır: elif@gmail.com (Firebase Authentication). Yeni hesap oluşturulamaz; Firestore kuralları da yalnız bu hesaba izin verir. Şifre, giriş yaptıktan sonra üst çubuktaki 🔑 düğmesinden değiştirilir.
- Veriler Firestore'da saklanır:  (ayarlar) ve  (öğrenciler, gruplar, puanlar, istatistikler, son 60 tur). Kurallar  dosyasındadır; her öğretmen yalnız kendi verisini görür. Yayınlamak için: [1m[37m===[39m Deploying to 'elifsul'...[22m

[36m[1mi [22m[39m deploying [1mfirestore[22m
[36m[1mi  firestore:[22m[39m ensuring required API [1mfirestore.googleapis.com[22m is enabled...
[36m[1mi  firestore:[22m[39m ensuring required API [1mfirestore.googleapis.com[22m is enabled...
[36m[1mi  cloud.firestore:[22m[39m checking [1mfirestore.rules[22m for compilation errors...
[32m[1m+  cloud.firestore:[22m[39m rules file [1mfirestore.rules[22m compiled successfully
[36m[1mi  firestore:[22m[39m latest version of [1mfirestore.rules[22m already up to date, skipping upload...
[36m[1mi [22m[39m [1m[36mfirestore: [39m[22mdeploying indexes...
[32m[1m+  firestore:[22m[39m released rules [1mfirestore.rules[22m to [1mcloud.firestore[22m

[32m[1m+ [22m[39m [1m[4mDeploy complete![24m[22m

[1mProject Console:[22m https://console.firebase.google.com/project/elifsul/overview.
- Sınıflarım: 5–8. sınıf, şube ve eğitim yılına göre sınıflar. Eski yıllar silinmeden arşivlenebilir.
- Öğrenci listesi e-Okul/Excel'den yapıştırılabilir; okul numarası ayrılır, BÜYÜK HARFLİ isimler düzeltilir. İsim ve numara tabloda düzenlenir, yoklama tutulur (gelmeyenler çekilmez).
- Gruplar: 2–8 grup, rastgele veya puana göre dengeli dağıtım; ad, simge, renk değiştirme, sürükle-bırak ile taşıma, silme, grup puanı.
- “Her sorudan sonra yeni öğrenci” ve “Herkese sıra gelsin” ayarları öğretmen panelinden açılıp kapatılır.
- Sıralama (kürsü), rapor (soru/doğru/yanlış/başarı, konu ve seviye kırılımı), CSV dışa aktarma, elle ödül puanı.
- İnternet yoksa Firebase yüklenemezse “Bu cihazda devam et” ile çevrimdışı çalışır. Bu tarayıcıda eski sürümden kalan sınıf, ilk girişte buluta aktarılır.

## Sınırsız görsel sorular

Konunun “Oyna” ekranında **♾️ Sınırsız görsel** (varsayılan) ve **📚 Soru bankası (75)** arasında seçim yapılır; seçim kalıcıdır.

- Sınırsız modda her soru `assets/level-gen.js` tarafından o anda üretilir: yeni sayılar, yeni çizim, çözüm ve ipucu. Sorular bitmez; son 80 soru tekrar etmez.
- 5. sınıfın 20 konusunda toplam 258 soru kalıbı vardır. Keşif seviyesinde 185 kalıp bulunur; her konuda en az 8, nokta–doğru–doğru parçası–ışın konusunda 14 kalıp vardır. Tanıma, adlandırma, konum/yön okuma, eksik bilgiyi tamamlama, hata bulma, günlük yaşam ve hesaplama soruları birlikte kullanılır.
- Kalıplar eşit sıklıkta seçilir; havuzdaki tüm kalıplar kullanılmadan aynı kalıp yeniden seçilmez ve döngü sınırında da peş peşe tekrar önlenir. Bu geçmiş sayfa yenilendiğinde korunur. Aynı dengeleme 7. sınıfın mevcut beş kalıbına da uygulanır. Genişletilmiş üretici hem sınırsız oyunda hem turnuvada kullanılır; sabit soru bankası ayrıdır.
- Kalıp dağılımı ve yeniden açılış kontrolü: `node tests/discovery-variety.cjs`.
- Soru türleri: cetvel, sayı doğrusu, iletki, saat kadranı, abaküs, onluk bloklar, basamak kartları, bar modeli, kareli zemin, pergelle inşa, kesişen/paralel doğrular, çokgenler, hikâye kutuları…
- Çalışma kâğıdı tarzı **kareli zemin** soruları: d doğrusuna paralel/dik olanı bulma, kaç doğrunun paralel/dik olduğunu sayma, “a ⊥ e”, “d // f” ifadelerinden doğru olanı seçme, siyah noktadan geçen paralel/dik doğruyu seçme, iki doğrunun durumunu belirleme.
- Her soru seviyenin puanını kazandırır (10/20/35/50/80). Üretici kontrolü: `node tests/level-gen.cjs`.
- **Üst seviyeler (yalnız sınırsız modda):** Özel zor'un üstünde **Usta** (120 puan), **Efsane** (180 puan) ve **Prestij** (300 puan) vardır. Usta çok adımlı ve tersinden kurulan soruları, Efsane sistemli sayma ve koşul birleştirmeyi, Prestij olimpiyat tarzı soruları (sayma ilkeleri, güvercin yuvası, değişmezler, en iyi değer, örüntü ve kalan) içerir. 5. sınıfın 20 konusu ve 7. sınıfın 22 konusunun her birinde bu üç seviye için ayrı kalıplar vardır; cevaplar kodla hesaplanır. Soru bankası ilk beş seviyeyle sınırlıdır; banka modunda üst seviye kartları görünmez.
- **Adım adım çözüm:** Oyun ekranında İpucu düğmesinin yanında **📖 Çözüm** düğmesi vardır. Cevap verilene kadar kilitlidir (cevabı ele vermesin diye); cevaptan sonra açılan panelde önce "Ana fikir", sonra adımlar tek tek gösterilir (Sonraki adım / Hepsini göster, klavyede ← → ve Esc). Usta, Efsane ve Prestij sorularının hepsinde elle yazılmış, çizimli ya da tablolu çözümler vardır (ızgarada yol sayıları, boyanan kareler, en şanssız top çekilişi, sayma tabloları…). Diğer sorularda açıklama otomatik olarak adımlara bölünür. Tur sonundaki "Birlikte tekrar edelim" listesinden de çözüm açılabilir. Kontrol: `node tests/verify.cjs`.

## Anlat sekmesinin ileri adımları

5. sınıfın 20 konusunda ilk “Ders anlatımı” adımından sonraki statik çizimler `assets/lesson-play.js` ile dokunulan ve kendi kendine oynayan modellere çevrildi; her konuya yeni örnek adımları eklendi (toplam 22).

- Örnekler: AB doğrusuna d doğrusunu koyup döndürme ve 90°de “d ⊥ AB” görme, gönyeyle diklik kontrolü, 6‑6‑6 çubuklarla üçgen kurma ve 6‑6‑55 çubuklarla uçların buluşamaması, üçgenin köşelerini kesip 180° yapma, kapı/saat açıları, raylarda aralık ölçme, harflerde paralel ve dik çizgiler, onluk bloklarla eldeli toplama ve onluk bozma, timsahla <, > işaretleri, karıncanın çevrede yürümesi, fayans döşeme…
- Her modelde “▶ İzle” düğmesi örnekleri sırayla kendisi oynatır. Kaydırıcı sürüklenirken çizim anında güncellenir.
- Kontrol: `node tests/lesson-play.cjs`.

## Görsel oyunlar

Her konunun “Oyna” panelinde, seviye kartlarının altında “🎮 Görsel oyunlar” bulunur. Sorular `assets/arcade-gen.js` tarafından her seferinde çizimlerle yeniden üretilir (iletki, abaküs, sayı doğrusu, nokta dizileri, kareli alan, çokgenler, üçgenler…); 20 konu × 3 zorlukta sınırsız soru çıkar.

- **📐 Açı Düellosu** (Ters, tümler ve bütünler açılar): Bir öğrenci kırmızı kolu sürükleyip açıyı çizer; bıraktığı anda geri sayım başlar ve diğer öğrenci tümlerini/bütünlerini yazar. Roller her turda değişir. Puan: 10 + kalan saniye.
- **🎈 Balon Patlat** (tüm konular): Doğru cevabın yazdığı balon uçup gitmeden patlatılır. Hızlı cevap daha çok puan getirir; her soruda tek hak.
- **⚔️ Kapışma** (tüm konular): İki öğrenci ekranın iki yanında kendi tuş takımıyla aynı soruya yarışır. Yanlış cevap 2 saniye ceza.
- **🎯 Göz Kararı** (açı ve sayı konuları): Açının ölçüsünü tahmin etme ya da sayıyı sayı doğrusunda bulma; yakınlığa göre puan.

Oyun puanları öğrencinin puanına, grubuna, istatistiklerine ve rapordaki “Son turlar” listesine yazılır. Üretici kontrolü: `node tests/arcade-gen.cjs`.


## 7. s?n?f ? 1. kitap

S?n?flar?m ekran?nda **7. s?n?f** olu?turun veya mevcut 7. s?n?f?n?z? a??n. Konu haritas? s?n?f?n seviyesine g?re de?i?ir. 5. s?n?f?n 20 konusu kendi haritas?nda kal?r; 6 ve 8. s?n?flar i?in mevcut tekrar kapsam? kullan?l?r.

- Kaynak: `matematik7-1-web-promtu.txt`. D?rt tema ve 22 etab?n tamam?: Say?lar Uzay? (8), Prizma Diyar? (6), Veri K??ifleri (6), Simetri At?lyesi (2).
- 124 anlat?m ad?m?: kavramlar, ??z?ml? ?rnekler, s?k hatalar, 22 konu sonu kontrol sorusu ve 16 etkile?imli ara? yerle?imi.
- 1.650 sabit kimlikli ?zg?n soru: her konuda 5 seviye ? 15 soru. Her soruda ??z?m, ipucu, kazan?m etiketi ve g?rsel/model bulunur. ?st seviyelerde ters i?lem, birden fazla ko?ul ve ara?t?rma ele?tirisi sorular? eklenir.
- Ayn? kazan?mlarla rastgele soru ?retimi, Balon Patlat ve Kap??ma. Negatif, ondal?k, kesir ve kavram cevaplar? se?eneklerle verilir; Kap??ma da bu se?enekleri iki oyuncuya sunar. Uzun balon se?enekleri A?D a??klama listesinde okunur.
- Say? do?rusu, prizma alan/hacim, istatistik ve yans?ma ara?lar?. ?statistik arac?na ?rne?in `2; 4; 4; 10` yaz?labilir; ondal?k virg?l desteklenir.
- ??renci puanlar?, konu y?ld?zlar?, tekrar ?nleme, s?n?f raporlar? ve mevcut yerel/bulut kay?t ak??? ortak motoru kullan?r. 7. s?n?f konu kimlikleri `m7-` ile ba?lar.

??erikler: `assets/curriculum7.js`; sorular: `assets/questions7.js`; etkile?imli ara?lar: `assets/labs7.js`.
Kontrol: `node tests/grade7.cjs` (1.650 banka sorusu, 6.600 ?retilen soru, 220 tur, s?n?fa g?re harita, ba?lant?lar, kesirli Kap??ma ve istatistik hesaplar?).

Bu ekleme mevcut ??retmen/s?n?f uygulamas?n?n ak???n? kullan?r. Kaynak belgedeki ayr? macera haritas?, d?nya kaleleri, rozetler ve poster d?zenleyicisi bu kapsamda uygulanmam??t?r. De?i?iklikler yereldir; Firebase yay?n? ayr?ca yap?l?r.

### Rasyonel say?larda g?rsel kar??la?t?rma

1.5 konusu ?nce yedi kural? ve p?f noktas?n? i?eren d?z konu anlat?m?yla a??l?r. ?Etkile?imli ?rneklere ge?? d??mesinden sonra sekiz etkile?imli ad?m gelir: i?aret, tam k?s?m, 0?1/2?1 referanslar?, e? payda, e? pay, pay/payda e?itleme, ondal?k kar??la?t?rma ve negatiflerde s?ralama. Ayn? ?l?ekli kesir ?eritleri ve say? do?rusu kayd?r?c?larla g?ncellenir. Her ad?mda bir kontrol sorusu vard?r. Kaynak g?rselin kurallar? ?zg?n ?rneklerle i?lenmi?tir. Mod?l: `assets/compare7.js`; kontrol: `node tests/compare7.cjs`.
