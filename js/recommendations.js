import {money,num} from "./tariff-engine.js";
export function recommendation(appliances,days){
 if(!appliances.length)return "Add appliances to generate an insight based on your usage.";
 const ranked=appliances.map(a=>({...a,units:a.watts*a.qty*a.hours/1000*days})).sort((a,b)=>b.units-a.units);
 const top=ranked[0],total=ranked.reduce((s,a)=>s+a.units,0);
 if(!total)return "Your listed appliances currently have zero usage. Add realistic daily hours to see insights.";
 const share=top.units/total*100, saved=top.watts*top.qty/1000*days;
 return `${top.name} is your largest listed energy user at ${num(top.units)} kWh (${Math.round(share)}% of appliance usage). Reducing its daily use by 1 hour could save about ${num(saved)} kWh per billing period, before tariff effects.`;
}
