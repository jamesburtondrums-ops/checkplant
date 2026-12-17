'use strict';
const el=id=>document.getElementById(id);
const LEAGUES={E0:'Premier League',E1:'Championship',E2:'League One',E3:'League Two'};
const FEED_IDS={E0:'ENG_1_premier-league',E1:'ENG_2_championship',E2:'ENG_3_league-one',E3:'ENG_4_league-two'};
const ALIAS={
 'man utd':'manchester united','man united':'manchester united','manchester utd':'manchester united',
 'man city':'manchester city','wolves':'wolverhampton wanderers','nott m forest':'nottingham forest',
 'nottm forest':'nottingham forest','newcastle':'newcastle united','brighton':'brighton and hove albion',
 'tottenham':'tottenham hotspur','spurs':'tottenham hotspur','birmingham':'birmingham city','plymouth':'plymouth argyle','accrington':'accrington stanley','hull':'hull city','coventry':'coventry city','ipswich':'ipswich town',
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
 const p={H:0,D:0,A:0,B:0,HB:0,AB:0};let total=0;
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
 const hAll=stats(f.h,rows),aAll=stats(f.a,rows),hV=model.home,aV=model.away;
 const tH=table.find(x=>x.team===canon(f.h)),tA=table.find(x=>x.team===canon(f.a));
 const winSide=model.p.H>=model.p.A?'H':'A';
 const rankAlign=tH&&tA?(winSide==='H'?tH.rank<tA.rank:tA.rank<tH.rank):false;
 const venueAlign=winSide==='H'?(hV.ppg>=aV.ppg+.2):(aV.ppg>=hV.ppg+.2);
 const h6=model.homeLast,a6=model.awayLast;
 const recentXGDH=h6.xgn?h6.xgd/h6.xgn:0,recentXGDA=a6.xgn?a6.xgd/a6.xgn:0;
 const xgAlign=winSide==='H'?recentXGDH>recentXGDA+.18:recentXGDA>recentXGDH+.18;
 const infoH=statusInfo(f.h),infoA=statusInfo(f.a);
 const official=(f.code==='E0'&&infoH.fresh&&infoA.fresh);
 const matches=Math.min(hAll.n,aAll.n),venue=Math.min(hV.n,aV.n);
 const samplePts=18*Math.min(1,matches/20);
 const venuePts=16*Math.min(1,venue/12);
 const xgPts=14*Math.min(1,model.xgCoverage/12);
 const recentPts=8*Math.min(1,Math.min(h6.n,a6.n)/6);
 const alignment=(rankAlign?11:2)+(venueAlign?11:2)+(xgAlign?9:2);
 const newsPts=official?8:0;
 // A FPL flag is not proof of absence; only recently regular players with low FPL chances count as a caution.
 function flaggedExposure(info){
   if(!info.fresh)return 0;
   return info.players.reduce((z,p)=>{
     const mins=Number(p.minutes||0),starts=Number(p.starts||0),chance=p.chance===null?null:Number(p.chance);
     const keyPlayer=starts>=6||mins>=540;
     const flagged=(chance!==null&&chance<=50)||(chance===null&&['i','s','u'].includes(p.status));
     return z+(keyPlayer&&flagged?1:0);
   },0);
 }
 const riskCount=official?flaggedExposure(infoH)+flaggedExposure(infoA):null;
 const caution=riskCount===null?0:Math.min(16,riskCount*3);
 let score=Math.round(samplePts+venuePts+xgPts+recentPts+alignment+newsPts-caution);
 score=Math.max(0,Math.min(official?86:71,score));
 return{score,grade:score>=66?'Stronger evidence':score>=43?'Moderate evidence':'Limited evidence',
  hRank:tH?.rank,aRank:tA?.rank,tableSize:table.length,official,
  homeFlags:infoH.players.length,awayFlags:infoA.players.length,flaggedRegulars:riskCount,
  factors:{sample:Math.round(samplePts),venue:Math.round(venuePts),xg:Math.round(xgPts),
   recent:Math.round(recentPts),table:rankAlign?'Aligned':'Not aligned',homeAway:venueAlign?'Aligned':'Not aligned',
   xgTrend:xgAlign?'Aligned':'Not aligned',newsCoverage:official?'Recent FPL flags':'Unverified'}};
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

function clubNewsHtml(club,code){
 const n=statusInfo(club);
 if(code==='E0'&&n.fresh&&n.players.length){
  return '<div class="detailpanel"><h4>FPL availability flags · '+esc(club)+'</h4>'+
   n.players.slice(0,8).map(p=>'<p>'+esc(p.player)+' · '+esc(p.news||p.status)+(p.chance===null?'':' · '+p.chance+'% FPL next-match chance')+'</p>').join('')+
   '<p class="muted">FPL updated '+esc(n.date?.slice(0,16)||'unknown')+'. Player status is not team-sheet confirmation.</p></div>';
 }
 if(code==='E0'&&n.fresh)return '<div class="detailpanel"><h4>'+esc(club)+'</h4><p>No non-available FPL flags detected in the latest snapshot. This is not proof of full fitness.</p></div>';
 return '<div class="detailpanel"><h4>'+esc(club)+' · unverified availability</h4><p>Club news and a confirmed matchday squad are still required. No automatic injury adjustment applied.</p></div>';
}
function matchDetails(m){
 const x=m.model,p=x.p,hom=stats(m.h,m.history),away=stats(m.a,m.history);
 const hh=m.history.filter(r=>(canon(r.h)===canon(m.h)&&canon(r.a)===canon(m.a))||(canon(r.h)===canon(m.a)&&canon(r.a)===canon(m.h))).slice(-5).reverse();
 const homeRecent=gamesOf(m.history,m.h).slice(-6).reverse(),awayRecent=gamesOf(m.history,m.a).slice(-6).reverse();
 function recentView(team,rs){
  return rs.map(z=>{const win=canon(z.h)===canon(team);return '<p>'+esc(dateLabel(z.d))+' · '+esc(z.h)+' <b>'+z.hg+'–'+z.ag+'</b> '+esc(z.a)+(asNum(z.hxg)!==null?' · xG '+fmt(z.hxg,2)+'–'+fmt(z.axg,2):'')+'</p>'}).join('')||'<p>No verified league results yet</p>';
 }
 const standings='<div class="detailpanel"><h4>Position &amp; venue strength</h4>'+
  '<p>'+esc(m.h)+' #'+(m.ev.hRank||'—')+'/'+m.ev.tableSize+' · home PPG '+fmt(x.home.ppg,2)+' (W'+x.home.w+' D'+x.home.d+' L'+x.home.l+')</p>'+
  '<p>'+esc(m.a)+' #'+(m.ev.aRank||'—')+'/'+m.ev.tableSize+' · away PPG '+fmt(x.away.ppg,2)+' (W'+x.away.w+' D'+x.away.d+' L'+x.away.l+')</p>'+
  '<p>Expected goals proxy: '+fmt(x.lh,2)+'–'+fmt(x.la,2)+'. Season xG data coverage '+x.xgCoverage+' per venue (minimum side).</p></div>';
 const history='<div class="detailpanel"><h4>Previous meetings · current league archive</h4>'+
   (hh.length?hh.map(v=>'<p>'+esc(v.d)+' · '+esc(v.h)+' '+v.hg+'–'+v.ag+' '+esc(v.a)+'</p>').join(''):'<p>No current-season head-to-head in the archive</p>')+
   '<p class="muted">Head-to-head is context only; not directly fitted into probabilities.</p></div>';
 const rationale='<div class="detailpanel"><h4>Evidence confidence '+m.ev.score+'/100</h4><p>'+esc(m.ev.grade)+'. Team samples: '+hom.n+' / '+away.n+' matches. Home venue: '+x.home.n+', away venue: '+x.away.n+'.</p>'+
   '<p>Home last six: '+x.homeLast.pts+' pts, xG diff '+fmt(x.homeLast.xgd,2)+'. Away last six: '+x.awayLast.pts+' pts, xG diff '+fmt(x.awayLast.xgd,2)+'.</p>'+
   '<p class="warning">An evidence score is NOT a '+m.ev.score+'% chance of winning. Lineups are not verified. '+(m.ev.flaggedRegulars===null?'Player absence risk unverified':m.ev.flaggedRegulars+' regular players have low FPL availability flags (not confirmed out)')+'.</p></div>';
 return '<div class="detailgrid">'+standings+rationale+
  '<div class="detailpanel"><h4>Recent '+esc(m.h)+' results</h4>'+recentView(m.h,homeRecent)+'</div>'+
  '<div class="detailpanel"><h4>Recent '+esc(m.a)+' results</h4>'+recentView(m.a,awayRecent)+'</div>'+
  history+clubNewsHtml(m.h,m.code)+clubNewsHtml(m.a,m.code)+'</div>';
}
function renderFixtures(){
 const arr=allFixtures();el('countFixtures').textContent=arr.length.toLocaleString('en-GB');
 el('fixturesNote').textContent=arr.length+' modelled matches · separate probability from research evidence';
 if(!arr.length){el('fixtureCards').innerHTML='<div class="empty"><b>No eligible fixtures in this filter</b>Try the next 28 days or another competition. The results archive is not itself a fixture schedule.</div>';return}
 el('fixtureCards').innerHTML=arr.slice(0,200).map((m,i)=>{
  const p=m.model.p,side=p.HB>=p.AB?'home':'away',fav=side==='home'?m.h:m.a;
  const current=window.TouchlineLive?.find({home:m.h,away:m.a,league:FEED_IDS[m.code]},canon); const liveTag=current?.state==='in'?'LIVE '+esc(current.hg)+'–'+esc(current.ag)+' · '+esc(current.clock||'in progress'):current?.state==='post'?'FULL TIME '+esc(current.hg)+'–'+esc(current.ag):'PRE-MATCH'; const tableNote='Table #'+(m.ev.hRank||'—')+' / #'+(m.ev.aRank||'—');
  const mark=m.ev.score>=66?'':' low';
  const bet=(label,key,t)=>'<div class="angle '+(key===side?'top':'')+'"><label>'+esc(label)+'</label><strong>'+percent(t)+'</strong><small>Model fair odds '+fmt(t>0?1/t:null,2)+'</small><button type="button" data-track="'+i+'" data-market="'+(key==='home'?'HB':'AB')+'" '+(current?.state==='in'||current?.state==='post'?'disabled':'')+'>Track selection</button></div>';
  return '<article class="match"><div class="matchhead"><div class="meta">'+esc(LEAGUES[m.code])+' · '+esc(dateLabel(m.d))+'</div><div class="chip">'+liveTag+'</div></div>'+
   '<div class="teamnames">'+esc(m.h)+' <span>v</span> '+esc(m.a)+'</div>'+
   '<div class="stats"><span>Home win <b>'+percent(p.H)+'</b></span><span>Away win <b>'+percent(p.A)+'</b></span><span>BTTS <b>'+percent(p.B)+'</b></span><span>'+tableNote+'</span></div>'+
   '<div class="options">'+bet(m.h+' win + BTTS','home',p.HB)+bet(m.a+' win + BTTS','away',p.AB)+'</div>'+
   '<div class="evidence"><span class="level'+mark+'">'+m.ev.score+'/100 evidence · '+esc(m.ev.grade)+' · '+(current?.state==='in'?'pre-match % only':'model estimate')+'</span><button class="btn" data-details="'+i+'" type="button">Research detail</button></div>'+
   '<div class="moredetail" id="detail-'+i+'"></div></article>';
 }).join('');
 el('fixtureCards').querySelectorAll('[data-track]').forEach(btn=>btn.onclick=()=>{const m=arr[Number(btn.dataset.track)],market=btn.dataset.market;saveTracked(m,market);btn.textContent='Tracked';btn.disabled=true});
 el('fixtureCards').querySelectorAll('[data-details]').forEach(btn=>btn.onclick=()=>{
  const i=Number(btn.dataset.details),target=el('detail-'+i);
  if(!target.dataset.ready){target.innerHTML=matchDetails(arr[i]);target.dataset.ready='true'}
  const opened=target.classList.toggle('open');btn.textContent=opened?'Hide analysis':'Research detail';
 });
}
function displayedCodes(){const v=el('league').value;return v==='all'?Object.keys(LEAGUES):[v]}
function matchesInView(){
 const search=canon(el('search').value),rows=[];
 for(const code of displayedCodes())for(const m of currentRows(code))if(!search||canon(m.h).includes(search)||canon(m.a).includes(search))rows.push({...m,code});
 return rows.sort((a,b)=>b.d.localeCompare(a.d)||a.h.localeCompare(b.h));
}
function renderStandings(){
 const search=canon(el('search').value),out=[];
 for(const code of displayedCodes()){
  const all=currentRows(code),table=leagueTable(code,all);
  for(const t of table){
   if(search&&!t.team.includes(search))continue;
   const home=stats(t.name,all,'home'),away=stats(t.name,all,'away');
   out.push('<tr><td class="pos">'+t.rank+'</td><td>'+esc(t.name)+(displayedCodes().length>1?' <small class="muted">('+esc(code)+')</small>':'')+
    '</td><td>'+t.n+'</td><td>'+t.w+'</td><td>'+t.d+'</td><td>'+t.l+'</td><td>'+t.gf+'</td><td>'+t.ga+
    '</td><td>'+t.gd+'</td><td class="score">'+t.pts+'</td><td>'+fmt(t.xgd,1)+'</td><td>'+fmt(home.ppg,2)+'</td><td>'+fmt(away.ppg,2)+'</td></tr>');
  }
 }
 el('standings').innerHTML=out.join('')||'<tr><td colspan="13">No teams match the filter.</td></tr>';
}
function renderResults(){
 const rows=matchesInView().slice(0,160);
 el('results').innerHTML=rows.map(m=>'<tr><td>'+esc(dateLabel(m.d))+'</td><td>'+esc(LEAGUES[m.code])+'</td><td>'+esc(m.h)+
  '</td><td class="score">'+m.hg+'–'+m.ag+'</td><td>'+esc(m.a)+'</td><td>'+
  fmt(asNum(m.hxg),2)+'–'+fmt(asNum(m.axg),2)+'</td><td>'+fmt(asNum(m.hst),0)+'–'+fmt(asNum(m.ast),0)+
  '</td><td>'+((m.closing||[]).every(Number.isFinite)?m.closing.map(v=>fmt(v,2)).join(' / '):'Not supplied')+'</td></tr>').join('')||'<tr><td colspan="8">No results yet.</td></tr>';
}
function renderTeams(){
 let html='',search=canon(el('search').value);
 for(const code of displayedCodes()){
  const rows=currentRows(code),table=leagueTable(code,rows);
  for(const team of table){
   if(search&&!team.team.includes(search))continue;
   const h=stats(team.name,rows,'home'),a=stats(team.name,rows,'away'),last=gamesOf(rows,team.name).slice(-6),s=stats(team.name,last);
   html+='<article class="match"><div class="meta">'+esc(LEAGUES[code])+' · #'+team.rank+' of '+table.length+'</div><div class="teamnames">'+esc(team.name)+'</div>'+
    '<div class="stats"><span>Last 6: <b>'+s.pts+'/18 pts</b></span><span>BTTS: <b>'+percent(team.n?(h.btts+a.btts)/team.n:0)+'</b></span><span>xGD: <b>'+fmt(team.xgd,2)+'</b></span></div>'+
    '<div class="detailgrid"><div class="detailpanel"><h4>Home</h4><p>'+h.n+' games · '+h.w+'W '+h.d+'D '+h.l+'L</p><p>Goals '+h.gf+'–'+h.ga+' · xG '+fmt(h.xgf,1)+'–'+fmt(h.xga,1)+'</p><p>Home PPG '+fmt(h.ppg,2)+'</p></div>'+
    '<div class="detailpanel"><h4>Away</h4><p>'+a.n+' games · '+a.w+'W '+a.d+'D '+a.l+'L</p><p>Goals '+a.gf+'–'+a.ga+' · xG '+fmt(a.xgf,1)+'–'+fmt(a.xga,1)+'</p><p>Away PPG '+fmt(a.ppg,2)+'</p></div></div>'+
    '<div class="evidence"><span class="sub">Last 6: GF '+s.gf+' / GA '+s.ga+' · xGD '+fmt(s.xgd,1)+'</span><button class="btn" type="button" data-team="'+esc(team.name)+'">Focus team</button></div></article>';
  }
 }
 el('teamProfiles').innerHTML=html||'<div class="empty">No clubs match this filter.</div>';
 el('teamProfiles').querySelectorAll('[data-team]').forEach(b=>b.onclick=()=>{el('search').value=b.dataset.team;draw()});
}
function savedTracked(){try{return JSON.parse(localStorage.getItem('touchline_english_tracked_v1')||'[]')}catch{return[]}}
function saveTracked(m,market){
 if(!m||!['H','A','HB','AB'].includes(market))return;
 const list=savedTracked(),key=m.code+'|'+m.d+'|'+canon(m.h)+'|'+canon(m.a)+'|'+market;
 if(list.some(p=>p.key===key)){alert('Already tracked: this fixture and market');return}
 const item={key,code:m.code,d:m.d,h:m.h,a:m.a,market,prob:m.model.p[market],evidence:m.ev.score,
    recordedAt:new Date().toISOString(),model:'Poisson+xG 2026-27 v1'};
 list.push(item);localStorage.setItem('touchline_english_tracked_v1',JSON.stringify(list));
}
function resultForTracked(p){
 const row=currentRows(p.code).find(r=>r.d===p.d&&canon(r.h)===canon(p.h)&&canon(r.a)===canon(p.a));
 if(!row)return{status:'Pending',won:null};
 const actual={H:row.hg>row.ag,A:row.hg<row.ag,HB:row.hg>row.ag&&row.ag>0,AB:row.ag>row.hg&&row.hg>0};
 return{status:(actual[p.market]?'WON':'LOST')+' · '+row.hg+'–'+row.ag,won:!!actual[p.market]};
}
function renderTracked(){
 const picks=savedTracked(),labels={H:'Home win',A:'Away win',HB:'Home win + BTTS',AB:'Away win + BTTS'};
 const settled=picks.map(x=>({pick:x,result:resultForTracked(x)})).filter(x=>x.result.won!==null);
 const wins=settled.filter(x=>x.result.won).length;
 let bs=0;for(const x of settled)bs+=(x.pick.prob-(x.result.won?1:0))**2;
 el('trackedSummary').textContent=picks.length+' saved model forecasts · '+settled.length+' settled · '+wins+' successful'+(settled.length?' · Brier '+fmt(bs/settled.length,4):'')+'. Results do not demonstrate profitable betting without contemporaneous odds.';
 el('trackedRows').innerHTML=picks.length?picks.slice().reverse().map(x=>{
  const status=resultForTracked(x);
  return '<tr><td>'+esc(dateLabel(x.d))+' · '+esc(x.h)+' v '+esc(x.a)+'</td><td>'+esc(labels[x.market]||x.market)+'</td>'+
  '<td>'+percent(x.prob)+'</td><td>'+fmt(x.prob>0?1/x.prob:null,2)+'</td>'+
  '<td class="'+(status.won===true?'good':status.won===false?'negative':'')+'">'+esc(status.status)+'</td>'+
  '<td><button type="button" class="btn" data-untrack="'+esc(x.key)+'">Remove</button></td></tr>';
 }).join(''):'<tr><td colspan="6">No tracked forecasts. Use Track selection on a fixture card to begin.</td></tr>';
 el('trackedRows').querySelectorAll('[data-untrack]').forEach(b=>b.onclick=()=>{const remaining=savedTracked().filter(x=>x.key!==b.dataset.untrack);localStorage.setItem('touchline_english_tracked_v1',JSON.stringify(remaining));renderTracked()});
}
function exportTracked(){
 const lines=[['date','league','home','away','market','predicted_probability','research_evidence','created_utc','settlement']];
 for(const p of savedTracked())lines.push([p.d,p.code,p.h,p.a,p.market,fmt(p.prob,5),p.evidence,p.recordedAt,resultForTracked(p).status]);
 const csv=lines.map(x=>x.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(',')).join('\n');
 const href=URL.createObjectURL(new Blob([csv],{type:'text/csv'})),link=document.createElement('a');
 link.href=href;link.download='touchline-tracked-selections.csv';link.click();setTimeout(()=>URL.revokeObjectURL(href),1000);
}

function renderNews(){
 const n=app.news||{}, search=canon(el('search').value),league=el('league').value;
 el('newsTime').textContent=n.asOf?'News feed '+dateLabel(n.asOf.slice(0,10))+' · FPL updated '+dateLabel(n.fplAsOf?.slice(0,10)):'Latest verified source snapshot unavailable';
 const items=[];
 for(const [club,players] of Object.entries(n.availability||{})){
  if(league!=='all'&&league!=='E0')continue;
  if(search&&!canon(club).includes(search))continue;
  for(const p of players){
   items.push('<div class="injury"><div><span class="name">'+esc(p.player)+'</span><span class="muted"> · '+esc(club)+' · '+esc(p.position||'')+'</span>'+
    '<div class="sub">'+esc(p.news||'FPL availability flag; no diagnosis supplied')+'</div></div><span class="status">'+(p.chance!==null&&p.chance!==undefined?p.chance+'% FPL next-round chance':esc(p.status))+'</span></div>');
  }
 }
 el('injuryList').innerHTML=items.length?items.slice(0,160).join(''):'<div class="empty">No matching FPL availability flags. EFL player statuses require dated independent reports.</div>';
 const links=(n.articles||[]).filter(a=>!search||canon(a.title).includes(search));
 el('newsList').innerHTML=links.length?links.slice(0,45).map(a=>'<div class="newsrow"><h4>'+esc(a.title)+'</h4><small>'+esc(a.published?.slice(0,16).replace('T',' ')||'Unstamped')+' UTC · unverified headline</small><p>'+esc(a.topic||'Football news')+'</p><a href="'+esc(safeUrl(a.url))+'" target="_blank" rel="noopener noreferrer">Read sourced article</a></div>').join(''):'<div class="empty">No matching recent news headlines. Use the linked official club and injury sources; do not infer a fit squad.</div>';
}
function runValidation(){
 const markets=['H','A','B','HB','AB'],scores=Object.fromEntries(markets.map(k=>[k,{n:0,b:0,base:0,seen:0,market:0,marketN:0}]));
 for(const code of displayedCodes()){
  const all=currentRows(code).sort((a,b)=>a.d.localeCompare(b.d));
  for(const m of all){
   const past=all.filter(z=>z.d<m.d),h=stats(m.h,past),a=stats(m.a,past);
   if(h.n<5||a.n<5||past.length<45)continue;
   const predicted=forecast(code,m.h,m.a,past);if(!predicted)continue;
   const outcomes={H:Number(m.hg>m.ag),A:Number(m.hg<m.ag),B:Number(m.hg>0&&m.ag>0),
    HB:Number(m.hg>m.ag&&m.ag>0),AB:Number(m.ag>m.hg&&m.hg>0)};
   const frequency={H:past.filter(x=>x.hg>x.ag).length/past.length,A:past.filter(x=>x.hg<x.ag).length/past.length,
    B:past.filter(x=>x.hg>0&&x.ag>0).length/past.length,HB:past.filter(x=>x.hg>x.ag&&x.ag>0).length/past.length,
    AB:past.filter(x=>x.ag>x.hg&&x.hg>0).length/past.length};
   for(const k of markets){const y=outcomes[k],s=scores[k];s.n++;s.b+=(predicted.p[k]-y)**2;s.base+=(frequency[k]-y)**2;s.seen+=y;
    const odds=m.closing||[];
    if((k==='H'||k==='A')&&odds.length===3&&odds.every(v=>Number.isFinite(v)&&v>1.01)){
      const raw=odds.map(v=>1/v),total=raw.reduce((a,b)=>a+b,0);
      const implied=raw[k==='H'?0:2]/total;s.market+=(implied-y)**2;s.marketN++;
    }
   }
  }
 }
 const sample=scores.H.n;
 if(!sample){el('validation').innerHTML='<div class="empty">Not enough completed historical matches for a chronological test.</div>';return}
 let body='<p>Walk-forward matches tested: <b>'+sample+'</b>. Lower Brier score is better. Market odds and team news were NOT used as predictive inputs.</p>';
 body+='<div class="tableScroll"><table class="table"><thead><tr><th>Market</th><th>Model Brier</th><th>Constant-rate baseline</th><th>Closing odds benchmark*</th><th>Result</th><th>Actual rate</th></tr></thead><tbody>';
 const labels={H:'Home win',A:'Away win',B:'Both score',HB:'Home win + BTTS',AB:'Away win + BTTS'};
 for(const k of markets){const s=scores[k],model=s.b/s.n,base=s.base/s.n;body+='<tr><td>'+labels[k]+'</td><td>'+fmt(model,4)+'</td><td>'+fmt(base,4)+'</td><td>'+fmt(s.marketN?s.market/s.marketN:null,4)+'</td><td class="'+(model<base?'good':'negative')+'">'+(model<base?'Improved':'No improvement')+'</td><td>'+percent(s.seen/s.n)+'</td></tr>'}
 body+='</tbody></table></div><p class="warning">A lower Brier score does not establish profitable betting. *Closing bookmaker odds contain later information and are only a historical benchmark, not a fair pre-match comparison. There are no live prices, no confirmed lineups and no verified betting edge. Avoid using historical closing odds as if they were available before kick-off.</p>';
 el('validation').innerHTML=body;
}
function renderLiveScores(){
 const target=el('liveScores');if(!target||!window.TouchlineLive)return;
 const snap=TouchlineLive.state,now=ukToday();
 const results=(snap.fixtures||[]).filter(x=>x.date===now&&Object.values(FEED_IDS).includes(x.league)&&(x.state==='in'||x.state==='post'));
 if(!results.length){target.style.display='none';return}
 target.style.display='block';
 target.innerHTML='<strong>English football scores · '+(snap.refreshed?'checked '+new Date(snap.refreshed).toLocaleTimeString('en-GB',{timeZone:'Europe/London',hour:'2-digit',minute:'2-digit'}):'time unavailable')+'</strong>'+
 '<div class="checklist" style="margin-top:8px">'+results.slice(0,24).map(x=>'<span class="pill">'+esc(x.home)+' <strong>'+esc(x.hg)+'–'+esc(x.ag)+'</strong> '+esc(x.away)+' · '+(x.state==='in'?'LIVE '+esc(x.clock):'FT')+'</span>').join('')+'</div>'+
 '<p class="sub">ESPN score feed. Predictions remain pre-match estimates; confirm current score independently.</p>';
}
function draw(){
 if(!app.ready)return;
 renderTop();renderLiveScores();
 const tab=app.tab;
 if(tab==='fixtures')renderFixtures();
 if(tab==='table')renderStandings();
 if(tab==='results')renderResults();
 if(tab==='teams')renderTeams();
 if(tab==='news')renderNews();
 if(tab==='tracked')renderTracked();
}
function renderTop(){
 let all=[],clubSet=new Set();
 for(const code of Object.keys(LEAGUES))for(const x of currentRows(code)){all.push(x);clubSet.add(code+'|'+canon(x.h));clubSet.add(code+'|'+canon(x.a))}
 el('countMatches').textContent=all.length.toLocaleString('en-GB');el('countTeams').textContent=clubSet.size;
 const maxD=all.reduce((v,m)=>m.d>v?m.d:v,'');el('lastResults').textContent=maxD?dateLabel(maxD):'—';el('updateDetail').textContent=app.archive?.source||'Source pending';
}
function switchTab(tab){
 app.tab=tab;document.querySelectorAll('#tabs button').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));
 document.querySelectorAll('.tab').forEach(p=>p.classList.toggle('active',p.id==='tab-'+tab));
 draw();
}
function parseCSV(text){
 const records=[];let row=[],value='',quoted=false;
 for(let i=0;i<text.length;i++){
  const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){value+='"';i++}else quoted=!quoted}
  else if(c===','&&!quoted){row.push(value);value=''}
  else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&text[i+1]==='\n')i++;row.push(value);value='';if(row.some(x=>x!==''))records.push(row);row=[]}
  else value+=c;
 }
 if(row.length||value){row.push(value);records.push(row)}
 return records;
}
function importCsv(text,code){
 const records=parseCSV(text.replace(/^\uFEFF/,''));if(!records.length)throw Error('Empty CSV');
 const headers=records.shift(),ix=k=>headers.indexOf(k);
 const req=['Div','Date','HomeTeam','AwayTeam','FTHG','FTAG'];
 if(req.some(x=>ix(x)<0))throw Error('File missing Football-Data columns');
 function field(x,k){return x[ix(k)]}
 const rows=[];
 for(const x of records){
  if(field(x,'Div')!==code)continue;
  const d=field(x,'Date')?.match(/^(\d\d)\/(\d\d)\/(\d{4})$/);
  if(!d)continue;
  const date=d[3]+'-'+d[2]+'-'+d[1],h=asNum(field(x,'FTHG')),a=asNum(field(x,'FTAG'));
  if(h===null||a===null)continue;
  const m={d:date,h:field(x,'HomeTeam'),a:field(x,'AwayTeam'),hg:h,ag:a};
  for(const [t,k] of [['hxg','HxG'],['axg','AxG'],['hs','HS'],['as','AS'],['hst','HST'],['ast','AST'],['hc','HC'],['ac','AC'],['hy','HY'],['ay','AY'],['hr','HR'],['ar','AR'],['hth','HTHG'],['hta','HTAG']])m[t]=asNum(field(x,k));
  m.odds=['AvgH','AvgD','AvgA'].map(k=>asNum(field(x,k)));m.closing=['AvgCH','AvgCD','AvgCA'].map(k=>asNum(field(x,k)));
  rows.push(m);
 }
 if(rows.length<25)throw Error(code+' has too few completed matches');
 rows.sort((a,b)=>a.d.localeCompare(b.d));
 return{name:LEAGUES[code],matches:rows,count:rows.length,latest:rows[rows.length-1].d};
}
async function uploadFiles(){
 const files=[...el('importCSV').files];if(!files.length){el('importStatus').textContent='Select your E0–E3 CSVs first';return}
 try{
  const base=JSON.parse(JSON.stringify(app.archive||{leagues:{}}));base.leagues=base.leagues||{};
  let done=[];
  for(const file of files){
   const m=file.name.toUpperCase().match(/^(E[0-3])\.CSV$/);if(!m)continue;
   const code=m[1];const parsed=importCsv(await file.text(),code);
   const old=base.leagues[code];if(!old||parsed.latest>=old.latest){base.leagues[code]=parsed;done.push(code+' '+parsed.count)}
  }
  if(!done.length)throw Error('No newer CSV data matched E0, E1, E2 or E3');
  base.source='Uploaded CSVs in this browser';base.updated=new Date().toISOString();
  localStorage.setItem('touchline_english_uploaded_2627',JSON.stringify(base));
  app.archive=base;app.ready=true;el('archiveStatus').textContent='Local CSV import · '+done.join(', ');
  el('importStatus').textContent='Imported successfully: '+done.join('; ')+'. Stored only in this browser.';
  draw();
 }catch(e){el('importStatus').textContent='Import failed: '+e.message}
}
async function loadAll(){
 app.ready=false;app.fetchErrors=[];
 const get=async path=>{const r=await fetch('./'+path+'?v='+Math.floor(Date.now()/900000),{cache:'no-store'});if(!r.ok)throw Error(path+' '+r.status);return r.json()};
 const [archive,fixtures,news]=await Promise.allSettled([get('english-results.json'),get('fixtures-data.json'),get('english-news.json')]);
 app.archive=archive.status==='fulfilled'?archive.value:null;
 const local=localArchive();if(local){
  if(!app.archive)app.archive=local;
  else for(const code of Object.keys(LEAGUES)){const fresh=app.archive.leagues?.[code],personal=local.leagues?.[code];if(personal&&(!fresh||personal.latest>=fresh.latest))app.archive.leagues[code]=personal}
 }
 app.fixtures=fixtures.status==='fulfilled'?fixtures.value:null;app.news=news.status==='fulfilled'?news.value:null;
 if(archive.status==='rejected')app.fetchErrors.push('Historic results unavailable');
 if(fixtures.status==='rejected')app.fetchErrors.push('Fixture schedule unavailable');
 if(news.status==='rejected')app.fetchErrors.push('Player news unavailable');
 el('archiveStatus').textContent=app.archive?'Match archive · '+(app.archive.updated?.slice(0,10)||'undated'):'No historical match archive';
 el('fixturesStatus').textContent=app.fixtures?'Fixtures · '+(app.fixtures.updated?.slice(0,10)||'undated'):'No current fixture feed';
 el('newsStatus').textContent=app.news?'Team news · '+(app.news.asOf?.slice(0,10)||'undated'):'Team news pending';
 app.ready=!!app.archive;
 if(!app.ready){el('fixtureCards').innerHTML='<div class="empty"><b>Results archive unavailable</b>Use the E0–E3 CSV import below or try Refresh.</div>';return}
 draw();
}
function init(){
 document.querySelectorAll('#tabs button').forEach(b=>b.addEventListener('click',()=>switchTab(b.dataset.tab)));
 for(const id of ['league','days','sort'])el(id).addEventListener('change',draw);
 el('search').addEventListener('input',draw);
 el('refresh').onclick=loadAll;
 el('doImport').onclick=uploadFiles;
 el('resetImport').onclick=()=>{localStorage.removeItem('touchline_english_uploaded_2627');el('importStatus').textContent='Local override cleared. Restoring hosted archive…';loadAll()};
 el('exportTracked').onclick=exportTracked;
 el('runTest').onclick=()=>{el('validation').textContent='Validating chronological forecasts…';setTimeout(runValidation,30)};
 loadAll();
 if(window.TouchlineLive){const refreshLive=()=>TouchlineLive.refresh(ukToday(),()=>{if(app.ready)draw()}).catch(e=>console.warn('Live scores unavailable',e));refreshLive();setInterval(refreshLive,120000)}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
