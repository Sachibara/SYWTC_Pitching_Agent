import {createClientFromRequest} from 'npm:@base44/sdk@0.8.59';
import {research} from '../../shared/research.js';
export default async function handler(req) {
  if(req.method!=='POST') return new Response(null,{status:405});
  const client=createClientFromRequest(req);
  let user;
  try { user=await client.auth.me(); } catch { /* No valid session. */ }
  if(!user) return Response.json({error:'Sign in first.'},{status:401});
  if(user.role!=='admin') return Response.json({error:'Administrator access required.'},{status:403});
  const api=client.asServiceRole;
  const day=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York'}).format(new Date());
  let done=0,failed=0;
  for(let offset=0;done+failed<3;offset+=100) {
    const briefs=await api.entities.PitchBrief.filter({enabled:true},'id',100,offset);
    for(const b of briefs) {
      if(done+failed>=3) break;
      try {
        if((await api.entities.ResearchRun.filter({owner:b.owner,day,brief:b.brief},'id',1)).length) continue;
        const r=await research(api,{query:b.brief},k=>Deno.env.get(k));
        await api.entities.ResearchRun.create({owner:b.owner,day,brief:b.brief,report:r.text,sources:r.sources});
        done++;
      } catch {failed++;}
    }
    if(briefs.length<100) break;
  }
  return Response.json({day,done,failed},{status:failed?503:200});
}
