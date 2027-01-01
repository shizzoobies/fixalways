import {area, validate, Invalid, insertSQL, insertValues, publicSQL} from "../../lib/claims.js";
const reply=(body,status)=>Response.json(body,{status,headers:{"Cache-Control":"no-store"}});
async function digest(input){
  const hash=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(input));
  return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,"0")).join("");
}
async function read(request){
  if(!request.body || Number(request.headers.get("content-length"))>12000)throw new Invalid("Check the request size.");
  const reader=request.body.getReader();
  const buffer=new Uint8Array(12000);
  let offset=0;
  while(true){
    const {done,value}=await reader.read();
    if(done)break;
    if(offset+value.length>buffer.length){await reader.cancel();throw new Invalid("Request too large.");}
    buffer.set(value,offset);
    offset+=value.length;
  }
  try{
    const body=JSON.parse(new TextDecoder().decode(buffer.subarray(0,offset)));
    if(body && typeof body==="object"&&!Array.isArray(body))return body;
  }catch{}
  throw new Invalid("Check the form and try again.");
}
export async function onRequestPost({request,env}){
  const url=new URL(request.url);
  if(request.headers.get("Origin")!==url.origin || request.headers.get("content-type")?.split(";")[0]!=="application/json")
    return reply({error:"Use the FixAlways claim form."},403);
  const preview=!["fixalways.com","www.fixalways.com"].includes(url.hostname);
  if(preview ? !env.REVIEW_HOST?.endsWith(".pages.dev") : env.REVIEW_HOST!=="fixalways.com")
    return reply({error:"Use the claim form on FixAlways.com."},403);
  if(!env.CLAIMS)return reply({error:"Claim review is not available here yet."},503);
  try{
    const data=await read(request);
    const {city,trade}=area(data.city,data.trade);
    const now=Math.floor(Date.now()/1000);
    const bucket=await digest((request.headers.get("CF-Connecting-IP")||"local")+":"+Math.floor(now/3600));
    const db=env.CLAIMS;
    const [,rate]=await db.batch([
      db.prepare("DELETE FROM claim_limits WHERE expires<?").bind(now),
      db.prepare("INSERT INTO claim_limits(bucket,hits,expires) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET hits=hits+1 RETURNING hits").bind(bucket,now+3600)
    ]);
    if(rate.results[0].hits>15)return reply({error:"Too many requests. Please try again in an hour."},429);
    const source=await env.ASSETS.fetch(new URL("/registry/"+city+"_"+trade+".json",url).href);
    if(!source.ok)throw Error("Registry unavailable");
    const base=await source.json();
    const {results}=await db.prepare(publicSQL).bind(city,trade).all();
    const known=[...base,...results.map(row=>JSON.parse(row.public_profile))];
    const claim=validate(data,known,preview);
    if(!claim.listing_id)claim.listing_id="new-"+(await digest(city+"|"+trade+"|"+claim.business.toLowerCase())).slice(0,24);
    await db.prepare(insertSQL).bind(...insertValues(crypto.randomUUID(),claim)).run();
    return reply({received:true},202);
  }catch(error){
    if(error instanceof Invalid)return reply({error:error.message},400);
    return reply({error:"We couldn’t save your request. Your entries are still here. Try again."},503);
  }
}
