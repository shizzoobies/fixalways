import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import {readFileSync} from "node:fs";
import {direct} from "./src/data/direct.js";

const state=JSON.parse(readFileSync(new URL("./src/data/state-records.json",import.meta.url),"utf8"));
const populated=new Set(Object.keys(state.areas));
for(const item of direct)for(const city of item.cities)populated.add(city+"/"+item.trade);
function indexable(url){
  const path=new URL(url).pathname;
  if(path.startsWith("/fl/"))return populated.has(path.slice(4,-1));
  return path==="/" || path==="/contractors/";
}

export default defineConfig({
  site: "https://fixalways.com",
  integrations: [sitemap({filter:indexable})],
});
