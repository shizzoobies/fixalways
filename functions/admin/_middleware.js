import {createRemoteJWKSet,jwtVerify} from "jose";

let issuer,keys;
export async function reviewer(request,env,lookup){
  const token=request.headers.get("Cf-Access-Jwt-Assertion");
  if(!token || !env.REVIEW_AUD || !env.REVIEW_EMAIL ||
     !/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(env.REVIEW_ISSUER) ||
     new URL(request.url).origin!=="https://"+env.REVIEW_HOST)return;
  if(!lookup && issuer!==env.REVIEW_ISSUER){
    issuer=env.REVIEW_ISSUER;
    keys=createRemoteJWKSet(new URL(issuer+"/cdn-cgi/access/certs"),{timeoutDuration:4500});
  }
  const {payload}=await jwtVerify(token,lookup||keys,{
    audience:env.REVIEW_AUD,issuer:env.REVIEW_ISSUER,algorithms:["RS256"],
    requiredClaims:["exp","sub","email"]
  });
  if(payload.email.toLowerCase()===env.REVIEW_EMAIL.toLowerCase())return env.REVIEW_EMAIL;
}

export async function onRequest({request,env,data,next}){
  const headers={"Cache-Control":"private, no-store","Referrer-Policy":"no-referrer",
    "X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex, nofollow",
    "Content-Security-Policy":"default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'; style-src 'self' 'unsafe-inline'"};
  try{data.operator=await reviewer(request,env);}catch{data.operator=null;}
  if(!data.operator)return new Response("Sign in through the authorized FixAlways review site.",{status:403,headers});
  const result=await next();
  const response=new Response(result.body,result);
  for(const [key,value] of Object.entries(headers))response.headers.set(key,value);
  return response;
}
