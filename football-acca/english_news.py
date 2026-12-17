#!/usr/bin/env python3
"""Lightweight public football availability + news enrichment. Headline mentions are unverified."""
import json,urllib.request,urllib.parse,xml.etree.ElementTree as ET,datetime,email.utils,pathlib,re
BASE=pathlib.Path(__file__).resolve().parent
NOW=datetime.datetime.now(datetime.timezone.utc)
OUT=BASE/"english-news.json"
def get(url,timeout=14):
    request=urllib.request.Request(url,headers={"User-Agent":"TouchlinePrivateResearch/1.0","Accept":"application/json,application/rss+xml,text/xml"})
    with urllib.request.urlopen(request,timeout=timeout) as response:return response.read(4000000)
def text(x):
    return re.sub(r"<[^>]+>","",x or "").strip()
def team_news():
    links=[];errors=[]
    queries=["Premier League football injuries suspension","Championship football team injuries suspensions","League One football team news injuries","League Two football team injuries"]
    for q in queries:
        try:
            url="https://news.google.com/rss/search?"+urllib.parse.urlencode({"q":q+" when:3d","hl":"en-GB","gl":"GB","ceid":"GB:en"})
            root=ET.fromstring(get(url))
            for item in root.findall("./channel/item")[:8]:
                title=text(item.findtext("title"));link=item.findtext("link") or ""
                if not title or not link.startswith("https://"):continue
                raw=item.findtext("pubDate") or ""
                try:published=email.utils.parsedate_to_datetime(raw).astimezone(datetime.timezone.utc).isoformat()
                except Exception:published=None
                links.append({"title":title[:250],"url":link,"published":published,"topic":q,"verified":False})
        except Exception as e:errors.append(q+": "+str(e)[:110])
    dedupe={x["url"]:x for x in links}
    return sorted(dedupe.values(),key=lambda z:z.get("published") or "",reverse=True)[:40],errors
def fpl():
    obj=json.loads(get("https://fantasy.premierleague.com/api/bootstrap-static/"))
    teams={int(t["id"]):t["name"] for t in obj.get("teams",[]) if "id" in t and "name" in t}
    positions={int(p["id"]):p["singular_name_short"] for p in obj.get("element_types",[]) if "id" in p}
    result={}
    for p in obj.get("elements",[]):
        team=teams.get(int(p.get("team",0)))
        if not team:continue
        chance=p.get("chance_of_playing_next_round");status=p.get("status","a")
        if status=="a" and (chance is None or chance==100):continue
        record={"player":(p.get("first_name","")+" "+p.get("second_name","")).strip(),
           "status":status,"chance":chance,"news":text(p.get("news",""))[:230],
           "newsUpdated":p.get("news_added"),"position":positions.get(p.get("element_type")),
           "starts":p.get("starts"),"minutes":p.get("minutes"),
           "source":"Fantasy Premier League public player status"}
        result.setdefault(team,[]).append(record)
    return result
def main():
    prev={}
    if OUT.exists():
        try:prev=json.loads(OUT.read_text(encoding="utf-8"))
        except Exception:pass
    errors=[];availability=prev.get("availability",{});fplAsOf=prev.get("fplAsOf")
    try:availability=fpl();fplAsOf=NOW.isoformat()
    except Exception as e:errors.append("FPL availability: "+str(e)[:140])
    articles,articleErr=team_news();errors.extend(articleErr)
    if not articles:articles=prev.get("articles",[])
    output={"asOf":NOW.isoformat(),"fplAsOf":fplAsOf,
        "availability":availability,"articles":articles,
        "officialInjuryPage":"https://www.premierleague.com/en/latest-player-injuries",
        "eflInjuryResearch":"https://footballinjurynews.co.uk/football-injury-tracker/current-injuries/",
        "note":"FPL flags are not confirmed matchday lineups. News headlines mention injuries but are not verified player absences; verify club statements. Player impact is not assumed.",
        "errors":errors}
    OUT.write_text(json.dumps(output,ensure_ascii=False,separators=(",",":"))+"\n",encoding="utf-8")
    print("Availability teams",len(availability),"articles",len(articles),"errors",errors[:5])
if __name__=="__main__":main()
