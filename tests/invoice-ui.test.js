'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{JSDOM}=require('jsdom');
test('invoice editor totals, blank rows, validation, search and print size use the approved template',async()=>{
 const dom=new JSDOM('<html><head></head><body><main id="invoiceArea"></main><dialog id="receptionDetailModal"></dialog><button id="invoicesModule"></button></body></html>',{runScripts:'outside-only',url:'https://test.invalid'}),w=dom.window,$=id=>w.document.getElementById(id),calls=[];
 const fixture={id:'8e095d4f-396f-432b-9429-e64b5f01bdb4',number:1024,receptionNumber:208,version:1,invoiceDate:'2026-12-21T08:30:00Z',customerName:'مشتری',phone:'09121234567',model:'پژو ۲۰۷',plate:'۱۲ ب ۳۴۵',status:'draft',items:[{type:'service',title:'پولیش',quantity:1,unitPrice:4500000,amount:4500000},{type:'service',title:'صفرشویی',quantity:1,unitPrice:1500000,amount:1500000}],subtotal:6000000,discount:500000,total:5500000,draftPaid:3000000,paid:0,remaining:5500000,notes:'<script>unsafe</script>',payments:[],events:[]};
 w.currentUser={invoiceAccess:true,invoiceEdit:true};w.esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));w.persianDateParts=()=>({year:1405,month:'09',day:30});w.fmtDate=()=>'';w.api=async url=>{calls.push(url);return url.includes('/catalog')?[]:url.includes('?')?{items:[fixture],total:1}:fixture;};w.showModule=()=>{};w.toast=()=>{};w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};w.HTMLDialogElement.prototype.close=function(){this.open=false;};
 try{
 for(const file of ['invoice-math.js','invoice.js'])w.eval(fs.readFileSync(path.resolve(__dirname,'..',file),'utf8'));
 await w.loadInvoices();await w.document.querySelector('[data-bi-open]').onclick();
 assert.equal($('biDetail').querySelectorAll('tbody tr').length,5);assert.equal($('biDetail').querySelector('script'),null);assert.match($('biDetail').textContent,/۲۰۸/);
 assert.equal($('biDetail').querySelector('.bi-paper-head').children[0].className,'bi-logo-wrap');
 assert.equal($('biDetail').querySelector('.bi-bottom').children[0].className,'bi-notes');
 await $('biEdit').onclick();const f=$('biForm');assert.equal($('biLines').querySelectorAll('tr').length,5);assert.match($('biRemaining').textContent,/۲٬۵۰۰٬۰۰۰/);
 const first=$('biLines').querySelector('.bi-line');first.querySelector('[data-line="quantity"]').value='۱٫۰۰۱';first.querySelector('[data-line="unitPrice"]').value='۵۰۰';f.elements.discount.value='0';f.elements.draftPaid.value='0';first.querySelector('input').dispatchEvent(new w.Event('input'));assert.equal(first.querySelector('output').textContent,'۵۰۱');assert.match($('biSubtotal').textContent,/۱٬۵۰۰٬۵۰۱/);
 f.elements.draftPaid.value='99999999';f.elements.draftPaid.dispatchEvent(new w.Event('input'));assert.equal($('biRemaining').textContent,'—');assert.match($('biTotals').textContent,/دریافتی/);
 $('biAddRow').click();assert.equal($('biLines').querySelectorAll('tr').length,5);assert.equal($('biLines').querySelectorAll('.bi-line').length,3);$('biLines').querySelector('.bi-line .bi-remove').click();assert.equal($('biLines').querySelectorAll('tr').length,5);
 $('biPaperSize').value='A5';$('biPaperSize').dispatchEvent(new w.Event('change'));assert.ok([...w.document.querySelectorAll('.bi-paper')].every(p=>p.dataset.size==='A5'));
 $('biSearch').value='۰۹۱۲';$('biSearch').dispatchEvent(new w.Event('input'));await new Promise(r=>setTimeout(r,360));assert.match(decodeURIComponent(calls.at(-1)),/q=۰۹۱۲/);
 }finally{dom.window.close();}
});
