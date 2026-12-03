(() => {
  "use strict";
  const whatsapp="https://wa.me/17878780878";
  const t={
    es:{title:"Cotiza tu evento",open:"Chatea para cotizar",intro:"Te ayudamos a elegir enfriadores para tu evento en Puerto Rico.",notice:"El asistente usa IA. Si inicias, autorizas que guardemos y enviemos esta conversación y los datos que compartas al equipo de PR Portable Cooling para ayudarte y dar seguimiento a tu cotización. No escribas datos de pago.",privacy:"Política de privacidad",start:"Aceptar e iniciar",placeholder:"Escribe tu pregunta…",send:"Enviar",quote:"Solicitar cotización",finish:"Terminar chat",name:"Nombre",phone:"Teléfono o WhatsApp",email:"Correo electrónico",contact:"Completa por lo menos un método de contacto.",date:"Fecha del evento",pending:"Fecha por confirmar",town:"Municipio",venue:"Lugar (opcional)",type:"Tipo de evento",guests:"Invitados aproximados",space:"Tipo de espacio",outside:"Al aire libre",semi:"Semiabierto",inside:"Cerrado",unknown:"Por confirmar",submit:"Enviar solicitud",back:"Volver al chat",failure:"No pudimos completar esta acción ahora. Intenta otra vez o escríbenos por WhatsApp.",invalid:"Revisa la fecha, los invitados y el método de contacto antes de enviar.",ok:"Tu solicitud se envió al equipo. Confirmaremos el precio y la disponibilidad contigo. Esto no es una reserva.",queued:"Guardamos tu solicitud, pero el correo todavía no está confirmado. Si es urgente, escríbenos por WhatsApp.",ended:"Chat finalizado.",wait:"Un momento…"},
    en:{title:"Get an event quote",open:"Chat for a quote",intro:"We’ll help you choose cooling for your event in Puerto Rico.",notice:"This assistant uses AI. By starting, you agree that we may save and send this conversation and the details you share to the PR Portable Cooling team for help and quote follow-up. Don’t enter payment details.",privacy:"Privacy policy",start:"Accept and start",placeholder:"Type your question…",send:"Send",quote:"Request a quote",finish:"End chat",name:"Name",phone:"Phone or WhatsApp",email:"Email",contact:"Please provide at least one contact method.",date:"Event date",pending:"Date not confirmed",town:"Town",venue:"Venue (optional)",type:"Event type",guests:"Approximate guests",space:"Venue type",outside:"Outdoors",semi:"Semi-open",inside:"Enclosed",unknown:"Not yet known",submit:"Send request",back:"Back to chat",failure:"We couldn’t complete this action right now. Try again or message us on WhatsApp.",invalid:"Check the date, guest count, and contact details before submitting.",ok:"Your request was sent to the team. They’ll confirm pricing and availability with you. This is not a reservation.",queued:"We saved your request, but email delivery isn’t confirmed yet. Message us on WhatsApp if it’s urgent.",ended:"Chat ended.",wait:"One moment…"}
  };
  let lang="es", id=null, busy=false, quoteMode=false;
  const el=(name,cls,txt)=>{const e=document.createElement(name);if(cls)e.className=cls;if(txt)e.textContent=txt;return e;};
  const button=(text,cls,fn)=>{const b=el("button",cls,text);b.type="button";if(fn)b.addEventListener("click",fn);return b;};
  const link=(text,url)=>{const a=el("a","pc-chat-link",text);a.href=url;if(url.startsWith("https://")){a.target="_blank";a.rel="noopener noreferrer";}return a;};
  const open=button(t.es.open,"pc-chat-launch",()=>{if(!dialog.open)dialog.showModal();});
  open.setAttribute("aria-haspopup","dialog");
  const dialog=el("dialog","pc-chat");dialog.setAttribute("aria-labelledby","pc-chat-heading");
  const shell=el("div","pc-chat-shell"), head=el("header","pc-chat-head"), heading=el("h2","","");heading.id="pc-chat-heading";
  const selectLanguage=button("English","pc-chat-lang",()=>{lang=lang==="es"?"en":"es";intro();});
  const close=button("×","pc-chat-close",()=>dialog.close());
  head.append(heading,selectLanguage,close);
  const body=el("section","pc-chat-body"), log=el("div","pc-chat-log"), actions=el("div","pc-chat-actions");
  log.setAttribute("role","log");log.setAttribute("aria-live","polite");
  const status=el("p","pc-chat-status");status.setAttribute("role","status");
  const form=el("form","pc-chat-message"), input=el("input","");
  input.type="text";input.maxLength=650;input.required=true;input.autocomplete="off";
  const send=el("button","pc-chat-primary");send.type="submit";form.append(input,send);
  const footer=el("footer","pc-chat-footer");footer.append(link("WhatsApp",whatsapp),link("787-878-0878","tel:+17878780878"));
  shell.append(head,body,status,footer);dialog.append(shell);document.body.append(open,dialog);
  dialog.addEventListener("close",()=>open.focus());
  const setStatus=(s="")=>{status.textContent=s;status.hidden=!s;};
  const display=(whose,text)=>{log.append(el("p","pc-chat-bubble pc-chat-"+whose,text));log.scrollTop=log.scrollHeight;};
  const initiate=button("","pc-chat-primary",start);
  const askQuote=button("","pc-chat-primary",showQuote);
  const finish=button("","pc-chat-secondary",()=>end());
  async function api(action, fields={}) {
    const response=await fetch("/api/cooling-chat",{method:"POST",credentials:"same-origin",headers:{"content-type":"application/json"},body:JSON.stringify({action,...(id?{id}:{}),...fields})});
    const json=await response.json().catch(()=>({}));
    if(!response.ok){const e=new Error("request");e.code=json.error;throw e;}return json;
  }
  function intro() {
    const l=t[lang];
    dialog.lang=lang;heading.textContent=l.title;close.setAttribute("aria-label",lang==="es"?"Cerrar chat":"Close chat");
    selectLanguage.hidden=false;selectLanguage.textContent=lang==="es"?"English":"Español";
    initiate.textContent=l.start;
    const privacy=link(l.privacy,"/privacy-policy"); privacy.target="_blank";privacy.rel="noopener noreferrer";
    body.replaceChildren(el("p","",l.intro),el("p","pc-chat-disclosure",l.notice),privacy,initiate);
    setStatus();
  }
  function chat() {
    quoteMode=false;
    const l=t[lang];selectLanguage.hidden=true;send.textContent=l.send;input.placeholder=l.placeholder;input.setAttribute("aria-label",l.placeholder);
    askQuote.textContent=l.quote;finish.textContent=l.finish;
    actions.replaceChildren(askQuote,finish);body.replaceChildren(log,form,actions);setStatus();
  }
  async function start(){
    if(busy)return;
    const l=t[lang];busy=true;initiate.disabled=true;setStatus(l.wait);
    try{const d=await api("start",{consent:true,lang});id=d.id;log.replaceChildren();display("assistant",d.answer);chat();input.focus();}
    catch{setStatus(l.failure);}
    finally{busy=false;initiate.disabled=false;}
  }
  form.addEventListener("submit",async ev=>{
    ev.preventDefault();const msg=input.value.trim();if(!id||!msg||busy)return;
    const l=t[lang];busy=true;send.disabled=true;askQuote.disabled=true;finish.disabled=true;setStatus(l.wait);
    try{const d=await api("message",{message:msg});display("user",msg);display("assistant",d.answer);input.value="";setStatus();}
    catch(e){setStatus(e.code==="limit"?l.quote:l.failure);}
    finally{busy=false;send.disabled=false;askQuote.disabled=false;finish.disabled=false;input.focus();}
  });
  function showQuote(){
    if(!id||busy)return;
    quoteMode=true;const l=t[lang];
    const f=el("form","pc-chat-quote");
    const title=el("h3","",l.quote);f.append(title,el("p","pc-chat-disclosure",l.contact));
    const item=(k,type,max,required)=>{
      const label=el("label","",l[k]), field=el("input","");Object.assign(field,{name:k,type,required});if(max)field.maxLength=max;
      if(type==="number"){field.min=1;field.max=999999;field.step=1;}
      label.append(field);f.append(label);return field;
    };
    item("name","text",90,true);item("phone","tel",32,false);item("email","email",160,false);
    const date=item("date","date",0,true), check=el("input","");check.type="checkbox";
    const note=el("label","pc-chat-check",l.pending);note.prepend(check);f.append(note);
    check.onchange=()=>{date.disabled=check.checked;date.required=!check.checked;};
    item("town","text",86,true);item("venue","text",90,false);item("type","text",86,true);item("guests","number",0,true);
    const label=el("label","",l.space), space=el("select","");space.name="space";
    for(const [value,title] of [["unknown",l.unknown],["outdoor",l.outside],["semi-open",l.semi],["enclosed",l.inside]]){const o=el("option","",title);o.value=value;space.append(o);}
    label.append(space);f.append(label);
    const bar=el("div","pc-chat-actions"), submit=el("button","pc-chat-primary",l.submit);submit.type="submit";
    bar.append(submit,button(l.back,"pc-chat-secondary",chat));f.append(bar);body.replaceChildren(f);setStatus();
    f.onsubmit=async e=>{
      e.preventDefault();if(busy)return;
      const data=Object.fromEntries(new FormData(f));if(!data.phone.trim()&&!data.email.trim()){setStatus(l.invalid);return;}
      if(check.checked)data.date="pending";
      submit.disabled=true;await end(data);submit.disabled=false;
    };
  }
  async function end(lead){
    if(!id||busy)return;
    busy=true;const l=t[lang];setStatus(l.wait);
    try { const result=await api("finish",lead?{lead}:{});
      id=null;log.replaceChildren();quoteMode=false;
      body.replaceChildren(el("p","",lead?(result.status==="sent"?l.ok:l.queued):l.ended),button(l.start,"pc-chat-secondary",intro));setStatus();
    } catch(e){setStatus(e.code==="lead"?l.invalid:l.failure);}
    finally{busy=false;}
  }
  intro();
})();
