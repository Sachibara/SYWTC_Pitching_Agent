import './planner-ui.js';
import {setupClock} from './clock.js';
import '@fontsource/poppins/latin-300.css';
import '@fontsource/poppins/latin-400.css';
import '@fontsource/poppins/latin-600.css';
import './style.css';
import {createClient,getAccessToken} from '@base44/sdk';
import {$,el} from './ui.js';

const api=createClient({appId:import.meta.env.VITE_BASE44_APP_ID || '6af31b3cc09d8183fd067501',serverUrl:location.origin,token:getAccessToken(),appBaseUrl:location.origin});
const views=['research','discovery','review','delivery'];
let reviewBrief='';
function openView(id,focusTitle=false) {
  for(const view of views)$(view).hidden=view!==id;
  for(const button of $('sections').children){
    if(button.dataset.view===id){
      button.setAttribute('aria-current','page');
      $('view-title').textContent=button.textContent;
      document.title=button.textContent+' · Pitching Agent';
    }
    else button.removeAttribute('aria-current');
  }
  $('view-select').value=id;
  if(focusTitle)$('view-title').focus();
}
async function call(payload) {
  const {data}=await api.functions.invoke('workspace',payload);
  if(data.error)throw Error(data.error);
  return data;
}
async function task(button,target,work) {
  button.disabled=true;target.textContent='Working…';
  try{await work()}catch(e){target.textContent=e.response?.data?.error || e.message}
  finally{button.disabled=false}
}
function renderResearch(parent,brief,report,sources) {
  parent.append(el('article',report));
  for(const source of new Set(sources || [])) {
    let url;try{url=new URL(source)}catch{continue}
    if(url.protocol!=='https:')continue;
    const row=el('div');row.className='source-row';
    const link=el('a',url.href);link.href=url.href;link.target='_blank';link.rel='noopener noreferrer';
    const choose=el('button','Use for a pitch');choose.type='button';
    choose.onclick=()=>{
      const form=$('stage');
      if((form.elements.pitch.value || form.elements.evidence.value || form.elements.email.value) &&
        !window.confirm('Start a new prospect review with this source? Your current unsaved review will be cleared.'))return;
      form.reset();$('leadStatus').textContent='';reviewBrief=brief;$('draftStatus').textContent='';$('stageResult').textContent='';
      $('context').replaceChildren(el('p',brief));form.elements.source.value=url.href;
      openView('review');form.elements.evidence.focus();
    };
    row.append(link,choose);parent.append(row);
  }
}
function schedule(enabled){$('scheduleState').textContent=enabled?'Daily discovery is enabled.':'Daily discovery is paused.';}
async function start(){
  let user;
  try{user=await api.auth.me()}catch(e){
    if(![401,403].includes(e.status??e.response?.status))throw e;
    $('status').textContent='Sign in to your client workspace.';$('sign').hidden=false;
    $('sign').onclick=()=>api.auth.loginWithProvider('google',location.href);return;
  }
  $('status').textContent='';$('account').hidden=false;$('account').onclick=()=>api.auth.logout(location.origin);
  $('sections').hidden=false;$('form').hidden=false;
  $('profileName').textContent=user.full_name || user.name || user.email || 'Signed-in user';
  $('profilePosition').textContent=user.position || user.job_title || (user.is_verified===true && user.email?.toLowerCase()==='ashley@ashleynicolekirkwood.com'?'CEO':user.role==='admin'?'Administrator':'Client');
  $('navProfile').hidden=false;
  for(const button of $('sections').children){
    $('view-select').add(new Option(button.textContent,button.dataset.view));
    button.onclick=()=>openView(button.dataset.view,true);
  }
  $('mobile-nav').hidden=false;
  $('view-select').onchange=()=>openView($('view-select').value,true);
  setupClock();
  openView('research');
  $('form').onsubmit=e=>{
    e.preventDefault();const brief=$('query').value.trim();$('output').replaceChildren();
    return task($('submit'),$('status'),async()=>{
      const data=await call({query:brief});renderResearch($('output'),brief,data.text,data.sources);$('status').textContent='Research saved to your history.';
    });
  };
  const Speech=window.SpeechRecognition || window.webkitSpeechRecognition;
  if(Speech){
    const voice=new Speech();$('speak').hidden=false;$('speak').onclick=()=>voice.start();
    voice.onresult=e=>{$('query').value+=' '+e.results[0][0].transcript};
    voice.onerror=()=>{$('status').textContent='Microphone unavailable. Type your brief below.'};
  }
  for(const id of ['dailyOn','dailyOff']){
    $(id).onclick=()=>task($(id),$('dailyResult'),async()=>{
      const enabled=id==='dailyOn';const data=await call({action:'subscribe',enabled,query:$('query').value});schedule(enabled);$('dailyResult').textContent=data.text;
    });
  }
  $('history').onclick=()=>task($('history'),$('dailyResult'),async()=>{
    const {runs}=await call({action:'history'});$('savedRuns').replaceChildren();
    $('dailyResult').textContent=runs.length?'Choose a research report.':'No saved research yet.';
    for(const run of runs){
      const detail=el('details');detail.append(el('summary',run.day+' · '+run.brief.slice(0,95)));
      renderResearch(detail,run.brief,run.report,run.sources);$('savedRuns').append(detail);
    }
  });
  const stage=$('stage');
  $('researchLead').onclick=()=>task($('researchLead'),$('leadStatus'),async()=>{
    const source=stage.elements.source.value.trim(), brief=reviewBrief || $('query').value;
    const priorEvidence=stage.elements.evidence.value;
    const result=await call({action:'researchLead',query:brief,source});
    if(stage.elements.source.value.trim()!==source || (reviewBrief || $('query').value)!==brief || stage.elements.evidence.value!==priorEvidence){
      $('leadStatus').textContent='The review changed during research. Research the current source again.';return;
    }
    if(priorEvidence && !window.confirm('Replace your evidence note with this research finding?')){
      $('leadStatus').textContent='Your evidence note was kept.';return;
    }
    stage.elements.evidence.value=result.evidence;stage.elements.approved.checked=false;stage.elements.deliveryApproval.checked=false;
    $('leadStatus').textContent='Review the finding against the organizer’s page before drafting.';
  });
  $('draftLead').onclick=()=>task($('draftLead'),$('draftStatus'),async()=>{
    const data=await call({action:'draft',query:reviewBrief || $('query').value,evidence:stage.elements.evidence.value,source:stage.elements.source.value});
    stage.elements.pitch.value=data.message;stage.elements.approved.checked=false;stage.elements.deliveryApproval.checked=false;
    $('draftStatus').textContent=data.method+' · Suggested subject: '+data.subject;
  });
  stage.oninput=e=>{if(!['approved','deliveryApproval'].includes(e.target.name)){stage.elements.approved.checked=false;stage.elements.deliveryApproval.checked=false;}};
  stage.onsubmit=e=>{
    e.preventDefault();const values=Object.fromEntries(new FormData(stage));
    const button=e.submitter || stage.querySelector('[value="stage"]');
    return task(button,$('stageResult'),async()=>{$('stageResult').textContent=(await call({...values,approved:values.approved==='on',deliveryApproval:values.deliveryApproval==='on',action:button.value})).text});
  };
  $('domainForm').onsubmit=e=>{
    e.preventDefault();return task(e.submitter,$('domainResult'),async()=>{$('domainResult').textContent=(await call({action:'domains',domains:new FormData(e.target).get('domains')})).text});
  };
  try{
    const saved=await call({action:'preferences'});if(!$('query').value)$('query').value=saved.brief;schedule(saved.enabled);
  }catch{$('scheduleState').textContent='Could not load your saved discovery setting.'}
}
start().catch(error=>{$('status').textContent=error.message});
