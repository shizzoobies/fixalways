import {cities,labels} from "../src/data/market.js";

export class Invalid extends Error {}
export function area(city,trade){
  if(typeof trade!=="string" || !Object.hasOwn(labels,trade) || !cities.some(c=>c.slug===city))
    throw new Invalid("Choose a listed Florida city and trade.");
  return {city,trade};
}
function field(input,max,label,min=0){
  if(typeof input!=="string" || /[\x00-\x09\x0b-\x1f<>]/.test(input))throw new Invalid("Check "+label+".");
  const value=input.replace(/\s+/g," ").trim();
  if(value.length<min || value.length>max)throw new Invalid("Check "+label+".");
  return value;
}
function web(value) {
  if(!value)return "";
  try {
    const url=new URL(value);
    if(url.protocol==="https:" && !url.username && !url.password && !url.port &&
        /^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}$/i.test(url.hostname) && !url.hostname.endsWith(".local"))return url.href;
  }catch{}
  throw new Invalid("Use a public website starting with https://.");
}
export function validate(data, records, preview){
  const {city,trade}=area(data.city,data.trade);
  const kind=data.kind;
  if(!["claim","add","correction"].includes(kind)||data.accepted!==true || data.fax)throw new Invalid("Check the request and confirmation.");
  const email=field(data.email,180,"your work email",6).toLowerCase();
  if(!/^[^\s@]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email))throw new Invalid("Enter a valid work email.");
  if(preview && !email.endsWith(".test"))throw new Invalid("Preview only. Use a fictional email ending in .test.");
  if(!preview && email.endsWith(".test"))throw new Invalid("Enter your real work email.");
  const contact=field(data.contact,90,"your name",2);
  const role=field(data.role,70,"your relationship to the business",2);
  const evidence=field(data.evidence,600,"the review notes",10);
  const name=field(data.business,120,"the business name",2);
  const match=records.find(item=>item.id===data.id);
  if(kind!=="add" && (!match || match.name!==name))throw new Invalid("Select the business again. Its record may have changed.");
  if(kind==="add" && (data.id || records.some(r=>r.name.toLowerCase()===name.toLowerCase())))
    throw new Invalid("That name is already listed. Select it and request a claim.");
  const draft={};
  if(kind!=="correction"){
    const phone=field(data.phone||"",26,"the business phone").replace(/[ ().-]/g,"");
    if(phone && !/^(?:\+?1)?[2-9]\d{9}$/.test(phone))throw new Invalid("Enter a ten-digit US business phone.");
    draft.phone=phone.replace(/^\+?1/,"");
    draft.website=web(field(data.website||"",350,"the website"));
    if(!phone&&!draft.website)throw new Invalid("Add a business phone or website.");
    if(data.premium===true){
      draft.about=field(data.about,580,"the business description",25);
      draft.specialties=field(data.specialties,200,"the specialties",3);
      draft.hours=field(data.hours,140,"the hours",3);
      draft.areas=field(data.areas,180,"the service area",2);
      draft.booking=web(field(data.booking||"",350,"the booking link"));
      draft.projects=field(data.projects||"",400,"the project description");
    }
  }
  return {city,trade,kind,business:name,contact,email,role,evidence,draft,listing_id:match?.id||null};
}
export const insertSQL="INSERT INTO claims(id,listing_id,city,trade,kind,business,contact,email,role,evidence,draft) VALUES(?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING";
export function insertValues(id,claim){
  return [id,claim.listing_id,claim.city,claim.trade,claim.kind,claim.business,claim.contact,claim.email,claim.role,claim.evidence,JSON.stringify(claim.draft)];
}
export const publicSQL="SELECT public_profile FROM claims WHERE status='approved' AND public_profile IS NOT NULL AND city=? AND trade=? ORDER BY business";
