(() => {
  "use strict";
  const whatsapp="https://wa.me/17878780878";
  const t={
    es:{title:"Cotiza tu evento",open:"Chatea para cotizar",intro:"¡Hola! Los enfriadores para tu evento cuestan $200 por unidad, más $150 de entrega por pedido. Los 4 salen en $950 con entrega. ¿Cuántos necesitas?",notice:"Al enviar un mensaje o solicitud, aceptas que compartamos el chat y tus datos con nuestro equipo para dar seguimiento. No incluyas datos de pago.",privacy:"Política de privacidad",start:"Aceptar e iniciar",placeholder:"Escribe tu pregunta…",send:"Enviar",quote:"Solicitar cotización",finish:"Terminar chat",name:"Nombre",phone:"Teléfono o WhatsApp",email:"Correo electrónico",contact:"Completa por lo menos un método de contacto.",date:"Fecha del evento",pending:"Fecha por confirmar",town:"Municipio",venue:"Lugar (opcional)",type:"Tipo de evento",guests:"Invitados aproximados",space:"Tipo de espacio",outside:"Al aire libre",semi:"Semiabierto",inside:"Cerrado",unknown:"Por confirmar",submit:"Enviar solicitud",back:"Volver al chat",failure:"No pudimos completar esta acción ahora. Intenta otra vez o escríbenos por WhatsApp.",invalid:"Revisa la fecha, los invitados y el método de contacto antes de enviar.",ok:"Tu solicitud se envió al equipo. Confirmaremos el precio y la disponibilidad contigo. Esto no es una reserva.",queued:"Guardamos tu solicitud, pero el correo todavía no está confirmado. Si es urgente, escríbenos por WhatsApp.",ended:"Chat finalizado.",wait:"Un momento…",units:"Enfriadores",bundle:"Cotiza los 4",total:"Estimado con entrega",again:"Nuevo chat"},
    en:{title:"Get an event quote",open:"Chat for a quote",intro:"Hi! Event coolers are $200 each, plus $150 delivery per order. All 4 are $950 delivered. How many do you need?",notice:"By sending a message or request, you agree we can save and share it with our team for follow-up. Don’t include payment details.",privacy:"Privacy policy",start:"Accept and start",placeholder:"Type your question…",send:"Send",quote:"Request a quote",finish:"End chat",name:"Name",phone:"Phone or WhatsApp",email:"Email",contact:"Please provide at least one contact method.",date:"Event date",pending:"Date not confirmed",town:"Town",venue:"Venue (optional)",type:"Event type",guests:"Approximate guests",space:"Venue type",outside:"Outdoors",semi:"Semi-open",inside:"Enclosed",unknown:"Not yet known",submit:"Send request",back:"Back to chat",failure:"We couldn’t complete this action right now. Try again or message us on WhatsApp.",invalid:"Check the date, guest count, and contact details before submitting.",ok:"Your request was sent to the team. They’ll confirm pricing and availability with you. This is not a reservation.",queued:"We saved your request, but email delivery isn’t confirmed yet. Message us on WhatsApp if it’s urgent.",ended:"Chat ended.",wait:"One moment…",units:"Coolers",bundle:"Quote all 4",total:"Estimate with delivery",again:"New chat"}
  };
  let lang="es", id=null, busy=false, quoteMode=false;
  const el=(name,cls,txt)=>{const e=document.createElement(name);if(cls)e.className=cls;if(txt)e.textContent=txt;return e;};
  const button=(text,cls,fn)=>{const b=el("button",cls,text);b.type="button";if(fn)b.addEventListener("click",fn);return b;};
  const link=(text,url)=>{const a=el("a","pc-chat-link",text);a.href=url;if(url.startsWith("https://")){a.target="_blank";a.rel="noopener noreferrer";}return a;};
  const open=button(t.es.open,"pc-chat-launch",()=>setOpen(dialog.hidden));
  open.setAttribute("aria-controls","pc-chat-panel");
  open.setAttribute("aria-expanded","false");
  const dialog=el("aside","pc-chat");dialog.id="pc-chat-panel";dialog.hidden=true;
  dialog.setAttribute("aria-labelledby","pc-chat-heading");
  function setOpen(show){
    dialog.hidden=!show;open.setAttribute("aria-expanded",String(show));
    if(!show)open.focus();
  }
  const shell=el("div","pc-chat-shell"), head=el("header","pc-chat-head"), heading=el("h2","","");heading.id="pc-chat-heading";
  const selectLanguage=button("English","pc-chat-lang",()=>{if(id||busy)return;lang=lang==="es"?"en":"es";if(quoteMode)showQuote();else intro();});
  const close=button("×","pc-chat-close",()=>setOpen(false));
  head.append(heading,selectLanguage,close);
  const body=el("section","pc-chat-body"), log=el("div","pc-chat-log"), actions=el("div","pc-chat-actions");
  log.setAttribute("role","log");log.setAttribute("aria-live","polite");
  const status=el("p","pc-chat-status");status.setAttribute("role","status");
  const form=el("form","pc-chat-message"), input=el("input","");
  input.type="text";input.maxLength=650;input.required=true;input.autocomplete="off";
  const send=el("button","pc-chat-primary");send.type="submit";form.append(input,send);
  const footer=el("footer","pc-chat-footer");footer.append(link("WhatsApp",whatsapp),link("787-878-0878","tel:+17878780878"));
  shell.append(head,body,status,footer);dialog.append(shell);document.body.append(open,dialog);
  dialog.addEventListener("keydown",ev=>{if(ev.key==="Escape"){ev.preventDefault();setOpen(false);}});
  const setStatus=(s="")=>{status.textContent=s;status.hidden=!s;};
  const display=(whose,text)=>{log.append(el("p","pc-chat-bubble pc-chat-"+whose,text));log.scrollTop=log.scrollHeight;};
  const askQuote=button("","pc-chat-primary",()=>showQuote());
  const bundle=button("","pc-chat-secondary",()=>showQuote(4));
  const finish=button("","pc-chat-secondary",()=>end());
  async function api(action, fields={}) {
    const response=await fetch("/api/cooling-chat",{method:"POST",credentials:"same-origin",headers:{"content-type":"application/json"},body:JSON.stringify({action,...(id?{id}:{}),...fields})});
    const json=await response.json().catch(()=>({}));
    if(!response.ok){const e=new Error("request");e.code=json.error;throw e;}return json;
  }
  async function renewSession(){
    const d=await api("start",{consent:true,lang});
    id=d.id;selectLanguage.hidden=true;finish.hidden=false;log.replaceChildren();display("assistant",d.answer);
  }
  async function retryAfterClosed(action,fields){
    try{return await api(action,fields);}
    catch(e){
      if(e.code!=="ended" && e.code!=="expired")throw e;
      await renewSession();
      return api(action,fields);
    }
  }
  function disclosure(){
    const l=t[lang], n=el("p","pc-chat-disclosure pc-chat-notice",l.notice+" ");
    const privacy=link(l.privacy,"/privacy-policy");privacy.target="_blank";privacy.rel="noopener noreferrer";
    n.append(privacy);return n;
  }
  function intro() {
    id=null;log.replaceChildren();input.value="";display("assistant",t[lang].intro);chat();
  }
  function chat() {
    quoteMode=false;
    const l=t[lang];
    dialog.lang=lang;heading.textContent=l.title;open.textContent=l.open;
    close.setAttribute("aria-label",lang==="es"?"Cerrar chat":"Close chat");
    selectLanguage.hidden=Boolean(id);selectLanguage.textContent=lang==="es"?"English":"Español";
    send.textContent=l.send;input.placeholder=l.placeholder;input.setAttribute("aria-label",l.placeholder);
    askQuote.textContent=l.quote;bundle.textContent=l.bundle;finish.textContent=l.finish;finish.hidden=!id;
    actions.replaceChildren(askQuote,bundle,finish);body.replaceChildren(log,form,disclosure(),actions);setStatus();
  }
  form.addEventListener("submit",async ev=>{
    ev.preventDefault();const msg=input.value.trim();if(!msg||busy)return;
    const l=t[lang];busy=true;send.disabled=true;askQuote.disabled=true;finish.disabled=true;setStatus(l.wait);
    try{if(!id)await renewSession();const d=await retryAfterClosed("message",{message:msg});display("user",msg);display("assistant",d.answer);input.value="";setStatus();}
    catch(e){setStatus(e.code==="limit"?l.quote:l.failure);}
    finally{busy=false;send.disabled=false;askQuote.disabled=false;finish.disabled=false;input.focus();}
  });
  function showQuote(preselect=1){
    if(busy)return;
    selectLanguage.hidden=true;
    quoteMode=true;const l=t[lang];
    const f=el("form","pc-chat-quote");
    const title=el("h3","",l.quote);f.append(title,el("p","pc-chat-disclosure",l.contact));
    const item=(k,type,max,required)=>{
      const label=el("label","",l[k]), field=el("input","");Object.assign(field,{name:k,type,required});if(max)field.maxLength=max;
      if(type==="number"){field.min=1;field.max=999999;field.step=1;}
      label.append(field);f.append(label);return field;
    };
    const qtyLabel=el("label","",l.units), qty=el("select","");
    qty.name="units";
    for(let n=1;n<=4;n++){const opt=el("option","",String(n));opt.value=String(n);qty.append(opt);}
    qty.value=String(preselect);qtyLabel.append(qty);f.append(qtyLabel);
    const total=el("p","pc-chat-estimate");
    const updateTotal=()=>{total.textContent=l.total+": $"+(200*Number(qty.value)+150);};
    qty.addEventListener("change",updateTotal);updateTotal();f.append(total);
    item("name","text",90,true);item("phone","tel",32,false);item("email","email",160,false);
    const date=item("date","date",0,true), check=el("input","");check.type="checkbox";
    const note=el("label","pc-chat-check",l.pending);note.prepend(check);f.append(note);
    check.onchange=()=>{date.disabled=check.checked;date.required=!check.checked;};
    item("town","text",86,true);item("venue","text",90,false);item("type","text",86,true);item("guests","number",0,true);
    const label=el("label","",l.space), space=el("select","");space.name="space";
    for(const [value,title] of [["unknown",l.unknown],["outdoor",l.outside],["semi-open",l.semi],["enclosed",l.inside]]){const o=el("option","",title);o.value=value;space.append(o);}
    label.append(space);f.append(label);
    const bar=el("div","pc-chat-actions"), submit=el("button","pc-chat-primary",l.submit);submit.type="submit";
    bar.append(submit,button(l.back,"pc-chat-secondary",chat));f.append(disclosure(),bar);body.replaceChildren(f);setStatus();
    let lastPayload, quoteRequest;
    f.onsubmit=async e=>{
      e.preventDefault();if(busy)return;
      const data=Object.fromEntries(new FormData(f));if(!data.phone.trim()&&!data.email.trim()){setStatus(l.invalid);return;}
      if(check.checked)data.date="pending";
      const payload=JSON.stringify(data);
      if(payload!==lastPayload){quoteRequest=crypto.randomUUID();lastPayload=payload;}
      submit.disabled=true;await end(data,quoteRequest);submit.disabled=false;
    };
  }
  async function end(lead,quoteRequest){
    if((!id&&!lead)||busy)return;
    busy=true;const l=t[lang];setStatus(l.wait);
    try { if(!id)await renewSession();const result=lead?await retryAfterClosed("finish",{lead,quoteRequest}):await api("finish");
      if(lead && result.status!=="sent" && result.status!=="queued")throw new Error("unconfirmed");
      id=null;log.replaceChildren();quoteMode=false;
      body.replaceChildren(el("p","",lead?(result.status==="sent"?l.ok:l.queued):l.ended),button(l.again,"pc-chat-secondary",intro));setStatus();
    } catch(e){setStatus(e.code==="lead"?l.invalid:l.failure);}
    finally{busy=false;}
  }
  intro();
})();
