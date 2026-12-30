export function node(tag,text,cls=""){
  const el=document.createElement(tag);
  el.className=cls;
  el.textContent=text;
  return el;
}
export function link(href,text,cls=""){
  const a=node("a",text,cls);
  a.href=href;
  return a;
}
export function profileURL(item){
  return "/contractors/profile/?"+new URLSearchParams({city:item.city,trade:item.trade,id:item.id});
}
export function manageURL(item,kind){
  return "/contractors/?"+new URLSearchParams({city:item.city,trade:item.trade,id:item.id,kind});
}
export function publicFields(box,item){
  box.replaceChildren();
  if(item.licenses?.length){
    box.append(node("p","Florida DBPR · "+item.licenses.join(", ")),
      link("https://www.myfloridalicense.com/portalsearches/VerifyLicensee","Check current license status","source-link"));
  }
  const actions=node("div","","actions");
  if(item.phone)actions.append(link("tel:"+item.phone.replace(/\D/g,""),"Call "+item.phone,"hot raised"));
  for(const [url,label] of [[item.website,"Visit website"],[item.booking,"Book directly"]]){
    if(!/^https:\/\//.test(url))continue;
    const a=link(url,label,"raised");
    a.target="_blank";
    a.rel="noopener noreferrer";
    actions.append(a);
  }
  if(!actions.childElementCount)box.append(node("p","We don’t have independently confirmed contact details for this business yet."));
  box.append(actions);
}
export async function profiles(city,trade){
  const response=await fetch("/api/profiles?"+new URLSearchParams({city,trade}));
  if(!response.ok)throw Error("Profiles unavailable");
  return response.json();
}
export async function registry(city,trade){
  const response=await fetch("/registry/"+encodeURIComponent(city)+"_"+encodeURIComponent(trade)+".json");
  if(!response.ok)throw Error("Directory unavailable");
  return response.json();
}
export function merge(base,approved){
  const rows=new Map(base.map(row=>[row.id,row]));
  for(const row of approved)rows.set(row.id,{...rows.get(row.id),...row,claimed:true});
  return [...rows.values()];
}
