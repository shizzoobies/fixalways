import {decision} from "../lib/review.js";
const {CLOUDFLARE_ACCOUNT_ID:account,CLOUDFLARE_API_TOKEN:token,REVIEWER:operator}=process.env;
const [action,id,verification,extra]=process.argv.slice(2);
if(!token || !/^[a-f0-9]{32}$/i.test(account||""))throw Error("Set Cloudflare account ID and scoped API token.");
const base="https://api.cloudflare.com/client/v4/accounts/"+account+"/d1/database";
async function api(path,body){
  const response=await fetch(base+path,{method:body?"POST":"GET",
    headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},
    body:body?JSON.stringify(body):undefined,redirect:"error"});
  const result=await response.json();
  if(!response.ok || !result.success)throw Error("D1 request failed. Check access, status and competing approvals.");
  return result.result;
}
const name="fixalways-claims-preview";
const databases=await api("?name="+name);
const db=databases.find(d=>d.name===name);
if(!db)throw Error("Preview database not found.");
async function query(sql,params=[]){
  const [result]=await api("/"+db.uuid+"/query",{sql,params});
  if(!result.success)throw Error("Query failed.");
  return result.results;
}
if(action==="list"){
  console.table(await query("SELECT id,kind,city,trade,business,datetime(created_at,'unixepoch') AS received FROM claims WHERE status='pending' ORDER BY created_at"));
}else{
  if(!id)throw Error("Specify a request ID.");
  const [row]=await query("SELECT * FROM claims WHERE id=?",[id]);
  if(!row)throw Error("Request not found.");
  if(action==="show")console.log(JSON.stringify(row,null,2));
  else{
    if(extra && extra!=="--premium")throw Error("Unexpected argument.");
    const change=decision(row,action,{operator,verification,premium:extra==="--premium"});
    const [updated]=await query(change.sql,change.params);
    if(!updated)throw Error("Request changed. Review it again.");
    console.log(updated);
  }
}
