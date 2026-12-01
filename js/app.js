import {calculateBill,money,num} from "./tariff-engine.js";
import {applianceUnits,householdUnits,validateAppliance} from "./calculator.js";
import {renderAppliances} from "./appliances.js";
import {renderDonut,renderMonthly,renderRanking} from "./charts.js";
import {recommendation} from "./recommendations.js";
import {renderScenario,renderSliders} from "./scenarios.js";
import {loadState,saveState,loadTheme,saveTheme} from "./storage.js";

const $=id=>document.getElementById(id);
const uid=()=>`a${Date.now().toString(36)}${Math.random().toString(36).slice(2,6)}`;
let tariffs=[],profiles={},appliances=[],selectedTariff,days=30,profile="Medium Family",scenarioHours={},savedScenarios=[],activePage="calculator",season="custom",editing=null;
const colors=["#0b9b70","#4389d7","#e7b949","#9274d5","#e27e63"];
const defaultTips=[
 ["AC","wind","Set AC to a moderate temperature","A moderate setpoint can reduce compressor workload. Keep doors and windows closed while cooling.","Varies","Easy"],
 ["AC","fan","Use a fan with your AC","Air circulation can improve comfort and may let you use a slightly higher AC setpoint.","Varies","Easy"],
 ["AC","sun","Block direct sunlight","Curtains or blinds can reduce heat entering rooms during peak sunshine.","Varies","Easy"],
 ["Lighting","lightbulb","Switch to LED lighting","LEDs generally use substantially less electricity than incandescent bulbs for similar light output.","Depends on bulbs replaced","Easy"],
 ["Lighting","sunrise","Use daylight when possible","Open curtains during the day and switch off lights in naturally bright rooms.","Depends on routine","Easy"],
 ["Kitchen","chef-hat","Use appliances efficiently","Run full loads in dishwashers or washing machines where practical.","Varies","Moderate"],
 ["Kitchen","cooking-pot","Match cookware to burner size","Using a suitably sized pan can reduce wasted heat during cooking.","Varies","Easy"],
 ["Refrigeration","refrigerator","Keep refrigerator airflow clear","Leave space around the appliance and avoid frequent, prolonged door opening.","Varies","Easy"],
 ["Refrigeration","thermometer","Set sensible cooling levels","Avoid setting the refrigerator colder than needed; follow the manufacturer's guidance.","Varies","Easy"],
 ["Electronics","monitor","Enable power-saving settings","Use sleep modes and lower screen brightness where comfortable.","Varies","Easy"],
 ["Electronics","power","Switch off standby devices","Turn off devices and chargers when not needed, where safe and practical.","Varies","Easy"],
 ["Habits","house","Build a switch-off routine","Check unused rooms before leaving and turn off unnecessary lights and fans.","Varies","Easy"]
];
async function init(){
 const [t,p,base]=await Promise.all([fetch("./data/tariffs.json").then(r=>r.json()),fetch("./data/household-profiles.json").then(r=>r.json()),fetch("./data/appliances.json").then(r=>r.json())]);
 tariffs=t.tariffs;profiles=p;
 const saved=loadState();
 if(saved){appliances=saved.appliances||[];profile=saved.profile||profile;selectedTariff=tariffs.find(x=>x.id===saved.tariffId)||tariffs[0];days=saved.days||30;savedScenarios=saved.scenarios||[];season=saved.season||"custom"}
 else{appliances=(profiles[profile]||base).map(a=>({...a,id:uid()}));selectedTariff=tariffs[0]}
 populateControls();restoreFromUrl();$("profileSelect").value=profile;$("stateSelect").value=selectedTariff.id;$("billingDays").value=days;$("seasonSelect").value=season;applyTheme(loadTheme());bindEvents();renderAll();
}
function populateControls(){
 $("profileSelect").innerHTML=Object.keys(profiles).map(x=>`<option>${x}</option>`).join("")+`<option>Custom Household</option>`;
 $("profileSelect").value=profile;
 $("stateSelect").innerHTML=tariffs.map(t=>`<option value="${t.id}">${t.state} — demo</option>`).join("");$("stateSelect").value=selectedTariff.id;
 $("billingDays").value=days;$("seasonSelect").value=season;
}
function persist(){saveState({appliances,profile,tariffId:selectedTariff.id,days,scenarios:savedScenarios,season})}
function renderAll(){
 const units=householdUnits(appliances,days),bill=calculateBill(units,selectedTariff);
 $("billTotal").textContent=money(bill.total);$("totalUnits").innerHTML=`${num(units)} <small>kWh</small>`;$("fixedTotal").textContent=money(bill.fixed);$("dailyUnits").textContent=`${num(units/days)} units / day`;$("dailyCost").textContent=money(bill.total/days);$("dutyTotal").textContent=`Duty ${money(bill.duty)}`;$("billState").textContent=selectedTariff.state+" demo tariff";
 renderAppliances(appliances,days,openEdit,removeAppliance,changeHours);
 renderDonut(appliances,days,selectedTariff);renderMonthly(units,bill.total);renderRanking(appliances,days,selectedTariff);
 $("smartRecommendation").textContent=recommendation(appliances,days);
 renderBreakdown(bill,units);renderScenarioPage();renderTips();persist();icons();
}
function renderBreakdown(bill,units){
 $("breakdownTotal").textContent=money(bill.total);$("billMeta").textContent=`${num(units)} units · ${days}-day billing period · ${selectedTariff.discom}`;
 $("slabRows").innerHTML=bill.slabs.map((s,i)=>`<div class="slab-row"><i class="slab-color" style="background:${colors[i%colors.length]}"></i><div class="slab-info"><strong>${s.lower+1}–${s.upper===Infinity?"Above":s.upper} units</strong><small>${num(s.units)} units × ${money(s.rate)} / unit</small></div><div class="slab-cost">${money(s.cost)}<small>${units?Math.round(s.units/units*100):0}% of units</small></div></div>`).join("");
 const totalUnits=bill.slabs.reduce((s,x)=>s+x.units,0)||1;
 $("slabBar").innerHTML=bill.slabs.map((s,i)=>`<span class="slab-segment" title="${num(s.units)} units · ${money(s.cost)}" style="width:${s.units/totalUnits*100}%;background:${colors[i%colors.length]}"></span>`).join("");
 $("slabAxis").innerHTML=`<span>0 units</span><span>${num(units)} units consumed</span>`;
 const next=selectedTariff.slabs.find(s=>s.upto!==null&&units<s.upto);
 $("thresholdNote").textContent=units===0?"No appliance consumption entered yet.":next?`You are using ${num(units)} units. ${num(next.upper-units)} more units would take you to the next slab threshold (${next.upper} units).`:`Your consumption is in the highest configured slab.`;
 const charges=[["Energy charges",bill.energy],["Fixed monthly charge",bill.fixed],...(selectedTariff.otherCharges||[]).map(c=>[c.name,c.amount]),[`Electricity duty (${bill.dutyRate}% ${bill.dutyType==="percent_total"?"of subtotal":"of energy"})`,bill.duty]];
 $("chargeRows").innerHTML=charges.map(([n,v])=>`<div class="charge-row"><span>${n}</span><strong>${money(v)}</strong></div>`).join("");$("chargeGrandTotal").textContent=money(bill.total);
}
function renderScenarioPage(){
 renderSliders(appliances,scenarioHours,()=>{const result=renderScenario(appliances,scenarioHours,days,selectedTariff);updateSliderImpacts(result);persist()});
 const result=renderScenario(appliances,scenarioHours,days,selectedTariff);updateSliderImpacts(result);
 $("savedScenarios").innerHTML=savedScenarios.length?savedScenarios.map((s,i)=>`<div class="saved-item"><div><strong>${esc(s.name)}</strong><br><span>${money(s.total)} · ${num(s.units)} kWh</span></div><button data-load-scenario="${i}">Load</button><button data-delete-scenario="${i}">×</button></div>`).join(""):'<div class="empty-state">Your saved experiments will appear here.</div>';
 $("savedScenarios").querySelectorAll("[data-load-scenario]").forEach(b=>b.onclick=()=>{scenarioHours={...savedScenarios[+b.dataset.loadScenario].hours};renderScenarioPage();toast("Scenario loaded")});
 $("savedScenarios").querySelectorAll("[data-delete-scenario]").forEach(b=>b.onclick=()=>{savedScenarios.splice(+b.dataset.deleteScenario,1);renderScenarioPage();persist()});
}
function updateSliderImpacts(result){
 appliances.forEach(a=>{const el=$(`impact-${a.id}`);if(!el)return;const before=a.watts*a.qty*a.hours/1000*days,after=a.watts*a.qty*(scenarioHours[a.id]??a.hours)/1000*days;el.textContent=`${num(before-after)} kWh change`});
}
function renderTips(filter="All"){
 $("tipsGrid").innerHTML=defaultTips.filter(t=>filter==="All"||t[0]===filter).map(t=>`<article class="tip-card"><div class="tip-icon"><i data-lucide="${t[1]}"></i></div><h3>${t[2]}</h3><p>${t[3]}</p><div class="tip-meta"><span class="tip-saving">Potential: ${t[4]}</span><span class="difficulty">${t[5]}</span></div></article>`).join("");icons();
 $("seasonTitle").textContent=season==="winter"?"Winter energy guide":"Summer energy guide";$("seasonDescription").textContent=season==="winter"?"Adjust seasonal appliance use and make the most of natural light.":"Stay comfortable while keeping cooling costs in check.";$("applySeason").textContent=`Apply ${season==="winter"?"winter":"summer"} preset`;
}
function changeHours(id,h){const a=appliances.find(x=>x.id===id);if(a){a.hours=h;if(season!=="custom")season="custom";$("seasonSelect").value=season;renderAll()}}
function openEdit(id){editing=appliances.find(x=>x.id===id);$("modalTitle").textContent="Edit appliance";$("editId").value=id;$("applianceName").value=editing.name;$("applianceWatts").value=editing.watts;$("applianceQty").value=editing.qty;$("applianceHours").value=editing.hours;$("applianceIcon").value=editing.icon||"zap";$("formError").textContent="";$("applianceModal").classList.remove("hidden")}
function openAdd() {editing=null;$("modalTitle").textContent="Add an appliance";$("editId").value="";$("applianceForm").reset();$("applianceQty").value=1;$("applianceHours").value=1;$("applianceIcon").value="zap";$("formError").textContent="";$("applianceModal").classList.remove("hidden")}
function closeModal(){$("applianceModal").classList.add("hidden")}
function removeAppliance(id){if(!confirm("Remove this appliance from your household?"))return;appliances=appliances.filter(a=>a.id!==id);delete scenarioHours[id];renderAll();toast("Appliance removed")}
function bindEvents(){
 document.querySelectorAll(".nav-link").forEach(b=>b.onclick=()=>navigate(b.dataset.page));
 document.querySelectorAll("[data-goto]").forEach(b=>b.onclick=()=>navigate(b.dataset.goto));
 $("menuBtn").onclick=()=>$("sidebar").classList.toggle("open");
 $("profileSelect").onchange=e=>{const value=e.target.value;if(value==="Custom Household"){profile=value;toast("Custom household selected — edit or add appliances");persist();return}if(!confirm("Replace your current appliance list with this profile? Your current custom appliance values will be replaced.")){e.target.value=profile;return}profile=value;appliances=profiles[profile].map(a=>({...a,id:uid()}));scenarioHours={};season="custom";$("seasonSelect").value=season;renderAll()};
 $("stateSelect").onchange=e=>{selectedTariff=tariffs.find(t=>t.id===e.target.value);renderAll()};
 $("billingDays").onchange=e=>{days=Number(e.target.value);renderAll()};
 $("seasonSelect").onchange=e=>{const next=e.target.value;if(next==="custom"){season=next;persist();return}if(!confirm(`Apply the ${next} preset? This will change appliance usage hours.`)){e.target.value=season;return}applySeason(next)};
 $("addApplianceBtn").onclick=openAdd;$("closeModal").onclick=closeModal;$("cancelModal").onclick=closeModal;
 $("applianceModal").onclick=e=>{if(e.target===$("applianceModal"))closeModal()};
 $("applianceForm").onsubmit=e=>{e.preventDefault();const a={id:$("editId").value||uid(),name:$("applianceName").value.trim(),watts:Number($("applianceWatts").value),qty:Number($("applianceQty").value),hours:Number($("applianceHours").value),icon:$("applianceIcon").value};const error=validateAppliance(a);if(error){$("formError").textContent=error;return}if($("editId").value){appliances=appliances.map(x=>x.id===a.id?a:x)}else{appliances.push(a);profile="Custom Household";$("profileSelect").value=profile}closeModal();renderAll();toast("Appliance saved")};
 $("restoreProfile").onclick=()=>{if(!profiles[profile]){toast("Choose a household profile to restore defaults");return}if(confirm("Restore the selected profile's default appliances?")){appliances=profiles[profile].map(a=>({...a,id:uid()}));scenarioHours={};renderAll();toast("Profile defaults restored")}};
 $("calcToggle").onclick=()=>{const open=$("calcDetails").classList.toggle("hidden");$("calcToggle").setAttribute("aria-expanded",String(!open))};
 $("printBill").onclick=()=>window.print();
 $("resetScenario").onclick=()=>{scenarioHours={};renderScenarioPage();toast("Scenario reset")};
 $("saveScenario").onclick=()=>{const name=prompt("Name this scenario (e.g. Weekday savings):");if(!name?.trim())return;const r=renderScenario(appliances,scenarioHours,days,selectedTariff);savedScenarios.push({name:name.trim().slice(0,32),hours:{...scenarioHours},units:r.newUnits,total:r.next.total});renderScenarioPage();persist();toast("Scenario saved")};
 $("compareScenario").onclick=showCompare;$("closeCompare").onclick=()=>$("comparePanel").classList.add("hidden");
 $("tipFilters").querySelectorAll("button").forEach(b=>b.onclick=()=>{document.querySelectorAll(".filter-chip").forEach(x=>x.classList.remove("active"));b.classList.add("active");renderTips(b.dataset.filter)});
 $("applySeason").onclick=()=>{const next=season==="winter"?"winter":"summer";if(confirm(`Apply the ${next} preset to your appliances? Current hours will be replaced.`))applySeason(next)};
 $("themeBtn").onclick=()=>applyTheme(document.documentElement.dataset.theme==="dark"?"light":"dark");
 $("shareBtn").onclick=shareConfig;
}
function applySeason(s){
 season=s;
 const factors=s==="summer"?{"Air Conditioner":1.25,"Ceiling Fan":1.2,"Water Heater":.65,"Refrigerator":1.05}:{"Air Conditioner":.15,"Ceiling Fan":.7,"Water Heater":1.25,"LED Bulb":1.05};
 appliances=appliances.map(a=>({...a,hours:Math.max(0,Math.min(24,Math.round(a.hours*(factors[a.name]??1)*4)/4))}));
 $("seasonSelect").value=season;renderAll();toast(`${s[0].toUpperCase()+s.slice(1)} preset applied`);
}
function showCompare(){
 if(savedScenarios.length<1){toast("Save at least one scenario to compare");return}
 $("comparePanel").classList.remove("hidden");
 const current=calculateBill(householdUnits(appliances,days),selectedTariff);
 $("compareContent").innerHTML=`<table class="compare-table"><thead><tr><th>Scenario</th><th>Units</th><th>Bill</th><th>vs current</th></tr></thead><tbody><tr><td>Current</td><td>${num(householdUnits(appliances,days))}</td><td>${money(current.total)}</td><td>—</td></tr>${savedScenarios.map(s=>`<tr><td>${esc(s.name)}</td><td>${num(s.units)}</td><td>${money(s.total)}</td><td>${money(current.total-s.total)}</td></tr>`).join("")}</tbody></table>`;
}
function navigate(page){
 activePage=page;document.querySelectorAll(".page").forEach(p=>p.classList.toggle("active",p.id===`page-${page}`));document.querySelectorAll(".nav-link").forEach(b=>b.classList.toggle("active",b.dataset.page===page));
 const titles={calculator:"Overview",breakdown:"Bill breakdown",simulator:"What-if simulator",tips:"Energy-saving tips"};$("crumbTitle").textContent=titles[page]||"Overview";$("sidebar").classList.remove("open");window.scrollTo({top:0,behavior:"smooth"});
}
function applyTheme(theme){document.documentElement.dataset.theme=theme;saveTheme(theme);$("themeBtn").innerHTML=theme==="dark"?'<i data-lucide="sun"></i>':'<i data-lucide="moon"></i>';icons()}
function shareConfig(){
 const payload={a:appliances.map(({name,watts,qty,hours,icon})=>({name,watts,qty,hours,icon})),t:selectedTariff.id,d:days,p:profile,s:season};
 const encoded=btoa(unescape(encodeURIComponent(JSON.stringify(payload))));const url=new URL(location.href);url.hash=`w=${encoded}`;
 navigator.clipboard?.writeText(url.toString()).then(()=>toast("Shareable link copied")).catch(()=>{prompt("Copy this shareable link:",url.toString())});
}
function restoreFromUrl(){
 const match=location.hash.match(/(?:^#|&)w=([^&]+)/);if(!match)return;
 try{const data=JSON.parse(decodeURIComponent(escape(atob(match[1]))));if(Array.isArray(data.a)&&data.a.length<60){appliances=data.a.map(a=>({...a,id:uid()}));profile=data.p||"Custom Household";selectedTariff=tariffs.find(t=>t.id===data.t)||selectedTariff;days=[28,30,31].includes(data.d)?data.d:30;season=data.s||"custom"}}catch{toast("The shared configuration link could not be read")}
}
function toast(msg){const el=$("toast");el.textContent=msg;el.classList.add("show");clearTimeout(window._toastTimer);window._toastTimer=setTimeout(()=>el.classList.remove("show"),2400)}
function icons(){if(window.lucide)window.lucide.createIcons()}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
init().catch(err=>{console.error(err);document.querySelector(".page-wrap").innerHTML='<div class="panel"><h2>WattWise could not load</h2><p>Please run this project using a local web server (not by opening index.html directly), and check that the data JSON files are present.</p></div>'});
