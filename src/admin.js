import {node,link,registry} from "./profile.js";
import {labels,cities} from "./data/market.js";

const $=selector=>document.querySelector(selector);
const live=location.hostname==="fixalways.com";
$(".flag").textContent=live?"Live":"Preview";
const message=$("#message"),rows=$("#rows"),panel=$("#review"),dialog=$("#confirm");
const statusButtons=[...document.querySelectorAll("[data-status]")];
const types={claim:"Free claim",add:"New business",correction:"Correction"};
const actions={approve:"Publish profile",decline:"Decline request",resolve:"Close correction",revoke:"Unpublish profile"};
const dates=new Intl.DateTimeFormat("en-US",{month:"short",day:"numeric",year:"numeric"});
const date=value=>dates.format(value*1000);
const city=row=>cities.find(c=>c.slug===row.city)?.name||row.city;
let status="pending",page=0,requestVersion=0,selection=0,choice,busy=false,timer;

async function api(params,body){
  const response=await fetch("/admin/api?"+new URLSearchParams(params),{
    method:body?"POST":"GET",headers:body?{"Content-Type":"application/json"}:{},
    body:body?JSON.stringify(body):undefined,cache:"no-store",redirect:"error",
    signal:AbortSignal.timeout(12000)
  });
  if(!response.headers.get("Content-Type")?.includes("application/json"))throw Error();
  const data=await response.json();
  if(!response.ok)throw new Error(data.error||"Unable to load requests.");
  return data;
}
function failure(error){
  return error.message?.startsWith("The request")||error.message?.startsWith("Check the")?
    error.message:"Couldn’t confirm the latest status. Reload to check your sign-in and refresh the queue.";
}
function fields(list){
  const dl=node("dl","");
  for(const [label,value] of list){
    if(value)dl.append(node("dt",label),node("dd",value));
  }
  return dl;
}
function button(text,handler,cls="raised"){
  const control=node("button",text,cls);
  control.type="button";
  control.addEventListener("click",handler);
  return control;
}
async function refresh(note=""){
  const run=++requestVersion;
  ++selection;
  panel.replaceChildren();
  panel.hidden=true;
  rows.replaceChildren(node("p","Loading requests…"));
  $("#prev").hidden=$("#next").hidden=true;
  message.textContent=note;
  for(const control of statusButtons)control.setAttribute("aria-pressed",String(control.dataset.status===status));
  try{
    const data=await api({status,kind:$("#kind").value,q:$("#term").value.trim(),page});
    if(run!==requestVersion)return;
    $("#operator").textContent=data.operator;
    for(const control of statusButtons)control.querySelector("b").textContent=data.counts[control.dataset.status]||0;
    rows.replaceChildren();
    for(const row of data.rows){
      const ticket=button("",()=>select(row.id,ticket,true),"ticket");
      ticket.setAttribute("aria-pressed","false");
      ticket.append(node("span",types[row.kind]+(row.extended?" · Premium draft":""),"ticket-label"),
        node("strong",row.business),node("small",city(row)+" · "+labels[row.trade]+" · "+date(row.reviewed_at||row.created_at)));
      rows.append(ticket);
    }
    $("#prev").hidden=page===0;
    $("#next").hidden=!data.more;
    if(!data.rows.length)rows.append(node("p","No requests here. Try another status or clear your filters."));
    else await select(data.rows[0].id,rows.firstElementChild,false);
  }catch(error){
    if(run!==requestVersion)return;
    message.textContent=failure(error);
    rows.replaceChildren();
  }
}
async function select(id,ticket,focus){
  const run=++selection;
  for(const item of rows.children)item.setAttribute("aria-pressed",String(item===ticket));
  panel.hidden=false;
  panel.replaceChildren(node("p","Opening request…"));
  if(focus){panel.focus({preventScroll:true});panel.scrollIntoView({block:"start"});}
  try{
    const {row,owned}=await api({id});
    if(run!==selection)return;
    const base=await registry(row.city,row.trade);
    if(run!==selection)return;
    show(row,owned,base.find(x=>x.id===row.listing_id),ticket);
    if(focus && document.activeElement===panel)panel.scrollIntoView({block:"start"});
  }catch(error){
    if(run===selection)panel.replaceChildren(node("p",failure(error)));
  }
}
function show(row,owned,record,ticket){
  const draft=row.draft;
  panel.replaceChildren(button("Back to requests",()=>{ticket.focus();ticket.scrollIntoView({block:"center"});},"text-button back-queue"),
    node("div",types[row.kind]+" · "+date(row.created_at),"ticket-label"),node("h2",row.business),
    node("p",labels[row.trade]+" in "+city(row)+", FL"));
  if(row.reviewed_at)panel.append(node("p",row.status+" · "+date(row.reviewed_at)+" · "+row.reviewed_by));
  if(owned && row.status==="pending")panel.append(node("p","An approved profile already exists. Review it before making a change.","boundary"));
  panel.append(node("h3","Current directory record"));
  if(record){
    panel.append(fields([["Business",record.name],["License",record.licenses?.join(", ")],["Phone",record.phone],["Website",record.website]]));
    if(record.phoneSource)panel.append(link(record.phoneSource,"Check the phone source"));
    if(record.licenses?.length)panel.append(link("https://www.myfloridalicense.com/portalsearches/VerifyLicensee","Check state license"));
  }else panel.append(node("p","No matching record in the source directory."));
  panel.append(node("h3","Private review details"),fields([
    ["Contact",row.contact],["Work email",row.email],["Role",row.role],
    [row.kind==="correction"?"Correction":"Evidence",row.evidence]
  ]));
  if(row.kind!=="correction"){
    panel.append(node("h3","Submitted contact details"),fields([["Phone",draft.phone],["Website",draft.website]]));
    if(draft.about)panel.append(node("h3","Premium draft"),fields([
      ["About",draft.about],["Specialties",draft.specialties],["Service area",draft.areas],["Hours",draft.hours],
      ["Booking",draft.booking],["Recent work",draft.projects]
    ]));
  }
  if(row.status==="approved"){
    panel.append(node("p",row.public_profile?.premium?"Published as premium":"Published as free","boundary"),
      button("Unpublish profile",()=>confirm(row,"revoke"),"text-button"));
    return;
  }
  if(row.status!=="pending")return;
  const buttons=node("div","","decisions");
  panel.append(node("h3","Review decision"));
  if(row.kind==="correction"){
    panel.append(node("p","Check the source and make any correction separately. Closing this report never changes the listing or its owner."));
    buttons.append(button("Close correction",()=>confirm(row,"resolve")));
  }else if(!owned&&(row.kind==="add"||record)){
    panel.append(node("p","Confirm ownership independently. Never rely on a submitted phone, email or license number alone."));
    const label=node("label","Verification method"),method=node("select","");
    method.add(new Option("Select a method",""));
    method.add(new Option("Independent callback","callback"));
    method.add(new Option("Confirmed business domain","domain"));
    if(!live&&row.kind==="add"&&row.email.endsWith(".test"))method.add(new Option("Fictional test business","preview-test"));
    label.append(method);
    panel.append(label);
    const premium=node("input","");
    premium.type="checkbox";
    if(draft.about){
      const toggle=node("label","","choice");
      toggle.append(premium,node("span","Also approve premium content"));
      panel.append(toggle);
    }
    const approve=button("Publish free profile",()=>confirm(row,"approve",method.value,premium.checked),"hot raised");
    approve.disabled=true;
    method.addEventListener("change",()=>approve.disabled=!method.value);
    premium.addEventListener("change",()=>approve.textContent=premium.checked?"Publish premium profile":"Publish free profile");
    buttons.append(approve);
  }
  buttons.append(button("Decline",()=>confirm(row,"decline"),"text-button"));
  panel.append(buttons);
}
function confirm(row,action,verification="",premium=false){
  choice={id:row.id,action,verification,premium,confirm:true};
  $("#question").textContent=actions[action]+"?";
  const detail={
    approve:"The "+(premium?"premium":"free")+" profile will appear "+(live?"on FixAlways.com":"in the public preview")+". Private review details stay private.",
    decline:"This closes the request without publishing changes.",
    resolve:"The report will close. The listing stays as it is.",
    revoke:"The approved profile will disappear from "+(live?"FixAlways.com":"preview results")+". Any original source record will remain."
  };
  $("#consequence").textContent=row.business+". "+detail[action];
  $("#commit").textContent=actions[action];
  dialog.showModal();
}
$("#cancel").onclick=()=>dialog.close();
dialog.addEventListener("cancel",e=>{if(busy)e.preventDefault();});
$("#confirm-form").addEventListener("submit",async e=>{
  e.preventDefault();
  if(busy||!choice)return;
  $("#cancel").disabled=$("#commit").disabled=busy=true;
  let note;
  try{
    await api({},choice);
    note={approve:"Profile published.",resolve:"Correction closed.",decline:"Request declined.",revoke:"Profile unpublished."}[choice.action];
    page=0;
  }catch(error){note=failure(error);}
  finally{
    $("#cancel").disabled=$("#commit").disabled=busy=false;
    choice=null;
    dialog.close();
  }
  await refresh(note);
  message.focus();
});
for(const b of statusButtons)b.onclick=()=>{status=b.dataset.status;page=0;refresh();};
$("#refresh").onclick=()=>refresh();
$("#kind").onchange=()=>{page=0;refresh();};
$("#term").oninput=()=>{clearTimeout(timer);timer=setTimeout(()=>{page=0;refresh();},240);};
for(const [id,step] of [["#prev",-1],["#next",1]])$(id).onclick=()=>{page+=step;refresh();$("#queue").focus();};
refresh();
