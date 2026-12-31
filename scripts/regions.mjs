import {readFileSync,writeFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {normalize} from "./contacts.mjs";
import {cityKey} from "./import-dbpr.mjs";

const licenseKey=value=>String(value).toUpperCase().replace(/^([A-Z]+)0+(\d+)$/,"$1$2");
const priority=["palm","brevard","pcb","leeRoof","leePlumb","leeElec"];
export function resolvePhones(state,existing,entries,today){
  const records=new Map(),numbers=new Map(),groups=new Map();
  for(const [area,list] of Object.entries(state.areas)){
    const city=area.split("/")[0];
    for(const item of list)for(const license of item.licenses){
      const key=licenseKey(license);
      records.set(key,records.has(key)?null:{id:item.id,license,name:normalize(item.name),city});
    }
  }
  for(const row of entries){
    const {key,license,city,status}=row;
    const name=normalize(row.name),phone=String(row.phone||"").replace(/\D/g,"").replace(/^1/,"");
    if(!priority.includes(key)||name.length<5||!/^[2-9]\d{2}[2-9]\d{6}$/.test(phone)||/55501\d{2}$|(\d)\1{6}$/.test(phone))continue;
    if(!numbers.has(phone))numbers.set(phone,new Set());
    numbers.get(phone).add(name);
    const found=records.get(licenseKey(license));
    if(!found||name!==found.name||existing[found.id])continue;
    if(key.startsWith("lee")&&(!city||cityKey(city)!==found.city))continue;
    const match={key,license:found.license,phone};
    if(key==="palm"){
      if(license!==found.license||status!=="ACTIVE"||!/^\d{4}-\d{2}-\d{2}$/.test(row.expires)||
        row.expires<today||!Number.isFinite(Date.parse(row.expires))||
        new Date(row.expires).toISOString().slice(0,10)!==row.expires)continue;
      match.expiry=row.expires;
    }
    if(key==="brevard"){
      const expiry=String(row.expires||"").slice(0,10);
      if(status!=="A"||!/^\d{4}-\d{2}-\d{2}$/.test(expiry)||expiry<today)continue;
      match.expiry=expiry;
    }
    if(key==="pcb"){
      if(!Number.isInteger(row.page)||row.page<1||row.page>38)continue;
      match.page=row.page;
    }
    if(!groups.has(found.id))groups.set(found.id,[]);
    groups.get(found.id).push(match);
  }
  const result={};
  for(const [id,options] of [...groups].sort(([a],[b])=>a.localeCompare(b))){
    const best=options.sort((a,b)=>priority.indexOf(a.key)-priority.indexOf(b.key))[0];
    if(numbers.get(best.phone).size!==1||options.some(x=>x.phone!==best.phone))continue;
    result[id]=best;
  }
  return result;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const raw=process.argv.slice(2).flatMap(file=>{
    const data=readFileSync(file,"utf8").replace(/^\uFEFF/,"").trim();
    if(file.endsWith(".jsonl"))return data.split(/\r?\n/).map(line=>JSON.parse(line));
    return JSON.parse(data).map(row=>({...row,key:"brevard"}));
  });
  const date=new Date().toISOString().slice(0,10);
  const state=JSON.parse(readFileSync("src/data/state-records.json","utf8"));
  const phones=JSON.parse(readFileSync("src/data/registration-phones.json","utf8"));
  const matches=resolvePhones(state,phones.matches,raw,date);
  if(Object.keys(matches).length<100)throw Error("Check register inputs");
  const lines=Object.entries(matches).map(([id,row])=>JSON.stringify(id)+":"+JSON.stringify(row));
  writeFileSync("src/data/regional-phones.json",'{"date":"'+date+'","matches":{\n'+lines.join(",\n")+'\n}}\n');
  for(const key of priority)console.log(key,Object.values(matches).filter(x=>x.key===key).length);
}
