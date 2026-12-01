import {research,pitchForLead,researchLead} from '../../shared/research.js';
import {stageLead,checkDomains} from './outreach.js';
export default async function run(api,user,body,env) {
  if (body.action==='researchLead') return researchLead(api,body);
  if (body.action==='draft') return pitchForLead(api,body,env);
  if (body.action==='domains') return checkDomains(user,body,env);
  if (['stage','enroll'].includes(body.action)) return stageLead(user,body,env);
  if (body.action==='preferences') {
    const [brief]=await api.asServiceRole.entities.PitchBrief.filter({owner:user.id},'-updated_date',1);
    return {brief:brief?.brief || '',enabled:brief?.enabled === true};
  }
  if (body.action==='history') {
    const runs=await api.asServiceRole.entities.ResearchRun.filter({owner:user.id},'-created_date',15);
    return {runs:runs.map(({day,brief,report,sources})=>({day,brief,report,sources})),text:runs.map(r=>r.day+'\n'+r.report).join('\n\n') || 'No saved research yet.'};
  }
  if(body.action==='subscribe') {
    if(body.enabled && !body.query?.trim()) throw Error('Enter your research brief first.');
    const table=api.asServiceRole.entities.PitchBrief;
    const [current]=await table.filter({owner:user.id},'-updated_date',1);
    if(!body.enabled && !current) return {text:'Daily research is paused.'};
    const saved={owner:user.id,brief:body.enabled?body.query.trim():current.brief,enabled:Boolean(body.enabled)};
    if(current) await table.update(current.id,saved); else await table.create(saved);
    return {text:saved.enabled?'Daily research brief saved.':'Daily research paused.'};
  }
  const result=await research(api,body,env);
  if(user.id) await api.asServiceRole.entities.ResearchRun.create({owner:user.id,
    day:new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York'}).format(new Date()),brief:body.query,report:result.text,sources:result.sources});
  return result;
}
