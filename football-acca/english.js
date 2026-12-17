'use strict';
const el=id=>document.getElementById(id);
const LEAGUES={E0:'Premier League',E1:'Championship',E2:'League One',E3:'League Two'};
const FEED_IDS={E0:'ENG_1_premier-league',E1:'ENG_2_championship',E2:'ENG_3_league-one',E3:'ENG_4_league-two'};
const ALIAS={
 'man utd':'manchester united','man united':'manchester united','manchester utd':'manchester united',
 'man city':'manchester city','wolves':'wolverhampton wanderers','nott m forest':'nottingham forest',
 'nottm forest':'nottingham forest','newcastle':'newcastle united','brighton':'brighton and hove albion',
 'tottenham':'tottenham hotspur','hull':'hull city','coventry':'coventry city','ipswich':'ipswich town',
 'west ham':'west ham united','blackburn':'blackburn rovers','bolton':'bolton wanderers',
 'cardiff':'cardiff city','charlton':'charlton athletic','derby':'derby county',
 'lincoln':'lincoln city','norwich':'norwich city','preston':'preston north end','qpr':'queens park rangers',
 'stoke':'stoke city','swansea':'swansea city','west brom':'west bromwich albion',
 'bradford':'bradford city','burton':'burton albion','cambridge':'cambridge united',
 'doncaster':'doncaster rovers','huddersfield':'huddersfield town','leicester':'leicester city',
 'luton':'luton town','mansfield':'mansfield town','oxford':'oxford united',
 'peterboro':'peterborough united','sheffield weds':'sheffield wednesday',
 'stockport':'stockport county','wigan':'wigan athletic','wycombe':'wycombe wanderers',
 'bristol rvs':'bristol rovers','cheltenham':'cheltenham town','colchester':'colchester united',
 'crewe':'crewe alexandra','exeter':'exeter city','gillingham':'gillingham',
 'grimsby':'grimsby town','northampton':'northampton town','oldham':'oldham athletic',
 'rotherham':'rotherham united','salford':'salford city','shrewsbury':'shrewsbury town',
 'swindon':'swindon town','tranmere':'tranmere rovers','york':'york city',
 'milton keynes dons':'mk dons','afc wimbledon':'wimbledon'
};
function canon(s){let k=String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/&/g,' and ').replace(/[^a-z0-9]+/g,' ').replace(/\b(fc|afc)\b/g,' ').replace(/\s+/g,' ').trim();return ALIAS[k]||k}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function safeUrl(s){try{let u=new URL(String(s));return ['https:','http:'].includes(u.protocol)?u.href:'#'}catch{return '#'}}
function ukToday(){let p=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());let x={};for(let a of p)x[a.type]=a.value;return x.year+'-'+x.month+'-'+x.day}
const asNum=v=>v===null||v===undefined||v===''?null:(Number.isFinite(Number(v))?Number(v):null);
function avg(a){return a.length?a.reduce((x,y)=>x+y,0)/a.length:null}
function fmt(v,d=1){return Number.isFinite(v)?Number(v).toFixed(d):'—'}
function percent(v){return Number.isFinite(v)?(100*v).toFixed(1)+'%':'—'}
function dateLabel(s){return s?new Date(s+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):'unknown'}
const app={archive:null,fixtures:null,news:null,tab:'fixtures',fetchErrors:[],ready:false};
function localArchive(){try{return JSON.parse(localStorage.getItem('touchline_english_uploaded_2627')||'null')}catch{return null}}
function allRows(code){if(!app.archive?.leagues?.[code])return[];return app.archive.leagues[code].matches||[]}
function currentRows(code){
 const rows=allRows(code).map(x=>({...x,code,origin:'CSV'}));
 const seen=new Map(rows.map(m=>[m.d+'|'+canon(m.h)+'|'+canon(m.a),m]));
 const feed=app.fixtures?.leagues?.find(x=>x.id===FEED_IDS[code]);
 const dates=ukToday();
 for(const r of (feed?.results||[])){
  const d=r.date||r.d;if(!d||d>dates||d<'2026-08-01')continue;
  const h=r.home||r.h,a=r.away||r.a;
  const gh=asNum(r.hg),ga=asNum(r.ag);
  if(gh===null||ga===null)continue;
  const k=d+'|'+canon(h)+'|'+canon(a);
  if(seen.has(k))continue;
  const v={code,d,h,a,hg:gh,ag:ga,hxg:null,axg:null,hs:null,as:null,hst:null,ast:null,closing:[null,null,null],origin:'daily scores'};
  seen.set(k,v);
 }
 return [...seen.values()].sort((a,b)=>a.d.localeCompare(b.d)||a.h.localeCompare(b.h));
}
function gamesOf(rows,team,place){
 const t=canon(team);
 return rows.filter(r=>place==='home'?canon(r.h)===t:place==='away'?canon(r.a)===t:(canon(r.h)===t||canon(r.a)===t));
}
function stats(team,rows,place=null){
 const xs=gamesOf(rows,team,place),t=canon(team);
 const s={n:xs.length,w:0,d:0,l:0,pts:0,gf:0,ga:0,btts:0,xgf:0,xga:0,xgn:0,shots:0,sot:0,shotN:0};
 for(const m of xs){
  const home=canon(m.h)===t,g=home?m.hg:m.ag,a=home?m.ag:m.hg;
  if(g>a){s.w++;s.pts+=3}else if(g===a){s.d++;s.pts++}else s.l++;
  s.gf+=g;s.ga+=a;if(g>0&&a>0)s.btts++;
  const xg=asNum(home?m.hxg:m.axg),xa=asNum(home?m.axg:m.hxg);
  if(xg!==null&&xa!==null){s.xgf+=xg;s.xga+=xa;s.xgn++}
  const shots=asNum(home?m.hs:m.as),sot=asNum(home?m.hst:m.ast);
  if(shots!==null&&sot!==null){s.shots+=shots;s.sot+=sot;s.shotN++}
 }
 s.ppg=s.n?s.pts/s.n:0;s.gd=s.gf-s.ga;s.xgd=s.xgf-s.xga;return s;
}
function leagueTable(code,rows=currentRows(code)){
 const map=new Map(),get=t=>{let id=canon(t);if(!map.has(id))map.set(id,{name:t,team:id,n:0,w:0,d:0,l:0,gf:0,ga:0,pts:0,xgd:0,xgn:0});return map.get(id)};
 for(const x of rows){if(x.hg==null||x.ag==null)continue;const h=get(x.h),a=get(x.a);
  for(const [r,f,g] of [[h,x.hg,x.ag],[a,x.ag,x.hg]]){r.n++;r.gf+=f;r.ga+=g;if(f>g){r.w++;r.pts+=3}else if(f===g){r.d++;r.pts++}else r.l++}
  if(asNum(x.hxg)!==null&&asNum(x.axg)!==null){h.xgd+=x.hxg-x.axg;a.xgd+=x.axg-x.hxg;h.xgn++;a.xgn++}
 }
 return [...map.values()].sort((a,b)=>b.pts-a.pts||((b.gf-b.ga)-(a.gf-a.ga))||b.gf-a.gf).map((v,i)=>({...v,rank:i+1,gd:v.gf-v.ga}));
}
function poisson(k,l){let p=Math.exp(-l);for(let j=1;j<=k;j++)p*=l/j;return p}
function shrink(sum,count,base,k=8){return(sum+k*base)/(count+k)}
function forecast(code,home,away,rows){
 const r=rows.filter(m=>m.hg!==null&&m.ag!==null);
 if(r.length<15)return null;
 const lgH=avg(r.map(m=>m.hg)),lgA=avg(r.map(m=>m.ag));
 if(!lgH||!lgA)return null;
 const h=stats(home,r,'home'),a=stats(away,r,'away'),hAll=stats(home,r),aAll=stats(away,r);
 const goalH=shrink(h.gf,h.n,lgH)*shrink(a.ga,a.n,lgH)/lgH;
 const goalA=shrink(a.gf,a.n,lgA)*shrink(h.ga,h.n,lgA)/lgA;
 const xgames=r.filter(m=>asNum(m.hxg)!==null&&asNum(m.axg)!==null);
 let lh=goalH,la=goalA;
 if(xgames.length>=15){
  const bxH=avg(xgames.map(m=>m.hxg)),bxA=avg(xgames.map(m=>m.axg));
  if(bxH>.3&&bxA>.3){
   const xgoalH=shrink(h.xgf,h.xgn,bxH)*shrink(a.xga,a.xgn,bxH)/bxH;
   const xgoalA=shrink(a.xgf,a.xgn,bxA)*shrink(h.xga,h.xgn,bxA)/bxA;
   if(Number.isFinite(xgoalH)&&Number.isFinite(xgoalA)){lh=.72*goalH+.28*xgoalH;la=.72*goalA+.28*xgoalA}
  }
 }
 const lastH=gamesOf(r,home).slice(-6),lastA=gamesOf(r,away).slice(-6);
 function recentAdjust(xs,t){let st=stats(t,xs);return st.xgn>=3?Math.max(.95,Math.min(1.05,1+.065*(st.xgd/st.xgn))):1}
 lh*=recentAdjust(lastH,home);la*=recentAdjust(lastA,away);
 lh=Math.min(3.1,Math.max(.35,lh));la=Math.min(3.1,Math.max(.35,la));
 const p={H:0,D:0,A:0,B:0,HB:0,AB:0},total=0;
 for(let x=0;x<=9;x++)for(let y=0;y<=9;y++){
  const v=poisson(x,lh)*poisson(y,la);total+=v;
  if(x>y)p.H+=v;else if(x<y)p.A+=v;else p.D+=v;
  if(x>0&&y>0){p.B+=v;if(x>y)p.HB+=v;else if(x<y)p.AB+=v}
 }
 for(const k of Object.keys(p))p[k]/=total;
 return{p,lh,la,home:h,away:a,homeAll:hAll,awayAll:aAll,homeLast:stats(home,lastH),awayLast:stats(away,lastA),sample:Math.min(hAll.n,aAll.n),homeGames:h.n,awayGames:a.n,xgCoverage:Math.min(h.xgn,a.xgn)};
}
function statusInfo(team){
 if(!app.news)return{players:[],fresh:false,date:null};
 const map=app.news.availability||{},found=Object.entries(map).find(([k])=>canon(k)===canon(team));
 const date=app.news.fplAsOf;const age=date?(Date.now()-Date.parse(date))/86400000:999;
 return{players:found?found[1]:[],fresh:age>=0&&age<=3,date};
}
function evidence(f,model,rows,table){
 const home=stats(f.h,rows),away=stats(f.a,rows),hV=model.home,aV=model.away;
 const tH=table.find(x=>x.team===canon(f.h)),tA=table.find(x=>x.team===canon(f.a));
 const winSide=model.p.H>=model.p.A?'H':'A';
 const rankAlign=tH&&tA?(winSide==='H'?tH.rank<tA.rank:tA.rank<tH.rank):false;
 const recentMatch=Math.min(home.n,away.n,6);
 const checkH=statusInfo(f.h),checkA=statusInfo(f.a);
 const official=(f.code==='E0'&&checkH.fresh&&checkA.fresh);
 const vScore=Math.round(22*Math.min(1,model.sample/12)+16*Math.min(1,Math.min(hV.n,aV.n)/7)+15*Math.min(1,model.xgCoverage/7)+
    14*Math.min(1,recentMatch/6)+(rankAlign?9:3)+(official?13:0));
 const score=Math.min(official?84:69,Math.max(0,vScore));
 return{score,grade:score>=68?'More supporting evidence':score>=43?'Partial evidence':'Limited evidence',
  hRank:tH?.rank,aRank:tA?.rank,tableSize:table.length,official,homeFlags:checkH.players.length,awayFlags:checkA.players.length};
}
function reportFor(f,rows){
 const past=rows.filter(m=>m.d<f.d);
 const model=forecast(f.code,f.h,f.a,past);
 if(!model)return null;
 const t=leagueTable(f.code,past);
 return{...f,model,ev:evidence(f,model,past,t),history:past,table:t};
}
function allFixtures(){
 const days=Number(el('days').value),start=ukToday(),until=new Date(start+'T12:00:00Z');until.setUTCDate(until.getUTCDate()+days);const end=until.toISOString().slice(0,10);
 const league=el('league').value,search=canon(el('search').value);
 const out=[];
 for(const code of Object.keys(LEAGUES)){
  if(league!=='all'&&league!==code)continue;
  const feed=app.fixtures?.leagues?.find(x=>x.id===FEED_IDS[code]);if(!feed)continue;
  const rows=currentRows(code);
  for(const x of feed.upcoming||[]){
   const f={code,d:x.date||x.d,h:x.home||x.h,a:x.away||x.a,sourceTime:x.time||''};
   if(!f.d||f.d<start||f.d>end||!f.h||!f.a)continue;
   if(search&&!canon(f.h).includes(search)&&!canon(f.a).includes(search))continue;
   const m=reportFor(f,rows);if(m)out.push(m);
  }
 }
 const sort=el('sort').value;
 out.sort((a,b)=>{
  if(sort==='date')return a.d.localeCompare(b.d)||b.ev.score-a.ev.score;
  if(sort==='win')return Math.max(b.model.p.H,b.model.p.A)-Math.max(a.model.p.H,a.model.p.A);
  if(sort==='bttswin')return Math.max(b.model.p.HB,b.model.p.AB)-Math.max(a.model.p.HB,a.model.p.AB);
  return b.ev.score-a.ev.score||a.d.localeCompare(b.d);
 });
 return out;
}
