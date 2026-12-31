import {readFileSync,writeFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {normalize} from "./contacts.mjs";
import {resolvePhones} from "./regions.mjs";

const trades=[2000,3000,4000,4100,4500,7000];
export function parseActive(html){
  const count=Number(html.match(/(\d+) Contractors Were Found/)?.[1]);
  const cards=html.split(/<p style="margin-bottom:30px; line-height:1;">/).slice(1);
  if(!count||count!==cards.length)throw Error("Incomplete Palm Coast register");
  return cards.map(card=>{
    const body=card.split("</p>")[0];
    const field=label=>body.split("<b>"+label+" :</b>")[1]?.split("<")[0].trim()||"";
    const name=body.match(/<span [^>]+>([^<]+)<\/span>/)?.[1].replaceAll("&amp;","&").replaceAll("&#39;","'")||"";
    const [m,d,y]=field("State Expiration Date").split("/");
    const expires=y?y+"-"+m.padStart(2,"0")+"-"+d.padStart(2,"0"):"";
    return {key:"palm",name,phone:field("Phone"),license:field("State License Number"),
      status:field("Status"),expires};
  });
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const read=file=>JSON.parse(readFileSync("src/data/"+file+".json","utf8"));
  const rows=trades.flatMap(t=>parseActive(readFileSync(process.argv[2]+"/palm"+t+".html","utf8")));
  const date=new Date().toISOString().slice(0,10);
  const state=read("state-records"),sites=read("business-sites");
  const existing={...read("registration-phones").matches,...read("regional-phones").matches};
  const known=new Map();
  for(const item of Object.values(state.areas).flat()){
    const phone=existing[item.id]?.phone||item.licenses.map(n=>sites[n]?.phone).find(Boolean);
    if(!phone)continue;
    existing[item.id]={phone};
    if(!known.has(phone))known.set(phone,new Set());
    known.get(phone).add(normalize(item.name));
  }
  const matches=resolvePhones(state,existing,rows,date);
  for(const item of Object.values(state.areas).flat()){
    const names=known.get(matches[item.id]?.phone);
    if(names&&(names.size!==1||!names.has(normalize(item.name))))delete matches[item.id];
  }
  if(!Object.keys(matches).length)throw Error("Check Palm Coast inputs");
  const lines=Object.entries(matches).map(([id,row])=>JSON.stringify(id)+":"+JSON.stringify(row));
  writeFileSync("src/data/palm-coast.json",'{"date":"'+date+'","matches":{\n'+lines.join(",\n")+'\n}}\n');
  console.log(rows.length,"registrations,",lines.length,"additional phone entries");
}
