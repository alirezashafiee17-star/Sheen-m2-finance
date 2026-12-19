const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const b64uToBytes=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-s.length%4)%4)),c=>c.charCodeAt(0));
const bytesToB64u=b=>{let s='';for(const x of new Uint8Array(b))s+=String.fromCharCode(x);return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
const webauthnJSON=v=>{if(v.toJSON)return v.toJSON();const response={clientDataJSON:bytesToB64u(v.response.clientDataJSON)};if(v.response.attestationObject){response.attestationObject=bytesToB64u(v.response.attestationObject);response.transports=v.response.getTransports?.()||[]}else{response.authenticatorData=bytesToB64u(v.response.authenticatorData);response.signature=bytesToB64u(v.response.signature);response.userHandle=v.response.userHandle?bytesToB64u(v.response.userHandle):null}return{id:v.id,rawId:bytesToB64u(v.rawId),type:v.type,response,clientExtensionResults:v.getClientExtensionResults(),authenticatorAttachment:v.authenticatorAttachment||undefined}};
function addPasskeyButtons(){if(!$('#passkeyLoginBtn')){const b=document.createElement('button');b.id='passkeyLoginBtn';b.className='ghost save';b.textContent='ورود با Face ID / Passkey';b.style.display='none';$('#loginBtn').after(b);b.onclick=passkeyLogin}if(!$('#registerPasskey')){const b=document.createElement('button');b.id='registerPasskey';b.className='ghost small-btn';b.textContent='فعال‌سازی Face ID / Passkey';b.style.display='none';$('.header-actions').prepend(b);b.onclick=registerPasskey}}
async function registerPasskey(){try{const o=await api('/auth/passkey/register/options',{method:'POST'});o.challenge=b64uToBytes(o.challenge).buffer;o.user.id=b64uToBytes(o.user.id).buffer;o.excludeCredentials=(o.excludeCredentials||[]).map(x=>({...x,id:b64uToBytes(x.id).buffer}));const c=await navigator.credentials.create({publicKey:o});await api('/auth/passkey/register',{method:'POST',body:JSON.stringify(webauthnJSON(c))});toast('Face ID / Passkey فعال شد')}catch(e){toast(e.message||'ثبت Passkey ناموفق بود')}}
async function passkeyLogin(){try{const email=$('#loginEmail').value.trim();if(!email)return toast('ابتدا ایمیل را وارد کن');const o=await api('/auth/passkey/options',{method:'POST',body:JSON.stringify({email})});o.challenge=b64uToBytes(o.challenge).buffer;o.allowCredentials=(o.allowCredentials||[]).map(x=>({...x,id:b64uToBytes(x.id).buffer}));const c=await navigator.credentials.get({publicKey:o});const r=await api('/auth/passkey/login',{method:'POST',body:JSON.stringify({...webauthnJSON(c),email})});token=r.token;localStorage.removeItem(TOKEN_KEY);sessionStorage.removeItem(TOKEN_KEY);($('#rememberMe').checked?localStorage:sessionStorage).setItem(TOKEN_KEY,token);await enter(r.user)}catch(e){showGate('ورود با Face ID ناموفق بود',e.message||'دوباره تلاش کن')}}
const TOKEN_KEY="sheen-finance-token",LEGACY_KEY="sheen-finance-v2";
let token=localStorage.getItem(TOKEN_KEY)||sessionStorage.getItem(TOKEN_KEY)||"",rows=[],members=[],periods={},edits=[],editing=null,editingMember=null,currentUser=null,currentRole="guest";
const labels={income:"دریافتی",expense:"هزینه",withdrawal:"برداشت"},colors={income:"var(--green)",expense:"var(--red)",withdrawal:"var(--gold)"};
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const toman=n=>new Intl.NumberFormat("fa-IR").format(Number(n)||0)+" تومان";
const normalizeDigits=v=>String(v).replace(/[۰-۹]/g,d=>"۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g,d=>"٠١٢٣٤٥٦٧٨٩".indexOf(d));
const parseMoney=v=>Number(normalizeDigits(v).replace(/[^0-9]/g,""))||0;
const formatMoneyInput=v=>{const n=parseMoney(v);return n?new Intl.NumberFormat("fa-IR").format(n):""};
function periodKey(v){const p=new Intl.DateTimeFormat("en-u-ca-persian",{year:"numeric",month:"2-digit",timeZone:"Asia/Tehran"}).formatToParts(new Date(v));return p.find(x=>x.type==="year").value+"-"+p.find(x=>x.type==="month").value}
let currentPeriod=periodKey(new Date());
function periodLabel(p){const [y,m]=p.split("-").map(Number),n=["فروردین","اردیبهشت","خرداد","تیر","مرداد","شهریور","مهر","آبان","آذر","دی","بهمن","اسفند"];return(n[m-1]||m)+" "+new Intl.NumberFormat("fa-IR",{useGrouping:false}).format(y)}
function fmtDate(v){return new Intl.DateTimeFormat("fa-IR-u-ca-persian",{dateStyle:"short",timeStyle:"short",timeZone:"Asia/Tehran"}).format(new Date(v))}
function localDT(v=new Date()){const d=new Date(v),z=new Date(d.getTime()-d.getTimezoneOffset()*60000);return z.toISOString().slice(0,16)}
// Persian calendar input, always interpreted in Tehran rather than device time.
const persianInputFormat=new Intl.DateTimeFormat('en-u-ca-persian',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Asia/Tehran'});
function persianDateParts(v){return Object.fromEntries(persianInputFormat.formatToParts(new Date(v)).map(p=>[p.type,p.value]))}
function fillPersianDate(v=new Date()){const p=persianDateParts(v);$('#date').value=normalizeDigits(`${p.year}/${p.month}/${p.day}`).replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d]);$('#dateTime').value=`${p.hour}:${p.minute}`.replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d])}
function readPersianDate(dateValue=$('#date').value,timeValue=$('#dateTime').value){
 const d=normalizeDigits(dateValue).trim().match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/),t=normalizeDigits(timeValue).trim().match(/^(\d{1,2}):(\d{2})$/);
 if(!d||!t||+d[1]<1300||+d[1]>1600||+d[2]<1||+d[2]>12||+d[3]<1||+d[3]>31||+t[1]>23||+t[2]>59)return null;
 const start=Date.UTC(+d[1]+621,2,19,12);
 for(let i=0;i<368;i++){const stamp=start+i*86400000,p=persianDateParts(stamp);if(+p.year===+d[1]&&+p.month===+d[2]&&+p.day===+d[3]){const g=new Date(stamp).toISOString().slice(0,10),value=new Date(`${g}T${t[1].padStart(2,'0')}:${t[2]}:00+03:30`),check=persianDateParts(value);return +check.day===+d[3]&&+check.month===+d[2]&&+check.hour===+t[1]&&+check.minute===+t[2]?value.toISOString():null}}
 return null;
}
function refreshMonthFilters(){
 const now=periodKey(new Date()),changed=now!==currentPeriod;currentPeriod=now;
 const all=[...new Set([currentPeriod,...rows.map(r=>r.period).filter(Boolean),...Object.keys(periods)])].sort().reverse();
 for(const id of ['dashboardMonth','reportMonth']){const el=$('#'+id),old=changed?currentPeriod:el.value||currentPeriod;el.innerHTML=all.map(p=>`<option value="${p}">${periodLabel(p)}</option>`).join('');el.value=all.includes(old)?old:currentPeriod}
}
function monthRows(id){const p=$('#'+id).value||currentPeriod;return rows.filter(r=>r.period===p)}
function canEdit(){return !!currentUser?.financeAccess&&!!currentUser?.financeEdit&&!currentUser?.financeEntryOnly}
function canEditRow(r){return canEdit()||!!currentUser?.financeAccess&&!!currentUser?.financeEntryOnly&&!!currentUser?.financeEdit&&rows.some(x=>x.id===r.id)}
const withdrawalLabels={mostafa:"مصطفی",mojtaba:"مجتبی",shafiei:"شفیعی",nasri:"نصری"};
function stats(list=rows){let income=0,expense=0,withdrawal=0,withdrawal40=0,withdrawal60=0,unassigned=0;for(const r of list){if(r.deletedAt)continue;if(r.kind==="income")income+=r.amount;if(r.kind==="expense")expense+=r.amount;if(r.kind==="withdrawal"){withdrawal+=r.amount;if(["shafiei","nasri"].includes(r.withdrawalBy))withdrawal40+=r.amount;else if(["mostafa","mojtaba"].includes(r.withdrawalBy))withdrawal60+=r.amount;else unassigned+=r.amount}}const profit=income-expense;return{income,expense,withdrawal,withdrawal40,withdrawal60,unassigned,profit,cash:profit-withdrawal}}
function dayKey(v){return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(v))}
function normalizeDescription(v){return normalizeDigits(v).replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[\u200c\u200e\u200f\s]+/g,' ').trim().toLowerCase()}
function discrepancyGroups(list=rows){
 const amountGroups=new Map(),descriptionGroups=new Map();
 for(const r of list.filter(x=>!x.deletedAt)){
  const amount=String(Number(r.amount)),description=normalizeDescription(r.desc);
  if(!amountGroups.has(amount))amountGroups.set(amount,[]);
  amountGroups.get(amount).push(r);
  if(description){if(!descriptionGroups.has(description))descriptionGroups.set(description,[]);descriptionGroups.get(description).push(r)}
 }
 const repeated=groups=>[...groups.entries()].filter(([,items])=>items.length>1).map(([key,items])=>({key,rows:items.sort((a,b)=>new Date(b.date)-new Date(a.date))})).sort((a,b)=>new Date(b.rows[0].date)-new Date(a.rows[0].date));
 return {amounts:repeated(amountGroups),descriptions:repeated(descriptionGroups)};
}
function renderDiscrepancyReport(){
 const panel=$("#discrepancyReport");if(!panel)return;
 const groups=discrepancyGroups(filteredRows()),count=groups.amounts.length+groups.descriptions.length;
 const details=r=>`<div class="edit-event">${esc(r.desc)} · ${toman(r.amount)} · ${esc(labels[r.kind]||r.kind)} · ${fmtDate(r.date)} · ثبت توسط ${esc(r.actorName||r.actorEmail||'—')}</div>`;
 const section=(title,items,format)=>`<h4>${title} (${new Intl.NumberFormat('fa-IR').format(items.length)})</h4>${items.length?items.map(g=>`<details class="edit-history"><summary>${format(g)} · ${new Intl.NumberFormat('fa-IR').format(g.rows.length)} ثبت</summary>${g.rows.map(details).join('')}</details>`).join(''):'<div class="meta">موردی پیدا نشد.</div>'}`;
 panel.innerHTML=`<h3>گزارش مغایرت ثبت تراکنش‌ها (${new Intl.NumberFormat('fa-IR').format(count)})</h3><div class="meta">مبلغ‌های برابر و شرح‌های برابر، مستقل از تاریخ و نوع تراکنش، برای بررسی نمایش داده می‌شوند. هر دو فهرست از فیلترهای همین صفحه پیروی می‌کنند؛ تکرار به‌تنهایی خطا نیست.</div>${section('مبلغ تکراری',groups.amounts,g=>toman(g.rows[0].amount))}${section('شرح تکراری',groups.descriptions,g=>esc(g.rows[0].desc))}`;
}
function toast(v){$("#toast").textContent=v;$("#toast").style.display="block";setTimeout(()=>$("#toast").style.display="none",2500)}
async function api(url,opt={}){const headers={"Content-Type":"application/json",...(opt.headers||{})};if(token)headers.Authorization="Bearer "+token;const r=await fetch("/api"+url,{...opt,headers});let data={};try{data=await r.json()}catch{}if(!r.ok){if(r.status===401&&url!=="/auth/login")logout();throw new Error(data.error||"خطا در ارتباط با سرور")}return data}
function editHistoryHTML(r){
 const history=edits.filter(e=>e.transactionId===r.id);
 if(!history.length)return "";
 return `<details class="edit-history"><summary>تاریخچه ویرایش (${new Intl.NumberFormat("fa-IR").format(history.length)})</summary>${history.map(e=>{
  const delta=e.afterAmount-e.beforeAmount;
  if(e.action==='delete')return `<div class="edit-event"><strong>${esc(e.actorName)}</strong> · ${fmtDate(e.editedAt)}<div class="edit-delta decrease">تراکنش حذف شد · مبلغ ${toman(e.beforeAmount)}</div></div>`;
  const amountChange=delta?`<span class="edit-delta ${delta>0?"increase":"decrease"}">${delta>0?"افزایش":"کاهش"} ${toman(Math.abs(delta))}</span> <span class="meta">(قبلی: ${toman(e.beforeAmount)}، جدید: ${toman(e.afterAmount)})</span>`:'<span class="meta">مبلغ تغییر نکرده</span>';
  const otherChanges=[e.beforeKind!==e.afterKind?"نوع":"",e.beforeWithdrawalBy!==e.afterWithdrawalBy?"برداشت‌کننده":"",e.beforeDescription!==e.afterDescription?"شرح":"",new Date(e.beforeDate).getTime()!==new Date(e.afterDate).getTime()?"تاریخ تراکنش":""].filter(Boolean);
  return `<div class="edit-event"><div><strong>${esc(e.actorName)}</strong> · ${fmtDate(e.editedAt)}</div><div>${amountChange}</div>${otherChanges.length?`<div class="meta">تغییر در ${otherChanges.join("، ")}</div>`:""}</div>`
 }).join("")}</details>`
}
function rowHTML(r){return `<div class="row-wrap"><div class="row"><div>${canEditRow(r)&&!r.deletedAt?`<button class="edit" data-edit="${r.id}">ویرایش</button>${canEdit()?`<button class="danger" data-delete="${r.id}">حذف</button>`:""}`:""}</div><div><div class="row-title">${r.number?`<span class="transaction-number">شماره ${new Intl.NumberFormat("fa-IR",{useGrouping:false}).format(r.number)}</span> `:""}${esc(r.desc)} ${r.kind==="withdrawal"?`· ${esc(withdrawalLabels[r.withdrawalBy]||"برداشت‌کننده نامشخص")}`:""} ${r.deletedAt?'(حذف‌شده)':''}</div><div class="meta">${fmtDate(r.date)} · ثبت توسط ${esc(r.actorName||r.actorEmail||"—")}${r.deletedAt?` · حذف توسط ${esc(r.deletedByName)} در ${fmtDate(r.deletedAt)}`:''}</div></div><div><div class="amount" style="color:${colors[r.kind]}">${toman(r.amount)}</div><div class="kind">${labels[r.kind]}</div></div></div>${editHistoryHTML(r)}</div>`}
function filteredRows(){
 const query=normalizeDigits($("#searchTx")?.value||"").trim().toLowerCase();
 const month=$("#monthFilter")?.value||"all",kind=$("#kindFilter")?.value||"all";
 const numericQuery=query.replace(/[,٬\s]/g,"");
 return rows.filter(row=>(month==="all"||row.period===month)&&(kind==="all"||row.kind===kind)&&(
  !query||normalizeDigits(row.desc).toLowerCase().includes(query)||String(row.number??"").includes(query)||
  (/^\d+$/.test(numericQuery)&&String(row.amount).includes(numericQuery))
 ));
}
function render(){
 refreshMonthFilters();
 if(currentUser?.financeEntryOnly){
  const limit=currentUser.financeRecentLimit??10;
  $('#entryRecentTitle').textContent=limit===0?'ثبت تراکنش':new Intl.NumberFormat('fa-IR').format(limit)+' تراکنش آخر شما';
  $('#entryRecentHint').textContent=limit===0?'این حساب برای ثبت تراکنش فعال است.':'فهرست، تازه‌ترین ثبت‌های خودتان را در محدودهٔ تعیین‌شده نمایش می‌دهد.';
  $('#entryRecent').innerHTML=rows.map(rowHTML).join('')||'<div class="empty">هنوز تراکنشی ثبت نکرده‌اید</div>';bindEdit();return}
 const s=stats(monthRows('dashboardMonth')),reportStats=stats(monthRows('reportMonth')),sorted=monthRows('dashboardMonth').filter(r=>!r.deletedAt).sort((a,b)=>new Date(b.date)-new Date(a.date));
 $("#metrics").innerHTML=[["کل درآمد",s.income,"var(--green)"],["کل هزینه",s.expense,"var(--red)"],["سود خالص",s.profit,"var(--gold)"],["موجودی صندوق",s.cash,"var(--blue)"]].map(x=>`<div class="metric"><div class="dot" style="background:${x[2]}"></div><div class="label">${x[0]}</div><div class="value">${toman(x[1])}</div></div>`).join("");
 $("#shares").innerHTML=[[40,"مانده سهم ۴۰٪ پس از برداشت‌ها",s.profit*.4-s.withdrawal40],[60,"مانده سهم ۶۰٪ پس از برداشت‌ها",s.profit*.6-s.withdrawal60]].map(x=>`<div class="share"><div class="between"><strong>${x[1]} <small class="label">${x[0]}٪</small></strong><b>${toman(x[2])}</b></div><div class="bar"><div class="fill" style="width:${x[0]}%"></div></div></div>`).join("");
 $("#recent").innerHTML=sorted.slice(0,3).map(rowHTML).join("")||'<div class="empty">هنوز تراکنشی ثبت نشده</div>';
 renderTransactions();renderMembers();
 $('#reportPeriod').textContent=periodLabel($('#reportMonth').value);
 const rs=reportStats;
 $("#reportRows").innerHTML=[["مجموع دریافتی",rs.income],["مجموع هزینه",rs.expense],["مجموع برداشت",rs.withdrawal],["سود خالص",rs.profit],["سهم ۴۰٪",rs.profit*.4],["برداشت شفیعی و نصری",rs.withdrawal40],["مانده سهم ۴۰٪",rs.profit*.4-rs.withdrawal40],["سهم ۶۰٪",rs.profit*.6],["برداشت مصطفی و مجتبی",rs.withdrawal60],["مانده سهم ۶۰٪",rs.profit*.6-rs.withdrawal60],["برداشت‌های قدیمی بدون نام",rs.unassigned]].map(x=>`<div class="report-row"><span>${x[0]}</span><strong>${toman(x[1])}</strong></div>`).join("");
 $("#add").style.display=canEdit()?"":"none";$$(".quick").forEach(b=>b.style.display=canEdit()?"":"none");bindEdit();
}
function renderTransactions(){const all=[...new Set(rows.map(r=>r.period).filter(Boolean))].sort().reverse(),sel=$("#monthFilter"),old=sel.value;sel.innerHTML='<option value="all">همه ماه‌ها</option>'+all.map(p=>`<option value="${p}">${periodLabel(p)}${p!==currentPeriod?" (بسته)":""}</option>`).join("");if([...sel.options].some(o=>o.value===old))sel.value=old;const shown=filteredRows().filter(r=>!r.deletedAt).sort((a,b)=>new Date(b.date)-new Date(a.date));$("#allRows").innerHTML=shown.map(rowHTML).join("")||'<div class="empty">تراکنشی پیدا نشد</div>';let panel=$("#discrepancyReport");if(!panel){panel=document.createElement('div');panel.id='discrepancyReport';panel.className='panel';$("#allRows").before(panel)}renderDiscrepancyReport();let deleted=$("#deletedHistory");if(!deleted){deleted=document.createElement('details');deleted.id='deletedHistory';deleted.className='panel';$("#allRows").after(deleted)}const removed=rows.filter(r=>r.deletedAt);deleted.innerHTML=`<summary>تاریخچه تراکنش‌های حذف‌شده (${removed.length})</summary>${removed.map(rowHTML).join('')}`;const p=sel.value;$("#periodNote").innerHTML=p!=="all"&&p!==currentPeriod?`<div class="period-note">ماه ${periodLabel(p)} بسته شده است. ${currentRole==="owner"?"شما به‌عنوان مالک دسترسی کامل دارید.":"اطلاعات این ماه فقط قابل مشاهده است."}</div>`:"";bindEdit()}
function bindEdit(){$$("[data-edit]").forEach(b=>b.onclick=()=>openModal(rows.find(r=>r.id===b.dataset.edit)));$$('[data-delete]').forEach(b=>b.onclick=async()=>{const r=rows.find(x=>x.id===b.dataset.delete);if(!r||!confirm(`تراکنش «${r.desc}» به مبلغ ${toman(r.amount)} حذف شود؟ در تاریخچه باقی می‌ماند.`))return;try{await api('/transactions/'+r.id,{method:'DELETE'});await loadAll();toast('حذف در تاریخچه ثبت شد')}catch(e){toast(e.message)}})}
function renderMembers(){const owner=currentRole==="owner";$("#addMember").style.display=owner?"":"none";if(!owner){$("#memberRows").innerHTML='<div class="empty">مدیریت اعضا فقط در اختیار مالک است.</div>';return}$("#memberRows").innerHTML=members.map(m=>`<div class="member-row"><div><div class="row-title">${esc(m.name)}</div><div class="meta" dir="ltr">${esc(m.email)}</div><span class="role-badge">${[m.displayTitle||"عضو",m.financeEntryOnly?"ثبت محدود · "+new Intl.NumberFormat("fa-IR").format(m.financeRecentLimit??10)+" تراکنش اخیر":m.financeAccess?"مالی":null,m.financeEdit?(m.financeEntryOnly?"ویرایش ثبت‌های اخیر خود":"ثبت و ویرایش مالی"):null,m.showroomAccess?"نمایشگاه":null,m.showroomEdit?"ثبت و ویرایش نمایشگاه":null,m.scoutAccess?"امضا اسکات":null,m.invoiceAccess?"فاکتورها":null,m.invoiceEdit?"ثبت و ویرایش فاکتور":null,m.receptionAccess?"پذیرش خودرو":null,m.receptionEdit?"ثبت و ویرایش پذیرش":null,m.inventoryAccess?"انبار "+({services:"خدمات",gallery:"گالری",both:"خدمات و گالری"}[m.inventoryScope]||""):null,m.inventoryManage?"مدیریت کامل انبار":m.inventoryEdit?"ثبت و ویرایش انبار":null,m.inventoryPrices?"قیمت‌های انبار":null].filter(Boolean).join(" · ")}</span></div><div class="member-actions"><button class="edit" data-member-edit="${m.id}">ویرایش</button><button class="danger" data-member-delete="${m.id}">حذف</button></div></div>`).join("")||'<div class="empty">هنوز عضوی اضافه نشده</div>';$$("[data-member-edit]").forEach(b=>b.onclick=()=>openMember(members.find(m=>m.id===b.dataset.memberEdit)));$$("[data-member-delete]").forEach(b=>b.onclick=async()=>{if(confirm("دسترسی این عضو حذف شود؟"))try{await api("/members/"+b.dataset.memberDelete,{method:"DELETE"});await loadAll();toast("دسترسی حذف شد")}catch(e){toast(e.message)}})}
function showWithdrawalField(){const active=$("#kind").value==="withdrawal";$("#withdrawalField").hidden=!active;$("#withdrawalBy").required=active}
function openModal(r=null,kind="income"){if(r?!canEditRow(r):!(canEdit()||currentUser?.financeAccess&&currentUser?.financeEntryOnly))return;editing=r?.id||null;$("#modalTitle").textContent=r?"ویرایش تراکنش":"ثبت تراکنش";$("#kind").value=r?.kind||kind;$("#withdrawalBy").value=r?.withdrawalBy||"";showWithdrawalField();$("#amount").value=r?.amount?formatMoneyInput(r.amount):"";$("#desc").value=r?.desc||"";fillPersianDate(r?.date||new Date());$("#modal").showModal()}
function openMember(m=null){if(currentRole!=="owner")return;editingMember=m?.id||null;$("#memberSaveError").textContent="";$("#saveMember").disabled=false;$("#memberModalTitle").textContent=m?"ویرایش عضو":"افزودن عضو";$("#memberName").value=m?.name||"";$("#memberEmail").value=m?.email||"";$("#memberEmail").disabled=!!m;$("#memberPassword").value="";$("#memberRole").value=m?.role||"viewer";$("#memberTitle").value=m?.displayTitle||"عضو";$("#memberFinance").checked=m?.financeAccess??true;$("#memberEntryOnly").checked=m?.financeEntryOnly??false;$("#memberRecentLimit").value=m?.financeRecentLimit??10;$("#memberFinanceEdit").checked=m?.financeEdit??false;$("#memberShowroom").checked=m?.showroomAccess??false;$("#memberShowroomEdit").checked=m?.showroomEdit??false;$("#memberScout").checked=m?.scoutAccess??false;$("#memberFinanceEdit").disabled=!$("#memberFinance").checked;$("#memberShowroomEdit").disabled=!$("#memberShowroom").checked;$("#memberInvoice").checked=m?.invoiceAccess??false;$("#memberInvoiceEdit").checked=m?.invoiceEdit??false;$("#memberReception").checked=m?.receptionAccess??false;$("#memberReceptionEdit").checked=m?.receptionEdit??false;$("#memberInventory").checked=m?.inventoryAccess??false;$("#memberInventoryEdit").checked=m?.inventoryEdit??false;$("#memberInventoryPrices").checked=m?.inventoryPrices??false;$("#memberInventoryScope").value=m?.inventoryScope||"services";$("#memberInventoryManage").checked=m?.inventoryManage??false;syncMemberPermissions();$("#memberModal").showModal()}
async function saveTransaction(){const amount=parseMoney($("#amount").value),desc=$("#desc").value.trim(),date=readPersianDate(),kind=$("#kind").value;if(!amount||!desc||!date)return toast("مبلغ، شرح، تاریخ شمسی و ساعت معتبر را وارد کن");const withdrawalBy=kind==="withdrawal"?$("#withdrawalBy").value:null;if(kind==="withdrawal"&&!withdrawalBy)return toast("برداشت‌کننده را انتخاب کن");const match=rows.find(r=>!r.deletedAt&&r.id!==editing&&r.kind===kind&&r.amount===amount&&normalizeDigits(r.desc).trim().replace(/\s+/g,' ').toLowerCase()===normalizeDigits(desc).trim().replace(/\s+/g,' ').toLowerCase()&&dayKey(r.date)===dayKey(date));if(match&&!confirm('این تراکنش شبیه یک ثبت دیگر در همان روز است. با این حال ذخیره شود؟'))return;try{await api("/transactions"+(editing?"/"+editing:""),{method:editing?"PUT":"POST",body:JSON.stringify({amount,desc,kind,withdrawalBy,date:new Date(date).toISOString()})});$("#modal").close();await loadAll();toast("ذخیره و همگام شد")}catch(e){toast(e.message)}}
async function saveMember(){
 if(currentRole!=="owner")return;
 const saveButton=$("#saveMember");
 const errorElement=$("#memberSaveError");
 if(saveButton.disabled)return;
 errorElement.textContent="";
 const financeEntryOnly=$("#memberEntryOnly").checked;
 const previous=members.find(member=>member.id===editingMember);
 const limitText=normalizeDigits($("#memberRecentLimit").value).replace(/[,٬\s]/g,"");
 const financeRecentLimit=financeEntryOnly?Number(limitText):(previous?.financeRecentLimit??10);
 const inventoryManage=$("#memberInventoryManage").checked;
 const inventoryAccess=$("#memberInventory").checked||inventoryManage;
 const financeAccess=$("#memberFinance").checked||financeEntryOnly;
 const showroomAccess=$("#memberShowroom").checked;
 const receptionAccess=$("#memberReception").checked;
 const invoiceAccess=$("#memberInvoice").checked;
 const scoutAccess=$("#memberScout").checked;
 const name=$("#memberName").value.trim();
 const email=$("#memberEmail").value.replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g,"").trim().toLowerCase();
 const password=$("#memberPassword").value;
 const payload={
  name,email,password,role:$("#memberRole").value||"viewer",displayTitle:$("#memberTitle").value||"عضو",
  financeEntryOnly,financeRecentLimit,financeAccess,financeEdit:financeAccess&&$("#memberFinanceEdit").checked,
  showroomAccess,showroomEdit:showroomAccess&&$("#memberShowroomEdit").checked,scoutAccess,
  inventoryAccess,inventoryManage,inventoryEdit:inventoryAccess&&($("#memberInventoryEdit").checked||inventoryManage),
  inventoryPrices:inventoryAccess&&($("#memberInventoryPrices").checked||inventoryManage),inventoryScope:$("#memberInventoryScope").value||"services",
  receptionAccess,receptionEdit:receptionAccess&&$("#memberReceptionEdit").checked,
  invoiceAccess,invoiceEdit:invoiceAccess&&$("#memberInvoiceEdit").checked
 };
 try{
  if(!name)throw Error("نام عضو را وارد کنید");
  if(!editingMember&&!/^\S+@\S+\.\S+$/.test(email))throw Error("ایمیل معتبر عضو را وارد کنید");
  if(!financeAccess&&!showroomAccess&&!scoutAccess&&!inventoryAccess&&!receptionAccess&&!invoiceAccess)throw Error("دسترسی به حداقل یک بخش را فعال کنید");
  if((!editingMember||password)&&password.length<8)throw Error("رمز عبور باید حداقل ۸ حرف باشد");
  if(financeEntryOnly&&(!/^\d+$/.test(limitText)||!Number.isInteger(financeRecentLimit)||financeRecentLimit<0||financeRecentLimit>2147483647))throw Error("تعداد تراکنش‌های اخیر را به صورت عدد صحیح و نامنفی وارد کنید");
  saveButton.disabled=true;
  await api("/members"+(editingMember?"/"+editingMember:""),{method:editingMember?"PUT":"POST",body:JSON.stringify(payload)});
  $("#memberModal").close();
 }catch(error){
  errorElement.textContent=error.message;
  toast(error.message);
  return;
 }finally{saveButton.disabled=false}
 try{
  members=await api("/members");
  renderMembers();
  toast("دسترسی عضو ذخیره شد");
 }catch{toast("عضو ذخیره شد؛ برای بروزرسانی فهرست، دکمهٔ بروزرسانی را بزنید")}
}
async function importLocal(){let local=[];try{local=JSON.parse(localStorage.getItem(LEGACY_KEY)||"[]")}catch{}if(currentRole!=="owner"||!Array.isArray(local)||!local.length||rows.length)return;try{const r=await api("/import",{method:"POST",body:JSON.stringify(local)});if(r.count){localStorage.removeItem(LEGACY_KEY);toast(r.count+" تراکنش قبلی منتقل شد");await loadAll()}}catch{}}
async function loadAll(){if(currentUser?.financeAccess&&!currentUser?.financeEntryOnly)[rows,edits,periods]=await Promise.all([api("/transactions"),api("/transaction-edits"),api("/periods")]);else{rows=currentUser?.financeEntryOnly?await api("/transactions/recent"):[];edits=[];periods={}}if(currentRole==="owner")members=await api("/members");render();if(currentUser?.showroomAccess&&window.loadShowroom)await window.loadShowroom();if(currentUser?.scoutAccess&&window.loadScout)await window.loadScout();if(currentUser?.inventoryAccess&&window.loadInventory)await window.loadInventory();if(currentUser?.receptionAccess&&window.loadReception)await window.loadReception();if(currentUser?.invoiceAccess&&window.loadInvoices)await window.loadInvoices()}
function showGate(title,text){$("#authTitle").textContent=title;$("#authText").textContent=text;$("#authGate").classList.remove("hidden")}
function hideGate(){$("#authGate").classList.add("hidden")}
async function enter(user){$('#dashboardMonth').value='';$('#reportMonth').value='';currentUser=user;currentRole=user.role;if(window.showModule)window.showModule(user.financeEntryOnly?"entry":user.financeAccess?"finance":user.showroomAccess?"showroom":user.inventoryAccess?"inventory":user.receptionAccess?"reception":user.invoiceAccess?"invoices":"scout");$('#registerPasskey').style.display=window.PublicKeyCredential?'inline-block':'none';$("#logout").style.display="inline-block";$("#userbar").innerHTML=`<span>${esc(user.name||user.email)}</span><span class="role-badge">${esc(user.displayTitle||"عضو")}</span>`;await loadAll();hideGate();await importLocal()}
function logout(){token="";currentUser=null;currentRole="guest";window.clearShowroomPhotos?.();window.clearInventory?.();window.clearReception?.();window.clearInvoices?.();localStorage.removeItem(TOKEN_KEY);sessionStorage.removeItem(TOKEN_KEY);rows=[];edits=[];members=[];$("#logout").style.display="none";$("#userbar").innerHTML="";if($('#registerPasskey'))$('#registerPasskey').style.display='none';showGate("ورود امن","برای ورود، ایمیل و رمز عبور خود را وارد کنید.")}
$("#loginBtn").onclick=async()=>{const email=$("#loginEmail").value.trim(),password=$("#loginPassword").value,remember=$("#rememberMe").checked;$("#loginBtn").disabled=true;try{const r=await api("/auth/login",{method:"POST",body:JSON.stringify({email,password})});token=r.token;localStorage.removeItem(TOKEN_KEY);sessionStorage.removeItem(TOKEN_KEY);(remember?localStorage:sessionStorage).setItem(TOKEN_KEY,token);await enter(r.user)}catch(e){showGate("ورود انجام نشد",e.message)}finally{$("#loginBtn").disabled=false}};
$("#loginPassword").onkeydown=e=>{if(e.key==="Enter")$("#loginBtn").click()};
$("#logout").onclick=logout;$("#amount").addEventListener("input",e=>e.target.value=formatMoneyInput(e.target.value));$("#add").onclick=()=>openModal();$("#close").onclick=()=>$("#modal").close();$$(".quick").forEach(b=>b.onclick=()=>openModal(null,b.dataset.kind));$("#save").onclick=saveTransaction;$("#entryAdd").onclick=()=>openModal();$("#kind").onchange=showWithdrawalField;
$("#addMember").onclick=()=>openMember();$("#closeMember").onclick=()=>$("#memberModal").close();$("#saveMember").onclick=saveMember;$("#memberFinance").onchange=()=>{if(!$("#memberFinance").checked)$("#memberEntryOnly").checked=false;syncMemberPermissions()};$("#memberEntryOnly").onchange=()=>{if($("#memberEntryOnly").checked)$("#memberFinance").checked=true;syncMemberPermissions()};$("#memberShowroom").onchange=syncMemberPermissions;$("#memberScout").onchange=syncMemberPermissions;$("#searchTx").oninput=renderTransactions;$("#monthFilter").onchange=renderTransactions;$("#kindFilter").onchange=renderTransactions;$("#dashboardMonth").onchange=render;$("#reportMonth").onchange=render;
$$(".tab").forEach(b=>b.onclick=()=>{$$(".tab").forEach(x=>x.classList.toggle("active",x===b));$$(".view").forEach(x=>x.classList.toggle("active",x.id===b.dataset.view));scrollTo(0,0)});
$("#share").onclick=async()=>{const url=location.origin+location.pathname;try{await navigator.clipboard.writeText(url);toast("لینک ثابت برنامه کپی شد")}catch{prompt("لینک برنامه",url)}};
$("#updateApp").onclick=async()=>{try{await loadAll();toast("برنامه بروزرسانی شد")}catch(e){toast(e.message)}};
addPasskeyButtons();if(window.PublicKeyCredential)$('#passkeyLoginBtn').style.display='block';
(async()=>{if(!token)return logout();try{await enter(await api("/me"))}catch{logout()}})();


setInterval(()=>{if(currentUser&&periodKey(new Date())!==currentPeriod)render()},60000);


function syncMemberPermissions(){
 $("#memberInvoiceEdit").disabled=!$("#memberInvoice").checked;
 $("#memberReceptionEdit").disabled=!$("#memberReception").checked;
 $("#memberFinanceEdit").disabled=!$("#memberFinance").checked;
 const limited=$("#memberEntryOnly").checked;
 $("#memberRecentLimitField").hidden=!limited;
 $("#memberRecentLimit").disabled=!limited;
 $("#memberFinanceEditLabel").textContent=limited?"اجازه ویرایش ثبت‌های اخیر خود":"اجازه ثبت و ویرایش مالی";
 $("#memberShowroomEdit").disabled=!$("#memberShowroom").checked;
 const manage=$("#memberInventoryManage").checked;if(manage){$("#memberInventory").checked=true;$("#memberInventoryEdit").checked=true;$("#memberInventoryPrices").checked=true}
 $("#memberInventoryEdit").disabled=!$("#memberInventory").checked||manage;$("#memberInventoryPrices").disabled=!$("#memberInventory").checked||manage;
}
$("#memberInventory").onchange=()=>{if(!$("#memberInventory").checked)$("#memberInventoryManage").checked=false;syncMemberPermissions()};
$("#memberInventoryManage").onchange=syncMemberPermissions;

$("#memberReception").onchange=syncMemberPermissions;

$("#memberInvoice").onchange=syncMemberPermissions;

