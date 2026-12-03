const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8');
const code=fs.readFileSync('script.js','utf8');
const keys=[...new Set([...html.matchAll(/data-i="([^"]+)"/g)].map(x=>x[1]))];
function page(storage={},browser='cs-CZ',search='',denyStorage=false) {
 const nodes=keys.map(k=>({dataset:{i:k},textContent:'',...(k==='openApp'?{tagName:'A',href:'https://kiein-roland-monteurbericht.roland-bremer.chatgpt.site/'}:{})}));
 const els={lang:{value:'de',addEventListener(ev,fn){this.change=fn}},
 runDemo:{addEventListener(ev,fn){this.click=fn}},
 scenarioSelect:{value:'door'},demoResult:{textContent:'',dataset:{}},
 year:{textContent:''}};
 const document={documentElement:{lang:'de'},querySelectorAll(selector){return selector==='[data-i]'?nodes:[]},getElementById(id){return els[id]},addEventListener(ev,fn){if(ev==='DOMContentLoaded')this.ready=fn}};
 const localStorage={getItem(k){if(denyStorage) throw Error('denied'); return storage[k]??null},setItem(k,v){if(denyStorage) throw Error('denied'); storage[k]=v}};
 const location=new URL('/kiein-roland-website/'+search,'https://preview.example');
 const history={state:null,replaceState(_state,_title,url){location.href=String(url)}};
 const context={document,localStorage,navigator:{language:browser},location,history,URL,URLSearchParams,Date,console};
 vm.createContext(context);vm.runInContext(code,context);document.ready();
 return {context,document,els,nodes,storage};
}
test('all public translation keys translated in CZ, DE and EN',()=>{
 for(const lang of ['cs','de','en']){
  const p=page({},lang+'-CZ');
  assert.equal(p.document.documentElement.lang,lang);
  assert.equal(p.nodes.length,keys.length);
  assert.ok(p.nodes.every(n=>n.textContent.length>0));
 }
});
test('Czech selection persists across reload even on German browser',()=>{
 const storage={};const a=page(storage,'de-DE');
 a.els.lang.value='cs';a.els.lang.change();
 const b=page(storage,'de-DE');
 assert.equal(b.document.documentElement.lang,'cs');
 assert.equal(b.els.lang.value,'cs');
});
test('language switch translates simulated result and does not reset to German',()=>{
 const p=page({},'cs-CZ');p.els.runDemo.click();
 assert.match(p.els.demoResult.textContent,/Událost/);
 p.els.lang.value='en';p.els.lang.change();
 assert.match(p.els.demoResult.textContent,/Door event/);
 p.els.lang.value='cs';p.els.lang.change();
 assert.match(p.els.demoResult.textContent,/Událost/);
});
test('unsupported stored language never changes to German unexpectedly',()=>{
 const p=page({'kiein-roland-language-v1':'xx'},'cs-CZ');
 assert.equal(p.document.documentElement.lang,'cs');
});
test('storage denied does not crash',()=>{
 const p=page({},'cs-CZ');
 Object.defineProperty(p.context,'localStorage',{value:{getItem(){throw Error('denied')},setItem(){throw Error('denied')}}});
 assert.doesNotThrow(()=>vm.runInContext("setLanguage('cs')",p.context));
});
test('when storage throws, a valid selection survives via URL without dropping query or fragment',()=>{
 const first=page({},'de-DE','?lang=de&source=preview#pricing',true);
 first.els.lang.value='cs';
 first.els.lang.change();
 assert.equal(first.context.location.search,'?lang=cs&source=preview');
 assert.equal(first.context.location.hash,'#pricing');
 const next=page({},'de-DE',first.context.location.search+first.context.location.hash,true);
 assert.equal(next.els.lang.value,'cs');
 next.els.lang.value='xx';
 next.els.lang.change();
 assert.equal(next.context.location.search,'?lang=cs&source=preview');
 assert.equal(next.document.documentElement.lang,'cs');
});
test('invalid change cannot override selected language',()=>{
 const p=page({},'cs-CZ');
 assert.equal(vm.runInContext("setLanguage('ru')",p.context),false);
 assert.equal(p.document.documentElement.lang,'cs');
});

test('field report app link resolves to the official Sites origin and is translated',()=>{
 assert.match(html,/href="https:\/\/kiein-roland-monteurbericht\.roland-bremer\.chatgpt\.site\/" data-i="openApp"/);
 for(const [lang,label] of [['de','Monteurbericht öffnen'],['cs','Otevřít montážní protokol'],['en','Open field report app']]){
  const view=page({},lang);
  const appLink=view.nodes.find(node=>node.dataset.i==='openApp');
  assert.equal(appLink.textContent,label);
  assert.equal(new URL(appLink.href).searchParams.get('lang'),lang);
 }
});

test('company enquiries and existing support and legal routes remain available before checkout',()=>{
 assert.match(html,/href="mailto:avatecaufzuege@gmail.com\?subject=KIein%20Roland%20B2B" data-i="teamInquiry"/);
 for(const [path,key] of [['kontakt','supportLink'],['impressum','imprintLink'],['datenschutz','privacyLink']]){
  assert.ok(html.includes('https://kiein-roland-monteurbericht.roland-bremer.chatgpt.site/'+path+'" data-i="'+key+'"'));
 }
});

const pricing = html.match(/<section\b[^>]*\bid="pricing">([\s\S]*?)<\/section>/)[1];

test('net EUR preview separates one-time access and monthly plans; labels are consistent across all language views', () => {
  const approvedPlans = [
    ['test', 2, 'sevenDays'],
    ['solo', 20, 'month'],
    ['team-5', 89, 'month'],
    ['team-10', 159, 'month'],
    ['team-20', 289, 'month'],
    ['business-50', 649, 'month'],
    ['owner-start', 29, 'month'],
    ['owner-25', 99, 'month'],
    ['owner-100', 299, 'month'],
    ['owner-250', 599, 'month'],
  ];
  const cards = [...pricing.matchAll(/<article class="price" data-plan="([^"]+)">([\s\S]*?)<\/article>/g)];
  const displayedPlans = cards.map(([, plan, card]) => {
    const [, amount, interval] = card.match(/class="amount">(\d+) € <small data-i="(sevenDays|month)">/);
    return [plan, Number(amount), interval];
  });
  assert.deepEqual(displayedPlans, approvedPlans);
  assert.match(cards[0][2], /Einmaliger Zugang für 7 Tage\. Keine automatische Verlängerung\./);
  const disclosures = {
    de: [/EUR netto/, /Einmaliger Zugang.*Keine automatische Verlängerung/, 'für 7 Tage', '/ Monat'],
    cs: [/EUR bez DPH/, /Jednorázový přístup.*Bez automatického prodloužení/, 'na 7 dní', '/ měsíc'],
    en: [/EUR, exclusive of applicable VAT/, /One-time access.*No automatic renewal/, 'for 7 days', '/ month'],
  };
  for (const [language, [tax, oneTime, sevenDays, month]] of Object.entries(disclosures)) {
    const localized = Object.fromEntries(page({}, language).nodes.map(node => [node.dataset.i, node.textContent]));
    assert.match(localized.pricingText, tax);
    assert.match(localized.testDesc, oneTime);
    assert.equal(localized.sevenDays, sevenDays);
    assert.doesNotMatch(localized.testDesc, /Wochenabo|předplatné|subscription/i);
    assert.equal(localized.month, month);
    assert.match(localized.soloDesc, /^1 /);
    assert.match(localized.pricingFine, /50.*250/);
  }
});

test('pricing offers only the existing enquiry, with no checkout actions or payment identifiers', () => {
  const links = [...pricing.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map(([, href]) => href);
  assert.deepEqual(links, ['mailto:avatecaufzuege@gmail.com?subject=KIein%20Roland%20B2B']);
  assert.doesNotMatch(pricing, /<(?:form|button|iframe)\b/i);
  assert.doesNotMatch(html + code, /buy\.stripe\.com|checkout\.stripe\.com|price_[a-z0-9]+/i);
});
