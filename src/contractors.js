import {registry,profiles,merge,node} from "./profile.js";
import {present} from "./present.js";
const $=selector=>document.querySelector(selector);
const form=$("#claim");
const field=name=>form.elements.namedItem(name);
const city=$("#area"),trade=$("#trade"),search=$("#business-query");
const preview=!["fixalways.com","www.fixalways.com"].includes(location.hostname);
if(preview)field("email").placeholder="owner@example.test";
const query=new URLSearchParams(location.search);
let records=[],chosen,sequence=0;
function render(){
  const text=search.value.trim().toLowerCase();
  const matches=records.filter(r=>[r.name,...(r.licenses||[])].join(" ").toLowerCase().includes(text));
  $("#match-count").textContent=matches.length>8 ? "Showing 8 of "+matches.length+". Type more to narrow the list." : matches.length ? "Select your business." : "No matching businesses. You can submit a new one.";
  $("#choices").replaceChildren();
  for(const row of matches.slice(0,8)){
    const btn=node("button",row.name,"option");
    if(row.licenses?.length)btn.append(node("small",row.licenses.join(", ")));
    btn.addEventListener("click",()=>select(row,"claim"));
    $("#choices").append(btn);
  }
}
function mode(){
  const correction=field("kind").value==="correction";
  $("#public-fields").disabled=$("#public-fields").hidden=correction;
  $("#notes-label").textContent=correction?"What needs correcting? Include a public source.":"How can we confirm your role?";
  field("evidence").placeholder=correction?"Share the correct information and a link where we can check it.":"Include a public staff page or another way to confirm. No ID documents or passwords.";
  $("#consent-text").textContent=correction?"I believe this correction is accurate and agree to be contacted for review.":"I can represent this business and authorize publication of the public details after review.";
  $("#extended").disabled=$("#extended").hidden=!field("premium").checked;
}
function select(row,kind){
  form.reset();
  chosen=row;
  $("#lookup").hidden=true;
  form.hidden=false;
  $("#save-error").textContent="";
  $("#claim-title").textContent=row?"Your listing":"Add your business";
  field("business").readOnly=!!row;
  field("business").value=row?.name||search.value.trim();
  field("kind").value=row?kind:"add";
  $("#request-kind").hidden=!row;
  if(!preview){
    field("phone").value=row?.phone||"";
    field("website").value=row?.website||"";
  }
  mode();
  $("#claim-title").focus({preventScroll:true});
  const top=$("#claim-title").getBoundingClientRect().top;
  if(top<0 || top>window.innerHeight*.8){
    (preview?$("#preview-only"):$("#claim-title")).scrollIntoView();
  }
}
async function load(initial=false){
  const run=++sequence;
  const c=city.value,t=trade.value;
  form.hidden=$("#lookup").hidden=true;
  $("#lookup-error").textContent="";
  search.value="";
  if(!c||!t)return;
  try{
    const [base,pro]=await Promise.all([registry(c,t),profiles(c,t)]);
    if(run!==sequence)return;
    records=merge(base,pro);
    $("#lookup").hidden=false;
    render();
    if(initial){
      const match=records.find(r=>r.id===query.get("id"));
      if(match)select(match,query.get("kind")==="correction"?"correction":"claim");
      else if(query.get("kind")==="add")select(null,"add");
    }
  }catch{
    if(run===sequence)$("#lookup-error").textContent="We couldn’t load the directory. Reselect the city or reload to try again.";
  }
}
for(const control of [city,trade])control.addEventListener("change",()=>load());
search.addEventListener("input",render);
$("#add-new").addEventListener("click",()=>select(null,"add"));
$("#change").addEventListener("click",()=>{form.hidden=true;$("#lookup").hidden=false;search.focus();});
field("kind").addEventListener("change",mode);
field("premium").addEventListener("change",mode);
function values(){
  return {...Object.fromEntries(new FormData(form)),kind:field("kind").value,id:chosen?.id||"",city:city.value,trade:trade.value,accepted:field("accepted").checked,premium:field("premium").checked};
}
$("#see-draft").addEventListener("click",()=>{
  const data=values();
  present($("#draft-body"),{...data,name:data.business},true,"h3");
  $("#draft").showModal();
});
form.addEventListener("submit",async event=>{
  event.preventDefault();
  const btn=$("#send-claim");
  if(btn.disabled)return;
  const data=values();
  const error=$("#save-error");
  error.textContent="";
  if(preview && !data.email.toLowerCase().endsWith(".test")){
    error.textContent="Use a fictional email ending in .test for this preview.";
    field("email").focus();
    return;
  }
  city.disabled=trade.disabled=btn.disabled=$("#change").disabled=true;
  btn.textContent="Sending…";
  try{
    const response=await fetch("/api/claims",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data),signal:AbortSignal.timeout(15000)});
    const result=await response.json();
    if(!response.ok||!result.received){error.textContent=result.error||"Request not saved. Please try again.";return;}
    form.reset();
    form.hidden=city.closest(".pair").hidden=true;
    $("#submitted").hidden=false;
    $("#submitted").focus();
  }catch{
    error.textContent="We couldn’t confirm receipt. Check your connection and try again.";
  }finally{
    city.disabled=trade.disabled=btn.disabled=$("#change").disabled=false;
    btn.textContent="Submit for review";
  }
});
// A visitor may have selected an area while the module was loading.
const untouched=!city.value&&!trade.value;
if(untouched){
  city.value=query.get("city")||"";
  trade.value=query.get("trade")||"";
}
load(untouched);
