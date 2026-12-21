/* Shared invoice arithmetic: quantities in thousandths, money in whole tomans. */
(function(root,factory){const math=factory();if(typeof module==='object'&&module.exports)module.exports=math;else root.InvoiceMath=math;})(typeof globalThis==='object'?globalThis:this,function(){
 'use strict';
 const MAX=1e15;
 function parseNumber(value){
  if(typeof value==='number')return Number.isFinite(value)?value:NaN;
  if(typeof value!=='string')return NaN;
  const s=value.trim().replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/٫/g,'.');
  if(!/^-?(?:\d+|\d{1,3}(?:[,٬]\d{3})+)(?:\.\d+)?$/.test(s))return NaN;
  return Number(s.replace(/[,٬]/g,''));
 }
 function money(value){const n=parseNumber(value);return Number.isSafeInteger(n)&&n>=0&&n<=MAX?n:null;}
 function qty(value){const n=parseNumber(value);return Number.isFinite(n)&&n>0&&n<=1e6&&Math.abs(n*1000-Math.round(n*1000))<0.00001?Math.round(n*1000)/1000:null;}
 function lineAmount(quantity,unitPrice){const q=qty(quantity),p=money(unitPrice);if(q===null||p===null)return null;const result=(BigInt(Math.round(q*1000))*BigInt(p)+500n)/1000n;return result<=BigInt(MAX)?Number(result):null;}
 function calculate(items,discount=0,paid=0){
  if(!Array.isArray(items)||!items.length||items.length>100)throw Error('بین ۱ تا ۱۰۰ ردیف ثبت کنید.');
  let subtotal=0;const amounts=items.map(row=>{const amount=lineAmount(row.quantity,row.unitPrice);if(amount===null)throw Error('تعداد مثبت با حداکثر سه رقم اعشار و مبلغ واحد صحیح و نامنفی وارد کنید.');subtotal+=amount;if(!Number.isSafeInteger(subtotal)||subtotal>MAX)throw Error('مبلغ فاکتور از حد مجاز بیشتر است.');return amount;});
  const d=money(discount),p=money(paid);if(d===null||d>subtotal)throw Error('تخفیف معتبر نیست یا از جمع فاکتور بیشتر است.');
  const total=subtotal-d;if(p===null||p>total)throw Error('دریافتی معتبر نیست یا از مبلغ فاکتور بیشتر است.');
  return {amounts,subtotal,discount:d,total,paid:p,remaining:total-p};
 }
 return {parseNumber,money,qty,lineAmount,calculate};
});
