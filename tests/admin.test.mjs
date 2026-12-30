import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {generateKeyPair,SignJWT} from "jose";
import {onRequest as api} from "../functions/admin/api.js";
import {onRequest as protect,reviewer} from "../functions/admin/_middleware.js";
import {insertSQL,insertValues} from "../lib/claims.js";

const env={REVIEW_HOST:"example.pages.dev",REVIEW_AUD:"fixture",REVIEW_EMAIL:"owner@example.test",REVIEW_ISSUER:"https://fixture.cloudflareaccess.com"};
const origin="https://"+env.REVIEW_HOST;
const url=origin+"/admin/api";
test("only the configured Access identity and preview origin can enter",async()=>{
  const {publicKey,privateKey}=await generateKeyPair("RS256");
  const signed=async(email,audience=env.REVIEW_AUD)=>new SignJWT({email}).setProtectedHeader({alg:"RS256"})
    .setIssuer(env.REVIEW_ISSUER).setAudience(audience).setExpirationTime("1m").setSubject("example").sign(privateKey);
  const verify=async(token,endpoint=url)=>reviewer(new Request(endpoint,{headers:{"Cf-Access-Jwt-Assertion":token}}),env,publicKey);
  const token=await signed(env.REVIEW_EMAIL);
  assert.equal(await verify(token),env.REVIEW_EMAIL);
  assert.equal(await verify(await signed("other@example.test")),undefined);
  assert.equal(await verify(token,"https://alternate.pages.dev/admin/api"),undefined);
  await assert.rejects(verify(await signed(env.REVIEW_EMAIL,"wrong")));
  const request=new Request(url);
  const denied=await protect({request,env,data:{},next:()=>{throw Error("unexpected access");}});
  assert.equal(denied.status,403);
  assert.match(denied.headers.get("cache-control"),/no-store/);
  assert.equal((await api({env,data:{},request})).status,403);
});

function setup(){
  const db=new DatabaseSync(":memory:");
  db.exec(readFileSync("migrations/0001_contractors.sql","utf8"));
  const binding={
    prepare(sql){
      const stmt=db.prepare(sql);
      return {bind:(...args)=>({first:()=>stmt.get(...args),all:()=>({results:stmt.all(...args)})}),all:()=>({results:stmt.all()})};
    },
    batch:items=>items.map(x=>x.all())
  };
  const run=(request)=>api({env:{...env,CLAIMS:binding},request,data:{operator:env.REVIEW_EMAIL}});
  const get=query=>run(new Request(url+query));
  const post=(change,source=origin)=>run(new Request(url,{method:"POST",headers:{"content-type":"application/json",origin:source},body:JSON.stringify(change)}));
  const seed=(kind,listing_id,email="initial@example.test")=>{
    const id=crypto.randomUUID();
    db.prepare(insertSQL).run(...insertValues(id,{kind,listing_id,contact:"Test Owner",role:"Owner",email,
      business:"Test Roofing LLC",city:"jacksonville",trade:"roofing",evidence:"Private review note",draft:{phone:"9045550123",about:"Premium details"}}));
    return id;
  };
  return {get,post,seed,db};
}
test("search hides private details until selected and rejects invalid filters",async()=>{
  const {get,seed}=setup();
  const id=seed("add","a");
  const list=await (await get("?q=Roof&kind=add")).json();
  assert.equal(list.rows[0].id,id);
  assert.equal(list.rows[0].email,undefined);
  assert.equal(list.counts.pending,1);
  assert.equal((await (await get("?id="+id)).json()).row.email,"initial@example.test");
  assert.equal((await get("?page=-1")).status,400);
  assert.equal((await get("?status=other")).status,400);
  assert.equal((await (await get("?q=other")).json()).rows.length,0);
});
test("decisions require same origin, explicit review and a fresh eligible request",async()=>{
  const {post,seed,db}=setup();
  const id=seed("add","a");
  const change={id,action:"approve",verification:"domain",confirm:true,premium:true};
  assert.equal((await post(change,"https://other.example")).status,403);
  assert.equal((await post({...change,confirm:false})).status,400);
  assert.equal((await post({...change,verification:""})).status,400);
  assert.equal((await post({...change,operator:"other"})).status,200);
  const row=db.prepare("SELECT * FROM claims WHERE id=?").get(id);
  assert.equal(row.reviewed_by,env.REVIEW_EMAIL+" (domain)");
  assert.equal(JSON.parse(row.public_profile).premium,true);
  assert.equal((await post(change)).status,409);
  const competing=seed("claim","a","second@example.test");
  assert.equal((await post({...change,id:competing})).status,409);
  assert.equal((await post({...change,id:competing,verification:"preview-test"})).status,400);
  assert.equal((await post({id:competing,action:"decline",premium:false,confirm:true})).status,200);
  assert.equal((await post({id,action:"revoke",premium:false,confirm:true})).status,200);
  const correction=seed("correction","b");
  assert.equal((await post({...change,id:correction})).status,400);
  assert.equal((await post({id:correction,action:"resolve",premium:false,confirm:true})).status,200);
  assert.equal(db.prepare("SELECT count(*) AS n FROM claims WHERE public_profile IS NOT NULL").get().n,0);
});
