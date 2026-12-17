import assert from 'node:assert/strict';
import fs from 'node:fs';
import pathModule from 'node:path';
import ts from 'typescript';
import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
function load(path) {
 const source=ts.transpileModule(fs.readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
 const exports={};
 const localRequire=id=>id === 'node:dns/promises' ? {
   Resolver:class {
     async resolveMx(domain) {
       if (domain === 'missing-seller-domain.com') throw Object.assign(new Error('NXDOMAIN'), {code:'ENOTFOUND'});
       return [{exchange:'mock.mx',priority:1}];
     }
   },
 } : id.startsWith('.') ? load(pathModule.resolve(pathModule.dirname(path),id)+'.ts') : require(id);
 new Function('exports','require',source)(exports,localRequire);return exports;
}
const {validateAll}=load('src/components/forms/GetOfferForm/validation.ts');
const {toSubmitPayload}=load('src/components/forms/GetOfferForm/types.ts');
const state={property_address:'123 Main St, Garland, TX 75040',first_name:'Julio',last_name:'Fixture',phone:'(214) 555-0100',email:'seller+fixture@gmail.com',motivation:'other',timeline:'flexible',condition:'good',occupancy:'owner',sms_opt_in:false};
assert.deepEqual(validateAll(state),{});
const separate = {...state, property_address:'', property_street_address:'123 Main St',
  property_city:'Garland', property_state:'tx', property_zip_code:'75040'};
assert.deepEqual(validateAll(separate),{});
assert.equal(toSubmitPayload(separate).answers.property_address,state.property_address);
assert.ok(validateAll({...separate,property_zip_code:' '}).property_zip_code);
assert.ok(validateAll({...separate,property_state:'ZZ'}).property_state);
assert.equal(toSubmitPayload(state).answers.sms_opt_in,false);
assert.equal(toSubmitPayload({...state,sms_opt_in:true}).answers.sms_opt_in,true);
assert.ok(validateAll({...state,phone:'1234567'}).phone);
assert.deepEqual(validateAll({...state,phone:'+12147010100'}),{});
assert.ok(validateAll({...state,first_name:''}).first_name);
assert.ok(validateAll({...state,last_name:''}).last_name);
assert.ok(validateAll({...state,email:''}).email);
assert.deepEqual(validateAll({...state,first_name:'Álvaro J.',last_name:"O'Neill-García",email:'fixture+offer@gmail.com'}),{});
console.log('PASS: optional consent preserved, valid US numbers accepted, incomplete inquiries rejected.');

const {POST}=load('src/app/api/get-offer/route.ts');
delete process.env.WHOLESALE_API_BASE;
delete process.env.META_CONVERSIONS_API_TOKEN;
const REFERENCE='11111111-1111-4111-8111-111111111111';
const request=body=>new Request('https://hilltophome.co/api/get-offer',{method:'POST',body:JSON.stringify(body ? {...body,request_id:body.request_id??REFERENCE}:body)});
assert.equal((await POST(request(null))).status,400);
const originalFetch=globalThis.fetch;
let called;
globalThis.fetch=async (url,options)=>{called={url,options};return new Response(JSON.stringify({success:true,submission_id:JSON.parse(options.body).request_id,processing_status:'processed',message:'Saved'}),{status:200});};
for (const field of ['last_name', 'email']) {
  assert.equal((await POST(request(toSubmitPayload({...state,[field]:''})))).status,422);
}
assert.equal(called,undefined);
const accepted=await POST(request(toSubmitPayload(state)));
assert.equal(accepted.status,200);
assert.equal(called.url,'https://wholesale-automation.vercel.app/api/forms/hilltop-home-co/submit');
assert.equal(JSON.parse(called.options.body).answers.sms_opt_in,false);
assert.ok(called.options.signal);
assert.equal(JSON.parse(called.options.body).request_id,REFERENCE);
assert.equal((await accepted.json()).submission_id,REFERENCE);
globalThis.fetch=async()=>new Response(JSON.stringify({success:false}),{status:200});
assert.equal((await POST(request(toSubmitPayload(state)))).status,502);
globalThis.fetch=originalFetch;
console.log('PASS: missing deployment override uses verified CRM; invalid body and unconfirmed receipt cannot report success.');

let requests=[];
process.env.NEXT_PUBLIC_META_PIXEL_ID='test';
process.env.META_CONVERSIONS_API_TOKEN='test';
globalThis.fetch=async(url,options)=>{requests.push({url,options});return new Response(JSON.stringify({success:true,submission_id:JSON.parse(options.body).request_id,processing_status:'processed'}),{status:200});};
for (const choice of [true,false,'true']) {
 requests=[];
 const body=toSubmitPayload(state);
 body.answers.sms_opt_in=choice;
 body.landing_page_url='https://hilltophome.co/?utm_source=test';
 assert.equal((await POST(request(body))).status,200);
 const answers=JSON.parse(requests[0].options.body).answers;
 assert.equal(answers.sms_opt_in,choice===true);
 assert.match(answers.sms_consent_text,/DBA of The Jays Dallas/);
 assert.notEqual(answers.sms_consent_text,'forged');
 assert.equal(answers.sms_consent_version,'2026-10-06');
 assert.equal(answers.sms_consent_source,'https://hilltophome.co/');
 assert.ok(!Number.isNaN(Date.parse(answers.sms_consent_recorded_at)));
 assert.equal(requests.length,1,'contact data must only be sent to CRM, even with Meta credentials');
}
globalThis.fetch=originalFetch;
console.log('PASS: server disclosure evidence, strict boolean consent, no advertising transmission.');

const stale=toSubmitPayload({...state,sms_opt_in:true});
stale.answers.sms_consent_text='old disclosure';
assert.equal((await POST(request(stale))).status,409);
const staleVersion=toSubmitPayload({...state,sms_opt_in:true});
staleVersion.answers.sms_consent_version='old';
assert.equal((await POST(request(staleVersion))).status,409);
console.log('PASS: stale rendered disclosure cannot be recorded as current consent.');

const {savePendingInquiry,readPendingInquiry,clearPendingInquiry,receiptMatches,PENDING_INQUIRY_KEY}=load('src/components/forms/GetOfferForm/pendingInquiry.ts');
const records=new Map();
const storage={getItem:key=>records.get(key)??null,setItem:(key,value)=>records.set(key,value),removeItem:key=>records.delete(key)};
assert.equal(readPendingInquiry(storage),null);
const draft=savePendingInquiry(storage,{...state,utm_source:'facebook',utm_medium:'paid_social',utm_campaign:'october_launch'},REFERENCE);
const recovered=readPendingInquiry(storage);
assert.deepEqual(recovered.payload,draft.payload,'reload must recover identical reference, answers and UTMs');
globalThis.fetch=async(_url,options)=>{
 const body=JSON.parse(options.body);
 assert.equal(body.utm_source,'facebook');assert.equal(body.utm_medium,'paid_social');assert.equal(body.utm_campaign,'october_launch');
 return Response.json({success:true,submission_id:REFERENCE,processing_status:'processed'});
};
assert.equal((await POST(request(recovered.payload))).status,200,'recovered campaign must reach CRM unchanged');
globalThis.fetch=originalFetch;
assert.throws(()=>savePendingInquiry(storage,{...state,first_name:'Another'},'22222222-2222-4222-8222-222222222222'),'pending inquiry must not be overwritten');
assert.equal(receiptMatches({success:true,submission_id:REFERENCE,processing_status:'processed'},recovered),true);
assert.equal(receiptMatches({success:true,submission_id:'wrong',processing_status:'processed'},recovered),false);
assert.equal(receiptMatches({success:true,submission_id:REFERENCE},recovered),false);
const edited={...recovered,payload:{...recovered.payload,answers:{...recovered.payload.answers,first_name:'Changed'}}};
storage.setItem(PENDING_INQUIRY_KEY,JSON.stringify(edited));
assert.throws(()=>readPendingInquiry(storage),'tampered recovery must block new submission');
storage.setItem(PENDING_INQUIRY_KEY,JSON.stringify(recovered));
clearPendingInquiry(storage,{...recovered,payload:{...recovered.payload,request_id:'22222222-2222-4222-8222-222222222222'}});
assert.notEqual(readPendingInquiry(storage),null,'cannot clear another request');
clearPendingInquiry(storage,recovered);
assert.equal(readPendingInquiry(storage),null);
assert.throws(()=>savePendingInquiry({...storage,setItem:()=>{throw new Error('unavailable');}},state,REFERENCE));
console.log('PASS: immutable reload recovery, matching receipt, no overwrite, safe cleanup and storage failure.');

globalThis.fetch=async()=>new Response(JSON.stringify({success:true,submission_id:'wrong',processing_status:'processed'}),{status:200});
assert.equal((await POST(request(toSubmitPayload(state)))).status,502);
globalThis.fetch=async()=>new Response(JSON.stringify({success:true,submission_id:REFERENCE}),{status:200});
assert.equal((await POST(request(toSubmitPayload(state)))).status,502);
globalThis.fetch=originalFetch;
assert.equal((await POST(request({...toSubmitPayload(state),request_id:'invalid'}))).status,400);
console.log('PASS: request reference forwarded and incorrect or unfinished acknowledgements rejected.');

let addressForwarded=false;
globalThis.fetch=async()=>{addressForwarded=true;throw new Error('must not contact CRM');};
try {for(const address of ['', '   ', 'Garland', '123 Main St', '123 Main St, Garland, TX', '123 Main St, Garland, ZZ 75040', '123 --, Garland, TX 75040', '123 Main St, Garland, TX 00000']) {
 assert.ok(Object.keys(validateAll({...state,property_address:address})).length);
 const body=toSubmitPayload(state);body.answers.property_address=address;
 assert.equal((await POST(request(body))).status,422);
}assert.equal(addressForwarded,false);}finally{globalThis.fetch=originalFetch;}

globalThis.fetch=async()=>{throw new Error('junk seller details must not reach CRM');};
try {
  for (const [field,value] of [
    ['first_name','@@1234'],['first_name','aaaaaa'],['last_name','qwerty'],
    ['email','asdf123@gmail.com'],['email','seller@missing.invalid'],['email','oops@foo..com'],
    ['phone','xx2147010100'],['phone','1111111111'],
  ]) {
    const answers={...state,[field]:value};
    assert.ok(validateAll(answers)[field]);
    const response=await POST(request(toSubmitPayload(answers)));
    assert.equal(response.status,422);
    assert.equal((await response.json()).success,false);
  }
  const dnsRejection = await POST(request(toSubmitPayload({...state,email:'seller@missing-seller-domain.com'})));
  assert.equal(dnsRejection.status,422);
  assert.equal((await dnsRejection.json()).field,'email');
} finally {globalThis.fetch=originalFetch;}

// The two Dallas ad formats share one form and the same required answers.
for (const listing_status of ["yes","no"]) {
 for (const sale_window of ["14d","30d","1_3mo","3_6mo"]) {
  for (const condition of ["good","cosmetic","major_repairs","unsure"]) {
   const pilot={...separate,seller_pilot:true,listing_status,sale_window,condition,timeline:""};
   assert.deepEqual(validateAll(pilot),{});
   const {answers}=toSubmitPayload(pilot);
   assert.equal(answers.listing_status,listing_status);
   assert.equal(answers.sale_window,sale_window);
   assert.equal(answers.condition,condition);
   assert.equal(answers.timeline,["14d","30d"].includes(sale_window)?"asap":sale_window);
   for (const field of ["listing_status","sale_window","condition","first_name","last_name","phone","email","property_city","property_street_address"]) {
    assert.ok(Object.keys(validateAll({...pilot,[field]:""})).length, field);
   }
  }
 }
}
