import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {initializeTestEnvironment,assertSucceeds,assertFails} from '@firebase/rules-unit-testing';
import {doc,getDoc,getDocFromServer,setDoc,updateDoc,deleteDoc,writeBatch,collection,getDocs,runTransaction,disableNetwork,enableNetwork} from 'firebase/firestore';
import {apply,empty,pricedMovement} from '../core.js';
const app=await readFile(new URL('../app.js',import.meta.url),'utf8');
const commitSource=app.slice(app.indexOf('async function commit('),app.indexOf('async function flush('));
if(!process.env.FIRESTORE_EMULATOR_HOST) throw Error("Start this test with the local Firestore Emulator.");
const env=await initializeTestEnvironment({projectId:'demo-ahmadghanem',firestore:{rules:await readFile(new URL('../firestore.rules',import.meta.url),'utf8')}});
const owner='owner@example.test', full='full@example.test', view='view@example.test', guest='guest@example.test';
const roles={[owner]:'owner',[full]:'full',[view]:'view'};
const client=(email,verified=true,provider='google.com')=>env.authenticatedContext(email,{email,email_verified:verified,firebase:{sign_in_provider:provider,identities:{}}}).firestore();
const o=client(owner),f=client(full),v=client(view),g=client(guest),u=client(owner,false),p=client(owner,true,'password'),anon=env.unauthenticatedContext().firestore();
const registry=d=>doc(d,'access/registry'), state=d=>doc(d,'business/state'), op=(d,id)=>doc(d,'operations',id);
const team=d=>doc(d,'access/team');
const nonOwners=roles=>Object.fromEntries(Object.entries(roles).filter(([,role])=>role!=='owner'));
const seed=async()=>env.withSecurityRulesDisabled(async c=>{
 const d=c.firestore();
 await setDoc(registry(d),{primary:owner,roles});
 await setDoc(team(d),{viewer:full,roles:nonOwners(roles)});
});
const changeRoles=(d,next,override)=>{const b=writeBatch(d);b.update(registry(d),{roles:Object.fromEntries(Object.entries(next).filter(([,role])=>role==='owner'))});b.update(team(d),{roles:override??nonOwners(next)});return b.commit();};

const entry=(actor,id)=>({id,type:'master',date:'2026-12-07',data:{},actor,created:'2026-12-07T00:00:00.000Z',effects:{}});
const snapshot=(rev,lastId,stock={})=>({masters:{},balances:{},stock,returns:{},voids:{},rev,lastId});
const add=(d,actor,id,rev)=>{const batch=writeBatch(d);batch.set(op(d,id),entry(actor,id));batch.set(state(d),snapshot(rev,id));return batch.commit();};
try {
 await env.clearFirestore();
 await seed();
 assert.equal((await assertSucceeds(getDoc(registry(o)))).data().roles[owner],'owner');
 const check=(d,role)=>doc(d,'access','check-'+role);
 for(const d of [f,v]) await assertFails(getDoc(registry(d)));
 assert.equal((await assertSucceeds(getDoc(check(f,'full')))).exists(),false);
 assert.equal((await assertSucceeds(getDoc(check(v,'view')))).exists(),false);
 for(const [d,which] of [[f,'view'],[v,'full'],[g,'full'],[g,'view'],[anon,'full'],[u,'view'],[p,'full']])await assertFails(getDoc(check(d,which)));
 await assertFails(setDoc(check(o,'full'),{anything:1}));
 const accessSource=app.slice(app.indexOf('async function readMembership('),app.indexOf('function subscribe('));
 const getAccess=d=>new Function('refs','fb','db',accessSource+';return readMembership')(()=>({registry:registry(d)}),{doc,getDocFromServer},d);
 for(const [d,email,next] of [[o,owner,'owner'],[f,full,'full'],[v,view,'view']]){
  const a=await getAccess(d)(email);assert.equal(a.next,next);
  if(next!=='owner')assert(!a.roles&&!a.primary);
 }
 await assert.rejects(()=>getAccess(g)(guest),/مش مضاف/);
 assert.deepEqual((await assertSucceeds(getDoc(team(f)))).data(),{viewer:full,roles:nonOwners(roles)});
 await assertFails(getDoc(team(v)));await assertFails(getDoc(team(g)));await assertFails(getDoc(team(anon)));
 const other='other@example.test', newFull='more@example.test';
 const newMember=client(other), more=client(newFull);
 const initial=nonOwners(roles);
 await assertSucceeds(updateDoc(team(f),{roles:{...initial,[other]:'view'}}));
 assert.equal((await assertSucceeds(getDoc(check(newMember,'view')))).exists(),false);
 await assertSucceeds(updateDoc(team(f),{roles:{...initial,[other]:'full'}}));
 await assertSucceeds(getDoc(team(newMember)));
 await assertFails(getDoc(registry(newMember)));
 await assertSucceeds(updateDoc(team(newMember),{roles:{...initial,[other]:'full',[newFull]:'full'}}));
 await assertFails(updateDoc(team(f),{roles:{...initial,[other]:'full',[newFull]:'full','six@example.test':'view'}}));
 await assertFails(updateDoc(team(f),{roles:{...initial,[other]:'owner',[newFull]:'full'}}));
 await assertFails(updateDoc(team(f),{roles:{[full]:'full',[other]:'full'}})); // two deletions
 await assertSucceeds(updateDoc(team(more),{roles:{...initial,[newFull]:'full'}}));
 await assertFails(getDoc(team(newMember)));await assertFails(getDoc(check(newMember,'full')));
 await assertSucceeds(updateDoc(team(f),{roles:initial}));
 await assertFails(getDoc(team(more)));
 await assertFails(updateDoc(team(f),{roles:{...initial,[owner]:'view'}}));
 await assertFails(updateDoc(team(f),{roles:{...initial,'broken-key':'view'}}));
 await assertFails(updateDoc(team(f),{viewer:newFull}));
 await assertFails(updateDoc(team(v),{roles:{...initial,[other]:'view'}}));
 await assertFails(updateDoc(team(g),{roles:{...initial,[other]:'view'}}));
 await assertFails(deleteDoc(team(f)));
 const managerSrc=app.slice(app.indexOf('async function changeRole('),app.indexOf('function toggleTheme('));
 const settingsSrc=app.slice(app.indexOf('const ownerEntries='),app.indexOf('function settings('));
 const manager=(db,signed,role,primary='')=>new Function('db','refs','fb','user','role','primary','teamUsers','demo','isOwner','sessionEpoch','sessionActive','navigator','toast','start',settingsSrc+managerSrc+';return changeRole')(
  db,()=>({team:team(db),registry:registry(db)}),{runTransaction},{email:signed},role,primary,{},false,()=>role==='owner',1,()=>true,{onLine:true},()=>{},()=>{}
 );
 const edit=manager(f,full,'full');
 await edit(other,'view',true);await assert.rejects(()=>edit(other,'full',true),/مضاف من قبل/);
 await edit(other,'full');await assertSucceeds(getDoc(team(newMember)));
 await edit(other,null);await assertFails(getDoc(team(newMember)));
 await assert.rejects(()=>edit(owner,'view',true),/راجع البريد/);
 await assert.rejects(()=>edit(full,'owner'),/صلاحية صحيحة/);
 const ownerEdit=manager(o,owner,'owner',owner);
 await ownerEdit(other,'owner',true);
 await assertSucceeds(getDoc(registry(newMember)));
 assert.equal((await getDoc(team(f))).data().roles[other],undefined);
 await ownerEdit(other,null);await assertFails(getDoc(registry(newMember)));
 const renderDirectory=(role,registry,entry,primary='')=>new Function('role','roles','teamUsers','primary','demo','isOwner','panel','emptyHTML','row','esc','button',settingsSrc+';return accountSettings()')(
  role,registry,entry,primary,false,()=>role==='owner',(a,b)=>a+b,x=>x,(a,b,c)=>a+b+c,x=>x,(a,b)=>a+b
 );
 const fullUI=renderDirectory('full',{[owner]:'owner'},initial);
 assert(!fullUI.includes(owner)&&!fullUI.includes('Owner')&&!fullUI.includes('/ 5'));
 assert(fullUI.includes(full)&&fullUI.includes(view)&&fullUI.includes('data-add-user')&&fullUI.includes('data-remove'));
 assert(renderDirectory('owner',{[owner]:'owner'},initial,owner).includes(owner));
 assert.equal(renderDirectory('view',{},null),'');

 await assertFails(updateDoc(team(o),{viewer:view}));
 await assertFails(changeRoles(o,roles,{...nonOwners(roles),[owner]:'view'}));


 await assertSucceeds(add(o,owner,'root',1)); await assertSucceeds(add(f,full,'second',2));
 for (const d of [o,f,v]) {assert.equal((await assertSucceeds(getDoc(state(d)))).data().rev,2);assert.equal((await assertSucceeds(getDocs(collection(d,'operations')))).size,2);}
 for(const [d,email] of [[g,guest],[u,owner],[p,owner],[anon,guest]]) {
  await assertFails(getDoc(registry(d)));await assertFails(getDoc(state(d)));await assertFails(getDocs(collection(d,'operations')));await assertFails(add(d,email,'denied',3));
 }
 await assertFails(add(v,view,'view-denied',3));
 for(const d of [f,v]) await assertFails(updateDoc(registry(d),{roles}));
 const five={...roles,'one@example.test':'view','two@example.test':'owner'};
 await assertSucceeds(changeRoles(o,five));
 assert.equal((await getDoc(team(f))).data().roles['two@example.test'],undefined);
 await assertFails(updateDoc(registry(o),{roles:{...five,[view]:'full'}}));
 await assertFails(changeRoles(o,{...five,'six@example.test':'view'}));
 await assertFails(changeRoles(o,{...five,[owner]:'view'}));
 await assertFails(updateDoc(registry(o),{primary:full}));
 await assertFails(changeRoles(o,{...five,[view]:'admin'}));
 await assertFails(updateDoc(team(f),{roles:{...nonOwners(five),'two@example.test':'view'}}));
 await assertSucceeds(changeRoles(o,{...five,'two@example.test':'full'}));
 await assertSucceeds(getDoc(team(client('two@example.test'))));
 await assertFails(getDoc(registry(client('two@example.test'))));
 await assertFails(setDoc(op(f,'unpaired'),entry(full,'unpaired')));
 await assertFails(setDoc(state(f),snapshot(3,'unpaired')));
 await assertFails(add(f,full,'second',3));
 await assertFails(deleteDoc(op(o,'root')));
 await assertFails(deleteDoc(state(o)));
 await env.clearFirestore();
 await seed();
 const fb={doc,runTransaction,getDocFromServer};
 const commitFor=d=>new Function('refs','fb','db','empty','apply',commitSource+';return commit')(
  ()=>({state:state(d),ledger:collection(d,'operations')}),fb,d,empty,apply
 );
 const co=commitFor(o),cf=commitFor(f);
 const draft=(actor,id,type,data)=>({id,type,data,actor,date:'2026-12-07',created:'2026-12-07T11:00:00.000Z'});
 const base=draft(owner,'define','master',{});
 for(const [kind,id] of [['customer','client'],['supplier','source'],['truck','truck'],['item','oil']]){
  await co({...base,id:'define-'+kind,data:{kind,id,name:id}});
 }
 await co(draft(owner,'stock','purchase',{party:'source',truck:'truck',item:'oil',quantity:1,price:100}));
 const sale={party:'client',truck:'truck',item:'oil',quantity:.6,price:200,cost:100};
 const racing=await Promise.allSettled([co(draft(owner,'sale-o','sale',sale)),cf(draft(full,'sale-f','sale',sale))]);
 assert.equal(racing.filter(x=>x.status==='fulfilled').length,1,JSON.stringify(racing));
 assert.match(racing.find(x=>x.status==='rejected').reason.message,/ما في زيت كفاية/);
 assert.equal((await getDocFromServer(state(o))).data().stock['truck:oil'],400);
 // An independent contention case permits both valid writes.
 const compete=await Promise.all([co(draft(owner,'c1','capital',{bank:'cash',amount:1})),cf(draft(full,'c2','capital',{bank:'cash',amount:2}))]);
 assert.equal(compete.filter(Boolean).length,2);
 assert.equal((await getDocFromServer(state(o))).data().balances['bank:cash'],3000);
 const same=draft(owner,'same','capital',{bank:'cash',amount:7});
 const replay=await Promise.all([co(same),co(same)]);
 assert.equal(replay.filter(Boolean).length,1);
 assert.equal((await getDocFromServer(state(o))).data().balances['bank:cash'],10000);
 assert.equal(pricedMovement('sale',{quantity:'0.005',price:'10.100'}).total,51);
 // Exercise the app's actual outbox code against the emulator after an SDK
 // disconnect. The local store is a deterministic IndexedDB stand-in.
 const queueSource=app.slice(app.indexOf('async function flush('),app.indexOf('// A prerequisite must be confirmed'));
 const localStore=new Map(),online={onLine:false},errors=[];
 const outbox=new Function('commit','apply','state','navigator','local','showError',`
  let busy=false,submitting=false,demo=false,user={email:${JSON.stringify(owner)}},ops=[],pending=[],
      sessionEpoch=1;
  const canWrite=()=>true,key=s=>'account:'+user.email+':'+s,
   sessionActive=(epoch,email)=>epoch===sessionEpoch&&user?.email===email,
   retryable=e=>!navigator.onLine||e.code==='unavailable',render=()=>{},toast=()=>{};
  ${queueSource};return {submitDraft,flush};
 `)(co,apply,(await getDocFromServer(state(o))).data(),online,async(k,v)=>localStore.set(k,structuredClone(v)),e=>errors.push(e));
 const deferred=draft(owner,'offline','capital',{bank:'cash',amount:4});
 await disableNetwork(o);
 await outbox.submitDraft(deferred);await outbox.submitDraft(deferred);
 const queueKey='account:'+owner+':queue';
 assert.equal(localStore.get(queueKey).length,1);
 assert.equal((await getDocFromServer(op(f,'offline'))).exists(),false);
 await enableNetwork(o);online.onLine=true;
 await outbox.flush();await outbox.flush();
 assert.deepEqual(errors,[]);
 assert.equal(localStore.get(queueKey).length,0);
 assert.equal((await getDocFromServer(state(o))).data().balances['bank:cash'],14000);
 const buying=draft(full,'new-supplier','purchase',{truck:'truck',item:'oil',quantity:1,price:20,newParty:{name:'New supplier'}});
 const selling=draft(owner,'new-customer','sale',{truck:'truck',item:'oil',quantity:.2,price:100,cost:50,newParty:{name:'New customer',phone:'0791234567'}});
 await cf(buying);await co(selling);
 const withParties=(await getDocFromServer(state(o))).data();
 assert.equal(withParties.masters.supplier['party-new-supplier'].name,'New supplier');
 assert.equal(withParties.masters.customer['party-new-customer'].phone,'0791234567');
 assert.equal((await getDocFromServer(op(o,'new-customer'))).data().data.party,'party-new-customer');
 await assert.rejects(co(draft(owner,'bad-stock','sale',{...selling.data,quantity:999,newParty:{name:'Should not save'}})),/ما في زيت كفاية/);
 await assert.rejects(co(draft(owner,'duplicate-name','sale',{...selling.data,newParty:{name:' new   customer '}})),/الاسم موجود/);
 assert.equal((await getDocFromServer(state(o))).data().masters.customer['party-bad-stock'],undefined);


 // Guided definitions use the real transaction, but never submit the paused movement.
 const guidedSource=app.slice(app.indexOf('async function saveGuidedMaster('),app.indexOf('async function editQueue('));
 const createGuided=new Function('commit','fb','refs','state','navigator','user','context',`
   let ops=[],pending=[],busy=false,submitting=false,demo=false,sessionEpoch=1;
   const canWrite=()=>context.allowed, sessionActive=(epoch,email)=>epoch===sessionEpoch&&email===user.email;
   const cache=async()=>{}, flush=async()=>{};
   ${guidedSource}
   return saveGuidedMaster;
 `);
 const connection={onLine:false}, permissions={allowed:true};
 const beforeGuided=(await getDocFromServer(state(f))).data();
 const guided=createGuided(cf,fb,()=>({state:state(f)}),beforeGuided,connection,{email:full},permissions);
 const newDriver=draft(full,'guided-driver','master',{kind:'driver',id:'driver-guided',name:'Guide driver'});
 await assert.rejects(guided(newDriver),/بده إنترنت/);
 assert.equal((await getDocFromServer(op(f,'guided-driver'))).exists(),false);
 connection.onLine=true;
 await guided(newDriver);
 await guided(newDriver);
 const afterGuided=(await getDocFromServer(state(f))).data();
 assert.equal(afterGuided.rev,beforeGuided.rev+1);
 assert.equal(afterGuided.masters.driver['driver-guided'].name,'Guide driver');
 assert.equal((await getDocFromServer(op(f,'guided-driver'))).data().type,'master');
 permissions.allowed=false;
 await assert.rejects(guided(newDriver),/ما عندك صلاحية/);

 console.log('PASS: private user registry, isolated role checks, literal email keys, Google roles, direct authorization, five seats, immutable primary, linked writes, duplicate and delete denial, transaction concurrency/idempotence, offline queue replay, atomic inline parties, guided definition writes and retries');
} finally {await env.cleanup();}
