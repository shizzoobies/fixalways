import phones from "./registration-phones.json";
import palm from "./palm-coast.json";
import regional from "./regional-phones.json";
import sites from "./business-sites.json";

const today=new Date().toISOString().slice(0,10);
const tamarac="https://tamarac.gov/ActiveRegisteredContractors";
const lee="https://www.leefl.gov/dcd/rpts/Documents/ContractorLists/";
const sources={
  leeRoof:["Lee County",lee+"Roofing.pdf","2025-11-23"],
  leePlumb:["Lee County",lee+"Plumbing.pdf","2025-10-13"],
  leeElec:["Lee County",lee+"Electrical.pdf","2025-10-30"],
  pcb:["Panama City Beach","https://www.pcbfl.gov/DocumentCenter/View/175/Active-Contractors-PDF","2026-07-01"],
  brevard:["Brevard County","https://sites.brevardcounty.us/LCS/",regional.date]
};
const recent=date=>date<=today && Date.parse(today)-Date.parse(date)<=90*86400000;
const format=n=>"("+n.slice(0,3)+") "+n.slice(3,6)+"-"+n.slice(6);

export function enrich(row){
  const record=phones.matches[row.id];
  const result={...row};
  const valid=record && row.licenses.includes(record.license) && record.expiry>=today && recent(phones.date);
  if(valid)Object.assign(result,{phone:format(record.phone),phoneSource:tamarac,phoneChecked:phones.date,phoneLabel:"Tamarac"});
  const local=regional.matches[row.id];
  if(!valid && local && recent(regional.date) && row.licenses.includes(local.license) && (!local.expiry||local.expiry>=today)){
    const [phoneLabel,source,phoneChecked]=sources[local.key];
    const phoneSource=local.page?source+"#page="+local.page:source;
    Object.assign(result,{phone:format(local.phone),phoneSource,phoneChecked,phoneLabel});
  }
  const city=palm.matches[row.id];
  if(!result.phone && city && recent(palm.date) && city.expiry>=today && row.licenses.includes(city.license)){
    Object.assign(result,{phone:format(city.phone),phoneSource:"https://old.palmcoastgov.com/search/contractors",
      phoneChecked:palm.date,phoneLabel:"City of Palm Coast"});
  }
  const sitesForRow=row.licenses.map(n=>sites[n]).filter(s=>s && recent(s.checked) &&
    (s.evidence==="license" || (s.evidence==="business" && s.businessId===row.id) ||
     (s.evidence==="phone" && result.phone && s.matchedPhone===result.phone.replace(/\D/g,""))));
  if(new Set(sitesForRow.map(s=>s.website)).size===1){
    const site=sitesForRow[0];
    Object.assign(result,{website:site.website,source:site.source||site.website,checked:site.checked});
    if(site.phone && (!result.phone||site.phone===result.phone.replace(/\D/g,""))){
      delete result.phoneLabel;
      Object.assign(result,{phone:format(site.phone),phoneSource:result.source,phoneChecked:site.checked});
    }
  }
  return result;
}
