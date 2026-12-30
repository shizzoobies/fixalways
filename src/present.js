import {node,publicFields} from "./profile.js";
import {cities,labels} from "./data/market.js";
export function present(panel,item,demo,heading="h1"){
  const city=cities.find(c=>c.slug===item.city)?.name;
  const header=node("div","","profile-heading");
  const icon=node("img","");
  icon.src="/market/"+item.trade+".webp";
  icon.alt="";
  icon.width=106;
  icon.height=106;
  const title=node("div","");
  title.append(node(heading,item.name||"Your business"),node("p",labels[item.trade]+" · "+city+", FL"));
  header.append(icon,title);
  const body=node("div","","profile-content");
  const copy=node("section","");
  if(item.premium){
    if(item.about)copy.append(node("p",item.about,"intro"));
    for(const [label,prop] of [["Specialties","specialties"],["Recent work","projects"]]){
      if(item[prop])copy.append(node("h3",label),node("p",item[prop]));
    }
  }else copy.append(node("p","Contact the business directly to confirm availability and service areas."));
  const contact=node("aside","");
  if(item.premium){
    if(item.areas)contact.append(node("h3","Service area"),node("p",item.areas));
    if(item.hours)contact.append(node("h3","Hours"),node("p",item.hours));
  }
  const info=node("div","");
  if(demo){
    for(const [label,value] of [["Business phone",item.phone],["Website",item.website],["Book directly",item.booking]]){
      if(value)info.append(node("h3",label),node("p",value));
    }
  }else publicFields(info,item);
  if(demo && !info.childElementCount)info.append(node("p","Add a phone number or website for customers to reach you."));
  contact.append(info);
  body.append(copy,contact);
  panel.replaceChildren(header,body);
}
