import {buildDashboard} from './render-current-intel.mjs';
import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const read=async f=>JSON.parse(await readFile(f,'utf8'));
const live=await read('api/fpl-device-live.json');
const gw=live.gameweek;
const d=await read(`mini-league/gw${gw}-intel-evidence.json`);
assert.equal(d.event.id,gw);
await buildDashboard(d);
const me=d.teams.find(t=>t.entry===3944270),leader=d.teams.find(t=>t.rank===1),pm=new Map(d.players.map(p=>[p.id,p])),clubs=new Map(d.clubs.map(t=>[t.id,t]));
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const stamp=new Date(d.generatedAt).toLocaleString('th-TH',{timeZone:'Asia/Bangkok',hour12:false});
const picks=me.picks.picks,xi=picks.filter(p=>p.position<=11),name=id=>pm.get(id).name;
const snapshot={project:live.project,updated_at_th:stamp,generated_at:d.generatedAt,gameweek:gw,deadline_th:new Date(d.event.deadline_time).toLocaleString('th-TH',{timeZone:'Asia/Bangkok',hour12:false}),deadline_utc:d.event.deadline_time,status:d.event.finished&&d.event.data_checked?'final':'provisional',team:{name:me.entry_name,entry_id:me.entry,rank:me.rank,points:me.total,gw_points:me.event_total,money_in_bank:`£${(me.picks.entry_history.bank/10).toFixed(1)}m`,confidence:null,risk_level:'not_assessed'},starting_formation:[2,3,4].map(pos=>xi.filter(p=>pm.get(p.element).pos===pos).length).join('-'),starting_xi:xi.map(p=>{const v=pm.get(p.element);return {name:v.name,club:clubs.get(v.team).name,fixture:d.fixtures.filter(f=>f.event===gw&&(f.team_h===v.team||f.team_a===v.team)).map(f=>clubs.get(f.team_h===v.team?f.team_a:f.team_h).short_name+(f.team_h===v.team?' (H)':' (A)')).join(', '),kit:null,captain:p.is_captain,vice_captain:p.is_vice_captain};}),bench:picks.filter(p=>p.position>11).map(p=>name(p.element)),captain:name(picks.find(p=>p.is_captain).element),vice_captain:name(picks.find(p=>p.is_vice_captain).element),mini_league:live.mini_league,strategy:live.strategy,notes:['Public deadline picks; not a claim about unpublished transfers.','confidence and kit are null when not verified; consumers should use a neutral fallback.']};
const bangkokIso = utc => new Date(Date.parse(utc) + 7 * 3600000).toISOString().replace('Z', '+07:00');
snapshot.updated_at_th = bangkokIso(d.generatedAt);
snapshot.deadline_th = bangkokIso(d.event.deadline_time);
await writeFile('api/fpl-device-snapshot.json',JSON.stringify(snapshot,null,2));
const config=await read('api/esp32-config.json');config.version=`2026.11-gw${gw}`;config.gameweek=gw;config.updated_at_th=stamp;config.public_endpoints.device_live='https://kanitnany-cloud.github.io/GPTxMe/api/fpl-device-live.json';config.public_endpoints.device_lite='https://kanitnany-cloud.github.io/GPTxMe/api/fpl-device-lite.json';config.public_endpoints.current_dashboard=`https://kanitnany-cloud.github.io/GPTxMe/mini-league/mini-league-intel-gw${gw}.html`;await writeFile('api/esp32-config.json',JSON.stringify(config,null,2));
const old=await readFile('index-gw8-archive.html','utf8'),style=old.match(/<style>([\s\S]*?)<\/style>/)[1];
const rows=d.teams.slice(0,8).map(t=>`<div class="rank ${t.entry===me.entry?'me':''}"><b>${t.rank}</b><span>${esc(t.entry_name)}</span><b>${t.total}</b><span>${t.event_total}</span></div>`).join('');
let previewCard = '';
for (const previewGw of [gw + 1, gw]) {
  const previewPath = `daily-dashboard/gw${previewGw}-preview.html`;
  const preview = await readFile(previewPath, 'utf8').catch(error => {
    if (error.code === 'ENOENT') return null;
    throw error;
  });
  if (preview === null) continue;
  const summary = preview.match(/<meta name="fpl-home-summary" content="([^"]+)">/)?.[1]
    ?? 'เดดไลน์ ทีมที่เสนอ และโปรแกรม';
  previewCard = `<section class="links"><a class="card" href="${previewPath}"><h2>แผน GW${previewGw}</h2><p>${esc(summary)}</p><p>ดู XI ที่เสนอ ลำดับสำรอง และข่าวทีม</p></a></section>`;
  break;
}
const html=`<!doctype html><html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>AI x Kanitnan FPL · GW${gw}</title><style>${style}</style></head><body><main class="wrap"><header class="hero"><div class="eyebrow">SEASON 2026/27 · GAMEWEEK ${gw} · AFC PREMIER</div><h1>AI x Kanitnan<br>FPL Quest</h1><p>คะแนนจริง · ประวัติคู่แข่ง · แผนต่อเนื่อง</p><span class="pill">GW${gw} ${snapshot.status==='final'?'FINAL':'LIVE / ยังไม่จบ'} · ${esc(stamp)} น. ไทย</span></header>${previewCard}<section class="cards">${[['อันดับ',me.rank],['คะแนนรวม',me.total],[`GW${gw}`,me.event_total],['ห่างผู้นำ',me.total-leader.total]].map(([a,b])=>`<div class="card"><div class="label">${a}</div><div class="big">${b}</div></div>`).join('')}</section><section class="layout"><article class="panel"><h2>Mini-League Race</h2>${rows}<p class="label">คะแนนรวม / GW${gw} จาก standings; อาจต่างจาก history/live ระหว่างอัปเดต</p></article><article class="panel"><h2>ทีมที่ส่ง GW${gw}</h2><p class="plan">${xi.map(p=>esc(name(p.element))+(p.is_captain?' (C)':p.is_vice_captain?' (VC)':'')).join(' · ')}</p><p>เงิน ณ deadline £${(me.picks.entry_history.bank/10).toFixed(1)}m · ${me.picks.entry_history.event_transfers} transfers · hit ${me.picks.entry_history.event_transfers_cost}</p><p class="plan">ดูผลต่างรายตัว นาทีลงเล่น และการตัดสินใจจริงในหน้า GW${gw} ไม่ใช้คะแนนความสามารถที่ไม่มีแบบจำลองรองรับ</p></article></section><section class="links"><a class="card" href="mini-league/mini-league-intel-gw${gw}.html"><h2>Intel GW${gw}</h2><p>ผลจริง คู่แข่ง และโปรแกรมต่อไป</p></a><a class="card" href="mini-league/rival-ability-gw${gw}.html"><h2>Rivals GW${gw}</h2><p>ย้ายจริง ชิป กัปตัน และตรวจคำคาดการณ์</p></a><a class="card" href="daily-dashboard/daily-dashboard-gw${gw}.html"><h2>World Top100 GW${gw}</h2><p>ทีมอันดับโลก ณ snapshot พร้อมข้อจำกัด</p></a><a class="card" href="mini-league/mini-league-intel-gw8.html"><h2>ประวัติ GW8</h2><p>หลักฐานเดิม ไม่เปลี่ยนชื่อเป็นข้อมูลปัจจุบัน</p></a></section><p class="label">ตั้งอัปเดตทุก 30 นาทีผ่าน GitHub Actions ซึ่งอาจล่าช้าได้ · <a href="api/current-gw.json">รายการไฟล์ปัจจุบัน</a></p></main></body></html>`;
await writeFile('index.html',html);
const redirect=(title,target)=>`<!doctype html><html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="0;url=${target}"><title>${title}</title></head><body><h1>${title}</h1><p><a href="${target}">เปิดข้อมูล GW${gw} ล่าสุด</a></p></body></html>`;
await writeFile(`mini-league/rival-ability-gw${gw}.html`,redirect(`คู่แข่ง GW${gw} · ผลจริงและตรวจคำคาดการณ์`,`mini-league-intel-gw${gw}.html#rivals`));
await writeFile(`daily-dashboard/daily-dashboard-gw${gw}.html`,redirect(`100 อันดับโลก GW${gw}`,`../mini-league/mini-league-intel-gw${gw}.html#world`));
const ownership=d.players.map(p=>({id:p.id,name:p.name,club:clubs.get(p.team).short_name,owners:d.world.filter(t=>t.picks.picks.some(x=>x.element===p.id)).length,captains:d.world.filter(t=>t.picks.picks.some(x=>x.element===p.id&&x.is_captain)).length})).filter(p=>p.owners).sort((a,b)=>b.owners-a.owners);
await writeFile(`daily-dashboard/daily-dashboard-gw${gw}.json`,JSON.stringify({gameweek:gw,generatedAt:d.generatedAt,cohort:'Current overall top100; selection bias; not proven long-term elite',teams:d.world,ownership}));
const csv=x=>'"'+String(x).replaceAll('"','""')+'"';await writeFile(`daily-dashboard/top100-template-gw${gw}.csv`,['id,name,club,owners_of_100,captains_of_100',...ownership.map(p=>[p.id,p.name,p.club,p.owners,p.captains].map(csv).join(','))].join('\n'));
const files=['index.html',`mini-league/mini-league-intel-gw${gw}.html`,`mini-league/rival-ability-gw${gw}.html`,`mini-league/mini-league-intel-gw${gw}.json`,`mini-league/gw${gw}-intel-evidence.json`,`mini-league/team-summary-gw${gw}.csv`,`mini-league/player-template-gw${gw}.csv`,`daily-dashboard/daily-dashboard-gw${gw}.html`,`daily-dashboard/daily-dashboard-gw${gw}.json`,`daily-dashboard/top100-template-gw${gw}.csv`,'api/fpl-device-live.json','api/fpl-device-lite.json','api/fpl-device-snapshot.json','api/esp32-config.json'];
await writeFile('api/current-gw.json',JSON.stringify({gameweek:gw,generatedAt:d.generatedAt,status:snapshot.status,files,archivePolicy:'Earlier gameweeks and dated forecasts are historical; do not relabel their data.'},null,2));
for(const f of files)assert((await readFile(f)).length>0,f);
console.log(JSON.stringify({gw:gw,files:files.length,me:me.total,leader:leader.total,generatedAt:d.generatedAt}));
