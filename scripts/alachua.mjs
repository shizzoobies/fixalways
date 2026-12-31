import {execFileSync} from "node:child_process";
import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {normalize} from "./contacts.mjs";

const layer="https://services1.arcgis.com/MiBZ4u97DWldovjI/arcgis/rest/services/BuildingPermitsCS/FeatureServer/0";
const trades={electrical:"Electrical",hvac:"Mechanical",plumbing:"Plumbing",roofing:"Roofing"};
const key=name=>normalize(name).replace(/COMPANY$/,"CO");

// An applicant can be a permit service. Never infer a phone, license or service area from a permit.
export function candidates(state,trade,data){
  if(!Object.hasOwn(trades,trade)||data.error||data.exceededTransferLimit||!data.features?.length)
    throw Error("Missing or incomplete permit totals for "+trade);
  const businesses=new Map();
  for(const [area,rows] of Object.entries(state.areas)){
    const [city,category]=area.split("/");
    if(category!==trade)continue;
    for(const {id,name,licenses} of rows){
      const k=key(name);
      if(k.length>=5)businesses.set(k,businesses.has(k)?null:{id,city,trade,name,licenses});
    }
  }
  const counts=new Map();
  let permits=0;
  for(const {attributes:{ApplicantCompanyName,total}} of data.features){
    if(!Number.isSafeInteger(total)||total<1||!(ApplicantCompanyName===null||typeof ApplicantCompanyName==="string"))
      throw Error("Unexpected permit response");
    permits+=total;
    const record=businesses.get(key(ApplicantCompanyName));
    if(record)counts.set(record,(counts.get(record)||0)+total);
  }
  return {permits,leads:[...counts].map(([row,count])=>({...row,count}))};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const state=JSON.parse(readFileSync("src/data/state-records.json","utf8"));
  const through=new Date().toISOString().slice(0,10);
  const leads=[];
  for(const [trade,label] of Object.entries(trades)){
    const params=new URLSearchParams({
      f:"json",returnGeometry:"false",groupByFieldsForStatistics:"ApplicantCompanyName",
      where:"Permit_Type = '"+label+" Permit' AND IssueDate >= DATE '2024-01-01' AND IssueDate <= DATE '"+through+"'",
      outStatistics:JSON.stringify([{statisticType:"count",onStatisticField:"OBJECTID",outStatisticFieldName:"total"}]),
      orderByFields:"total DESC"
    });
    const data=JSON.parse(execFileSync(process.platform==="win32"?"curl.exe":"curl",
      ["-fsS","--retry","2","--proto","=https","--max-time","60",layer+"/query?"+params]));
    const result=candidates(state,trade,data);
    console.error(trade,result.permits,"issued permits,",result.leads.length,"possible matches");
    leads.push(...result.leads);
  }
  console.log(JSON.stringify({through,leads:leads.sort((a,b)=>b.count-a.count)}));
}
