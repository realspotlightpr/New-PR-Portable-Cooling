import { getStore } from "@netlify/blobs";
import { services, sweep } from "../shared/cooling-chat-core.mjs";

export default async (_request, context) => {
  const env=process.env;
  if(context?.deploy?.context!=="production" || context?.deploy?.published!==true || env.PRPC_CHAT_ENABLED!=="1")return new Response(null,{status:204});
  await sweep(getStore({name:"prpc-cooling-chat",consistency:"strong"}),services(env));
  return new Response(null,{status:204});
};
export const config={schedule:"*/10 * * * *"};
