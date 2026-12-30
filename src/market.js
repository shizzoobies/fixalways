import {node as element, link, profiles, profileURL, manageURL, publicFields} from "./profile.js";
import {cities} from "./data/market.js";
const one = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const finder = one(".finder");
const citySearch = one("#cities input");
const cityOptions=[];
function loadCities(){
  if(cityOptions.length)return;
  for(const {name,slug} of [...cities].sort((a,b)=>a.name.localeCompare(b.name))){
    const button=element("button",name,"option");
    button.dataset.place=slug;
    cityOptions.push(button);
  }
  one("#city-options").append(...cityOptions);
}
const placeKey=text=>clean(text.toLowerCase().trim().replace(/\bsaint\b/g,"st").replace(/\bft\b/g,"fort"));
const clean = text => text.toLowerCase().replace(/[^a-z0-9]/g, "");
let service = finder?.dataset.service;
let city = finder?.dataset.city;
let origin;
let selected;

function show(id) {
  const current = one("dialog[open]");
  if (!current) origin = document.activeElement;
  current?.close();
  if (id === "cities") {
    loadCities();
    citySearch.value = "";
    filterCities();
  }
  if (id === "saved") renderSaved();
  const dialog = document.getElementById(id);
  dialog.showModal();
  dialog.scrollTop = 0;
}
all("dialog").forEach(dialog => {
  dialog.addEventListener("close", () => {
    if (dialog.id!=="draft" && !one("dialog[open]")) origin?.focus({preventScroll:true});
  });
  dialog.addEventListener("click", event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  });
});
function filterCities(){
  const query = placeKey(citySearch.value);
  let count = 0;
  for (const button of cityOptions) {
    button.hidden = !placeKey(button.textContent).includes(query);
    if (!button.hidden) count++;
  }
  one("#no-city").hidden = count > 0;
}
citySearch.addEventListener("input", filterCities);
citySearch.addEventListener("keydown", event => {
  const options = cityOptions.filter(b => !b.hidden);
  if(event.key === "Escape"){event.preventDefault(); one("#cities").close(); return;}
  if(event.key === "ArrowDown"){event.preventDefault(); options[0]?.focus();}
  if(event.key === "Enter"){
    event.preventDefault();
    const exact = options.find(b => placeKey(b.textContent) === placeKey(citySearch.value));
    (exact || (options.length === 1 ? options[0] : null))?.click();
  }
});
function search(){
  if (!service) return show("services");
  if (!city) return show("cities");
  location.assign("/fl/" + city + "/" + service + "/");
}
finder?.addEventListener("submit", event => { event.preventDefault(); search(); });

const list=one("#businesses");
const rows=all("[data-item]").map(el=>({el,item:{...JSON.parse(el.dataset.item),city,trade:service}}));
let limit=25;
function applyFilters(){
  const term=clean(one("#match").value);
  const contact=one("[data-filter]").getAttribute("aria-pressed")==="true";
  let total=0;
  for(const {el,item} of rows){
    const match=clean([item.name,...(item.licenses||[])].join(" ")).includes(term) &&
      (!contact||item.phone||item.website);
    el.hidden=!match || total>=limit;
    if(match)total++;
  }
  one("#found").textContent=total+(total===1?" result":" results");
  one(".empty").hidden=total>0;
  one("#more").hidden=total<=limit;
  one("#reset").hidden=!term&&!contact;
}
function addApproved(items){
  if(items.length)one(".directory-tools").hidden=false;
  for(const published of items){
    let row=rows.find(r=>r.item.id===published.id);
    if(!row){
      const el=document.createElement("article");
      el.innerHTML='<div class="company"><h2><button data-detail></button></h2><p class="address"></p></div><div class="contacts"></div><button class="save">Save</button>';
      list.append(el);
      row={el,item:{}};
      rows.push(row);
    }
    const {el}=row;
    const item=row.item={...row.item,...published,claimed:true};
    const title=el.querySelector("h2 button");
    title.textContent=item.name;
    el.querySelector(".address").textContent=["Managed by business",...(item.licenses||[])].join(" · ");
    const controls=el.querySelector(".contacts");
    controls.replaceChildren();
    if(item.phone)controls.append(link("tel:"+item.phone,"Call","raised"));
    controls.append(link(profileURL(item),"View profile","source-link"));
    const save=el.querySelector(".save");
    save.dataset.save=item.id;
    save.setAttribute("aria-label","Save "+item.name);
  }
  applyFilters();
  sync();
}
if(list){
  const contact=one("[data-filter]");
  const input=one("#match");
  input.addEventListener("input",()=>{limit=25;applyFilters();});
  contact.addEventListener("click",()=>{
    contact.setAttribute("aria-pressed",String(contact.getAttribute("aria-pressed")!=="true"));
    limit=25;
    applyFilters();
  });
  one("#reset").addEventListener("click",()=>{
    input.value="";
    contact.setAttribute("aria-pressed","false");
    input.focus();
    applyFilters();
  });
  one("#more").addEventListener("click",()=>{
    const visible=rows.filter(r=>!r.el.hidden).length;
    limit+=25;
    applyFilters();
    rows.filter(r=>!r.el.hidden)[visible]?.el.querySelector("button")?.focus();
  });
  applyFilters();
  profiles(city,service).then(addApproved).catch(()=>{
    const warning=one("#directory-warning");
    warning.textContent="Business updates are temporarily unavailable. Showing the directory snapshot.";
    warning.hidden=false;
  });
}

const storageKey="fixalways.saved.v2";
let saved = [];
try {
  const data = JSON.parse(localStorage.getItem(storageKey) || "[]");
  if (Array.isArray(data)) saved = data.filter(item=>item && typeof item.id==="string" && typeof item.name==="string" && typeof item.city==="string" && typeof item.trade==="string");
} catch {}
function sync(){
  const count=one("#saved-count");
  count.hidden=!saved.length;
  count.textContent=String(saved.length);
  all("[data-save]").forEach(btn=>{
    const on = saved.some(i=>i.id===btn.dataset.save);
    btn.setAttribute("aria-pressed",String(on));
    if(btn.classList.contains("save-action")) btn.textContent = on ? "Remove from saved" : "Save this pro";
  });
}
function renderSaved(){
  const panel = one("#shortlist");
  panel.replaceChildren(element("p",saved.length ? "Saved in this browser." : "Tap the heart next to a business to save it here."));
  for (const item of saved){
    const row=element("div","","saved-row");
    const button=element("button",item.name);
    button.addEventListener("click",()=>profile(item));
    const remove=element("button","Remove");
    remove.dataset.save=item.id;
    remove.setAttribute("aria-label","Remove "+item.name);
    row.append(button,remove);
    panel.append(row);
  }
  if (!saved.length) {
    const find = element("button","Find local pros","raised");
    find.dataset.open="services";
    panel.append(find);
  }
}
function toggle(id){
  const item = rows.find(r=>r.item.id===id)?.item || selected;
  if (saved.some(i=>i.id===id)) saved=saved.filter(i=>i.id!==id);
  else if (item?.id===id) saved.push(item);
  try { localStorage.setItem(storageKey,JSON.stringify(saved)); }
  catch { one(".notice").textContent="Your shortlist is only available on this page. Browser storage is off."; }
  sync();
  if(one("#saved[open]")){
    renderSaved();
    one("#saved [data-close]").focus();
  }
}
function checkedDate(date){
  return new Date(date+"T12:00:00Z").toLocaleDateString("en-US",{year:"numeric",month:"short",day:"numeric",timeZone:"UTC"});
}
function profile(item){
  selected=item;
  const details=one("#details");
  publicFields(details,item);
  details.prepend(element("h3",item.name));
  const actions=details.querySelector(".actions");
  if(item.claimed)actions.append(link(profileURL(item),"View business profile","raised"));
  else actions.append(link(manageURL(item,"claim"),"Claim this business free","raised"));
  actions.append(link(manageURL(item,"correction"),"Request a correction","source-link"));
  if(item.phoneLabel && !item.claimed){
    const note=element("p","Phone from ");
    note.append(link(item.phoneSource,item.phoneLabel,"source-link")," · "+checkedDate(item.phoneChecked));
    details.append(note);
    if(item.phoneChecked.slice(0,4)!==String(new Date().getFullYear()))details.append(element("p","This number comes from an older register. Confirm the business name when calling."));
  }
  if(item.serviceArea && !item.claimed)details.append(element("p","The company lists this community in its service area."));
  if(item.source && !item.claimed)details.append(element("p","Company website checked "+checkedDate(item.checked)));
  const button=element("button","","save-action");
  button.dataset.save=item.id;
  actions.append(button);

  sync();
  show("profile");
}
document.addEventListener("click", event => {
  const button=event.target.closest("button");
  if(!button) return;
  const data=button.dataset;
  if(data.open) show(data.open);
  if("close" in data) button.closest("dialog").close();
  if(data.save) toggle(data.save);
  if("detail" in data) profile(rows.find(r=>r.el===button.closest("article")).item);
  if(data.trade || data.place){
    const type=data.trade ? "services" : "cities";
    if(finder){
    const field=one('.finder [data-open="'+type+'"] span');
    field.textContent=button.textContent.trim();
    finder.classList.add("choosing");
    }
    if(data.trade) service=data.trade;
    if(data.place) city=data.place;
    if(finder && origin?.closest(".finder") && button.closest("dialog") && origin.type!=="submit"){
      button.closest("dialog").close();
    } else search();
  }
});
sync();
if (location.hash==="#cities") show("cities");
