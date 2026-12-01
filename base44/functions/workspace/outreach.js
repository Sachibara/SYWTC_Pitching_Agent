function clientConfig(user,env) {
  const connections=JSON.parse(env('INSTANTLY_CLIENT_CONNECTIONS')||'{}');
  const client=connections[user.id];
  if(!client?.apiKey || !client?.listId) throw Error('Connect this client’s Instantly lead list first.');
  return client;
}
async function provider(client,path,init={},request=fetch) {
  const res=await request('https://api.instantly.ai/api/v2/'+path,{...init,redirect:'manual',headers:{
    Authorization:'Bearer '+client.apiKey,'Content-Type':'application/json'}});
  if(!res.ok) throw Error('Instantly returned HTTP '+res.status+'.');
  return res.json();
}
export async function checkDomains(user,body,env,request=fetch) {
  const client=clientConfig(user,env);
  const domains=[...new Set(String(body.domains||'').toLowerCase().trim().split(/[\s,]+/))];
  if(domains.length>50 || !domains.every(d=>/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(d)))
    throw Error('Enter up to 50 domain names.');
  const data=await provider(client,'dfy-email-account-orders/domains/check',{method:'POST',body:JSON.stringify({domains})},request);
  return {text:(data.results||[]).map(r=>r.domain+' · '+(r.available?'Available':'Unavailable')).join('\n')||'Provider returned no domains.'};
}

async function eligibleCampaign(client,request) {
  if(!client.campaignId || !client.postalAddress || !client.unsubscribeText || !client.warmedInboxes?.length)
    throw Error('Configure the approved campaign, verified sender inboxes, address and opt-out text.');
  const c=await provider(client,'campaigns/'+encodeURIComponent(client.campaignId),{},request);
  if(c.status!==1 || !Number.isInteger(c.daily_limit) || c.daily_limit<1 || c.daily_limit>500 ||
      c.stop_on_reply!==true || c.insert_unsubscribe_header!==true || !(c.email_gap>0) ||
      !Array.isArray(c.email_list) || new Set(c.email_list).size<2 || c.email_tag_list?.length)
    throw Error('The provider campaign must be active, paced, stop on reply, have an unsubscribe header and use at least two verified inboxes with a daily cap of 500 or less.');
  const steps=c.sequences?.flatMap(sequence=>sequence.steps || []);
  if(!steps?.length || !steps.every(s=>s.variants?.some(v=>!v.v_disabled) && s.variants.filter(v=>!v.v_disabled).every(v=>
    v.subject?.trim() && v.body?.includes('{{personalization}}') && v.body.includes(client.postalAddress) && v.body.includes(client.unsubscribeText))))
    throw Error('Check every active message variant for the reviewed pitch, sender address and opt-out instructions.');
  for(const email of c.email_list) {
    if(!client.warmedInboxes.includes(email)) throw Error('An inbox is outside the approved warmed sender list.');
    const a=await provider(client,'accounts/'+encodeURIComponent(email),{},request);
    if(a.status!==1 || a.warmup_status!==1 || !(a.daily_limit>0)) throw Error('An inbox is inactive or missing warm-up or its sending limit.');
  }
  return c;
}
export async function stageLead(user,body,env,request=fetch) {
  const client=clientConfig(user,env);
  const email=String(body.email||'').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || body.approved!==true || !body.pitch?.trim() ||
      !URL.canParse(body.source) || new URL(body.source).protocol!=='https:' || !body.evidence?.trim() || !body.basis?.trim()) throw Error('Review the evidence, message and contact basis before staging.');
  const enroll=body.action==='enroll';
  let target={list_id:client.listId,skip_if_in_list:true};
  if(enroll) {
    if(body.deliveryApproval!==true || !body.jurisdiction || !client.allowedJurisdictions?.includes(body.jurisdiction))
      throw Error('Live enrollment requires an approved recipient jurisdiction and explicit delivery confirmation.');
    const campaign=await eligibleCampaign(client,request);
    target={campaign_id:campaign.id,skip_if_in_campaign:true};
  }
  const data=await provider(client,'leads/add',{method:'POST',body:JSON.stringify({...target,leads:[{email,
    personalization:body.pitch.trim(),custom_variables:{research_source:body.source,research_evidence:body.evidence.trim(),contact_basis:body.basis}}]})},request);
  if(typeof data.leads_uploaded!=='number') throw Error('Instantly did not confirm the upload.');
  return {text:data.leads_uploaded+' added to '+(enroll?'the paced delivery campaign':'the client’s lead list')+'; '+(data.in_blocklist||0)+' blocked; '+(data.skipped_count||0)+' skipped.'};
}
