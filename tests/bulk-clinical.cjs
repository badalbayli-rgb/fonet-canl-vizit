const fs = require("fs");
const vm = require("vm");

const registry = new Map();
class MockElement {
  constructor(tag = "div") {
    this.tagName = tag.toUpperCase();
    this.style = {};
    this.children = [];
    this.textContent = "";
    this.value = "";
    this.checked = false;
    this.disabled = false;
    this.dataset = {};
    this._id = "";
    this._innerHTML = "";
  }
  set id(value) { this._id = value; registry.set(value, this); }
  get id() { return this._id; }
  set innerHTML(value) {
    this._innerHTML = String(value);
    this.children.forEach((child) => { if (child.id) registry.delete(child.id); });
    this.children = [];
    for (const match of this._innerHTML.matchAll(/id="([^"]+)"/g)) {
      const child = new MockElement("div");
      child.id = match[1];
      this.children.push(child);
    }
  }
  get innerHTML() { return this._innerHTML; }
  appendChild(child) { this.children.push(child); if (child.id) registry.set(child.id, child); }
  remove() { if (this.id) registry.delete(this.id); }
  querySelector(selector) { return selector.startsWith("#") ? registry.get(selector.slice(1)) || null : null; }
  querySelectorAll() { return []; }
}

const document = {
  body: new MockElement("body"),
  createElement(tag) { return new MockElement(tag); },
  getElementById(id) { return registry.get(id) || null; }
};

const rows = [
  { adiSoyadi: "TEST HASTA BİR", odaNo: "01", yatakNo: "A", gelisId: 7001, birimSevkId: 8001 },
  { adiSoyadi: "TEST HASTA İKİ", odaNo: "02", yatakNo: "B", gelisId: 7002, birimSevkId: 8002 }
].map((data) => ({ data, get(name) { return this.data[name]; } }));

const grid = {
  id: "klinik-hasta-grid",
  getColumnManager() {
    return { getColumns: () => [
      { text: "Adı Soyadı", dataIndex: "adiSoyadi" },
      { text: "Oda No", dataIndex: "odaNo" },
      { text: "Yatak Birimi", dataIndex: "birim" },
      { text: "Doktor", dataIndex: "personelAdi" },
      { text: "Birim Sevk Id", dataIndex: "birimSevkId" },
      { text: "Geliş Id", dataIndex: "gelisId" }
    ] };
  },
  getStore() { return { each(callback) { rows.forEach(callback); } }; }
};

const catalog = [
  { kodu: "530310", adi: "FOLEY SONDA", personelZorunlu: 1 },
  { kodu: "530340", adi: "NG SONDA", personelZorunlu: 1 },
  { kodu: "530580", adi: "YARA PANSUMANI" },
  { kodu: "530030", adi: "APSE YÜZEYEL", girisAciklamaZorunlu: 1 }
];

const addBodies = [];
const checkBodies = [];
const networkCalls = [];
let doctorMode='normal',ruleMode='normal';
async function mockFetch(url, options = {}) {
  const path = String(url);
  networkCalls.push(path);
  let payload;
  if (path.includes('/Klinik/Klinik/getKayit/')) {
    const second=path.includes('/8002'),sevk=second?8002:8001,gelis=second?7002:7001;
    payload={data:{klinik:{birimSevk:{id:doctorMode==='wrongPatient'?9999:sevk,hastaGelis:{id:gelis},personel:doctorMode==='missing'?{}:
      {id:doctorMode==='changed'?303:second?202:101,kimlik:{adiSoyadi:second?'TEST UZMAN IKI':'TEST UZMAN BIR'}}}}}};
  } else if (path.includes("/getHizmetList/7001/8001")) {
    payload = { data: { data: [
      { makroKodu: "530310", makroAdi: "FOLEY SONDA", istemTarihi: new Date(Date.now() - 48 * 3600000).toISOString() },
      { makroKodu: "530340", makroAdi: "NG SONDA", istemTarihi: new Date(Date.now() - 80 * 3600000).toISOString() },
      { makroKodu: "530580", makroAdi: "YARA PANSUMANI", istemTarihi: new Date(Date.now() - 26 * 3600000).toISOString() },
      { makroKodu: "530030", makroAdi: "APSE YÜZEYEL", istemTarihi: new Date().toISOString() }
    ] } };
  } else if (path.includes("/getHizmetList/7002/8002")) {
    payload = { data: { data: [] } };
  } else if (path.includes("/checkAddHastaHizmetList")) {
    const body = JSON.parse(options.body);
    checkBodies.push(body);
    payload = { OK: true, data: { data: body.map((item) => ({
      makroKodu: item.makroKodu,
      engel: 0,
      personelZorunlu:1,
      personelZorunluTuru:1,
      ...(ruleMode==='extra'?{girisAciklamaZorunlu:1}:{}),
      hastaHizmet: {
        birimSevk: item.hastaHizmet.birimSevk,
        yapanPersonel:ruleMode==='otherDoctor'?{id:999}:ruleMode==='omitDoctor'?null:item.hastaHizmet.yapanPersonel,
        istemTarihi: item.hastaHizmet.istemTarihi,
        makro: { kodu: item.makroKodu, hizmet: { hizmetTuru: { grubu: 99 } } }
      }
    })) } };
  } else if (path.includes("/addHastaHizmetList")) {
    const body = JSON.parse(options.body);
    addBodies.push(body);
    payload = { OK: true, data: { data: body } };
  } else {
    throw new Error(`Beklenmeyen ağ çağrısı: ${path}`);
  }
  return { ok: true, status: 200, async text() { return JSON.stringify(payload); } };
}

const windowObject = {
  location: { href: "http://hbys.bursa.yerel/hbys-web/desktop/desktop.html", protocol: "http:", origin: "http://hbys.bursa.yerel" },
  Ext: { ComponentQuery: { query: () => [grid] } },
  CC: {
    getSetRequest(options) {
      setTimeout(() => options.callBack({ OK: true, data: { data: catalog } }), 0);
    }
  },
  fetch: mockFetch,
  document
};

const legacyPanel = new MockElement("section");
legacyPanel.id = "fonet-toplu-klinik-islem-guvenli";
document.body.appendChild(legacyPanel);
windowObject.__FONET_BULK_CLINICAL_PROCEDURE__ = {
  version: "1.0.0",
  state: { running: false },
  destroy() { legacyPanel.remove(); }
};

const alerts = [];
const context = {
  window: windowObject,
  document,
  console,
  alert(message) { alerts.push(String(message)); },
  confirm() { return true; },
  setTimeout,
  clearTimeout,
  URL,
  AbortController,
  Intl,
  fetch: windowObject.fetch
};

vm.createContext(context);
const source = fs.readFileSync(require('path').join(__dirname,'../fonet-toplu-klinik-islem-latest.js'), "utf8");
vm.runInContext(source.replace('  window[APP_KEY] = {','  window[APP_KEY] = { __test:{addProceduresForPatient,resolveResponsibleDoctor,doctorRequirementFields},'), context);

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
(async () => {
  await delay(20);
  const app = windowObject.__FONET_BULK_CLINICAL_PROCEDURE__;
  if (!app) throw new Error("Uygulama nesnesi oluşmadı.");
  if (app.version !== "1.0.5") throw new Error(`Yanlış uygulama sürümü: ${app.version}`);
  if (app.state.patients.length !== 2) throw new Error("Hasta listesi okunmadı.");
  if (![...app.state.catalog.values()].every((item) => item.valid)) throw new Error("Dört hizmet kodu doğrulanmadı.");

  const firstScroller = document.getElementById("fki-list-scroll");
  firstScroller.scrollTop = 321;
  firstScroller.scrollLeft = 47;
  app.refresh();
  const restoredScroller = document.getElementById("fki-list-scroll");
  if (restoredScroller.scrollTop !== 321 || restoredScroller.scrollLeft !== 47) throw new Error("Liste kaydırma konumu korunmadı.");

  const first = app.state.patients[0];
  const second = app.state.patients[1];
  Object.values(first.procedures).forEach((item) => { item.selected = true; });
  second.procedures.foley.selected = true;
  second.procedures.apse.selected = true;
  app.state.attested = true;
  document.getElementById("fki-attestation").checked = true;
  await document.getElementById("fki-send").onclick();

  if (!first.procedures.foley.locked || first.procedures.foley.selected) throw new Error("Son 72 saatteki Foley kaydı engellenmedi.");
  if (!first.procedures.apse.locked || first.procedures.apse.selected) throw new Error("Bugünkü apse yüzeyel kaydı engellenmedi.");
  if (first.procedures.ng.status !== "kaydedildi" || first.procedures.pansuman.status !== "kaydedildi") throw new Error("Süresi geçmiş/günlük uygun işlemler kaydedilmedi.");

  const sentCodes = addBodies.flat(2).map((item) => String(item.makroKodu)).sort();
  const sentDates = checkBodies.flat(2).map((item) => String(item?.hastaHizmet?.istemTarihi || ""));
  if (!sentDates.length || !sentDates.every((value) => /^\d{2}\.\d{2}\.\d{4} \d{2}:\d{2}:\d{2}$/.test(value))) {
    throw new Error(`FONET tarih biçimi yanlış: ${sentDates.join(", ")}`);
  }
  if (sentDates.some((value) => /T|Z/.test(value))) throw new Error("Tarih ISO T/Z eki içeriyor.");
  const checkedItems = checkBodies.flat(2);
  if (!checkedItems.every((item) => item.fromTopluIstem === true && item.engelOrani === 0 && item.hastaHizmet.yapanBirim === null && item.hastaHizmet.yapanPersonel?.id === (item.hastaHizmet.birimSevk.id===8001?101:202))) {
    throw new Error("FONET kural kontrolü gövdesi gerçek Toplu Giriş isteğiyle eşleşmiyor.");
  }
  const expected = ["530030", "530310", "530340", "530580"].sort();
  if (JSON.stringify(sentCodes) !== JSON.stringify(expected)) throw new Error(`Gönderilen kodlar yanlış: ${sentCodes.join(", ")}`);
  if (sentCodes.includes("910190")) throw new Error("Debridman kodu gönderildi.");
  if (alerts.length) throw new Error(`Beklenmeyen uyarı: ${alerts.join(" | ")}`);
  console.log("PASS: Kod doğrulama, 72 saat/günlük mükerrer engeli ve yalnızca elle seçilen uygun işlemlerin toplu kaydı başarılı.");
  const assert=require('node:assert/strict');
  for(const item of addBodies.flat()) assert.equal(item.hastaHizmet.yapanPersonel.id,item.hastaHizmet.birimSevk.id===8001?101:202);
  assert.ok(document.getElementById('fonet-toplu-klinik-islem-guvenli').innerHTML.includes('TEST UZMAN BIR'));
  console.log('PASS: Her hasta kendi kayıtlı uzmanıyla kontrol edilir ve kaydedilir; iki hasta birbirine karışmaz.');
  const helper=app.__test,procedure={key:'pansuman',code:'530580',name:'TEST_PANSUMAN'};
  const before=addBodies.length;
  doctorMode='missing';await assert.rejects(helper.addProceduresForPatient(first,[procedure]),/sorumlu uzmanı bulunamadı/);
  assert.equal(addBodies.length,before);
  console.log('PASS: Uzman kimliği bulunamazsa giriş yapılmaz; kullanıcı oturumu doktor yerine kullanılmaz.');
  doctorMode='wrongPatient';await assert.rejects(helper.addProceduresForPatient(first,[procedure]),/eşleşmedi/);assert.equal(addBodies.length,before);
  console.log('PASS: Başka hastanın sevkinden uzman alınamaz.');
  doctorMode='normal';await helper.resolveResponsibleDoctor(first);
  doctorMode='changed';await assert.rejects(helper.addProceduresForPatient(first,[procedure]),/değişmiş/);assert.equal(addBodies.length,before);
  console.log('PASS: Ön kontrolden sonra sorumlu uzman değişirse hasta için giriş durur.');
  doctorMode='normal';await helper.resolveResponsibleDoctor(first);
  ruleMode='extra';await assert.rejects(helper.addProceduresForPatient(first,[procedure]),/Ek zorunlu alan/);assert.equal(addBodies.length,before);
  console.log('PASS: Uzman alanının doldurulması diğer zorunlu alanları devre dışı bırakmaz.');
  ruleMode='otherDoctor';await assert.rejects(helper.addProceduresForPatient(first,[procedure]),/sorumlu uzmanıyla eşleşmiyor/);assert.equal(addBodies.length,before);
  console.log('PASS: Sunucu farklı personel döndürürse giriş yapılmaz.');
  assert.throws(()=>helper.doctorRequirementFields({personelZorunluTuru:2},{id:101}),/farklı personel türü/);
  console.log('PASS: Hemşire veya diğer personel gerektiren işleme doktor zorla atanmaz.');
  ruleMode='omitDoctor';await helper.addProceduresForPatient(first,[procedure]);
  assert.equal(addBodies.at(-1)[0].hastaHizmet.yapanPersonel.id,101);
  console.log('PASS: Kural servisi personel alanını yanıtta boş döndürse de doğrulanmış uzman kayıt isteğinde korunur.');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
