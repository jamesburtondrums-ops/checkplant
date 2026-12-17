#!/usr/bin/env python3
"""Private E0-E3 match archive: import supplied CSVs locally or fetch public updates no more than twice/week."""
import argparse,csv,io,json,math,pathlib,urllib.request
from datetime import datetime,timezone
BASE=pathlib.Path(__file__).resolve().parent
LEAGUES={'E0':'Premier League','E1':'Championship','E2':'League One','E3':'League Two'}
def val(row,key,kind=float,lo=0,hi=1000):
 try:
  n=kind(row.get(key,''));return n if math.isfinite(n) and lo<=n<=hi else None
 except (ValueError,TypeError):return None
def process(text,code):
 rows={}
 for r in csv.DictReader(io.StringIO(text)):
  if r.get('Div')!=code:continue
  try:d=datetime.strptime(r['Date'],'%d/%m/%Y').date().isoformat()
  except:continue
  h=val(r,'FTHG',int,0,30);a=val(r,'FTAG',int,0,30)
  if h is None or a is None or not r.get('HomeTeam') or not r.get('AwayTeam'):continue
  z={'d':d,'h':r['HomeTeam'].strip(),'a':r['AwayTeam'].strip(),'hg':h,'ag':a}
  for dest,source,kind in [('hxg','HxG',float),('axg','AxG',float),('hs','HS',int),('as','AS',int),('hst','HST',int),('ast','AST',int),('hc','HC',int),('ac','AC',int),('hy','HY',int),('ay','AY',int),('hr','HR',int),('ar','AR',int),('hth','HTHG',int),('hta','HTAG',int)]:z[dest]=val(r,source,kind)
  z['odds']=[val(r,k,float,1.01) for k in ('AvgH','AvgD','AvgA')]
  z['closing']=[val(r,k,float,1.01) for k in ('AvgCH','AvgCD','AvgCA')]
  rows[(d,z['h'],z['a'])]=z
 return sorted(rows.values(),key=lambda x:(x['d'],x['h'],x['a']))
def main():
 p=argparse.ArgumentParser();p.add_argument('--local-dir',type=pathlib.Path);p.add_argument('--out',type=pathlib.Path,default=BASE/'english-results.json');args=p.parse_args()
 old={}
 if args.out.exists():
  try:old=json.loads(args.out.read_text(encoding='utf-8')).get('leagues',{})
  except Exception:pass
 leagues={};errors=[]
 for code,name in LEAGUES.items():
  try:
   if args.local_dir:text=(args.local_dir/(code+'.csv')).read_text(encoding='utf-8-sig')
   else:
    url='https://www.football-data.co.uk/mmz4281/2627/'+code+'.csv'
    request=urllib.request.Request(url,headers={'User-Agent':'TouchlinePrivateResearch/1.0 (light, twice-weekly, non-commercial)'})
    with urllib.request.urlopen(request,timeout=20) as response:text=response.read(1500000).decode('utf-8-sig',errors='replace')
   rows=process(text,code)
   if len(rows)<40:raise ValueError('Too few results in source')
   leagues[code]={'name':name,'matches':rows,'count':len(rows),'latest':rows[-1]['d']}
  except Exception as e:
   errors.append(code+':'+str(e)[:150]);
   if code in old:leagues[code]=old[code]
 if len(leagues)!=4:raise RuntimeError('Incomplete E0-E3 data: '+repr(errors))
 data={'updated':datetime.now(timezone.utc).isoformat(timespec='seconds'),'season':'2026/27','source':'Manually uploaded E0-E3 CSV' if args.local_dir else 'Football-Data twice-weekly personal research CSV','sourceUrl':'https://www.football-data.co.uk/','leagues':leagues,'warnings':errors}
 args.out.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8')
 print('Imported',[(k,v['count'],v['latest']) for k,v in leagues.items()],'warnings',errors)
if __name__=='__main__':main()
