import {empty,money,names,masterNames,apply,pricedMovement} from "./core.js?v=4";
(function application(){
const $=id=>document.getElementById(id), esc=v=>String(v??``).replace(/[&<>"']/g,c=>({ "&":`&amp;`,"<":`&lt;`,">":`&gt;`,'"':`&quot;`,"'":`&#39;`}[c])), fmt=n=>((n||0)/1000).toLocaleString(`en-JO`,{minimumFractionDigits:3,maximumFractionDigits:3}), quantity=n=>((n||0)/1000).toLocaleString(`en-JO`,{maximumFractionDigits:3}), today=()=>{const parts=new Intl.DateTimeFormat(`en-CA`,{timeZone:`Asia/Amman`,year:`numeric`,month:`2-digit`,day:`2-digit`}).formatToParts(new Date());const get=t=>parts.find(p=>p.type===t).value;return get(`year`)+`-`+get(`month`)+`-`+get(`day`)}, uid=()=>crypto.randomUUID(), el=(t,cl)=>{const x=document.createElement(t);x.className=cl;return x};
const nav=[ [`home`,`الرئيسية`,`M3 11 12 3l9 8v10H3z M9 21v-7h6v7`],[`sales`,`المبيعات والشراء`,`M3 5h18v14H3z M7 9h10 M7 15h6`],[`customers`,`الزبائن`,`M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M22 21v-2a4 4 0 0 0-3-4`],[`suppliers`,`الموردين`,`M3 8h18v12H3z M7 8V4h10v4 M8 13h8`],[`fleet`,`السيارات والسواقين`,`M2 6h13v12H2z M15 10h4l3 4v4h-7 M6 18a2 2 0 1 0 0 4 2 2 0 0 0 0-4 M18 18a2 2 0 1 0 0 4 2 2 0 0 0 0-4`],[`finance`,`المصاري والمصاريف`,`M3 6h18v14H3z M3 10h18 M15 15h3`],[`reports`,`التقارير`,`M4 20V9 M10 20V4 M16 20v-8 M22 20H2`],[`settings`,`الإعدادات`,`M12 3v3 M12 18v3 M3 12h3 M18 12h3 M5.6 5.6l2 2 M16.4 16.4l2 2 M5.6 18.4l2-2 M16.4 7.6l2-2 M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8`]];
const icon=p=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg>`, pathFor=id=>nav.find(x=>x[0]===id)?.[2]||nav[1][2];
let state=empty(),ops=[],roles={},teamUsers=null,primary=``,role=``,user=null,demo=false,page=`home`,fleetTab=`truck`,periodStart=today().slice(0,7)+`-01`,periodEnd=today(),search=``,pending=[],busy=false,modalSpec=null,fb=null,auth=null,db=null,unsubs=[],installEvent=null,connection=true,queueDB=null;
const canWrite=()=>demo||[`owner`,`full`].includes(role), isOwner=()=>demo||role===`owner`, actor=()=>demo?`demo`:user?.email||``, name=(k,id)=>state.masters[k]?.[id]?.name||`—`, bal=(k,id)=>state.balances[`${k}:${id}`]||0, sum=(arr)=>arr.reduce((a,b)=>a+b,0), monthOps=()=>ops.filter(o=>o.date>=periodStart&&o.date<=periodEnd), total=(k,list=monthOps())=>sum(list.map(o=>o.effects?.[k]||0)), accounts=()=>Object.entries(state.masters.bank), stockFor=t=>Object.entries(state.stock).filter(([k])=>k.startsWith(`${t}:`)), safeID=v=>esc(v), opName=o=>o.type===`master`?`${masterNames[o.data.kind]||``}: ${o.data.name||``}`:names[o.type]||o.type;
function toast(msg){$(`toast`).textContent=msg;$(`toast`).classList.add(`show`);clearTimeout(toast.t);toast.t=setTimeout(()=>$(`toast`).classList.remove(`show`),3500)}
function showError(e){console.error(e);toast(e?.message||`صار خطأ، جرب مرة ثانية`)}
function idb(){if(queueDB)return queueDB;queueDB=new Promise((res,rej)=>{const r=indexedDB.open(`ag-local-v1`,1);r.onupgradeneeded=()=>r.result.createObjectStore(`kv`);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});return queueDB}
async function local(key,value){const x=await idb(),write=arguments.length>1;return new Promise((res,rej)=>{const t=x.transaction(`kv`,write?`readwrite`:`readonly`),s=t.objectStore(`kv`),r=write?(value===undefined?s.delete(key):s.put(value,key)):s.get(key);t.oncomplete=()=>res(r.result);t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error)})}
const key=s=>`account:${actor()}:${s}`;
async function cache(){if(!demo&&user&&role)try{await local(key(`cache`),{state,ops,role})}catch(e){console.warn(e)}}
function stop(){unsubs.forEach(f=>f());unsubs=[]}
function reset(){++sessionEpoch;membershipRef=null;modalSpec=null;guideStack=[];if($(`modal`).open)$(`modal`).close();stop();state=empty();ops=[];roles={};teamUsers=null;primary=``;role=``;pending=[];page=`home`;search=``}
function loginView(msg=``){$(`app`).hidden=true;$(`login`).hidden=false;$(`loginMessage`).textContent=msg}
function enter(){ $(`login`).hidden=true;$(`app`).hidden=false;$(`avatar`).textContent=demo?`AG`:(user?.displayName||`AG`).slice(0,2).toUpperCase();render()}
const refs=()=>({registry:fb.doc(db,`access`,`registry`),team:fb.doc(db,`access`,`team`),state:fb.doc(db,`business`,`state`),ledger:fb.collection(db,`operations`)});
let membershipRef=null;
async function readMembership(email){
 const registry=refs().registry;
 try{
  const snap=await fb.getDocFromServer(registry),data=snap.data(),next=data?.roles?.[email];
  if(next===`owner`)return {next,roles:data.roles,primary:data.primary,ref:registry};
  // Transitional compatibility with earlier rules during the Pages rollout.
  if([`full`,`view`].includes(next))return {next,ref:registry};
 }catch(e){if(e.code!==`permission-denied`)throw e}
 for(const next of [`full`,`view`]){
  const ref=fb.doc(db,`access`,`check-${next}`);
  try{await fb.getDocFromServer(ref);return {next,ref}}
  catch(e){if(e.code!==`permission-denied`)throw e}
 }
 throw Error(`حسابك مش مضاف للنظام`);
}
function subscribe(){
 if(!membershipRef){if(user&&navigator.onLine)void start(user);return}
 const r=refs(),epoch=sessionEpoch,email=user?.email;stop();
 const active=()=>sessionActive(epoch,email),onError=e=>{
  if(!active())return;
  if(e.code===`permission-denied`&&navigator.onLine)void start(user);
  else showError(e);
 };
 unsubs.push(fb.onSnapshot(membershipRef,s=>{
  if(!active()||membershipRef.path!==r.registry.path||s.metadata.fromCache)return;
  const data=s.data(),next=data?.roles?.[email];
  if(next!==role){if(!s.metadata.fromCache&&navigator.onLine)void start(user);return}
  roles=next===`owner`?data.roles:{};primary=next===`owner`?data.primary||``:``;render();
 },onError));
 if(isOwner()||role===`full`)unsubs.push(fb.onSnapshot(r.team,{includeMetadataChanges:true},s=>{
  if(!active()||s.metadata.fromCache)return;
  teamUsers=s.exists()?s.data().roles:null;
  if(role===`full`&&teamUsers?.[email]!==`full`&&navigator.onLine){void start(user);return}render();
 },e=>{if(active()){teamUsers=null;render();if(role===`full`&&e.code===`permission-denied`&&navigator.onLine)void start(user)}}));
 unsubs.push(fb.onSnapshot(r.state,s=>{if(!active())return;state=s.exists()?s.data():empty();connection=!s.metadata.fromCache;render();cache()},onError));
 unsubs.push(fb.onSnapshot(r.ledger,s=>{if(!active())return;ops=s.docs.map(d=>d.data()).sort((a,b)=>b.date.localeCompare(a.date)||(b.created||``).localeCompare(a.created||``));render();cache()},onError));
}
let sessionEpoch=0,submitting=false;
const sessionActive=(epoch,email)=>epoch===sessionEpoch&&!demo&&!!email&&user?.email===email;
const retryable=e=>!navigator.onLine||[`unavailable`,`deadline-exceeded`,`aborted`,`cancelled`,`unknown`,`internal`].includes(e?.code);
async function start(u){
 reset();demo=false;user=u;
 if(!u){loginView();return}
 const epoch=sessionEpoch,email=u.email,queueKey=key(`queue`),cacheKey=key(`cache`);
 try{
  const a=await readMembership(email),next=a.next;
  if(!sessionActive(epoch,email))return;
  if(![`owner`,`full`,`view`].includes(next))throw Error(`حسابك مش مضاف للنظام`);
  const queued=await local(queueKey)||[];
  if(!sessionActive(epoch,email))return;
  role=next;roles=a.roles||{};primary=a.primary||``;membershipRef=a.ref;pending=queued;
  enter();subscribe();void flush();
 }catch(e){
  if(!sessionActive(epoch,email))return;
  if(!navigator.onLine){try{
   const [saved,queued]=await Promise.all([local(cacheKey),local(queueKey)]);
   if(!sessionActive(epoch,email))return;
   if(saved&&[`owner`,`full`,`view`].includes(saved.role)){
    state=saved.state;ops=saved.ops;role=saved.role;pending=queued||[];connection=false;enter();return;
   }
  }catch{}}
  if(sessionActive(epoch,email))loginView(`ما قدرنا ندخلك: ${e.message}`);
 }
}
async function commit(d,active=()=>true){
 const r=refs(),opRef=fb.doc(r.ledger,d.id);
 for(let attempt=0;attempt<3;attempt++){
  let seen=null;
  try{return await fb.runTransaction(db,async tx=>{
   if(!active())throw Error(`الجلسة تغيّرت`);
   const existing=await tx.get(opRef);if(existing.exists())return null;
   const snap=await tx.get(r.state),prior=snap.exists()?snap.data():empty();
   seen=prior.rev;
   const original=d.data.original?await tx.get(fb.doc(r.ledger,d.data.original)):null;
   if(!active())throw Error(`الجلسة تغيّرت`);
   const result=apply(prior,d,original?.exists()?original.data():null);
   tx.set(r.state,result.state);tx.set(opRef,result.operation);return result;
  })}catch(error){
   // A stale revision can be rejected by rules before the SDK sees a retryable conflict.
   if(error.code!==`permission-denied`||seen===null||attempt===2||!active())throw error;
   const latest=await fb.getDocFromServer(r.state);
   if(!active()||!latest.exists()||latest.data().rev<=seen)throw error;
  }
 }
}
async function flush(){
 if(busy||submitting||demo||!user||!canWrite()||!navigator.onLine||!pending.length||pending[0].error)return;
 const epoch=sessionEpoch,email=user.email,queueKey=key(`queue`),active=()=>sessionActive(epoch,email)&&canWrite();
 busy=true;
 try{
  while(active()&&pending.length&&navigator.onLine){
   const q=pending[0];if(q.error)break;
   let committed;
   try{committed=await commit(q,active)}catch(e){
    if(!active()||retryable(e))break;
    const next=[{...q,error:e.message||`تعذر ترحيل الحركة`},...pending.slice(1)];
    try{await local(queueKey,next)}catch(storageError){if(active())showError(storageError);break}
    if(active())pending=next;
    break;
   }
   if(!active())break;
   if(committed){
    if(committed.state.rev>state.rev)state=committed.state;
    if(!ops.some(o=>o.id===q.id))ops=[committed.operation,...ops];
   }
   const next=pending.slice(1);
   try{await local(queueKey,next)}catch(e){if(active())showError(e);break}
   if(!active())break;
   pending=next;
   toast(`انحفظت الحركة على النظام`);
  }
 }finally{
  busy=false;
  if(sessionActive(epoch,email))render();else void flush();
 }
}
async function submitDraft(d){
 if(!canWrite())throw Error(`صلاحيتك مشاهدة فقط`);
 if(demo){const r=apply(state,d,ops.find(o=>o.id===d.data.original));state=r.state;ops.unshift(r.operation);render();return true}
 if(d.type===`master`&&!navigator.onLine)throw Error(`التعريفات بدها إنترنت`);
 if(busy||submitting)throw Error(`استنى شوي لغاية ما تخلص المزامنة`);
 const epoch=sessionEpoch,email=user?.email,queueKey=key(`queue`);
 if(!email||d.actor!==email)throw Error(`الجلسة تغيّرت. افتح الحركة من جديد`);
 submitting=true;
 try{
  let predicted=state;
  for(const q of pending){
   if(q.id===d.id)return false;
   if(ops.some(o=>o.id===q.id))continue;
   if(q.error)throw Error(`في حركة معلقة فيها مشكلة، عالجها أول`);
   predicted=apply(predicted,q,ops.find(o=>o.id===q.data.original)).state;
  }
  apply(predicted,d,ops.find(o=>o.id===d.data.original));
  const next=[...pending,d];
  try{await local(queueKey,next)}catch{throw Error(`ما قدرنا نحفظ محليا، لا تسكر الصفحة قبل إعادة المحاولة`)}
  if(sessionActive(epoch,email)){pending=next;render()}
  return false;
 }finally{submitting=false;void flush()}
}
// A prerequisite must be confirmed before assigning its ID to the original movement.
async function saveGuidedMaster(draft){
 if(!canWrite()||draft.type!==`master`)throw Error(`ما عندك صلاحية للتعريف`);
 if(demo)return submitDraft(draft);
 if(!navigator.onLine)throw Error(`تعريف الجديد بده إنترنت. بيانات الحركة بعدها بالنموذج، جرّب لما ترجع الشبكة.`);
 if(busy||submitting||pending.length){void flush();throw Error(`خلّص مزامنة الحركات المعلّقة بالأول، وبعدها احفظ التعريف. بيانات النموذج بتضل موجودة.`)}
 const epoch=sessionEpoch,email=user?.email,active=()=>sessionActive(epoch,email)&&canWrite();
 if(!active()||draft.actor!==email)throw Error(`الجلسة تغيّرت. افتح الحركة من جديد`);
 submitting=true;
 try{
  const result=await commit(draft,active);
  if(!active())throw Error(`الجلسة تغيّرت`);
  if(result){
   if(result.state.rev>=state.rev)state=result.state;
   if(!ops.some(o=>o.id===draft.id))ops=[result.operation,...ops];
  }else{
   const snap=await fb.getDocFromServer(refs().state);
   if(!active())throw Error(`الجلسة تغيّرت`);
   if(snap.exists()&&snap.data().rev>=state.rev)state=snap.data();
  }
  if(!state.masters[draft.data.kind]?.[draft.data.id])throw Error(`ما قدرنا نتأكد من التعريف. جرّب الحفظ مرة ثانية.`);
  await cache();
  return true;
 }finally{submitting=false;void flush()}
}
async function editQueue(index,discard){
 if(busy||submitting||!user||demo||!canWrite()||!Number.isInteger(index)||!pending[index])return;
 const epoch=sessionEpoch,email=user.email,queueKey=key(`queue`);
 const next=pending.map(q=>({...q}));
 if(discard)next.splice(index,1);else delete next[index].error;
 submitting=true;
 try{await local(queueKey,next);if(sessionActive(epoch,email)){pending=next;render()}}
 finally{submitting=false;void flush()}
}
function action(label,type,data={},p=nav[1][2]){if(!canWrite())return ``;return `<button class="action" data-op="${esc(type)}" data-data="${esc(JSON.stringify(data))}">${icon(p)}<span>${esc(label)}</span></button>`}
const metric=(label,v,detail=``)=>`<div class="card metric"><i class="indicator"></i><small>${esc(label)}</small><strong>${esc(v)}</strong><small>${esc(detail)}</small></div>`;
const panel=(title,body,extra=``)=>`<div class="panel"><div class="section-head"><h2>${esc(title)}</h2>${extra}</div>${body}</div>`;
const button=(label,attrs=``)=>`<button class="mini" ${attrs}>${esc(label)}</button>`;
const emptyHTML=msg=>`<div class="empty">${esc(msg)}</div>`;
function row(label,sub,right){return `<div class="row-line"><div><b>${esc(label)}</b><small>${esc(sub)}</small></div>${right?`<div class="row-actions">${right}</div>`:``}</div>`}
const moneyText=n=>`${fmt(n)} د.أ`, quantityText=n=>`${quantity(n)} طن`;
const quick=()=>`<div class="section-head"><h2>شو بدك تعمل؟</h2></div><div class="actions">${action(`سجل بيعة`,`sale`)}${action(`اشتري زيت`,`purchase`)}${action(`اقبض دفعة`,`receipt`,{},pathFor(`finance`))}${action(`سجل مصروف`,`expense`,{},pathFor(`finance`))}</div>`;
function trend(){const m=today().slice(0,7),d=Number(today().slice(-2)),buckets=Array.from({length:Math.ceil(d/5)},(_,i)=>({label:`${i*5+1}–${Math.min((i+1)*5,d)}`,sales:0,cost:0}));for(const o of ops){if(!o.date.startsWith(m)||Number(o.date.slice(-2))>d)continue;const b=buckets[Math.floor((Number(o.date.slice(-2))-1)/5)];if(b){b.sales+=o.effects.sales||0;b.cost+=o.effects.cost||0}}const max=Math.max(1,...buckets.map(b=>Math.max(Math.abs(b.sales),Math.abs(b.sales-b.cost))));return panel(`كيف ماشية المبيعات هالشهر؟`,`<div class="trend-legend"><span><i></i> صافي المبيعات</span><span><i></i> مجمل الربح</span></div><div class="trend-bars">${buckets.map(b=>`<div class="trend-group"><div class="trend-pair"><div class="trend-bar ${b.sales<0?`negative`:``}" style="height:${Math.max(0,Math.abs(b.sales)/max*48)}%" title="${moneyText(b.sales)}"></div><div class="trend-bar second ${b.sales-b.cost<0?`negative`:``}" style="height:${Math.max(0,Math.abs(b.sales-b.cost)/max*48)}%" title="${moneyText(b.sales-b.cost)}"></div></div><small>${b.label}</small></div>`).join(``)}</div><p>فوق الخط: موجب · تحت الخط: سالب</p>`)}
function home(){const cash=bal(`bank`,`cash`),bank=sum(accounts().filter(([id])=>id!==`cash`).map(([id])=>bal(`bank`,id))),customers=sum(Object.keys(state.masters.customer).map(id=>Math.max(0,bal(`customer`,id)))),suppliers=sum(Object.keys(state.masters.supplier).map(id=>Math.max(0,bal(`supplier`,id)))),m=today().slice(0,7),list=ops.filter(o=>o.date.startsWith(m)),profit=total(`sales`,list)+total(`transport`,list)-total(`cost`,list)-total(`expense`,list);
return `<div class="hero"><small>كل المصاري اللي معك</small><strong>${moneyText(cash+bank)}</strong><div class="hero-split"><div><small>بالبنوك</small><b>${fmt(bank)}</b></div><div><small>بالصندوق</small><b>${fmt(cash)}</b></div></div></div><div class="grid">${metric(`إلك عند الزباين`,moneyText(customers))}${metric(`عليك للموردين`,moneyText(suppliers))}${metric(`ربحك هالشهر`,moneyText(profit),`بعد تكلفة الزيت والمصاريف`)}${metric(`مصاريف هالشهر`,moneyText(total(`expense`,list)))}</div>${canWrite()?quick():``}${trend()}<div class="split">${panel(`وضع السيارات`,Object.entries(state.masters.truck).map(([id,t])=>row(t.name,`السواق: ${name(`driver`,t.driver)}`,`<b class="tag">${quantityText(sum(stockFor(id).map(x=>x[1])))}</b>`)).join(``)||emptyHTML(`لسه ما عرفت سيارات`),button(`السيارات`,`data-page="fleet"`))}${panel(`آخر الحركات`,ops.filter(o=>o.type!==`master`).slice(0,5).map(o=>row(opName(o),o.date,`<b>${moneyText(opAmount(o))}</b>`)).join(``)||emptyHTML(`لسه ما في حركات`))}</div>${alerts()}`}
function alerts(){const now=new Date(today()),a=[];for(const [id,t] of Object.entries(state.masters.truck))for(const [k,label] of [[`license`,`الترخيص`],[`insurance`,`التأمين`]])if(t[k]){const days=Math.ceil((new Date(t[k])-now)/86400000);if(days<=30)a.push(row(t.name,`${label}: ${t[k]}`,`<span class="tag ${days<0?`danger`:``}">${days<0?`منتهي`:`ضل ${days} يوم`}</span>`))}return a.length?panel(`انتبه لهاي المواعيد`,a.join(``)):``}
function opAmount(o){const d=o.data||{},e=o.effects||{};return d.total??(d.amount!==undefined?money(d.amount):e.sales||e.purchases||e.transport||e.expense||0)}
function table(list){if(!list.length)return emptyHTML(`ما في حركات بهالفترة`);return `<div class="table-wrap"><table class="ledger" role="table"><thead role="rowgroup"><tr role="row"><th scope="col">التاريخ</th><th scope="col">الحركة</th><th scope="col">الحساب / التفاصيل</th><th scope="col">المبلغ</th><th scope="col">الإجراء</th></tr></thead><tbody role="rowgroup">${list.map(o=>{const d=o.data||{},voided=!!state.voids[o.id],party=d.party?(name(`customer`,d.party)!==`—`?name(`customer`,d.party):name(`supplier`,d.party)):d.driver?name(`driver`,d.driver):d.truck?name(`truck`,d.truck):d.name||d.notes||`—`;return `<tr role="row"><td role="cell" class="ledger-date"><time datetime="${esc(o.date)}">${esc(o.date)}</time></td><td role="cell" class="ledger-kind">${esc(opName(o))} ${voided?`<span class="tag danger">ملغية</span>`:``}</td><td role="cell" class="ledger-party" dir="auto">${esc(party)}</td><td role="cell" class="ledger-amount"><bdi>${moneyText(opAmount(o))}</bdi></td><td role="cell" class="ledger-actions"><div class="ledger-buttons">${button(`تفاصيل`,`data-detail="${safeID(o.id)}"`)} ${[`sale`,`return`,`purchase`,`receipt`,`payment`,`transport`].includes(o.type)?button(`فاتورة`,`data-print="${safeID(o.id)}"`):``} ${canWrite()&&!voided&&o.type===`sale`?button(`ترجيع`,`data-op="return" data-data="${esc(JSON.stringify({original:o.id}))}"`):``} ${canWrite()&&!voided&&![`reverse`,`master`].includes(o.type)?button(`إلغاء`,`data-op="reverse" data-data="${esc(JSON.stringify({original:o.id}))}"`):``}</div></td></tr>`}).join(``)}</tbody></table></div>`}
const filterOps=list=>list.filter(o=>!search||JSON.stringify([opName(o),o.date,o.data,name(`customer`,o.data.party),name(`supplier`,o.data.party)]).toLowerCase().includes(search.toLowerCase()));
function listMasters(k){const records=Object.entries(state.masters[k]).filter(([,v])=>!search||JSON.stringify(v).toLowerCase().includes(search.toLowerCase()));return records.length?records.map(([id,v])=>row(v.name,k===`truck`?`السواق: ${name(`driver`,v.driver)}`:v.phone||v.notes||``,`${[`customer`,`supplier`,`bank`,`driver`].includes(k)?`<b>${moneyText(bal(k,id))}</b> `:k===`truck`?`<b>${quantityText(sum(stockFor(id).map(x=>x[1])))}</b> `:``}${button(`تفاصيل`,`data-master="${k}:${safeID(id)}"`)} ${canWrite()?button(`تعديل`,`data-op="master" data-data="${esc(JSON.stringify({kind:k,id}))}"`):``}`)).join(``):emptyHTML(`لسه ما في ${masterNames[k]||`بيانات`} مضاف`)}
const addMaster=k=>canWrite()?button(`+ ضيف ${masterNames[k]}`,`data-op="master" data-data="${esc(JSON.stringify({kind:k}))}"`):``;
const searchBox=()=>`<input id="searchBox" placeholder="دور على حركة أو اسم..." value="${esc(search)}" aria-label="بحث">`;
const searchResults=html=>`<div class="search-results">${html}</div>`;
function sales(){return `${canWrite()?`<div class="actions">${action(`سجل بيعة`,`sale`)}${action(`شراء زيت`,`purchase`)}${action(`عدل كمية الزيت`,`adjustStock`)}</div>`:``}${panel(`المبيعات والمشتريات`,searchResults(table(filterOps(ops.filter(o=>[`sale`,`purchase`,`return`,`adjustStock`,`reverse`].includes(o.type))))),searchBox())}`}
function directory(kind){
 const isCustomer=kind===`customer`,title=isCustomer?`الزبائن`:`الموردين`;
 const balances=Object.keys(state.masters[kind]).map(id=>bal(kind,id));
 return `<div class="grid">${metric(isCustomer?`إلك عند الزبائن`:`عليك للموردين`,moneyText(sum(balances.map(x=>Math.max(0,x)))))}
 ${metric(isCustomer?`للزبائن عندك`:`إلك عند الموردين`,moneyText(-sum(balances.map(x=>Math.min(0,x)))))}</div>
 ${canWrite()?`<div class="actions">${isCustomer?action(`اقبض دفعة`,`receipt`):action(`ادفع لمورد`,`payment`)}</div>`:``}
 ${panel(title,searchResults(listMasters(kind)),`<div class="directory-tools">${searchBox()}${addMaster(kind)}</div>`)}`;
}
function fleet(){return `<div class="toolbar"><div>${button(`السيارات`,`data-fleet="truck"`)} ${button(`السواقين`,`data-fleet="driver"`)}</div>${searchBox()}</div>${canWrite()?`<div class="actions">${action(`سجل صيانة`,`maintenance`,{},pathFor(`fleet`))}${action(`سجل نقلة للغير`,`transport`,{},pathFor(`fleet`))}${action(`ادفع راتب`,`salary`)}${action(`سلفة سواق`,`advance`)}</div>`:``}${panel(fleetTab===`truck`?`السيارات`:`السواقين`,searchResults(listMasters(fleetTab)),addMaster(fleetTab))}${alerts()}${panel(`حركات السيارات والسواقين`,searchResults(table(filterOps(ops.filter(o=>[`maintenance`,`transport`,`salary`,`advance`].includes(o.type)||o.data.truck)))))}`}
function finance(){return `<div class="grid">${metric(`بالصندوق`,moneyText(bal(`bank`,`cash`)))}${metric(`بالبنوك`,moneyText(sum(accounts().filter(([i])=>i!==`cash`).map(([i])=>bal(`bank`,i)))))}</div>${canWrite()?`<div class="actions">${action(`سجل مصروف`,`expense`)}${action(`حول مصاري`,`transfer`)}${action(`دخل رأس مال`,`capital`)}${action(`سحب شخصي`,`drawing`)}${action(`عدل رصيد`,`adjustMoney`)}${action(`ادفع لمورد`,`payment`)}</div>`:``}${panel(`حساباتك المالية`,listMasters(`bank`),addMaster(`bank`))}${panel(`الحركات المالية`,searchResults(table(filterOps(ops.filter(o=>Object.keys(o.effects?.balances||{}).some(k=>k.startsWith(`bank:`)))))),searchBox())}`}
function reports(){const list=monthOps(),sales=total(`sales`),purchase=total(`purchases`),cost=total(`cost`),exp=total(`expense`),trans=total(`transport`);return `<div class="panel report-period"><h2>فترة التقرير</h2><label>من تاريخ<input id="fromDate" type="date" value="${esc(periodStart)}"></label><label>لغاية تاريخ<input id="toDate" type="date" value="${esc(periodEnd)}"></label>${button(`طباعة / PDF`,`data-report="1"`)}</div><div class="grid report-metrics">${metric(`صافي المبيعات`,moneyText(sales))}${metric(`المشتريات`,moneyText(purchase))}${metric(`تكلفة الزيت المباع`,moneyText(cost))}${metric(`مجمل ربح المبيعات`,moneyText(sales-cost))}${metric(`دخل النقل`,moneyText(trans))}${metric(`المصاريف`,moneyText(exp))}${metric(`صافي الربح`,moneyText(sales-cost+trans-exp))}</div>${panel(`الحركات خلال الفترة`,table(list))}`}
const ownerEntries=directory=>Object.fromEntries(Object.entries(directory||{}).filter(([,level])=>level===`owner`));
function accountSettings(){
 const owned=isOwner();
 if(!owned&&role!==`full`)return ``;
 if(!demo&&!teamUsers)return panel(`المستخدمين`,emptyHTML(navigator.onLine?`جاري تحميل المستخدمين`:`اتصل بالإنترنت لإدارة الحسابات`));
 const directory=demo?roles:owned?{...teamUsers,...ownerEntries(roles)}:teamUsers;
 const option=(value,label,selected)=>`<option value="${value}" ${value===selected?`selected`:``}>${label}</option>`;
 const options=selected=>option(`view`,`View`,selected)+option(`full`,`Full Access`,selected)+(owned?option(`owner`,`Owner`,selected):``);
 const accounts=Object.entries(directory).sort(([a],[b])=>a.localeCompare(b)).map(([email,level])=>row(
  email,email===primary?`المالك الرئيسي`:``,email===primary?`<span class="tag">Owner</span>`:
   `<select aria-label="صلاحية ${esc(email)}" data-role-email="${esc(email)}">${options(level)}</select> ${button(`شيل الحساب`,`data-remove="${esc(email)}"`)}`
 )).join(``)||emptyHTML(`لسه ما في مستخدمين`);
 const title=owned?`المستخدمين (${Object.keys(directory).length} / 5)`:`المستخدمين`;
 return panel(title,accounts+`<div class="role-row"><input id="newEmail" aria-label="البريد الالكتروني" type="email" placeholder="example@gmail.com"><select id="newRole" aria-label="الصلاحية">${options(`view`)}</select><button class="primary" data-add-user="1" ${owned&&Object.keys(directory).length>=5?`disabled`:``}>ضيف حساب</button></div>`);
}
function settings(){return `${panel(`الأصناف`,listMasters(`item`),addMaster(`item`))}${panel(`المظهر والتطبيق`,`<div class="actions"><button class="action" data-theme="1">◐ غير المظهر</button><button class="action" data-install="1">↓ نزّل التطبيق</button><button class="action" data-logout="1">↪ تسجيل خروج</button></div>`)}${accountSettings()}`}
function queuePanel(){return pending.length?panel(`حركات لسه ما ترحلت`,pending.map((q,i)=>row(names[q.type]||q.type,q.error||q.date,`${button(`احذف المسودة`,`data-discard="${i}"`)} ${q.error?button(`حاول مرة ثانية`,`data-retry="${i}"`):``}`)).join(``)):``}
const views={home,sales,customers:()=>directory(`customer`),suppliers:()=>directory(`supplier`),fleet,finance,reports,settings};
function render(){if($(`app`).hidden)return;const n=nav.find(x=>x[0]===page)||nav[0],titles={home:`أهلا، ${demo?`أحمد`:(user?.displayName||`أحمد`).split(` `)[0]}`,sales:`المبيعات والشراء`,customers:`الزبائن`,suppliers:`الموردين`,fleet:`السيارات والسواقين`,finance:`مصاريك ومصاريفك`,reports:`كيف ماشي الشغل؟`,settings:`الإعدادات`};$(`heading`).textContent=titles[page];$(`subtitle`).textContent=page===`home`?`هاي نظرة سريعة على وضع شغلك اليوم`:`كل التفاصيل بمكان واحد`;const nb=(x,l=x[1])=>`<button class="nav-btn ${page===x[0]||(l===`المزيد`&&[`fleet`,`finance`].includes(page))?`active`:``}" data-page="${x[0]}">${icon(x[2])}<span>${l}</span></button>`;$(`nav`).innerHTML=nav.map(x=>nb(x)).join(``);$(`mobileNav`).innerHTML=[[`home`,`الرئيسية`],[`sales`,`الحركات`],[`customers`,`الزبائن`],[`suppliers`,`الموردين`],[`reports`,`التقارير`],[`settings`,`المزيد`]].map(([id,label])=>nb(nav.find(x=>x[0]===id),label)).join(``);$(`sync`).textContent=demo?`● تجربة`:!navigator.onLine?`● بدون إنترنت`:pending.length?`● ${pending.length} معلقة`:connection?`● متصل`:`● بيانات محلية`;$(`banner`).hidden=!demo&&canWrite()&&navigator.onLine&&!pending.length;$(`banner`).textContent=demo?`نسخة تجريبية — الحركات هون ما بتنحفظ بفايربيس`:!canWrite()?`حسابك للمشاهدة فقط`:pending.length?`في ${pending.length} حركة لسه ما ترحلت`:!navigator.onLine?`ما في إنترنت — الحركات رح تضل معلقة`:` `;const view=views[page];$(`content`).innerHTML=view()+queuePanel();if(page===`settings`){const mobileExtra=el(`div`,`mobile-shortcuts actions`);mobileExtra.innerHTML=`${button(`السيارات والسواقين`,`data-page="fleet"`)} ${button(`البنوك والمصاريف`,`data-page="finance"`)}`;$(`content`).prepend(mobileExtra)}}
function field(key,label,type=`text`,opts=[],required=true,def=``){return {key,label,type,opts,required,def}}
const selectMaster=(key,label,k,required=true,def=``)=>({...field(key,label,`select`,Object.entries(state.masters[k]).map(([id,v])=>[id,v.name]),required,def),master:k});
const bank=()=>selectMaster(`bank`,`من / إلى أي حساب؟`,`bank`,true,`cash`),method=()=>field(`method`,`كيف الدفع؟`,`select`,[[`cash`,`كاش`],[`bank`,`تحويل بنكي`],[`cheque`,`شيك`]],true,`cash`),amount=(label=`المبلغ (دينار)`)=>field(`amount`,label,`number`),paid=(label=`قديش اندفع هسا؟`)=>field(`paid`,label,`number`,[],false,`0`),notes=(required=false)=>field(`notes`,`ملاحظات`,`textarea`,[],required),truck=required=>selectMaster(`truck`,`السيارة`,`truck`,required),item=()=>selectMaster(`item`,`الصنف`,`item`),driver=()=>selectMaster(`driver`,`السواق`,`driver`),customer=()=>selectMaster(`party`,`الزبون`,`customer`),supplier=()=>selectMaster(`party`,`المورد`,`supplier`);
const NEW_PARTY=`__new_party__`;
function partyField(type){
 const f=type===`sale`?customer():supplier();
 f.opts.unshift([NEW_PARTY,type===`sale`?`+ ضيف زبون مع الحركة`:`+ ضيف مورد مع الحركة`]);
 return f;
}
function newPartyFields(type){
 const label=type===`sale`?`الزبون`:`المورد`;
 return `<fieldset id="newParty" class="new-party" hidden><legend>تعريف ${label} الجديد</legend>
 <label>اسم ${label}<input name="newPartyName" type="text" maxlength="100" disabled></label>
 <label>رقم التلفون (اختياري)<input name="newPartyPhone" type="tel" maxlength="80" disabled></label>
 <p>الاسم بينضاف للقائمة عند حفظ الحركة.</p></fieldset>`;
}
function spec(type,data){let fs=[],title=names[type],initial={...data};if(type===`master`){const k=data.kind,old=data.id?state.masters[k]?.[data.id]:null;title=old?`عدل ${masterNames[k]}`:`ضيف ${masterNames[k]}`;initial={...old,...data,id:data.id||uid()};fs=[field(`name`,k===`truck`?`نوع السيارة / اسمها`:`الاسم`)];if([`customer`,`supplier`,`driver`].includes(k))fs.push(field(`phone`,`رقم التلفون`,`tel`,[],false));if(!old&&[`customer`,`supplier`].includes(k))fs.push(field(`opening`,k===`customer`?`الرصيد الافتتاحي (موجب إلك، سالب إله)`:`الرصيد الافتتاحي (موجب عليك، سالب إلك)`,`number`,[],false,`0`));if(k===`truck`)fs.push(selectMaster(`driver`,`السواق`,`driver`,false),field(`license`,`الترخيص لغاية`,`date`,[],false),field(`insurance`,`التأمين لغاية`,`date`,[],false));fs.push(notes())}
else if(type===`sale`||type===`purchase`){fs=[partyField(type),truck(true),item()];if(type===`purchase`)fs.push(field(`unit`,`وحدة الشراء`,`select`,[[`ton`,`طن`],[`barrel`,`برميل`]],true,`ton`),field(`barrels`,`عدد البراميل (إذا بالبرميل)`,`integer`,[],false));fs.push(field(`quantity`,`الوزن الفعلي بالطن`,`number`),field(`price`,type===`purchase`?`سعر الطن`:`سعر بيع الطن`,`number`));if(type===`sale`)fs.push(field(`cost`,`تكلفة الطن عليك`,`number`));fs.push(paid(),bank(),method(),field(`cheque`,`رقم الشيك (إن وجد)`,`text`,[],false),notes())}
else if(type===`receipt`||type===`payment`)fs=[type===`receipt`?customer():supplier(),amount(),bank(),method(),field(`cheque`,`رقم الشيك (إن وجد)`,`text`,[],false),notes()];
else if(type===`transport`)fs=[customer(),truck(true),amount(`قيمة النقلة`),paid(),bank(),method(),notes()];
else if(type===`expense`)fs=[field(`category`,`نوع المصروف`,`select`,[[`fuel`,`وقود`],[`license`,`ترخيص`],[`insurance`,`تأمين`],[`fine`,`مخالفة`],[`rent`,`إيجار`],[`salary`,`رواتب عامة`],[`other`,`غير هيك`]]),truck(false),amount(),bank(),notes()];
else if(type===`maintenance`)fs=[truck(true),amount(`تكلفة الصيانة`),bank(),notes(true)];
else if(type===`salary`||type===`advance`){fs=[driver(),amount(type===`salary`?`المبلغ المدفوع فعليا`:`مبلغ السلفة`)];if(type===`salary`)fs.push(field(`offset`,`خصم من السلفة`,`number`,[],false,`0`));fs.push(bank(),notes())}
else if(type===`transfer`)fs=[bank(),selectMaster(`to`,`لأي حساب؟`,`bank`),amount(),notes()];
else if([`capital`,`drawing`,`adjustMoney`].includes(type))fs=[bank(),amount(type===`adjustMoney`?`فرق الرصيد (+ إضافة، - خصم)`:`المبلغ (دينار)`),notes(type===`adjustMoney`)];
else if(type===`adjustStock`)fs=[truck(true),item(),field(`quantity`,`فرق الكمية بالطن (+ إضافة، - خصم)`,`number`),notes(true)];
else if(type===`return`)fs=[field(`quantity`,`قديش رجع زيت بالطن؟`,`number`),paid(`قديش رجعتله مصاري؟`),bank(),method(),notes()];
else if(type===`reverse`)fs=[notes(true)];else throw Error(`نوع الحركة مش معروف`);
return {type,title,initial,fields:[field(`date`,`التاريخ`,`date`,[],true,today()),...fs]}}
const guideLabels={
 truck:[`ما في سيارة معرّفة`,`ضيف سيارة`,nav[4][2]],
 item:[`ما في صنف معرّف`,`ضيف صنف`,`M4 7l8-4 8 4v10l-8 4-8-4z M4 7l8 4 8-4 M12 11v10`],
 customer:[`ما في زبون معرّف`,`ضيف زبون`,nav[2][2]],
 supplier:[`ما في مورد معرّف`,`ضيف مورد`,nav[3][2]],
 driver:[`ما في سواق معرّف`,`ضيف سواق`,nav[2][2]],
 bank:[`ما في حساب مالي متاح`,`ضيف حساب مالي`,nav[5][2]]
};
let guideStack=[];
const editorFields=()=>$('editor').elements;
function needsDefinition(form,f){
 return !!(f.master&&f.required&&!f.opts.some(([id])=>id!==NEW_PARTY&&
  !(form.type===`transfer`&&f.key===`to`&&id===editorFields().bank.value)));
}
function renderPrerequisites(){
 const box=$('definitionGuide'),form=modalSpec;if(!box||!form)return;
 const els=editorFields();
 if(form.type===`transfer`&&els.to&&els.bank){
  const from=els.bank.value;
  if(from&&els.to.value===from)els.to.value=``;
  [...els.to.options].forEach(o=>{o.disabled=!!o.value&&o.value===from});
 }
 const missing=form.fields.filter(f=>needsDefinition(form,f)),keys=new Set(missing.map(f=>f.key));
 for(const f of form.fields.filter(f=>f.master)){
  const quick=$(`quick-master-${f.key}`);if(quick)quick.hidden=keys.has(f.key);
 }
 const signature=missing.map(f=>f.key).join(',');
 if(box.dataset.guideKeys!==signature){
  box.dataset.guideKeys=signature;
  box.hidden=!missing.length;
  box.innerHTML=missing.length?`<div class="guide-intro"><span class="guide-kicker">خطوة قبل الحفظ</span><strong>عرّف الناقص وكمّل</strong><p>اللي عبّيته بضل موجود. بعد التعريف بترجع لهون.</p></div>
   <div class="guide-list">${missing.map(f=>{const [label,add,path]=guideLabels[f.master],message=form.type===`transfer`&&f.key===`to`?`التحويل بده حساب ثاني`:label;return `<div class="guide-row"><span class="guide-icon">${icon(path)}</span><span class="guide-name">${esc(message)}</span><button type="button" class="guide-add" data-guide-field="${f.key}">${esc(add)}<span aria-hidden="true">+</span></button></div>`}).join('')}</div>`:``;
 }
 $('save').textContent=missing.length?`كمّل التعريف`:guideStack.length?`احفظ وارجع`:`احفظ الحركة`;
 $('editor').noValidate=missing.length>0;
}
function captureMovement(){
 const values={};
 for(const element of editorFields())if(element.name)values[element.name]=element.value;
 return {type:modalSpec.type,data:{...modalSpec.initial,...values},opId:modalSpec.opId,scroll:$('modal').scrollTop};
}
function startDefinition(key){
 if(!modalSpec||$('save').disabled||!canWrite())return;
 const field=modalSpec.fields.find(f=>f.key===key&&f.master);
 if(!field)return;
 const from=captureMovement();
 guideStack.push({...from,key,kind:field.master});
 openEditor(`master`,{kind:field.master,date:from.data.date||today()});
 editorFields().name.focus({preventScroll:true});
}
function closeEditor(){
 if($('save').disabled)return;
 if(!guideStack.length){$('modal').close();modalSpec=null;return}
 resumeMovement();
}
function resumeMovement(selectedId){
 const prior=guideStack.pop();
 if(!prior)return;
 if(selectedId)prior.data[prior.key]=selectedId;
 openEditor(prior.type,prior.data,prior.opId);
 $('modal').scrollTop=prior.scroll;
 editorFields()[prior.key]?.focus({preventScroll:true});
 if(selectedId)toast(`انضاف ${state.masters[prior.kind][selectedId].name}. كمّل الحركة.`);
}
function openEditor(type,data={},opId){if(!canWrite())return toast(`صلاحيتك مشاهدة فقط`);modalSpec=spec(type,data);modalSpec.opId=opId;const parent=guideStack.at(-1);$('modal').classList.toggle('guided-form',!!parent);$('cancelModal').textContent=parent?'رجوع بدون حفظ':'رجوع';$(`modalTitle`).textContent=modalSpec.title;$(`formError`).textContent=``;$(`save`).hidden=false;$(`fields`).innerHTML=`${parent?`<div class="guide-context"><span class="guide-icon">${icon(guideLabels[parent.kind][2])}</span><div><strong>خطوة داخل ${esc(names[parent.type]||`التعريف`)}</strong><p>بعد الحفظ بترجع لنفس النموذج. الحركة الأصلية ما بتنحفظ لحالها.</p></div></div>`:``}
 <section id="definitionGuide" class="definition-guide" aria-label="التعريفات المطلوبة" hidden></section><div class="form-grid">${modalSpec.fields.map(f=>{const value=modalSpec.initial[f.key]??f.def,req=f.required?`required`:``;let input=f.type===`select`?`<select name="${f.key}" ${req}><option value="">اختار...</option>${f.opts.map(([v,l])=>`<option value="${esc(v)}" ${String(value)===String(v)?`selected`:``}>${esc(l)}</option>`).join(``)}</select>`:f.type===`textarea`?`<textarea name="${f.key}" maxlength="500" rows="2" ${req}>${esc(value)}</textarea>`:`<input name="${f.key}" type="${f.type===`integer`?`number`:f.type}" ${f.type===`number`?`step="0.001"`:f.type===`integer`?`step="1" min="1"`:``} value="${esc(value)}" ${req} maxlength="100">`;return `<div class="editor-field ${f.type===`textarea`?`wide`:``}"><label>${esc(f.label)}${input}</label>${f.master?`<button type="button" id="quick-master-${f.key}" class="guide-quick" data-guide-field="${f.key}"><span aria-hidden="true">+</span> ${esc(guideLabels[f.master][1])}</button>`:``}</div>${f.key===`party`&&[`sale`,`purchase`].includes(type)?newPartyFields(type):``}`}).join(``)}</div><div id="estimate" class="muted"></div>`;const f=editorFields();for(const key of [`newPartyName`,`newPartyPhone`])if(f[key]&&data[key]!==undefined)f[key].value=data[key];
 if(!$('modal').open)$('modal').showModal();$('modal').scrollTop=0;renderPrerequisites();updateEstimate()}
function updateEstimate(){
 if(!modalSpec)return;
 const f=$(`editor`).elements,box=$(`estimate`),type=modalSpec.type;
 if(!box||![`sale`,`purchase`].includes(type))return;
 const inline=$(`newParty`),adding=f.party?.value===NEW_PARTY;
 if(inline){
  inline.hidden=!adding;f.newPartyName.disabled=!adding;f.newPartyName.required=adding;f.newPartyPhone.disabled=!adding;
 }
 const unit=f.unit?.value,barrel=unit===`barrel`;
 if(f.barrels){f.barrels.closest(`.editor-field`).hidden=!barrel;f.barrels.required=barrel;f.price.closest(`label`).firstChild.textContent=barrel?`سعر البرميل`:`سعر الطن`}
 try{
  const {total}=pricedMovement(type,{unit,barrels:f.barrels?.value,quantity:f.quantity.value,price:f.price.value});
  const paid=money(f.paid?.value||0);
  box.textContent=`قيمة الحركة: ${fmt(total)} د.أ | المتبقي: ${fmt(total-paid)} د.أ`;
 }catch{box.textContent=``}
}
async function saveForm(e){
 e.preventDefault();
 if(!modalSpec||$(`save`).disabled)return;
 const form=modalSpec,epoch=sessionEpoch;
 const missing=form.fields.find(f=>needsDefinition(form,f));
 if(missing){startDefinition(missing.key);return}
 if(!$('editor').reportValidity())return;
 const guided=form.type===`master`&&guideStack.length>0;
 const data=Object.fromEntries(new FormData($(`editor`)).entries()),date=data.date;delete data.date;
 if(data.party===NEW_PARTY&&[`sale`,`purchase`].includes(form.type)){
  data.newParty={name:data.newPartyName||``,phone:data.newPartyPhone||``};
  delete data.party;
 }
 delete data.newPartyName;delete data.newPartyPhone;
 Object.assign(data,Object.fromEntries(Object.entries(form.initial).filter(([k])=>[`kind`,`id`,`original`].includes(k))));
 form.opId||=uid();
 const current=()=>epoch===sessionEpoch&&form===modalSpec;
 $(`save`).disabled=true;$(`formError`).textContent=``;
 if(guided)$('save').textContent='جاري حفظ التعريف…';
 try{
  const draft={id:form.opId,type:form.type,date,data,actor:actor(),created:new Date().toISOString()};
  const saved=guided?await saveGuidedMaster(draft):await submitDraft(draft);
  if(!current())return;
  if(guided){resumeMovement(data.id);render();return}
  $(`modal`).close();
  toast(saved?`تمام، انحفظت الحركة`:`انحفظت عالجهاز، بانتظار المزامنة`);render();
 }catch(error){if(current())$(`formError`).textContent=error.message}
 finally{$(`save`).disabled=false;if(guided&&current())renderPrerequisites()}
}
function details(title,html){guideStack=[];modalSpec=null;$('modal').classList.remove('guided-form');$('editor').noValidate=false;$('cancelModal').textContent='رجوع';$(`modalTitle`).textContent=title;$(`fields`).innerHTML=html;$(`formError`).textContent=``;$(`save`).hidden=true;$(`modal`).showModal()}
function detailOp(id){const o=ops.find(x=>x.id===id);if(!o)return;const labels={party:`الحساب`,truck:`السيارة`,item:`الصنف`,driver:`السواق`,bank:`الحساب المالي`,to:`الحساب المستلم`,quantity:`الكمية بالطن`,price:`سعر الطن`,cost:`تكلفة الطن`,amount:`المبلغ`,paid:`المدفوع`,notes:`ملاحظات`,cheque:`رقم الشيك`,unit:`الوحدة`,barrels:`عدد البراميل`,offset:`خصم السلفة`,category:`التصنيف`,method:`طريقة الدفع`};const lookup={party:d=>name(`customer`,d)!==`—`?name(`customer`,d):name(`supplier`,d),truck:d=>name(`truck`,d),item:d=>name(`item`,d),driver:d=>name(`driver`,d),bank:d=>name(`bank`,d),to:d=>name(`bank`,d),method:d=>({cash:`كاش`,bank:`تحويل`,cheque:`شيك`}[d]||d),unit:d=>d===`barrel`?`برميل`:`طن`};details(opName(o),row(`التاريخ`,o.date,``)+row(`سجلها`,o.actor,``)+Object.entries(o.data).filter(([k,v])=>labels[k]&&v!==``).map(([k,v])=>row(labels[k],String(lookup[k]?lookup[k](v):v),``)).join(``)+row(`المبلغ`,moneyText(opAmount(o)),``))}
function detailMaster(k,id){const v=state.masters[k]?.[id];if(!v)return;const list=ops.filter(o=>Object.hasOwn(o.effects?.balances||{},`${k}:${id}`)||o.data[k]===id||o.data.party===id);let html=row(masterNames[k],v.name,``)+(v.phone?row(`التلفون`,v.phone,``):``)+(v.notes?row(`ملاحظات`,v.notes,``):``);if([`customer`,`supplier`,`driver`,`bank`].includes(k))html+=row(`الرصيد`,moneyText(bal(k,id)),button(`كشف PDF`,`data-statement="${k}:${esc(id)}"`));if(k===`truck`)html+=row(`السواق`,name(`driver`,v.driver),``)+row(`الترخيص`,v.license||`—`,``)+row(`التأمين`,v.insurance||`—`,``)+stockFor(id).map(([key,n])=>row(name(`item`,key.split(`:`)[1]),quantityText(n),``)).join(``);html+=`<h3>كل الحركات</h3>`+table(list);details(v.name,html)}
function printDoc(title,body){const w=window.open(``,`_blank`);if(!w)return toast(`اسمح بفتح النوافذ عشان تطبع`);w.document.open();w.document.write(`<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>body{font-family:Arial,sans-serif;padding:30px;color:#183333}header{border-bottom:3px solid #099999;padding-bottom:20px;margin-bottom:25px}h1{font-size:26px}table{width:100%;border-collapse:collapse;text-align:right}th,td{padding:10px;border-bottom:1px solid #ddd}th{background:#e8f5f4}button{padding:10px 15px;margin:10px;background:#099999;color:white;border:0;border-radius:8px}@media screen and (max-width:680px){body{padding:12px}h1{font-size:20px}table{table-layout:fixed}th,td{padding:6px 4px;font-size:12px;overflow-wrap:anywhere}button{min-height:44px;width:100%;margin:12px 0}}@media print{button,.share-help{display:none}body{padding:0}}</style></head><body><header><b>AHMAD GHANEM</b><h1>${esc(title)}</h1><p>التاريخ: ${today()}</p></header>${body}<button onclick="window.print()">طباعة / حفظ PDF</button><p class="share-help">للمشاركة على واتساب: احفظ الملف PDF وابعثه للجهة المطلوبة.</p></body></html>`);w.document.close()}
function simpleTable(headers,rows){return `<table><thead><tr>${headers.map(h=>`<th>${esc(h)}</th>`).join(``)}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(c=>`<td>${esc(c)}</td>`).join(``)}</tr>`).join(``)}</tbody></table>`}
function invoice(id){const o=ops.find(x=>x.id===id);if(!o)return;const d=o.data;printDoc(`${opName(o)} ${state.voids[id]?`— ملغية`:``}`,simpleTable([`البيان`,`التفاصيل`],[[`رقم الحركة`,o.id],[`التاريخ`,o.date],[`الطرف`,d.party?(name(`customer`,d.party)!==`—`?name(`customer`,d.party):name(`supplier`,d.party)):`—`],[`الصنف`,d.item?name(`item`,d.item):`—`],[`الكمية`,d.quantity||`—`],[d.unit===`barrel`?`سعر البرميل`:`سعر الطن`,d.price||`—`],[`عدد البراميل`,d.barrels||`—`],[`القيمة`,moneyText(opAmount(o))],[`المدفوع / المرجع`,d.paidFils!==undefined?moneyText(d.paidFils):d.paid!==undefined?moneyText(money(d.paid)):`—`],[`ملاحظات`,d.notes||`—`]]))}
function statement(k,id){const key=`${k}:${id}`,list=ops.filter(o=>Object.hasOwn(o.effects?.balances||{},key)).sort((a,b)=>a.date.localeCompare(b.date)||(a.created||``).localeCompare(b.created||``));let running=0;printDoc(`كشف حساب ${name(k,id)}`,simpleTable([`التاريخ`,`الحركة`,`فرق الرصيد`,`الرصيد`],list.map(o=>{const x=o.effects.balances[key];running+=x;return [o.date,opName(o),moneyText(x),moneyText(running)]}))+`<h3>الرصيد الحالي: ${moneyText(bal(k,id))}</h3>`)}
function reportPrint(){const l=monthOps();printDoc(`تقرير الشغل ${periodStart} إلى ${periodEnd}`,simpleTable([`البيان`,`القيمة`],[[`المبيعات`,moneyText(total(`sales`))],[`المشتريات`,moneyText(total(`purchases`))],[`تكلفة المباع`,moneyText(total(`cost`))],[`دخل النقل`,moneyText(total(`transport`))],[`المصاريف`,moneyText(total(`expense`))],[`صافي الربح`,moneyText(total(`sales`)+total(`transport`)-total(`cost`)-total(`expense`))]])+simpleTable([`التاريخ`,`الحركة`,`المبلغ`],l.map(o=>[o.date,opName(o),moneyText(opAmount(o))])))}
async function changeRole(email,level,adding=false){
 const owned=isOwner(),epoch=sessionEpoch, signedEmail=user?.email;
 if(!owned&&role!==`full`)return;
 email=email.trim().toLowerCase();
 if(!/^[a-z0-9.!#$%&*+/=?^_`{|}~-]+@[a-z0-9.-]+[.][a-z0-9-]+$/.test(email))throw Error(`اكتب إيميل صحيح`);
 if(level!==null&&!([ `view`,`full`,...(owned?[`owner`]:[]) ].includes(level)))throw Error(`اختار صلاحية صحيحة`);
 if(email===primary)throw Error(`ما بتقدر تعدل المالك الرئيسي`);
 const update=old=>{
  if(adding&&Object.hasOwn(old,email))throw Error(`الحساب مضاف من قبل`);
  if(!adding&&!Object.hasOwn(old,email))throw Error(`الحساب مش موجود بالقائمة`);
  const next={...old};
  if(level)next[email]=level;else delete next[email];
  if(Object.keys(next).length>5)throw Error(owned?`الحد 5 حسابات`:`ما قدرنا نضيف الحساب`);
  return next;
 };
 if(demo){roles=update(roles);render();return}
 if(!navigator.onLine||!teamUsers)throw Error(`اتصل بالإنترنت لإدارة الحسابات`);
 try{
  await fb.runTransaction(db,async tx=>{
   if(!sessionActive(epoch,signedEmail))throw Error(`الجلسة تغيّرت`);
   const r=refs(),t=await tx.get(r.team);
   if(!t.exists())throw Error(`دليل المستخدمين مش جاهز`);
   const team=t.data().roles;
   if(owned){
    const reg=await tx.get(r.registry),data=reg.data();
    if(email===data.primary)throw Error(`ما بتقدر تعدل المالك الرئيسي`);
    const next=update({...team,...ownerEntries(data.roles)});
    tx.update(r.registry,{roles:ownerEntries(next)});
    tx.update(r.team,{roles:Object.fromEntries(Object.entries(next).filter(([,value])=>value!==`owner`))});
   }else{
    if(team[signedEmail]!==`full`)throw Error(`ما قدرنا نعدّل الحساب`);
    tx.update(r.team,{roles:update(team)});
   }
  });
 }catch(e){if(!owned&&e.code===`permission-denied`)throw Error(`ما قدرنا نحفظ التغيير. راجع البريد وحاول مرة ثانية`);throw e}
 toast(`تمام، تعدلت الصلاحيات`);
 if(!owned&&email===signedEmail&&level!==`full`&&sessionActive(epoch,signedEmail))void start(user);
}
function toggleTheme(){document.body.classList.toggle(`dark`);localStorage.setItem(`ag-theme`,document.body.classList.contains(`dark`)?`dark`:`light`)}
async function install(){if(installEvent){await installEvent.prompt();installEvent=null;$(`install`).hidden=true}else toast(`من قائمة المتصفح اختار إضافة للشاشة الرئيسية أو تثبيت التطبيق`)}
async function logout(){if(busy||submitting)return toast(`استنى شوي لغاية ما تخلص المزامنة`);if(pending.length&&!confirm(`في حركات معلقة عالجهاز. متأكد بدك تطلع؟`))return;if(!demo&&user){try{await local(key(`cache`),undefined)}catch{}await authApi.signOut(auth)}reset();demo=false;user=null;loginView()}
function demoStart(){reset();demo=true;role=`owner`;primary=`demo@example.com`;roles={[primary]:`owner`};let i=0;const run=(type,data)=>{const r=apply(state,{id:`demo-${++i}`,date:today(),type,data,created:new Date().toISOString(),actor:`demo`});state=r.state;ops.unshift(r.operation)};for(const [kind,id,n] of [[`customer`,`c1`,`شركة النور`],[`customer`,`c2`,`مصنع الشرق`],[`supplier`,`s1`,`مورد الزيت`],[`item`,`oil`,`زيت محروق`],[`driver`,`d1`,`أبو محمد`],[`bank`,`b1`,`البنك`]])run(`master`,{kind,id,name:n,opening:kind===`customer`?800:0});run(`master`,{kind:`truck`,id:`t1`,name:`مرسيدس`,driver:`d1`});run(`master`,{kind:`truck`,id:`t2`,name:`فولفو`});run(`capital`,{bank:`b1`,amount:10500});run(`capital`,{bank:`cash`,amount:2350});run(`purchase`,{party:`s1`,truck:`t1`,item:`oil`,quantity:10,price:100,paid:0});run(`purchase`,{party:`s1`,truck:`t2`,item:`oil`,quantity:3.2,price:100,paid:0});run(`sale`,{party:`c1`,truck:`t1`,item:`oil`,quantity:2.5,price:200,cost:100,paid:0});enter()}
let authApi;
async function init(){document.body.classList.toggle(`dark`,localStorage.getItem(`ag-theme`)===`dark`);$(`demo`).onclick=demoStart;$(`theme`).onclick=toggleTheme;$(`install`).onclick=install;$(`logout`).onclick=logout;$(`sync`).onclick=()=>{if(!demo&&user&&navigator.onLine){subscribe();flush()}else toast(demo?`هاي نسخة تجريبية`:`تأكد من الإنترنت`)};$('closeModal').onclick=$('cancelModal').onclick=closeEditor;
 $('modal').addEventListener('cancel',e=>{e.preventDefault();closeEditor()});
 $('editor').onsubmit=saveForm;$('editor').oninput=()=>{renderPrerequisites();updateEstimate()};
 $('editor').addEventListener('click',e=>{const hit=e.target.closest('button[data-guide-field]');if(hit)startDefinition(hit.dataset.guideField)});window.addEventListener(`beforeinstallprompt`,e=>{e.preventDefault();installEvent=e;$(`install`).hidden=false});window.addEventListener(`online`,()=>{connection=true;if(user&&!demo){subscribe();flush()}render()});window.addEventListener(`offline`,()=>{connection=false;render()});document.addEventListener(`click`,async e=>{const b=e.target.closest(`button[data-page],button[data-op],button[data-fleet],button[data-detail],button[data-master],button[data-print],button[data-report],button[data-statement],button[data-theme],button[data-install],button[data-logout],button[data-remove],button[data-add-user],button[data-discard],button[data-retry]`);if(!b)return;const d=b.dataset;try{if(d.page){page=d.page;search=``;render();window.scrollTo({top:0,behavior:`instant`})}else if(d.op){if($(`modal`).open)$(`modal`).close();openEditor(d.op,JSON.parse(d.data||`{}`))}else if(d.fleet){fleetTab=d.fleet;search=``;render()}else if(d.detail){if($(`modal`).open)$(`modal`).close();detailOp(d.detail)}else if(d.master){detailMaster(...d.master.split(`:`))}else if(d.print)invoice(d.print);else if(d.report)reportPrint();else if(d.statement)statement(...d.statement.split(`:`));else if(d.theme)toggleTheme();else if(d.install)install();else if(d.logout)logout();else if(d.remove&&confirm(`متأكد بدك تشيل الحساب؟`))await changeRole(d.remove,null);else if(d.addUser)await changeRole($(`newEmail`).value,$(`newRole`).value,true);else if(d.discard!==undefined&&!busy&&!submitting&&confirm(`متأكد بدك تحذف المسودة من الجهاز؟`))await editQueue(Number(d.discard),true);else if(d.retry!==undefined)await editQueue(Number(d.retry),false)}catch(e){showError(e)}});document.addEventListener(`change`,async e=>{try{if(e.target.dataset.roleEmail)await changeRole(e.target.dataset.roleEmail,e.target.value);if(e.target.id===`fromDate`||e.target.id===`toDate`){periodStart=$(`fromDate`).value;periodEnd=$(`toDate`).value;if(periodStart>periodEnd)toast(`تاريخ البداية لازم يكون قبل النهاية`);render()}}catch(e){showError(e);render()}});document.addEventListener(`input`,e=>{if(e.target.id===`searchBox`){search=e.target.value;const draft=document.createElement(`template`);draft.innerHTML=views[page]();const results=draft.content.querySelectorAll(`.search-results`);document.querySelectorAll(`#content .search-results`).forEach((node,i)=>{if(results[i])node.replaceChildren(...results[i].childNodes)})}});if(`serviceWorker` in navigator)navigator.serviceWorker.register(`./sw.js`).catch(console.warn);
try{const base=`https://www.gstatic.com/firebasejs/11.10.0/`;const [appApi,a,f]=await Promise.all([import(base+`firebase-app.js`),import(base+`firebase-auth.js`),import(base+`firebase-firestore.js`)]);authApi=a;fb=f;const app=appApi.initializeApp({apiKey:`AIzaSyDIxFAh9FDrBZ4v7W4rJxSQGImW26VkKA4`,authDomain:`ahmadghanem-78a4b.firebaseapp.com`,projectId:`ahmadghanem-78a4b`,storageBucket:`ahmadghanem-78a4b.firebasestorage.app`,messagingSenderId:`661480776145`,appId:`1:661480776145:web:381c038b66fe305520c0f0`});auth=a.getAuth(app);db=f.getFirestore(app);$(`signIn`).onclick=async()=>{try{const provider=new a.GoogleAuthProvider();provider.setCustomParameters({prompt:`select_account`});await a.signInWithPopup(auth,provider)}catch(e){$(`loginMessage`).textContent=`ما قدرنا ندخلك: ${e.message}`}};a.onAuthStateChanged(auth,u=>{if(!demo)start(u)})}catch(e){$(`signIn`).disabled=true;$(`loginMessage`).textContent=`ربط Firebase مش جاهز، بتقدر تجرب التصميم.`;console.error(e)}}
init();
})();
