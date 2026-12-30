import {decision} from "../../lib/review.js";

const reply=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
const invalid=()=>reply({error:"Check the selected request and review details."},400);
const statuses=["pending","approved","declined","superseded"];
const kinds=["claim","add","correction"];
const validId=id=>typeof id==="string" && /^[a-f0-9-]{36}$/.test(id);
const conflict=()=>reply({error:"The request or current owner changed. Refresh the queue and review again."},409);

async function list(db,url,operator){
  const params=url.searchParams;
  const status=params.get("status")||"pending",kind=params.get("kind")||"";
  const term=(params.get("q")||"").trim(),page=Number(params.get("page")||0);
  if(!statuses.includes(status)||(kind&&!kinds.includes(kind))||term.length>100||
      !Number.isSafeInteger(page)||page<0||page>10000)return invalid();
  const filter=" FROM claims WHERE status=? AND (?='' OR kind=?) AND instr(lower(business||' '||city||' '||trade),lower(?))>0";
  const [counts,items]=await db.batch([
    db.prepare("SELECT status,count(*) AS total FROM claims GROUP BY status"),
    db.prepare("SELECT id,kind,business,city,trade,created_at,reviewed_at,json_extract(draft,'$.about') IS NOT NULL AS extended"+filter+
      " ORDER BY coalesce(reviewed_at,created_at) DESC,id LIMIT 21 OFFSET ?").bind(status,kind,kind,term,page*20)
  ]);
  return reply({operator,counts:Object.fromEntries(counts.results.map(x=>[x.status,x.total])),more:items.results.length>20,rows:items.results.slice(0,20)});
}

async function detail(db,id){
  if(!validId(id))return invalid();
  const row=await db.prepare("SELECT * FROM claims WHERE id=?").bind(id).first();
  if(!row)return reply({error:"Request unavailable."},404);
  const owner=await db.prepare("SELECT business FROM claims WHERE listing_id=? AND id<>? AND status='approved'").bind(row.listing_id,id).first();
  return reply({row:{...row,draft:JSON.parse(row.draft),public_profile:JSON.parse(row.public_profile)},owned:!!owner});
}

async function change(db,request,operator){
  if(request.headers.get("origin")!==new URL(request.url).origin ||
     request.headers.get("content-type")!=="application/json")return reply({error:"Use the review dashboard."},403);
  if(Number(request.headers.get("content-length"))>2048)return invalid();
  let input;
  try{
    const body=await request.text();
    if(body.length>2048)return invalid();
    input=JSON.parse(body);
  }catch{return invalid();}
  if(!validId(input?.id)||input.confirm!==true||typeof input.premium!=="boolean")return invalid();
  const {id,action,verification,premium}=input;
  const row=await db.prepare("SELECT * FROM claims WHERE id=?").bind(id).first();
  if(!row||row.status!==(action==="revoke"?"approved":"pending"))return conflict();
  if(verification==="preview-test" && (row.kind!=="add" || !new URL(request.url).hostname.endsWith(".pages.dev")))return invalid();
  if(premium && action!=="approve")return invalid();
  let command;
  try{command=decision(row,action,{operator,verification,premium});}catch{return invalid();}
  try{
    const updated=await db.prepare(command.sql).bind(...command.params).first();
    return updated?reply(updated):conflict();
  }catch(error){
    if(String(error).includes("UNIQUE constraint"))return conflict();
    throw error;
  }
}

export async function onRequest({env,request,data}){
  if(!data.operator || data.operator!==env.REVIEW_EMAIL)return reply({error:"Sign in required."},403);
  const url=new URL(request.url);
  try{
    if(request.method==="GET")return url.searchParams.has("id")?
      await detail(env.CLAIMS,url.searchParams.get("id")):await list(env.CLAIMS,url,data.operator);
    if(request.method==="POST")return await change(env.CLAIMS,request,data.operator);
    return reply({error:"Method unavailable."},405);
  }catch{return reply({error:"Review data is temporarily unavailable. Refresh before trying again."},503);}
}
