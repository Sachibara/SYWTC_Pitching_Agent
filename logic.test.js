import test from 'node:test';
import assert from 'node:assert/strict';
import run from './base44/functions/workspace/run.js';
test('research requires provider access',async()=>{await assert.rejects(run({}, {},{query:'test'},()=>''),/Perplexity/);});
test('research with citations survives missing Penny guide',async t=>{
  t.mock.method(globalThis,'fetch',async()=>Response.json({choices:[{message:{content:'Public opportunity'}}],citations:['https://example.org/call']}));
  const result=await run({}, {},{query:'Public conference'},k=>k==='PERPLEXITY_API_KEY'?'test':'');
  assert.match(result.text,/Public opportunity/);assert.match(result.text,/requires the approved/);assert.equal(result.sources.length,1);
});
import {planOutreach} from './pacing.js';
test('planner rotates inboxes, deduplicates, honors suppressions and shared daily limit',()=>{
  const inboxes=[{address:'a@example.org',remaining:1},{address:'b@example.org',remaining:5}];
  const plan=planOutreach(inboxes,['optout@example.org','x@example.org','X@example.org','y@example.org','z@example.org','w@example.org'],['OptOut@example.org'],497);
  assert.deepEqual(plan.map(p=>p.recipient),['x@example.org','y@example.org','z@example.org']);
  assert.deepEqual(plan.map(p=>p.sender),['a@example.org','b@example.org','b@example.org']);
  assert.equal(plan.at(-1).minute,240);
});
import {stageLead} from './base44/functions/workspace/outreach.js';
test('reviewed lead can only go to its authenticated client list',async()=>{
 const body={email:'speaker@example.org',approved:true,pitch:'Draft',evidence:'Organizer requests manager training.',source:'https://example.org/call',basis:'Contact requested',listId:'wrong'};
 const env=()=>JSON.stringify({client:{apiKey:'test',listId:'owned'}});
 const result=await stageLead({id:'client'},body,env,async(url,init)=>{
  const sent=JSON.parse(init.body); assert.equal(sent.leads[0].custom_variables.research_evidence,body.evidence);assert.equal(sent.list_id,'owned');assert.equal(sent.campaign_id,undefined);assert.equal(sent.skip_if_in_list,true);
  return Response.json({leads_uploaded:1});
 });
 await assert.rejects(stageLead({id:'client'},{...body,evidence:''},env),/Review the evidence/);
 assert.match(result.text,/1 added/); await assert.rejects(stageLead({id:'other'},body,env),/Connect/);
});
test('delivery fails closed without the approved jurisdiction or warm inboxes',async()=>{
 const env=()=>JSON.stringify({u:{apiKey:'x',listId:'l',campaignId:'c',allowedJurisdictions:['US'],postalAddress:'10 Test St',unsubscribeText:'unsubscribe',warmedInboxes:['a','b']}});
 const base={action:'enroll',email:'speaker@example.org',approved:true,pitch:'Hello',evidence:'Organizer requests manager training.',source:'https://example.org',basis:'Requested',deliveryApproval:true,jurisdiction:'CA'};
 await assert.rejects(stageLead({id:'u'},base,env),/jurisdiction/);
 const campaign={status:1,id:'c',daily_limit:450,stop_on_reply:true,insert_unsubscribe_header:true,email_gap:10,email_list:['a','b'],sequences:[{steps:[{variants:[{subject:'Talk',body:'{{personalization}} 10 Test St unsubscribe'}]}]}]};
 let uploads=0;
 const request=async(url,init)=>{
  if(url.includes('campaigns/')) return Response.json(campaign);
  if(url.includes('accounts/')) return Response.json({status:1,warmup_status:0,daily_limit:20});
  uploads++;return Response.json({leads_uploaded:1});
 };
 await assert.rejects(stageLead({id:'u'},{...base,jurisdiction:'US'},env,request),/warm-up/);assert.equal(uploads,0);
});
test('without Penny a researched pitch is explicitly labeled as a general draft',async()=>{
 const api={integrations:{Core:{InvokeLLM:async()=>({subject:'Leadership workshop',message:'Would your team find a short practice session useful?'})}}};
 const r=await run(api,{}, {action:'draft',query:'I teach managers.',evidence:'Organizer lists a leadership track.',source:'https://example.org/call'},()=>undefined);
 assert.match(r.method,/Penny calibration pending/);assert.match(r.message,/practice/);
});

test('returning clients retrieve only their own saved brief and research sources',async()=>{
  const filters=[];
  const api={asServiceRole:{entities:{
    PitchBrief:{filter:async where=>{filters.push(where);return [{enabled:true,brief:'Leadership'}]}},
    ResearchRun:{filter:async where=>{filters.push(where);return [{owner:'me',brief:'Leadership',day:'2026-11-10',report:'Findings',sources:['https://example.org/call']}]}},
  }}};
  assert.deepEqual(await run(api,{id:'me'},{action:'preferences'},()=>''),{enabled:true,brief:'Leadership'});
  const result=await run(api,{id:'me'},{action:'history',owner:'other'},()=>'');
  assert.deepEqual(result.runs[0].sources,['https://example.org/call']);
  assert.deepEqual(filters,[{owner:'me'},{owner:'me'}]);
});

test('organizer research only accepts evidence citing the selected page',async()=>{
  const body={action:'researchLead',query:'I train managers.',source:'https://example.org/call'};
  const api={integrations:{Core:{InvokeLLM:async()=>({evidence:'A leadership track.',source:body.source})}}};
  assert.equal((await run(api,{},body,()=>undefined)).evidence,'A leadership track.');
  api.integrations.Core.InvokeLLM=async()=>({evidence:'An unrelated call.',source:'https://example.org/other'});
  await assert.rejects(run(api,{},body,()=>undefined),/could not support/);
});
