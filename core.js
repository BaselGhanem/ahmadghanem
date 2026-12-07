const core=(function core(){
const empty=()=>({masters:{customer:{},supplier:{},item:{},truck:{},driver:{},bank:{cash:{name:`الصندوق`}}},balances:{},stock:{},returns:{},voids:{},rev:0,lastId:``});
const money=v=>Math.round(Number(v)*1000), req=(v,m)=>{if(!v)throw Error(m)}, val=v=>String(v??``).trim(), add=(o,k,n)=>{o[k]=(o[k]||0)+n;req(Number.isSafeInteger(o[k]),`الرقم أكبر من المسموح`)};
const num=(v,positive=true)=>{const n=money(v);req(Number.isSafeInteger(n)&&Math.abs(n)<1e12&&(!positive||n>0),`تأكد من الرقم`);return n};
function roundedRatio(a,b,divisor){
 const div=BigInt(divisor),n=Number((BigInt(a)*BigInt(b)+div/2n)/div);
 req(Number.isSafeInteger(n),`قيمة العملية غير صحيحة`);
 return n;
}
function pricedMovement(type,d){
 const q=num(d.quantity),p=num(d.price),barrel=type===`purchase`&&d.unit===`barrel`,barrels=Number(d.barrels);
 if(barrel)req(Number.isSafeInteger(barrels)&&barrels>0,`دخل عدد البراميل`);
 const total=roundedRatio(barrel?barrels:q,p,barrel?1:1000);
 req(total>0,`قيمة العملية غير صحيحة`);
 return {q,p,total};
}
const names={sale:`بيعة`,purchase:`شراء`,receipt:`قبض دفعة`,payment:`دفعة لمورد`,expense:`مصروف`,maintenance:`صيانة`,transport:`نقلة للغير`,salary:`راتب سواق`,advance:`سلفة سواق`,transfer:`تحويل مصاري`,capital:`إضافة رأس مال`,drawing:`سحب شخصي`,adjustMoney:`تسوية رصيد`,adjustStock:`تعديل كمية الزيت`,return:`مرتجع بيعة`,reverse:`إلغاء حركة`,master:`تعريف أو تعديل`};
const masterNames={customer:`زبون`,supplier:`مورد`,item:`صنف`,truck:`سيارة`,driver:`سواق`,bank:`حساب مالي`};
function apply(previous,draft,original=null){
const s=JSON.parse(JSON.stringify(previous||empty())),d={...draft.data},e={balances:{},stock:{},returns:{},sales:0,purchases:0,cost:0,expense:0,transport:0,capital:0,drawings:0},type=draft.type;
const master=(k,id)=>{const v=s.masters[k]?.[id];req(v,`اختار ${masterNames[k]} موجود`);return v};
const b=(k,id,n)=>{master(k,id);add(e.balances,`${k}:${id}`,n)};
const st=(t,i,n)=>{master(`truck`,t);master(`item`,i);add(e.stock,`${t}:${i}`,n)};
const amt=()=>num(d.amount), zero=v=>{const n=num(v||0,false);req(n>=0,`المبلغ ما بصير يكون سالب`);return n};
const method=()=>req([`cash`,`bank`,`cheque`].includes(d.method),`اختار طريقة الدفع`);
const pay=(k,id,n,p)=>{req(p<=n,`الدفعة أكبر من قيمة العملية`);if(p){method();b(`bank`,d.bank,k===`customer`?p:-p)}b(k,id,n-p)};
req(/^\d{4}-\d{2}-\d{2}$/.test(draft.date)&&!isNaN(Date.parse(draft.date))&&new Date(draft.date).toISOString().slice(0,10)===draft.date,`حدد تاريخ صحيح`);
if(type===`master`){const {kind,id}=d;req(Object.hasOwn(s.masters,kind)&&/^[a-zA-Z0-9-]{1,80}$/.test(id),`تعريف غير صحيح`);const old=s.masters[kind][id];req(val(d.name)&&val(d.name).length<=100,`اكتب الاسم`);const record={name:val(d.name),phone:val(d.phone).slice(0,80),notes:val(d.notes).slice(0,500),driver:val(d.driver),license:val(d.license),insurance:val(d.insurance)};if(kind===`truck`&&record.driver)master(`driver`,record.driver);s.masters[kind][id]=record;if(!old&&[`customer`,`supplier`].includes(kind))b(kind,id,num(d.opening||0,false));}
else if(type===`sale`||type===`purchase`){if(d.newParty!==undefined){
 const kind=type===`sale`?`customer`:`supplier`,id=`party-${draft.id}`;
 const name=typeof d.newParty?.name===`string`?val(d.newParty.name):``,phone=val(d.newParty?.phone).slice(0,80);
 req(!d.party&&/^[a-zA-Z0-9-]{1,80}$/.test(id)&&name&&name.length<=100,`اكتب اسم ${masterNames[kind]} صحيح`);
 const canonical=x=>x.normalize(`NFKC`).trim().replace(/\s+/g,` `).toLocaleLowerCase();
 req(!Object.values(s.masters[kind]).some(r=>canonical(r.name)===canonical(name)),`الاسم موجود. اختاره من القائمة بدل ما تضيفه مرة ثانية`);
 s.masters[kind][id]={name,phone,notes:``,driver:``,license:``,insurance:``};
 d.party=id;delete d.newParty;
}
const {q,p,total}=pricedMovement(type,d),paid=zero(d.paid);if(type===`sale`){req(d.cost!==``&&d.cost!=null,`دخل تكلفة الطن`);st(d.truck,d.item,-q);pay(`customer`,d.party,total,paid);e.sales=total;e.cost=roundedRatio(q,zero(d.cost),1000);d.costTotal=e.cost}else{st(d.truck,d.item,q);pay(`supplier`,d.party,total,paid);e.purchases=total}Object.assign(d,{total,quantityKg:q,paidFils:paid,priceFils:p})}
else if(type===`receipt`||type===`payment`){method();const n=amt(),k=type===`receipt`?`customer`:`supplier`;b(k,d.party,-n);b(`bank`,d.bank,type===`receipt`?n:-n)}
else if([`expense`,`maintenance`,`salary`,`advance`].includes(type)){const n=amt();b(`bank`,d.bank,-n);if(type===`maintenance`||d.truck)master(`truck`,d.truck);if(type===`salary`||type===`advance`)master(`driver`,d.driver);if(type===`advance`)b(`driver`,d.driver,n);else{e.expense=n;if(type===`salary`){const o=zero(d.offset);req(o<=(s.balances[`driver:${d.driver}`]||0),`خصم السلفة أكبر من المتبقي`);b(`driver`,d.driver,-o);e.expense+=o}}}
else if(type===`transport`){const n=amt();master(`truck`,d.truck);pay(`customer`,d.party,n,zero(d.paid));e.transport=n}
else if(type===`transfer`){const n=amt();req(d.bank!==d.to,`اختار حسابين مختلفين`);b(`bank`,d.bank,-n);b(`bank`,d.to,n)}
else if([`capital`,`drawing`,`adjustMoney`].includes(type)){const n=type===`adjustMoney`?num(d.amount,false):amt();req(n!==0,`دخل مبلغ`);b(`bank`,d.bank,type===`drawing`?-n:n);if(type===`capital`)e.capital=n;if(type===`drawing`)e.drawings=n;if(type===`adjustMoney`)req(val(d.notes),`اكتب سبب التسوية`)}
else if(type===`adjustStock`){const q=num(d.quantity,false);req(q!==0&&val(d.notes),`دخل فرق الكمية وسببه`);st(d.truck,d.item,q)}
else if(type===`return`){req(original?.type===`sale`&&!s.voids[original.id],`البيعة مش موجودة أو ملغية`);const a=original.data,q=num(d.quantity),old=s.returns[original.id]||0;req(q+old<=a.quantityKg,`الكمية أكبر من المتبقي للترجيع`);const t=roundedRatio(old+q,a.priceFils,1000)-roundedRatio(old,a.priceFils,1000),c=roundedRatio(old+q,a.costTotal,a.quantityKg)-roundedRatio(old,a.costTotal,a.quantityKg),refund=zero(d.paid);req(refund<=t,`المبلغ المرجع أكبر من قيمة المرتجع`);st(a.truck,a.item,q);b(`customer`,a.party,-t+refund);if(refund){method();b(`bank`,d.bank,-refund)}add(e.returns,original.id,q);e.sales=-t;e.cost=-c;Object.assign(d,{party:a.party,item:a.item,truck:a.truck,total:t,quantityKg:q,paidFils:refund})}
else if(type===`reverse`){req(original&&![`reverse`,`master`].includes(original.type)&&!s.voids[original.id],`ما بتقدر تلغي هاي الحركة`);req(!(original.type===`sale`&&(s.returns[original.id]||0)>0),`الغِ المرتجعات أولا`);req(val(d.notes),`اكتب سبب الإلغاء`);for(const k of Object.keys(e)){if(typeof e[k]===`object`){for(const [id,n] of Object.entries(original.effects[k]||{}))e[k][id]=-n}else e[k]=-(original.effects[k]||0)}s.voids[original.id]=draft.id;Object.assign(d,{party:original.data.party||``,truck:original.data.truck||``,driver:original.data.driver||``})}
else throw Error(`نوع الحركة مش معروف`);
for(const k of [`balances`,`stock`,`returns`])for(const [id,n] of Object.entries(e[k])){add(s[k],id,n);if(k!==`balances`)req(s[k][id]>=0,`ما في زيت كفاية بالسيارة أو الكمية غير مسموحة`)}
s.rev=(s.rev||0)+1;s.lastId=draft.id;return {state:s,operation:{...draft,data:d,effects:e}};
}
return {empty,money,names,masterNames,apply,pricedMovement};
})();
export const {empty,money,names,masterNames,apply,pricedMovement}=core;
