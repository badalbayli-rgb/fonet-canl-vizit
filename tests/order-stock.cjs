const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync(require('node:path').join(__dirname,'../fonet-order-kopyala.js'),'utf8');
const ctx=vm.createContext({console,location:{origin:'http://example.test'},window:{},document:{},URLSearchParams});
vm.runInContext(source.replace('  makePanel();','  globalThis.api={prepareStockTransfer,exactEquivalent,productSignature,sendTransferEntries,checkedResult,apiFailure,fetchOrdersForBirimSevk,transferIdentity,prepareRows,transferTomorrow,draftFromRow,readFonetDepotContext,refreshDepotChoices,state,setContexts:fn=>allContexts=fn,setRequest:fn=>apiRequest=fn,setRead:fn=>fetchOrdersForBirimSevk=fn,setSelected:fn=>directSelectedSevkScan=fn};'),ctx);
const run=s=>vm.runInContext(s,ctx),api=ctx.api;
Object.defineProperties(ctx,{apiRequest:{set:api.setRequest},fetchOrdersForBirimSevk:{set:api.setRead},directSelectedSevkScan:{set:api.setSelected}});
let groups=0;
const test=async(name,fn)=>{await fn();groups++;console.log('PASS '+name);};
const stock=(id,extra={})=>({stokId:id,stokAdi:'MARKA'+id+' 500 MG TABLET',depoId:7,birimId:10,birimAdi:'Adet',birimCarpani:1,kalan:50,rezervMiktar:0,etkenListesi:'SENTETIK_ETKEN_A 500/mg',ilacKullanimSekli:1,...extra});
const row=(id,extra={})=>({id:1000+id,stok:{id,adi:'MARKA'+id+' 500 MG TABLET'},depo:{id:7},birim:{id:10},birimCarpani:1,birimSevk:{id:1234},doz:'1x1',miktar:1,ilacKullanimSekli:1,...extra});
function stockServer(catalog,native={}){
  api.state.stockMetadata={};
  const requests=[];
  ctx.apiRequest=async(path,method,params)=>{
    requests.push({path,method,params});assert.equal(method,'GET');
    const filter=JSON.parse(params.filter)[0];
    if(path.includes('ListMuadil/')) return {data:native[filter.value]||[]};
    if(path.includes('getKayitMalzemeList/')) {
      if(filter.property==='etkenMaddesiFiltrelenecekStokId') return {data:native[filter.value] || []};
      return {data:catalog.filter(s=>filter.value.includes(s.stokId))};
    }
    throw Error('Unexpected read '+path);
  };
  return requests;
}
async function main(){
await test('Muadil requires matching ingredient, strength, full concentration, form, route, unit and release',()=>{
  assert.equal(api.exactEquivalent(stock(1),stock(2)),true);
  for(const change of [
    {etkenListesi:'B'}, {etkenListesi:''}, {stokAdi:'B 250 MG TABLET'},
    {stokAdi:'B 500 MG KAPSUL'}, {stokAdi:'B 500 MG TABLET SR'}, {ilacKullanimSekli:2},
    {birimAdi:'ml'}, {birimCarpani:2},{stokAdi:'B TABLET'}]) {
    assert.equal(api.exactEquivalent(stock(1),stock(2,change)),false,JSON.stringify(change));
  }
  assert.equal(api.exactEquivalent(stock(1,{stokAdi:'A 500 MG/ML SOLUSYON'}),stock(2,{stokAdi:'B 500 MG SOLUSYON'})),false);
  assert.equal(api.exactEquivalent(stock(1,{stokAdi:'A 10 MG 20 MG TABLET'}),stock(2,{stokAdi:'B 20 MG 10 MG TABLET'})),false);
  assert.equal(api.exactEquivalent(stock(1,{etkenListesi:'TEST_A'}),stock(2,{etkenListesi:'TEST_B'})),false);
});
await test('Out-of-stock brand uses native, in-depot exact muadil; original order and dose are preserved',async()=>{
  const a=stock(1,{kalan:0}),b=stock(2),original=row(1,{__foyEditedDose:'2x1',aciklama:'TEST_NOTU'});
  const requests=stockServer([a,b],{1:[b]});
  const plan=await api.prepareStockTransfer([original],'1234','16.12.2026');
  assert.equal(plan.entries.length,1);assert.equal(plan.replacements.length,1);
  assert.equal(plan.entries[0].draft.stok.id,2);assert.equal(plan.entries[0].draft.doz,'2x1');
  assert.equal(plan.entries[0].draft.aciklama,'TEST_NOTU');assert.equal(original.stok.id,1);
  assert.ok(requests.some(r=>JSON.parse(r.params.filter)[0].property==='etkenMaddesiFiltrelenecekStokId'));
});
await test('One unavailable medicine does not discard available medicines or follow-up orders',async()=>{
  stockServer([stock(1,{kalan:0}),stock(3)]);
  const plan=await api.prepareStockTransfer([row(1),row(3),{turu:2,birimSevk:{id:1234},eorderTakipDirektif:{id:55},aciklama:'SENTETIK_TAKIP'}],'1234','16.12.2026');
  assert.equal(plan.entries.length,2);assert.equal(plan.skipped.length,1);
});
await test('Unknown stock, wrong warehouse, insufficient stock and incomplete muadil proof are skipped',async()=>{
  for(const candidate of [stock(2,{depoId:8}),stock(2,{kalan:0}),stock(2,{etkenListesi:'B'}),stock(2,{stokAdi:'B 250 MG TABLET'})]){
    stockServer([stock(1,{kalan:0}),candidate],{1:[candidate]});
    assert.equal((await api.prepareStockTransfer([row(1)],'1234','16.12.2026')).entries.length,0);
  }
  stockServer([stock(1,{kalan:''})]);
  assert.equal((await api.prepareStockTransfer([row(1)],'1234','16.12.2026')).entries.length,0);
  assert.equal((await api.prepareStockTransfer([row(1,{depo:null})],'1234','16.12.2026')).entries.length,0);
});
await test('Repeated medicines reserve cumulative quantity and preserve distinct order IDs',async()=>{
  stockServer([stock(1,{kalan:1})]);
  const plan=await api.prepareStockTransfer([row(1),row(1,{id:2001})],'1234','16.12.2026');
  assert.equal(plan.entries.length,1);assert.equal(plan.skipped.length,1);
  assert.equal(api.prepareRows([row(1),row(1,{id:2001})]).length,2);
});
await test('Another encounter cannot enter a transfer plan',async()=>{
  await assert.rejects(api.prepareStockTransfer([row(1,{birimSevk:{id:9999}})],'1234','16.12.2026'),/başka hasta/);
});
await test('Selected dispensing depot overrides historical depot and keeps in-stock original medicines',async()=>{
  const catalog=Array.from({length:8},(_,i)=>stock(i+1,{depoId:8,birimId:100+i}));
  const requests=stockServer(catalog);
  const plan=await api.prepareStockTransfer(catalog.map(x=>row(x.stokId)),'1234','16.12.2026',{depotId:'8',depotName:'TEST_ECZANE',depots:[{id:'7'},{id:'8'}]});
  assert.equal(plan.entries.length,8);assert.equal(plan.skipped.length,0);assert.equal(plan.replacements.length,0);
  assert.ok(plan.entries.every(x=>x.draft.depo.id===8));assert.equal(plan.depots.length,8);
  assert.ok(!requests.some(r=>JSON.parse(r.params.filter)[0].property==='etkenMaddesiFiltrelenecekStokId'));
});
await test('Etken Listesi finds another brand with its own unit ID while retaining order route',async()=>{
  const old=stock(1,{kalan:0});
  const next=stock(2,{depoId:8,birimId:999,ilacKullanimSekli:undefined});
  stockServer([old,next],{1:[next]});
  const plan=await api.prepareStockTransfer([row(1)],'1234','16.12.2026',{depotId:'8',depotName:'TEST_ECZANE',depots:[{id:'7'},{id:'8'}]});
  assert.equal(plan.entries.length,1);assert.equal(plan.replacements.length,1);
  assert.equal(plan.entries[0].draft.stok.id,2);assert.equal(plan.entries[0].draft.birim.id,999);
  assert.equal(plan.entries[0].draft.depo.id,8);assert.equal(plan.entries[0].draft.ilacKullanimSekli,1);
  assert.ok(plan.ingredients[0].includes('SENTETIK_ETKEN_A'));
});
await test('An oral tablet cannot replace an injectable even when the ingredient text is equal',async()=>{
  const old=stock(1,{kalan:0,stokAdi:'TEST_A 10 MG/2 ML AMPUL'});
  const tablet=stock(2,{stokAdi:'TEST_B 10 MG TABLET',ilacKullanimSekli:undefined});
  stockServer([old,tablet],{1:[tablet]});
  assert.equal((await api.prepareStockTransfer([row(1)],'1234','16.12.2026')).entries.length,0);
});
await test('Missing source etken metadata remains unknown, not a no-stock assertion',async()=>{
  stockServer([]);
  const plan=await api.prepareStockTransfer([row(1)],'1234','16.12.2026',{depotId:'8'});
  assert.equal(plan.entries.length,0);assert.ok(plan.skipped[0].includes('Etken Listesi'));
});
await test('HTTP 200 application rejection is an error; auth and unparseable failures remain uncertain',()=>{
  assert.throws(()=>api.checkedResult({data:{exception:{message:'Stok yok'}}}),/Stok yok/);
  assert.equal(api.apiFailure(500,JSON.stringify({exception:{message:'Stok yok'}})).rejected,true);
  assert.ok(!api.apiFailure(403,JSON.stringify({exception:{message:'Yetki'}})).rejected);
  assert.ok(!api.apiFailure(500,'Timeout').rejected);
});
let sent,live;
function sender(mode){
  sent=[];live=[];
  ctx.directSelectedSevkScan=()=> '1234';
  ctx.fetchOrdersForBirimSevk=async()=>JSON.parse(JSON.stringify(live));
  ctx.apiRequest=async(path,method,payload)=>{
    assert.equal(payload.eorderList.length,1);sent.push(payload.eorderList[0]);
    const draft=payload.eorderList[0];
    if(mode==='reject'&&draft.stok.id===1) return {exception:{message:'Depoda yok'}};
    if(mode==='unknown') throw Error('Bağlantı koptu');
    live.push({...draft,id:100+live.length,stok:{...draft.stok,adi:'SENTETIK'}});
    if(mode==='savedThenTimeout') throw Error('Bağlantı koptu');
    return {success:true};
  };
}
const entries=[1,2].map(id=>({row:row(id),draft:api.draftFromRow(row(id),'16.12.2026','1234'),label:'TEST '+id}));
await test('A definite rejected row is reported and the next row still transfers',async()=>{
  sender('reject');const report=await api.sendTransferEntries(entries,'1234','16.12.2026',[]);
  assert.equal(sent.length,2);assert.equal(report.failed.length,1);assert.equal(report.sent.length,1);assert.equal(report.uncertain.length,0);
});
await test('Timeout after save is confirmed by reread and never resubmitted',async()=>{
  sender('savedThenTimeout');const report=await api.sendTransferEntries(entries,'1234','16.12.2026',[]);
  assert.equal(sent.length,2);assert.equal(report.sent.length,2);
});
await test('Unknown save outcome stops remaining writes without blind retry',async()=>{
  sender('unknown');const report=await api.sendTransferEntries(entries,'1234','16.12.2026',[]);
  assert.equal(sent.length,1);assert.equal(report.sent.length,0);assert.equal(report.uncertain.length,1);
});
await test('Already present stock is not copied even when its display brand differs',async()=>{
  sender('ok');const report=await api.sendTransferEntries([entries[0]],'1234','16.12.2026',[row(1,{stok:{id:1,adi:'BASKA_GOSTERIM'}})]);
  assert.equal(sent.length,0);assert.equal(report.existing.length,1);
});
await test('Changing selected patient prevents any writes',async()=>{
  sender('ok');ctx.directSelectedSevkScan=()=> '9999';
  const report=await api.sendTransferEntries(entries,'1234','16.12.2026',[]);
  assert.equal(sent.length,0);assert.equal(report.uncertain.length,1);
});
await test('Read failure after earlier saves retains the partial report and stops the rest',async()=>{
  sender('ok');let reads=0;
  ctx.fetchOrdersForBirimSevk=async()=>{if(++reads===3)throw Error('Read failed');return JSON.parse(JSON.stringify(live));};
  const report=await api.sendTransferEntries(entries,'1234','16.12.2026',[]);
  assert.equal(sent.length,1);assert.equal(report.sent.length,1);assert.equal(report.uncertain.length,1);
});
await test('Transfer UI prevents double submission and cancel restores controls without writes',async()=>{
  const controls=[{disabled:false},{disabled:false}],status={textContent:''};
  ctx.document.getElementById=id=>id.startsWith('fonet-order-kopyala-') ? {querySelectorAll:()=>controls} :
    id.startsWith('foy-source-date') ? {value:'2026-12-15'} : id.startsWith('foy-target-date') ? {value:'2026-12-16'} : id.startsWith('foy-depot') ? {value:''} : null;
  api.state.rows=api.prepareRows([row(1)]);api.state.birimSevkId='1234';api.state.expectedCount=1;
  api.state.selectedKeys=new Set(api.state.rows.map(r=>r.__foySelectionId));
  api.state.selectionSignature=api.state.rows.map(r=>r.__foySelectionId).join('\n');
  ctx.directSelectedSevkScan=()=> '1234';ctx.fetchOrdersForBirimSevk=async()=>[];
  const requests=stockServer([stock(1)]);
  let release;const gate=new Promise(resolve=>release=resolve);
  api.setRead(async()=>{await gate;return [];});
  ctx.confirm=()=>false;ctx.alert=()=>{throw Error('Unexpected alert');};
  const pending=api.transferTomorrow();
  assert.equal(api.state.transferBusy,true);assert.ok(controls.every(c=>c.disabled));
  await api.transferTomorrow();
  assert.equal(api.state.transferBusy,true);
  release();await pending;
  assert.equal(api.state.transferBusy,false);assert.ok(controls.every(c=>!c.disabled));
  assert.ok(requests.every(r=>r.method==='GET'));
});
await test('Visible FONET depot selection is imported and manual depot choice is preserved',async()=>{
  const records=[{data:{id:7,adi:'TEST_KAYNAK'}},{data:{id:8,adi:'TEST_HEDEF'}}];
  const grid={name:'gridlistDepoListesi',getStore:()=>({getRange:()=>records}),isVisible:()=>true,getSelectionModel:()=>({getSelection:()=>[records[1]]})};
  api.setContexts(()=>[{Ext:{ComponentManager:{all:{items:[grid]}}}}]);
  const select={value:'',dataset:{},innerHTML:''};
  ctx.document.getElementById=id=>id.startsWith('foy-depot')?select:null;
  api.setRequest(async()=>({data:records.map(r=>r.data)}));
  await api.refreshDepotChoices();
  assert.equal(select.value,'8');assert.ok(select.innerHTML.includes('TEST_HEDEF'));
  select.value='7';select.dataset.manual='1';await api.refreshDepotChoices();assert.equal(select.value,'7');
});
console.log(groups+' order-stock regression groups passed');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
