export function planOutreach(inboxes, prospects, suppressed, alreadySent = 0) {
  if (!Number.isInteger(alreadySent) || alreadySent < 0) throw Error('Enter the number already sent today.');
  const seenInboxes = new Set();
  const pool = inboxes.map(({address, remaining}) => {
    address = address.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address) || seenInboxes.has(address)) throw Error('Each sender must be a distinct email address.');
    if (!Number.isInteger(remaining) || remaining < 0) throw Error('Use a whole number for the remaining warmed capacity.');
    seenInboxes.add(address);
    return {address, remaining, recipients:[]};
  });
  const excluded = new Set(suppressed.map(email => email.trim().toLowerCase()));
  let assigned = 0;
  let next = 0;
  for (const item of prospects) {
    const email = item.trim().toLowerCase();
    if (!email || excluded.has(email)) continue;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw Error('Check the recipient addresses.');
    if (assigned + alreadySent >= 500) break;
    let attempts = pool.length;
    while (attempts && !pool[next].remaining) {next = (next + 1) % pool.length; attempts--;}
    if (!attempts) break;
    pool[next].recipients.push(email);
    pool[next].remaining--;
    assigned++;
    excluded.add(email);
    next = (next + 1) % pool.length;
  }
  return pool.flatMap(({address,recipients})=>recipients.map((recipient,i)=>({
    sender:address,recipient,minute:Math.floor(i * 480 / recipients.length)
  }))).sort((a,b)=>a.minute-b.minute);
}
