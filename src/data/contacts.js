import phones from "./registration-phones.json";
import sites from "./business-sites.json";

const today=new Date().toISOString().slice(0,10);
const tamarac="https://tamarac.gov/ActiveRegisteredContractors";
const recent=date=>date<=today && Date.parse(today)-Date.parse(date)<=90*86400000;
const format=n=>"("+n.slice(0,3)+") "+n.slice(3,6)+"-"+n.slice(6);

export function enrich(row){
  const record=phones.matches[row.id];
  const result={...row};
  const valid=record && row.licenses.includes(record.license) && record.expiry>=today && recent(phones.date);
  if(valid)Object.assign(result,{phone:format(record.phone),phoneSource:tamarac,phoneChecked:phones.date});
  const sitesForRow=row.licenses.map(n=>sites[n]).filter(s=>s && recent(s.checked) &&
    (s.evidence==="license" || (s.evidence==="phone" && valid && s.matchedPhone===record.phone)));
  if(new Set(sitesForRow.map(s=>s.website)).size===1){
    const site=sitesForRow[0];
    Object.assign(result,{website:site.website,source:site.source||site.website,checked:site.checked});
    if(site.phone && (!valid||site.phone===record.phone)){
      Object.assign(result,{phone:format(site.phone),phoneSource:result.source,phoneChecked:site.checked});
    }
  }
  return result;
}
