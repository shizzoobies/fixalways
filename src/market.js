const one = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const finder = one(".finder");
const citySearch = one("#cities input");
const cityOptions = all("#cities [data-place]");
const clean = text => text.toLowerCase().replace(/[^a-z0-9]/g, "");
const filters = all("[data-filter]");
const sort = one("#sort");
let service = finder.dataset.service;
let city = finder.dataset.city;
let origin;
let selected;

function show(id) {
  const current = one("dialog[open]");
  if (!current) origin = document.activeElement;
  current?.close();
  if (id === "cities") {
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
    if (!one("dialog[open]")) origin?.focus({preventScroll:true});
  });
  dialog.addEventListener("click", event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  });
});
function filterCities(){
  const query = clean(citySearch.value);
  let count = 0;
  for (const button of cityOptions) {
    button.hidden = !clean(button.textContent).includes(query);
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
    const exact = options.find(b => clean(b.textContent) === clean(citySearch.value));
    (exact || (options.length === 1 ? options[0] : null))?.click();
  }
});
function search(){
  if (!service) return show("services");
  if (!city) return show("cities");
  location.assign("/fl/" + city + "/" + service + "/" + location.search);
}
finder.addEventListener("submit", event => { event.preventDefault(); search(); });

const list = one("#businesses");
const rows = all("[data-item]").map(node => ({node, item: JSON.parse(node.dataset.item)}));
function applyFilters(){
  const params = new URLSearchParams(location.search);
  const active = filters.filter(filter => {
    const on = params.get(filter.dataset.filter) === filter.value;
    filter.setAttribute("aria-pressed", String(on));
    return on;
  });
  const tests = {
    minRating: item => item.rating >= 4.5,
    minReviews: item => item.reviews >= 100,
    hasWebsite: item => Boolean(item.website)
  };
  const order = params.get("sort");
  sort.value = ["reviews","name"].includes(order) ? order : "rating";
  rows.sort(({item:a}, {item:b}) => {
    if(sort.value === "name") return a.name.localeCompare(b.name);
    if(sort.value === "reviews") return b.reviews-a.reviews;
    return b.rating-a.rating || b.reviews-a.reviews;
  });
  let total = 0;
  for (const {node, item} of rows){
    node.hidden = !active.every(filter => tests[filter.dataset.filter](item));
    if (!node.hidden) total++;
    list.append(node);
  }
  one("#found").textContent = total + (total === 1 ? " result" : " results");
  one(".empty").hidden = total !== 0;
  all(".other").forEach(link => {link.search = location.search;});
}
function updateParams(change){
  const url = new URL(location.href);
  change(url.searchParams);
  history.replaceState(null,"",url);
  applyFilters();
}
if(list){
  applyFilters();
  sort.addEventListener("change",()=>updateParams(p=>p.set("sort",sort.value)));
  filters.forEach(btn=>btn.addEventListener("click",()=>updateParams(p=>{
    const key = btn.dataset.filter;
    if (p.get(key) === btn.value) p.delete(key);
    else p.set(key, btn.value);
  })));
  one("#reset")?.addEventListener("click",()=>{
    updateParams(p=>filters.forEach(b=>p.delete(b.dataset.filter)));
    filters[0]?.focus();
  });
}

const storageKey = "fixalways.saved.v1";
let saved = [];
try {
  const data = JSON.parse(localStorage.getItem(storageKey) || "[]");
  if (Array.isArray(data)) saved = data.filter(item=>item && typeof item.id==="string" && typeof item.name==="string");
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
function element(tag, text, className=""){
  const el = document.createElement(tag);
  el.textContent = text;
  el.className = className;
  return el;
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
function profile(item){
  selected=item;
  const details=one("#details");
  details.replaceChildren(element("h3",item.name));
  if(item.rating) details.append(element("p",item.rating+" out of 5 · "+item.reviews+" Google reviews"));
  if(item.address) details.append(element("p",String(item.address).replace(/, USA$/, "")));
  const actions=element("div","","actions");
  if(item.phone){
    const phone = element("a","Call "+item.phone,"hot raised");
    phone.href="tel:"+String(item.phone).replace(/\D/g,"");
    actions.append(phone);
  }
  for (const [url,label] of [[item.website,"Visit website"],[item.maps,"View on Google Maps"]]) {
    if(!/^https?:\/\//i.test(url)) continue;
    const link=element("a",label,"raised");
    link.href=url;
    link.target="_blank";
    link.rel="noopener noreferrer";
    actions.append(link);
  }
  const button=element("button","","save-action");
  button.dataset.save=item.id;
  actions.append(button);
  details.append(actions);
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
  if("detail" in data) profile(JSON.parse(button.closest("article").dataset.item));
  if(data.trade || data.place){
    const type=data.trade ? "services" : "cities";
    const field=one('.finder [data-open="'+type+'"] span');
    field.textContent=button.textContent.trim();
    finder.classList.add("choosing");
    if(data.trade) service=data.trade;
    if(data.place) city=data.place;
    if(origin?.closest(".finder") && button.closest("dialog") && origin.type!=="submit"){
      button.closest("dialog").close();
    } else search();
  }
});
sync();
if (location.hash==="#cities") show("cities");
