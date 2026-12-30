import {area,publicSQL,Invalid} from "../../lib/claims.js";
export async function onRequestGet({request,env}){
  const params=new URL(request.url).searchParams;
  try {
    const {city,trade}=area(params.get("city"),params.get("trade"));
    if(!env.CLAIMS) return Response.json([]);
    const {results}=await env.CLAIMS.prepare(publicSQL).bind(city,trade).all();
    return Response.json(results.map(row=>JSON.parse(row.public_profile)),{headers:{"Cache-Control":"no-store"}});
  }catch(error){
    return Response.json({error:"Unable to load profiles."},{status:error instanceof Invalid?400:503});
  }
}
