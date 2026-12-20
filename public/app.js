"use strict";
const CITIES=[{id:"chaves",n:"Chaves",c:"Portugal",lat:41.7402,lon:-7.4688,tz:"Europe/Lisbon"},{id:"charleroi",n:"Charleroi",c:"Belgique",lat:50.4108,lon:4.4446,tz:"Europe/Brussels"}];
const KEY="zunrel-meteo-v1";
const G={
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
 pc:"<circle cx=\"8\" cy=\"7\" r=\"3\"/><path d=\"M8 1.5v1.2M2.5 7h1.2M4.1 3.1l.9.9M11.9 3.1l-.9.9\"/><path d=\"M9 20h8a3.6 3.6 0 0 0 .4-7.17A5 5 0 0 0 8 13.4 3.3 3.3 0 0 0 9 20z\"/>",
 cloud:'<path d="M7 18h10a4 4 0 0 0 .5-7.97A6 6 0 0 0 6 11a3.5 3.5 0 0 0 1 7z"/>',
 fog:'<path d="M4 9h16M6 13h12M4 17h16"/>',
 drz:'<path d="M7 15h10a4 4 0 0 0 .5-7.97A6 6 0 0 0 6 8a3.5 3.5 0 0 0 1 7z"/><path d="M8.5 18.5v.5M12 19.5v.5M15.5 18.5v.5"/>',
 rain:'<path d="M7 15h10a4 4 0 0 0 .5-7.97A6 6 0 0 0 6 8a3.5 3.5 0 0 0 1 7z"/><path d="M8.5 17.5l-1 3M12.5 17.5l-1 3M16.5 17.5l-1 3"/>',
 snow:'<path d="M7 15h10a4 4 0 0 0 .5-7.97A6 6 0 0 0 6 8a3.5 3.5 0 0 0 1 7z"/><path d="M8 19h.01M12 20h.01M16 19h.01"/>',
 storm:'<path d="M7 15h10a4 4 0 0 0 .5-7.97A6 6 0 0 0 6 8a3.5 3.5 0 0 0 1 7z"/><path d="M12.5 15l-2 4h3l-2 4"/>'
};
function wmo(c){if(c===0)return["Dégagé","sun"];if(c===1||c===2)return["Peu nuageux","pc"];if(c===3)return["Couvert","cloud"];if(c===45||c===48)return["Brouillard","fog"];if(c>=51&&c<=57)return["Bruine","drz"];if((c>=61&&c<=67))return["Pluie","rain"];if((c>=71&&c<=77)||c===85||c===86)return["Neige","snow"];if(c>=80&&c<=82)return["Averses","rain"];if(c>=95)return["Orage","storm"];return["Nuageux","cloud"];}
const ic=(k,s,w)=>'<svg width="'+s+'" height="'+s+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round">'+G[k]+'</svg>';
const r=v=>Math.round(v)+"°";
function url(x){return "https://api.open-meteo.com/v1/forecast?latitude="+x.lat+"&longitude="+x.lon+"&timezone="+encodeURIComponent(x.tz)+"&current=temperature_2m,weather_code&daily=temperature_2m_max,weather_code&past_days=1&forecast_days=2";}
function render(data){
 document.getElementById("cards").innerHTML=CITIES.map((x,i)=>{const d=data.cities[i];const now=wmo(d.current.weather_code),h=wmo(d.daily.weather_code[0]),t=wmo(d.daily.weather_code[2]);
 return '<section class="card"><div class="hd"><div><div class="city">'+x.n+'</div><div class="ctry">'+x.c+'</div></div>'+ic(now[1],34,1.2)+'</div><div class="t">'+r(d.current.temperature_2m)+'</div><div class="cond"><span class="dot"></span>'+now[0]+'</div><div class="pills"><div><span>Hier</span><b>'+r(d.daily.temperature_2m_max[0])+'</b><i>'+h[0]+'</i></div><div class="on"><span>En direct</span><b>'+r(d.current.temperature_2m)+'</b><i>'+now[0]+'</i></div><div><span>Demain</span><b>'+r(d.daily.temperature_2m_max[2])+'</b><i>'+t[0]+'</i></div></div></section>';}).join("");
 const dt=new Date(data.at);document.getElementById("updated").textContent=dt.toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"});
}
async function load(){const b=document.getElementById("refresh");b.classList.add("spin");
 try{const cities=await Promise.all(CITIES.map(x=>fetch(url(x)).then(res=>{if(!res.ok)throw new Error(res.status);return res.json();})));const data={at:Date.now(),cities};localStorage.setItem(KEY,JSON.stringify(data));render(data);}
 catch(e){if(!localStorage.getItem(KEY))document.getElementById("cards").innerHTML='<p class="err">Météo indisponible pour le moment.</p>';}
 finally{b.classList.remove("spin");}}
try{const c=JSON.parse(localStorage.getItem(KEY)||"null");if(c&&c.cities)render(c);}catch(e){}
document.getElementById("refresh").addEventListener("click",load);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)load();});
load();setInterval(load,600000);
