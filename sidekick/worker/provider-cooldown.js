// Do not shorten a provider's cooldown to an arbitrary local maximum. A valid
// long delay remains a DB fence across requests, isolates and UTC day changes.
export function providerRetryAfter(raw, now=Date.now()) {
  const value=typeof raw==='string'?raw.trim():'';
  let seconds;
  if (/^\d+$/.test(value)) seconds=Number(value);
  else if (/^(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)[a-z]*,?\s.+GMT$/i.test(value)) {
    const until=Date.parse(value);if(Number.isFinite(until))seconds=Math.ceil((until-now)/1000);
  }
  if(seconds===undefined||Number.isNaN(seconds))return 60;
  return Math.max(1,Math.min(Math.floor((Number.MAX_SAFE_INTEGER-now)/1000),seconds));
}
export async function providerCooldown(DB,bucket,now=Date.now(),spacing=0) {
  const row=await DB.prepare('SELECT updated_at FROM publication_budgets WHERE subject_hash=?').bind(bucket).first();
  return Number.isSafeInteger(row?.updated_at)?Math.max(60,Math.ceil((row.updated_at+spacing-now)/1000)):60;
}
