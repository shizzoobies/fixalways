import {execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
import {writeFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {cities} from "../src/data/market.js";

const feeds=[["06","CONSTRUCTIONLICENSE_1.csv"],["08","lic08el.csv"]];
const trades=new Map([["CAC","hvac"],["CCC","roofing"],["CFC","plumbing"],["EC","electrical"]]);
const known=new Set(cities.map(c=>c.slug));
const aliases=new Map([
  ["st-pete","st-petersburg"],["stpetersburg","st-petersburg"],["lakeworth","lake-worth"],
  ["lacrosse","la-crosse"],["west-palm-bch","west-palm-beach"],["pompano-bch","pompano-beach"],
  ["n-ft-myers","north-fort-myers"],["n-fort-myers","north-fort-myers"],["ft-walton-bch","fort-walton-beach"],
  ["mt-dora","mount-dora"],["sw-ranches","southwest-ranches"],["pt-charlotte","port-charlotte"],
  ["s-daytona","south-daytona"],["new-berry","newberry"],["mc-alpin","mcalpin"],["stark","starke"]
]);
export function cityKey(name){
  const slug=name.toLowerCase().trim().replace(/\s+/g,"-").replace(/[^a-z0-9-]/g,"");
  return aliases.get(slug)||slug.replace(/\bsaint-/g,"st-").replace(/\bft-/g,"fort-");
}
const business=/\b(?:INCORPORATED|INC|CORP(?:ORATION)?|L\.?L\.?C|LTD|COMPANY|PLUMBING|ROOFING|ELECTRIC(?:AL)?|AIR CONDITIONING|HVAC|ENTERPRISES)\b/i;

// Read the 22-column DBPR files in memory. Only trade, city, DBA and license number leave this function.
export function extract(line,board,date) {
  if(!line.startsWith('"') || !line.endsWith('"')) throw Error("Unexpected DBPR row");
  const a=line.slice(1,-1).split('","').map(v=>v.replace(/""/g,'"').trim());
  if(a.length!==22 || a[0]!==board) throw Error("DBPR format changed");
  const trade=trades.get(a[1]);
  if(!trade || (board==="08")!==(trade==="electrical") || a[9]!=="FL" || a[13]!=="C" || a[14]!=="A")return;
  const city=cityKey(a[8]);
  if(!/^\d{3,12}$/.test(a[12]))return;
  const expires=a[17].replace(/^(\d\d)\/(\d\d)\/(\d{4})$/,"$3-$1-$2");
  if(!/^\d{4}-\d{2}-\d{2}$/.test(expires) || expires<date)return;
  const name=a[3].replace(/\s+/g," ");
  if(name===a[2] || name.length>120 || !business.test(name) || /[<>@]|https?:|\d{7}|^OWNER\b|^INDIVIDUAL\b/i.test(name))return;
  if(!known.has(city))return;
  return {city,trade,name,license:a[1]+a[12]};
}

function refresh(){
  const date=new Date().toISOString().slice(0,10);
  const sources=[],groups=new Map();
  for(const [board,file] of feeds){
    const url="https://www2.myfloridalicense.com/sto/file_download/extracts/"+file;
    const raw=execFileSync(process.platform==="win32"?"curl.exe":"curl",
      ["-fsSL","--retry","2","--proto","=https","--proto-redir","=https","--max-time","90","--include",url],
      {maxBuffer:110_000_000}).toString("latin1");
    const start=raw.indexOf('"'+board+'","');
    const modified=raw.slice(0,start).match(/last-modified:\s*([^\r\n]+)/i)?.[1];
    if(start<1 || start>16000 || !modified)throw Error("Unrecognized state feed");
    sources.push({board,url,published:new Date(modified).toISOString().slice(0,10)});
    for(const line of raw.slice(start).split(/\r?\n/)){
      if(!line)continue;
      const row=extract(line,board,date);
      if(!row)continue;
      const {city,trade,name,license}=row;
      const key=[city,trade,name.toUpperCase()].join("|");
      if(!groups.has(key))groups.set(key,{city,trade,name,licenses:[]});
      groups.get(key).licenses.push(license);
    }
  }
  const areas={};
  for(const [key,{city,trade,name,licenses}] of groups){
    const id="fl-"+createHash("sha256").update(key).digest("hex").slice(0,20);
    (areas[city+"/"+trade]??=[]).push({id,name,licenses:[...new Set(licenses)].sort()});
  }
  const keys=Object.keys(areas).sort();
  if(keys.length<650 || groups.size<14000)throw Error("Unexpected coverage drop, previous snapshot retained");
  const lines=keys.map(k=>JSON.stringify(k)+":"+JSON.stringify(areas[k].sort((a,b)=>a.name.localeCompare(b.name,"en"))));
  writeFileSync("src/data/state-records.json",'{"retrieved":"'+date+'","sources":'+JSON.stringify(sources)+',"areas":{\n'+lines.join(",\n")+'\n}}\n');
  console.log(date,sources.map(s=>s.published),groups.size,"business records in",keys.length,"city/trade pairs");
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)refresh();
