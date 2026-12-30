import {readFileSync,writeFileSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {pathToFileURL} from "node:url";

const feed="https://d2l0fwlw11bcvy.cloudfront.net/contractors/data/contractors.json";
export const normalize=name=>String(name||"").toUpperCase()
  .replace(/\s*\(?(?:CCC|CFC|CAC|EC|DBA)\)?\s*$/,"")
  .replace(/&/g," AND ").replace(/[^A-Z0-9]/g,"")
  .replace(/(?:INCORPORATED|CORPORATION|LLC|INC|CORP)$/,"");
export function matchContacts(state,data,date){
  if(!Array.isArray(data.contractors)||!data.updatedAt?.startsWith(date))throw Error("Expected today's Tamarac register");
  const names=new Map(),phones=new Map(),records=new Map();
  for(const [area,rows] of Object.entries(state.areas)){
    for(const row of rows)for(const license of row.licenses){
      if(records.has(license))records.set(license,null);
      else records.set(license,{...row,area});
    }
  }
  for(const company of data.contractors){
    const key=normalize(company.name);
    const phone=String(company.phone||"").replace(/\D/g,"").replace(/^1/,"");
    if(key.length<5 || !/^[2-9]\d{2}[2-9]\d{6}$/.test(phone) || /55501\d{2}$|(\d)\1{6}$/.test(phone))continue;
    if(!names.has(phone))names.set(phone,new Set());
    names.get(phone).add(key);
    for(const field of ["license1","license2"]){
      const license=company[field];
      const expiry=company[field+"Expiration"];
      const found=records.get(license);
      if(!found||normalize(found.name)!==key||!/^\d{4}-\d{2}-\d{2}$/.test(expiry)||expiry<date)continue;
      if(!phones.has(found.id))phones.set(found.id,new Map());
      phones.get(found.id).set(phone,{license,phone,expiry});
    }
  }
  const matched={};
  for(const [id,options] of [...phones].sort(([a],[b])=>a.localeCompare(b))){
    const [item]=options.values();
    if(options.size===1&&names.get(item.phone).size===1)matched[id]=item;
  }
  return matched;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const date=new Date().toISOString().slice(0,10);
  const data=JSON.parse(execFileSync(process.platform==="win32"?"curl.exe":"curl",
    ["-fsS","--retry","2","--proto","=https","--max-time","60",feed],{maxBuffer:30000000}));
  const state=JSON.parse(readFileSync("src/data/state-records.json","utf8"));
  const matches=matchContacts(state,data,date);
  if(Object.keys(matches).length<100)throw Error("Unexpected contact coverage drop");
  writeFileSync("src/data/registration-phones.json",JSON.stringify({date,matches},null,2)+"\n");
  console.log(Object.keys(matches).length,"matched contacts");
}
