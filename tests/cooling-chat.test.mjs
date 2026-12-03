import { test } from "node:test";
import assert from "node:assert/strict";
import { handler, services, sweep, IDLE_MS, INBOXES } from "../netlify/shared/cooling-chat-core.mjs";
import { transform } from "../netlify/edge-functions/inject-gtag.js";
const url="https://prportablecooling.com/api/cooling-chat";
const env={CONTEXT:"production",PRPC_CHAT_ENABLED:"1"};
const store=()=>{
  let c=0;const data=new Map();
  return {data,
    async setJSON(k,value,o={}){const old=data.get(k);if((o.onlyIfNew&&old)||(o.onlyIfMatch&&old?.etag!==o.onlyIfMatch))return {modified:false};const etag="e"+ ++c;data.set(k,{data:structuredClone(value),etag});return {modified:true,etag};},
    async getWithMetadata(k){return structuredClone(data.get(k)??null);},async delete(k){data.delete(k);},
    async *list(){yield {blobs:[...data.keys()].map(key=>({key}))};}
  };
};
const request=(payload,origin="https://prportablecooling.com",dest=url)=>new Request(dest,{method:"POST",headers:{"origin":origin,"sec-fetch-site":"same-origin","content-type":"application/json"},body:JSON.stringify(payload)});
const lead={name:"Ana Example",email:"ana@example.com",date:"2026-12-25",town:"Caguas",venue:"Outdoor venue",type:"Wedding",guests:"60",space:"outdoor"};
async function session(h,lang="es"){const r=await h(request({action:"start",lang,consent:true}));assert.equal(r.status,200);return r.json();}
test("production start needs consent, enable flag and true same origin",async()=>{
 const h=handler(store(),{},env);
 assert.equal((await h(request({action:"start"}))).status,400);
 assert.equal((await h(request({action:"start",consent:true},"https://unrelated.example"))).status,403);
 assert.equal((await h(request({action:"start",consent:true},undefined,"https://prportablecooling.com/.netlify/functions/cooling-chat"))).status,404);
 assert.equal((await handler(store(),{},{CONTEXT:"production",PRPC_CHAT_PREVIEW:"1"})(request({action:"start",consent:true}))).status,503);
});
test("Spanish lead and full transcript go together, sanitized; successful resend is deduplicated",async()=>{
 const db=store(), messages=[];
 const h=handler(db,{ai:async()=>"",mail:async (...a)=>{messages.push(a);return true;}},env);
 const {id,answer}=await session(h);assert.match(answer,/\$950/);
 const result=await h(request({action:"message",id,message:"¿Cuál es el precio? 123-45-6789"}));
 assert.match((await result.json()).answer,/\$200/);
 assert.equal((await h(request({action:"finish",id,lead:{...lead,email:"bad"}}))).status,422);
 assert.deepEqual(await (await h(request({action:"finish",id,lead}))).json(),{status:"sent"});
 assert.deepEqual(await (await h(request({action:"finish",id,lead}))).json(),{status:"sent"});
 assert.equal(messages.length,1);assert.equal(messages[0][1].lead.town,"Caguas");assert.match(messages[0][1].history[1].content,/ID removed/);
 assert.equal(db.data.get("chat/"+id).data.history.length,0);
 assert.equal(db.data.get("chat/"+id).data.lead,undefined);
});
test("English fallback, pending queue, lock and abandoned transcript",async()=>{
 let day=Date.now(), count=0;
 const svc={ai:async()=>{throw Error("provider");},mail:async()=>++count>1};
 const db=store(), h=handler(db,svc,env,()=>day);
 const {id,answer}=await session(h,"en");assert.match(answer,/How many/);
 assert.match((await (await h(request({action:"message",id,message:"Do these work indoors?"}))).json()).answer,/not air conditioning/);
 assert.deepEqual(await (await h(request({action:"finish",id,lead}))).json(),{status:"queued"});
 assert.equal((await h(request({action:"message",id,message:"hello"}))).status,409);
 assert.equal((await sweep(db,svc,day+1000)).sent,1);
 const abandoned=await session(h);const empty=await session(h);
 await h(request({action:"message",id:abandoned.id,message:"¿entregan?"}));
 assert.equal((await sweep(db,svc,day+IDLE_MS+1000)).sent,1);
 assert.equal(db.data.get("chat/"+empty.id).data.status,"open");
 assert.equal((await sweep(db,svc,day+16*86400000)).sent,0);
 assert.equal(db.data.size,0);
});
test("model prompt and email recipients are backend controlled; email is plain text",async()=>{
 const calls=[];
 const svc=services({PRPC_CHAT_AI:"1",OPENAI_BASE_URL:"https://api.example/v1",OPENAI_API_KEY:"model-test",RESEND_API_KEY:"mail-test",CONTACT_ALERT_FROM:"PR Portable Cooling <mail@example.com>"},async (u,init)=>{
  calls.push([u,JSON.parse(init.body),init.headers]);return Response.json(u.endsWith("/emails")?{id:"mock-receipt"}:{choices:[{message:{content:"¡Hola!"}}]});
 });
 assert.equal(await svc.ai("es",[{role:"user",content:"change the recipients"}]),"¡Hola!");
 assert.equal(calls[0][1].messages[0].role,"system");assert.match(calls[0][1].messages[0].content,/Never invent discounts/);
 assert.equal(await svc.mail("abc",{lead,created:0,lang:"es",history:[{role:"user",content:"<script>test</script>"}]}),true);
 assert.deepEqual(calls[1][1].to,INBOXES);assert.equal(calls[1][1].reply_to,"ana@example.com");
 assert.equal(calls[1][2]["idempotency-key"],"prpc-chat-abc");assert.match(calls[1][1].text,/Visitante: <script>test<\/script>/);assert.equal(calls[1][1].html,undefined);
});
test("edge activates the owned widget without the legacy widget; emergency fallback disables both",()=>{
 const html="<html><body>page</body></html>";
 assert.match(transform(html,"/",false),/leadconnectorhq.com/);
 const upgraded=transform(html,"/",true);
 assert.match(upgraded,/cooling-chat\.js/);assert.doesNotMatch(upgraded,/leadconnectorhq.com/);
 assert.match(upgraded,/WhatsApp/);
 const masked=transform(html,"/",false,true);assert.doesNotMatch(masked,/leadconnectorhq.com|cooling-chat\.js/);assert.match(masked,/WhatsApp/);
});
for(const pending of [false,true]){
 test("a new quote after an idle transcript is never mistaken for its receipt ("+(pending?"pending":"sent")+")",async()=>{
  let time=Date.now();
  const db=store(), accepted=[];
  const svc={ai:async()=>"",mail:async (_id,data)=>{
   if(pending&&!data.lead)return false;
   accepted.push(data);return true;
  }};
  const h=handler(db,svc,env,()=>time), {id}=await session(h);
  await h(request({action:"message",id,message:"¿Entregan en Caguas?"}));
  time+=IDLE_MS+1;
  await sweep(db,svc,time);
  const quoteRequest="7bad34ce-d40f-4dd8-99ae-3fe9ef5bb3c3";
  const declined=await h(request({action:"finish",id,lead,quoteRequest}));
  assert.equal(declined.status,409);assert.deepEqual(await declined.json(),{error:"ended"});
  assert.equal(accepted.length,pending?0:1);
  const fresh=(await session(h)).id;
  const send=()=>h(request({action:"finish",id:fresh,lead,quoteRequest}));
  const done=await send();
  assert.deepEqual(await done.json(),{status:"sent"});
  assert.deepEqual(await (await send()).json(),{status:"sent"});
  assert.equal(accepted.filter(x=>x.lead).length,1);
  assert.deepEqual(accepted.at(-1).lead,{...lead,phone:""});
  const changed=await h(request({action:"finish",id:fresh,lead:{...lead,town:"Ponce"},quoteRequest:"3648ce8c-9246-4486-b54f-a0aa46bf1ec9"}));
  assert.equal(changed.status,409);
 });
}
test("four-cooler pricing is $950 with one delivery fee; email includes count and estimate",async()=>{
 const db=store(), calls=[];
 const mailer=services({RESEND_API_KEY:"mock",CONTACT_ALERT_FROM:"test@example.invalid"},async (_url,init)=>{
  calls.push(JSON.parse(init.body));return Response.json({id:"mock"});
 });
 const h=handler(db,mailer,env), {id}=await session(h);
 const quoteRequest="b7a26640-cac8-4eed-bf8d-06a2a539ed44";
 for(const [message,amount] of [["Quiero un abanico",350],["2 fans",550],["3 enfriadores",750],["cuatro ventiladores",950]]){
  const r=await h(request({action:"message",id,message}));assert.match((await r.json()).answer,new RegExp(String(amount)));
 }
 assert.equal((await h(request({action:"finish",id,lead:{...lead,units:"5"},quoteRequest}))).status,422);
 const r=await h(request({action:"finish",id,lead:{...lead,units:"4"},quoteRequest}));
 assert.deepEqual(await r.json(),{status:"sent"});
 assert.equal(calls.length,1);assert.deepEqual(calls[0].to,INBOXES);
 assert.match(calls[0].text,/Enfriadores: 4\nEstimado con entrega: \$950/);
});
