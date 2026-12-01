import { createClientFromRequest } from "npm:@base44/sdk@0.8.59";
import run from "./run.js";
export default async function handler(req) {
  if (req.method !== 'POST') return Response.json({error:'POST required.'},{status:405});
  const api=createClientFromRequest(req);
  let user;
  try { user=await api.auth.me(); } catch { /* No valid session. */ }
  if (!user) return Response.json({error:'Sign in first.'},{status:401});
  try {
    const body=await req.json();
    if (!body || typeof body!=='object' || JSON.stringify(body).length>160000)
      return Response.json({error:'Input is missing or too long.'},{status:400});
    return Response.json(await run(api,user,body,key=>Deno.env.get(key)));
  } catch(error) {
    return Response.json({error:error.message || 'Request failed.'},{status:400});
  }
}
