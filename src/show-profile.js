import {profiles,registry,merge,link,node,manageURL} from "./profile.js";
import {present} from "./present.js";
import {cities,labels} from "./data/market.js";
const sample={
  trade:"hvac",city:"jacksonville",name:"Sawgrass Air & Heat",premium:true,
  about:"We repair and maintain residential air conditioners in older homes around Jacksonville. We start by checking airflow, then walk you through the repair options before work begins.",
  specialties:"AC repair, ductwork, seasonal maintenance",
  areas:"Jacksonville, Riverside and Avondale",
  hours:"Monday to Friday, 8 am to 5 pm",
  projects:"A sunroom stayed warm even with the AC running. We sealed two duct joints, balanced the vents and checked the temperature at each register.",
  phone:"(904) 555-0138",website:"https://example.com"
};
const query=new URLSearchParams(location.search);
const panel=document.querySelector("#business-profile");
const tag=document.querySelector("#profile-type");
async function load(){
  if(!query.has("id")){
    tag.textContent="Fictional example · Premium profile";
    present(panel,sample,true);
    panel.append(link("/contractors/","Claim your free listing","hot raised"));
    return;
  }
  const city=query.get("city"),trade=query.get("trade");
  if(!cities.some(c=>c.slug===city)||!Object.hasOwn(labels,trade))throw Error();
  const [records,approved]=await Promise.all([registry(city,trade),profiles(city,trade)]);
  const item=merge(records,approved).find(r=>r.claimed && r.id===query.get("id"));
  if(!item)throw Error();
  tag.textContent="Managed by the business";
  document.title=item.name+" | FixAlways";
  present(panel,item,false);
  panel.append(link(manageURL(item,"correction"),"Report a correction","source-link"));
}
load().catch(()=>panel.replaceChildren(node("h1","Profile unavailable"),link("/","Search the directory","raised")));
