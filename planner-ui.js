import {planOutreach} from './pacing.js';
import {table} from './ui.js';
const form=document.getElementById('planner');
const lines=value=>value.split(/\r?\n/).map(v=>v.trim()).filter(Boolean);
form.onsubmit=event=>{
  event.preventDefault();
  const out=document.getElementById('plan-output');
  out.replaceChildren();
  try {
    const data=new FormData(form);
    const inboxes=lines(data.get('inboxes')).map(line=>{
      const parts=line.split(',');
      if(parts.length!==2 || !/^\d+$/.test(parts[1].trim())) throw Error('Use one sender address and remaining daily capacity per line, separated by a comma.');
      return {address:parts[0],remaining:Number(parts[1])};
    });
    const plan=planOutreach(inboxes,lines(data.get('prospects')),lines(data.get('suppressed')),Number(data.get('sent')));
    if(!plan.length) {out.textContent='No eligible recipients or remaining capacity.';return;}
    table(out,['Sender','Recipient','Minutes after start'],plan.map(r=>[r.sender,r.recipient,r.minute]));
  } catch(error){out.textContent=error.message;}
};
