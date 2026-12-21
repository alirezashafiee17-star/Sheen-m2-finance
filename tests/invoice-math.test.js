'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),m=require('../invoice-math');
test('approved invoice example and Persian numeric inputs reconcile',()=>{
 const t=m.calculate([{quantity:'۱',unitPrice:'۴٬۵۰۰٬۰۰۰'},{quantity:'١',unitPrice:'1,500,000'}],'۵۰۰۰۰۰','۳۰۰۰۰۰۰');
 assert.deepEqual(t,{amounts:[4500000,1500000],subtotal:6000000,discount:500000,total:5500000,paid:3000000,remaining:2500000});
 assert.equal(m.qty('۱٫۲۵'),1.25);
});
test('fractional quantities round once per row with exact half-toman rounding',()=>{
 assert.equal(m.lineAmount(1.001,500),501); // float multiplication produces 500.49999999999994
 assert.equal(m.lineAmount(0.005,100),1);
 assert.equal(m.lineAmount(0.004,100),0);
 const t=m.calculate([{quantity:0.005,unitPrice:100},{quantity:0.005,unitPrice:100}],0,1);assert.equal(t.subtotal,2);assert.equal(t.remaining,1);
 for(let q=1;q<=1000;q+=7){const p=q*37;assert.equal(m.lineAmount(q/1000,p),Math.floor((q*p+500)/1000));}
});
test('invalid inputs, overpayment, excessive discounts, precision and overflow reject',()=>{
 for(const v of ['', ' ', true, false, [], {}, null,NaN,Infinity,'1/0','1e3','1,2','12abc'])assert.equal(Number.isNaN(m.parseNumber(v)),true,String(v));
 for(const quantity of [0,-1,0.0001,1000001])assert.throws(()=>m.calculate([{quantity,unitPrice:100}]));
 for(const unitPrice of [-1,0.1,1e16])assert.throws(()=>m.calculate([{quantity:1,unitPrice}]));
 assert.throws(()=>m.calculate([{quantity:1,unitPrice:100}],101,0));assert.throws(()=>m.calculate([{quantity:1,unitPrice:100}],0,101));
 assert.throws(()=>m.calculate([{quantity:1e6,unitPrice:1e15}]));
 assert.equal(m.calculate([{quantity:1,unitPrice:100}],100,0).remaining,0);
 assert.equal(m.calculate([{quantity:1,unitPrice:100}],0,100).remaining,0);
});
