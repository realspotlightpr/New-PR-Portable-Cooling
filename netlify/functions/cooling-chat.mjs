import { getStore } from "@netlify/blobs";
import { handler, services } from "../shared/cooling-chat-core.mjs";

export default (request, context) => {
  const target=new URL(request.url), deploy=context?.deploy;
  const live=deploy?.context==="production" && deploy?.published===true;
  const preview=deploy?.context==="deploy-preview" && context?.site?.name &&
    target.hostname.endsWith("--"+context.site.name+".netlify.app");
  const env={...process.env,CONTEXT:live?"production":"deploy-preview",
    PRPC_CHAT_PREVIEW:preview?"1":"0", DEPLOY_PRIME_URL:preview?target.origin:undefined};
  const svc=services(live?env:{...env,PRPC_CHAT_AI:"0",RESEND_API_KEY:""});
  if(!live && !preview)return new Response(null,{status:404});
  // Preview calls never send real mail, use production data, or consume AI credits.
  if(preview)svc.mail=async()=>true;
  const store=getStore({name:live?"prpc-cooling-chat":"prpc-cooling-chat-preview-"+deploy.id,consistency:"strong"});
  if(live && env.PRPC_CHAT_AI==="1"){
    const next=svc.ai;
    svc.ai=async(...args)=>{
      const day=new Date().toISOString().slice(0,10), key="ai-budget/"+day;
      const limit=Math.min(120,Math.max(0,Number(env.PRPC_CHAT_DAILY_MODEL_REQUESTS ?? 80)||0));
      for(let tries=0;tries<3;tries++){
        const n=await store.getWithMetadata(key,{type:"json",consistency:"strong"});
        if((n?.data.count??0)>=limit)return "";
        const written=await store.setJSON(key,{count:(n?.data.count??0)+1},n?{onlyIfMatch:n.etag}:{onlyIfNew:true});
        if(written.modified)return next(...args);
      }
      return "";
    };
  }
  return handler(store,svc,env)(request);
};
export const config={path:"/api/cooling-chat",rateLimit:{windowLimit:36,windowSize:60,aggregateBy:["ip","domain"]}};
