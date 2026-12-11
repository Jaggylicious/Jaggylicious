/* Sportwekker core: gedeeld door de app (index.html) en de agenda-bouwer (build-ics.mjs). */
(function(G){
const API='https://site.api.espn.com/apis/site/v2/sports/';
const TEAMS=[
  {id:1895,kind:'bjk',leagues:[['tur.1','Süper Lig'],['uefa.europa','Europa League'],['uefa.champions','Champions League'],['uefa.europa.conf','Conference League'],['tur.cup','Turkse beker']]},
  {id:465,kind:'land',land:'tr',ch:'Türkiye (milli takım)',leagues:[['uefa.euroq','EK-kwalificatie'],['uefa.nations','Nations League'],['fifa.friendly','Oefeninterland'],['fifa.worldq.uefa','WK-kwalificatie'],['uefa.euro','EK'],['fifa.world','WK']]},
  {id:449,kind:'land',land:'nl',ch:'Oranje',leagues:[['uefa.euroq','EK-kwalificatie'],['uefa.nations','Nations League'],['fifa.friendly','Oefeninterland'],['fifa.worldq.uefa','WK-kwalificatie'],['uefa.euro','EK'],['fifa.world','WK']]}];
const DEF_CH={'Süper Lig':'Geen NL-zender · stream: TOTO / bet365 / Unibet · TR: beIN Sports','Europa League':'Ziggo Sport','Champions League':'Ziggo Sport','Conference League':'Ziggo Sport','Turkse beker':'Stream: TOTO / bet365 · TR: ATV',
  'Oranje':'NOS · NPO 1','Türkiye (milli takım)':'TR: TRT 1 (verwacht) · NL: zender nog onbekend','UFC':'HBO Max (Sport) · soms Eurosport 1'};
const ALERTS=[[1440,'24 uur'],[60,'1 uur'],[5,'5 minuten']];
const TZ='Europe/Amsterdam';
const fT=d=>d.toLocaleTimeString('nl-NL',{hour:'2-digit',minute:'2-digit',timeZone:TZ});
const fD=d=>d.toLocaleDateString('nl-NL',{weekday:'long',day:'numeric',month:'long',timeZone:TZ});
const dk=d=>d.toLocaleDateString('sv-SE',{timeZone:TZ});
const ymd=d=>dk(d).replace(/-/g,'');
// ---------- Feestdagen: NL, TR en İslami günler (lokaal berekend) ----------
const pad=n=>String(n).padStart(2,'0');
const iso=(y,m,d)=>`${y}-${pad(m)}-${pad(d)}`;
const addD=(s,n)=>{const d=new Date(s+'T12:00:00');d.setDate(d.getDate()+n);return iso(d.getFullYear(),d.getMonth()+1,d.getDate())};
function easter(y){const a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),mo=Math.floor((h+l-7*m+114)/31),da=(h+l-7*m+114)%31+1;return iso(y,mo,da)}
let HF;try{HF=new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn',{day:'numeric',month:'numeric',timeZone:'UTC'});if(!/^\d/.test(HF.format(new Date())))throw 0}catch{try{HF=new Intl.DateTimeFormat('en-u-ca-islamic-nu-latn',{day:'numeric',month:'numeric',timeZone:'UTC'})}catch{HF=null}}
function hijri(s){const p=HF.formatToParts(new Date(s+'T12:00:00Z'));return [+p.find(x=>x.type=='month').value,+p.find(x=>x.type=='day').value]}
function holidays(){
  const out=[],t=new Date(),y0=t.getFullYear(),from=addD(iso(y0,t.getMonth()+1,t.getDate()),-1),to=addD(from,400);
  const add=(date,title,tags,note='')=>{if(date>=from&&date<=to)out.push({id:'h'+date+title,kind:'dag',allDay:true,date,start:date+'T00:00:00',title,tags,note,state:'pre',comp:'Feestdag'})};
  for(const y of [y0,y0+1]){
    const e=easter(y),kd=new Date(y,3,27).getDay()==0?iso(y,4,26):iso(y,4,27);
    [[iso(y,1,1),'Nieuwjaarsdag'],[addD(e,-2),'Goede Vrijdag','geen vrije dag voor iedereen'],[e,'Eerste Paasdag'],[addD(e,1),'Tweede Paasdag'],[kd,'Koningsdag'],
     [iso(y,5,5),'Bevrijdingsdag',y%5==0?'vrije dag (lustrumjaar)':'vrij voor overheid, niet voor iedereen'],[addD(e,39),'Hemelvaartsdag'],[addD(e,49),'Eerste Pinksterdag'],[addD(e,50),'Tweede Pinksterdag'],
     [iso(y,12,5),'Sinterklaasavond','geen officiële vrije dag'],[iso(y,12,25),'Eerste Kerstdag'],[iso(y,12,26),'Tweede Kerstdag']].forEach(([d,n,o])=>add(d,n,['nl'],o));
    [[iso(y,1,1),'Yılbaşı'],[iso(y,4,23),'Ulusal Egemenlik ve Çocuk Bayramı'],[iso(y,5,1),'Emek ve Dayanışma Günü (1 Mayıs)'],[iso(y,5,19),"Atatürk'ü Anma, Gençlik ve Spor Bayramı"],
     [iso(y,7,15),'Demokrasi ve Millî Birlik Günü'],[iso(y,8,30),'Zafer Bayramı'],[iso(y,10,28),'Cumhuriyet Bayramı Arifesi','yarım gün tatil'],[iso(y,10,29),'Cumhuriyet Bayramı'],[iso(y,11,10),'Atatürk Anma Günü','saat 09.05 saygı duruşu, geen vrije dag']].forEach(([d,n,o])=>add(d,n,['tr'],o));
  }
  if(HF){
    let firstFri=null;
    for(let d=addD(from,-40);d<=to;d=addD(d,1)){
      const [m,dd]=hijri(d),wd=new Date(d+'T12:00:00').getDay();
      const A=(n,tags,o)=>add(d,n,tags,o);
      if(m==1&&dd==1)A('Hicri Yılbaşı',['isl'],'Islamitisch nieuwjaar');
      if(m==1&&dd==10)A('Aşure Günü',['isl']);
      if(m==3&&dd==11)A('Mevlid Kandili',['isl'],'kandil: vanavond na zonsondergang');
      if(m==7&&dd==1){A('Üç Ayların Başlangıcı',['isl'],'begin van Recep, Şaban en Ramazan');firstFri=null}
      if(m==7&&wd==5&&!firstFri){firstFri=d;add(addD(d,-1),'Regaip Kandili',['isl'],'kandil: donderdagavond')}
      if(m==7&&dd==26)A('Miraç Kandili',['isl'],'kandil: vanavond na zonsondergang');
      if(m==8&&dd==14)A('Berat Kandili',['isl'],'kandil: vanavond na zonsondergang');
      if(m==9&&dd==1){A('Ramazan başlangıcı (ilk oruç)',['isl'],'eerste vastendag');add(addD(d,-1),'İlk teravih & ilk sahur',['isl'],'vanavond eerste teravih, vannacht eerste sahur')}
      if(m==9&&dd==26)A('Kadir Gecesi',['isl'],'vanavond na zonsondergang');
      if(m==10&&dd==1){add(addD(d,-1),'Ramazan Bayramı Arifesi',['isl','tr'],'yarım gün tatil in Turkije');[1,2,3].forEach(i=>add(addD(d,i-1),`Ramazan Bayramı ${i}. Gün`,['isl','tr'],'officiële vrije dag in Turkije'))}
      if(m==12&&dd==9)A('Kurban Bayramı Arifesi',['isl','tr'],'yarım gün tatil in Turkije');
      if(m==12&&dd==10)[1,2,3,4].forEach(i=>add(addD(d,i-1),`Kurban Bayramı ${i}. Gün`,['isl','tr'],'officiële vrije dag in Turkije'));
    }
  }
  return out;
}
const TAGN={nl:'🇳🇱 Nederland',tr:'🇹🇷 Türkiye',isl:'☪ İslami gün'};
const INFO={
'Nieuwjaarsdag':'De eerste dag van het jaar. Officiële vrije dag in Nederland.',
'Goede Vrijdag':'Christenen herdenken de kruisiging van Jezus. Geen algemene vrije dag: of je vrij bent hangt af van je cao of werkgever. De meeste winkels zijn open.',
'Paasdag':'Met Pasen vieren christenen de opstanding van Jezus. Tweede Paasdag is voor de meeste werknemers een vrije dag. Bekende tradities: paaseieren zoeken en paasbrunch.',
'Koningsdag':'De verjaardag van koning Willem-Alexander (27 april). Heel Nederland kleurt oranje, met vrijmarkten en feesten. Valt 27 april op zondag, dan wordt het de zaterdag ervoor gevierd.',
'Bevrijdingsdag':'Viering van de bevrijding van de Duitse bezetting in 1945, met bevrijdingsfestivals door het land. De avond ervoor (4 mei) is om 20:00 de Nationale Dodenherdenking met twee minuten stilte. Niet voor iedereen een vrije dag; vaak alleen eens per vijf jaar (2025, 2030).',
'Hemelvaartsdag':'Veertig dagen na Pasen herdenken christenen de hemelvaart van Jezus. Officiële vrije dag; veel mensen nemen de vrijdag erna vrij (brugdag).',
'Pinksterdag':'Vijftig dagen na Pasen: christenen vieren de uitstorting van de Heilige Geest. Tweede Pinksterdag is een vrije dag.',
'Sinterklaasavond':'Pakjesavond: op de avond van 5 december krijgen kinderen (en volwassenen) cadeaus van Sinterklaas, vaak met gedichten en surprises. Geen officiële vrije dag.',
'Kerstdag':'Christenen vieren de geboorte van Jezus. Eerste en Tweede Kerstdag zijn beide vrije dagen; veel families eten samen.',
'Yılbaşı':'Nieuwjaarsdag in Turkije. Resmi tatil (officiële vrije dag).',
'Ulusal Egemenlik ve Çocuk Bayramı':'Op 23 april 1920 opende de Turkse Grote Nationale Assemblee (TBMM) in Ankara. Atatürk droeg deze dag op aan de kinderen: kinderen nemen symbolisch posities in, met optochten en voorstellingen op scholen. Officiële vrije dag.',
'Emek ve Dayanışma Günü (1 Mayıs)':'Dag van de Arbeid en solidariteit. Officiële vrije dag in Turkije, met demonstraties en bijeenkomsten.',
"Atatürk'ü Anma, Gençlik ve Spor Bayramı":'Op 19 mei 1919 landde Atatürk in Samsun: het begin van de Turkse Onafhankelijkheidsoorlog. Gevierd als dag van de jeugd en sport, met ceremonies en sportevenementen. Officiële vrije dag.',
'Demokrasi ve Millî Birlik Günü':'Herdenking van de verijdelde staatsgreep van 15 juli 2016 en de slachtoffers (şehitler) die zich ertegen verzetten. Officiële vrije dag.',
'Zafer Bayramı':'Overwinningsdag: herdenking van de beslissende overwinning in de Slag bij Dumlupınar op 30 augustus 1922, onder leiding van Atatürk. Militaire ceremonies, officiële vrije dag.',
'Cumhuriyet Bayramı':'Op 29 oktober 1923 riep Atatürk de Turkse Republiek uit. De grootste nationale feestdag: vlaggen, optochten en vuurwerk. De middag ervoor (arife) is al vrij.',
'Cumhuriyet Bayramı Arifesi':'De dag vóór Cumhuriyet Bayramı. In Turkije is de middag vrij (yarım gün tatil).',
'Atatürk Anma Günü':'Sterfdag van Mustafa Kemal Atatürk (10 november 1938). Om 09:05 gaan in heel Turkije de sirenes en staat het land een minuut stil. Geen vrije dag.',
'Hicri Yılbaşı':'Het begin van het islamitische jaar (1 Muharrem). De jaartelling begint bij de Hicret: de uittocht van de Profeet Mohammed (s.a.v.) van Mekka naar Medina in 622.',
'Aşure Günü':'De 10e dag van Muharrem. Volgens de overlevering is dit onder meer de dag waarop de ark van Nuh (Noach) aan land kwam. In Turkije wordt aşure gekookt, een zoete pudding van granen, peulvruchten en gedroogd fruit, en gedeeld met buren. Ook herdenking van de gebeurtenissen in Kerbela.',
'Mevlid Kandili':'De nacht van de geboorte van de Profeet Mohammed (s.a.v.), 12 Rebiülevvel. Moskeeën zijn verlicht (kandil), er wordt mevlid voorgedragen en extra gebeden. Traditioneel: kandil simidi en elkaar een gezegende kandil wensen (Kandiliniz mübarek olsun).',
'Üç Ayların Başlangıcı':'Begin van de drie heilige maanden Recep, Şaban en Ramazan. Een periode voor extra gebed, vasten, inkeer en goede daden, als voorbereiding op de Ramazan.',
'Regaip Kandili':'De nacht vóór de eerste vrijdag van Recep, de eerste kandil van de üç aylar. Een nacht van gebed, smeekbeden (dua) en het vragen om vergeving. Moskeeën zijn verlicht; veel mensen vasten de dag erna.',
'Miraç Kandili':'De nacht van de İsra en Miraç: de nachtreis van de Profeet Mohammed (s.a.v.) van Mekka naar Jeruzalem (Mescid-i Aksa) en zijn hemelvaart. In deze nacht werden de vijf dagelijkse gebeden voorgeschreven.',
'Berat Kandili':'De nacht van 15 Şaban: de nacht van vergeving en bevrijding (berat). Men bidt, leest de Koran en vraagt om vergeving en zegen voor het komende jaar.',
'İlk teravih & ilk sahur':'De avond vóór de eerste vastendag. Na het isha-gebed wordt in de moskee het eerste teravih-gebed verricht. Vannacht vóór zonsopgang (imsak) eet je de eerste sahur.',
'Ramazan başlangıcı (ilk oruç)':'Begin van de vastenmaand Ramazan. Van zonsopgang (imsak) tot zonsondergang (iftar) wordt niet gegeten en gedronken. Een maand van gebed, Koranlezing, liefdadigheid en samen iftar eten.',
'Kadir Gecesi':'De Nacht van de Beschikking (Leylet-ül Kadir), waarin de Koran voor het eerst werd geopenbaard. Volgens de Koran (soera Al-Qadr) beter dan duizend maanden. Moskeeën zijn de hele nacht vol met gebed en Koranlezing.',
'Ramazan Bayramı Arifesi':'De dag vóór de Ramazan Bayramı (laatste vastendag). In Turkije is de middag vrij. Veel mensen bezoeken de graven van overleden familieleden. Geef de fitre (fitre/zakat al-fitr) vóór het bayramgebed.',
'Ramazan Bayramı':'Ook Şeker Bayramı (Suikerfeest): het einde van de Ramazan. De dag begint met het bayram namazı in de moskee. Daarna familiebezoek, handen kussen van ouderen (el öpmek), snoep en baklava, en kinderen krijgen geld of cadeautjes. In Turkije drie officiële vrije dagen.',
'Kurban Bayramı Arifesi':'De dag vóór de Kurban Bayramı, ook de dag van Arafat tijdens de hadj. Veel mensen vasten deze dag. In Turkije is de middag vrij.',
'Kurban Bayramı':'Het Offerfeest, ter herinnering aan de bereidheid van profeet İbrahim om zijn zoon te offeren. Na het bayramgebed wordt een offerdier (kurban) geslacht; het vlees wordt gedeeld met familie, buren en armen. Valt samen met de hadj in Mekka. In Turkije vier officiële vrije dagen.'};
const infoOf=t=>INFO[t]||INFO[t.replace(/^(Eerste|Tweede) /,'').replace(/ \d\. Gün$/,'')]||'';
let HL;try{HL=new Intl.DateTimeFormat('tr-TR-u-ca-islamic-umalqura',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'})}catch{HL=null}
const hijriLabel=d=>{try{return HL?HL.format(new Date(d+'T12:00:00Z')).replace(/^Hicri\s*/,'').replace(/^0/,'').replace(/\s*(AH|BC)$/,'')+' (Hicri takvim)':''}catch{return ''}};
const fTR=d=>d.toLocaleTimeString('tr-TR',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Istanbul'});
const sortEv=l=>l.sort((a,b)=>new Date(a.start)-new Date(b.start)||(a.kind=='dag'?-1:1));
async function j(u){const r=await fetch(u);if(!r.ok)throw new Error(r.status);return r.json()}
async function loadSoccer(){
  const out=[],seen=new Set();
  await Promise.all(TEAMS.flatMap(T=>T.leagues.map(async([lg,name])=>{
    let d;try{d=await j(`${API}soccer/${lg}/teams/${T.id}/schedule?fixture=true`)}catch{return}
    for(const e of d.events||[]){
      const c=e.competitions?.[0];if(!c||seen.has(e.id))continue;seen.add(e.id);
      const h=c.competitors.find(x=>x.homeAway=='home'),a=c.competitors.find(x=>x.homeAway=='away');
      const bc=[...new Set((c.broadcasts||[]).map(b=>b.media?.shortName||b.names?.join(', ')).filter(Boolean))];
      out.push({id:'s'+e.id,eid:e.id,lg,kind:T.kind,land:T.land||'',comp:name,ch:T.ch||name,start:e.date,title:`${h?.team?.displayName} – ${a?.team?.displayName}`,
        venue:c.venue?.fullName||'',state:c.status?.type?.state||'pre',detail:c.status?.type?.shortDetail||'',
        link:(e.links||[]).find(l=>(l.rel||[]).includes('summary'))?.href||(e.links||[])[0]?.href||'',home:h?.team?.displayName||'',away:a?.team?.displayName||'',
        score:c.status?.type?.state!='pre'?`${h?.score?.displayValue??h?.score??''}–${a?.score?.displayValue??a?.score??''}`:'',espn:bc});
    }
  })));
  return out;
}
async function loadUfc(){
  const now=new Date(),end=new Date(now.getTime()+75*864e5),from=new Date(now.getTime()-864e5);
  const d=await j(`${API}mma/ufc/scoreboard?dates=${ymd(from)}-${ymd(end)}&limit=100`);
  return (d.events||[]).map(e=>{
    const cs=[...e.competitions].sort((a,b)=>new Date(a.date)-new Date(b.date));
    const main=cs[cs.length-1],mainStart=main?.date||e.date;
    const fights=cs.map(c=>({t:c.date,seg:c.date==mainStart?'Main card':'Voorprogramma',w:c.type?.abbreviation||'',
      a:(c.competitors||[]).sort((x,y)=>x.order-y.order).map(x=>({n:x.athlete?.displayName,f:x.athlete?.flag?.alt,r:x.records?.[0]?.summary,win:x.winner})),
      st:c.status?.type?.shortDetail||''})).reverse();
    const bc=[...new Set(cs.flatMap(c=>(c.broadcasts||[]).flatMap(b=>b.names||[])))];
    const live=cs.some(c=>c.status?.type?.state=='in'),done=cs.every(c=>c.status?.type?.state=='post');
    return {id:'u'+e.id,eid:e.id,kind:'ufc',comp:'UFC',ch:'UFC',start:mainStart,prelims:e.date,title:e.name,
      headline:main?(main.competitors||[]).map(x=>x.athlete?.displayName).join(' vs '):'',
      venue:e.competitions?.[0]?.venue?.fullName||'',state:live?'in':done?'post':'pre',fights,espn:bc};
  });
}
// Live: stand, doelpunten, kaarten (voetbal) en uitslagen per partij (UFC)
async function loadLive(e){
  const day=ymd(new Date(e.start)),prev=ymd(new Date(new Date(e.start).getTime()-864e5));
  if(e.kind=='ufc'){
    const d=await j(`${API}mma/ufc/scoreboard?dates=${prev}-${day}`);const ev=(d.events||[]).find(x=>x.id==e.eid);if(!ev)return null;
    const cs=ev.competitions||[];
    return {state:cs.some(c=>c.status?.type?.state=='in')?'in':cs.every(c=>c.status?.type?.state=='post')?'post':'pre',
      results:cs.filter(c=>c.status?.type?.completed).map(c=>{const w=(c.competitors||[]).find(x=>x.winner),l=(c.competitors||[]).find(x=>!x.winner);
        const how=(c.details||[]).map(x=>x.type?.text||'').find(t=>/KO|TKO|Submission|Decision|DQ|Draw|No Contest/i.test(t))||'';
        return {id:c.id,w:w?.athlete?.displayName||'',l:l?.athlete?.displayName||'',how:how.replace(/^Unofficial Winner /,''),r:c.status?.period||''}})};
  }
  const d=await j(`${API}soccer/${e.lg}/scoreboard?dates=${day}`);const ev=(d.events||[]).find(x=>x.id==e.eid);if(!ev)return null;
  const c=ev.competitions[0],tm={};for(const x of c.competitors)tm[x.team.id]=x.team.displayName;
  const h=c.competitors.find(x=>x.homeAway=='home'),a=c.competitors.find(x=>x.homeAway=='away');
  return {state:c.status?.type?.state,detail:c.status?.type?.shortDetail||'',score:`${h.score}–${a.score}`,
    plays:(c.details||[]).filter(g=>g.scoringPlay||g.redCard).map(g=>({k:g.scoringPlay?'goal':'rood',min:g.clock?.displayValue||'',team:tm[g.team?.id]||'',
      who:(g.athletesInvolved||[]).map(x=>x.displayName).join(', '),pen:!!g.penaltyKick,og:!!g.ownGoal}))};
}
async function loadSports(){
  const [s,u]=await Promise.allSettled([loadSoccer(),loadUfc()]);
  const cut=Date.now()-6*36e5;
  return sortEv([...(s.value||[]),...(u.value||[])].filter(e=>new Date(e.start).getTime()>cut||e.state=='in'));
}
const emo=e=>e.kind=='ufc'?'🥊':e.kind=='land'?(e.land=='nl'?'🇳🇱⚽':'🇹🇷⚽'):'⚽';
function icsDate(s){return new Date(s).toISOString().replace(/[-:]/g,'').replace(/\.\d+/,'')}
const icsEsc=s=>String(s||'').replace(/[\\;,]/g,m=>'\\'+m).replace(/\n/g,'\\n');
function buildICS(list,chOf=e=>DEF_CH[e.ch]||'Zender onbekend'){
  const L=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Sportwekker//NL','CALSCALE:GREGORIAN','X-WR-CALNAME:Sportwekker','X-WR-TIMEZONE:Europe/Amsterdam','REFRESH-INTERVAL;VALUE=DURATION:PT1H','X-PUBLISHED-TTL:PT1H'];
  for(const e of list.filter(x=>x.state=='pre')){
    if(e.kind=='dag'){const s=e.date.replace(/-/g,''),en=addD(e.date,1).replace(/-/g,''),tg=e.tags.map(t=>TAGN[t]).join(' · ');
      L.push('BEGIN:VEVENT',`UID:${e.date}-${icsEsc(e.title).replace(/[^A-Za-z0-9]/g,'')}@sportwekker`,`DTSTAMP:${icsDate(new Date())}`,`DTSTART;VALUE=DATE:${s}`,`DTEND;VALUE=DATE:${en}`,
        `SUMMARY:${icsEsc((e.tags.includes('isl')?'☪ ':e.tags[0]=='nl'?'🇳🇱 ':'🇹🇷 ')+e.title)}`,`DESCRIPTION:${icsEsc(tg+(e.note?'\n'+e.note:''))}`,'TRANSP:TRANSPARENT',
        'BEGIN:VALARM','ACTION:DISPLAY',`DESCRIPTION:${icsEsc('Morgen: '+e.title)}`,'TRIGGER:-PT15H','END:VALARM','END:VEVENT');continue}
    const dur=e.kind=='ufc'?4*36e5:2*36e5,end=new Date(new Date(e.start).getTime()+dur).toISOString();
    const sum=`${emo(e)} ${e.title}`;
    let desc=`${e.comp} · Zender: ${chOf(e)}`;
    if(e.kind=='ufc')desc+=`\nMain event: ${e.headline}\n`+e.fights.map(f=>`${fT(new Date(f.t))} ${f.a.map(x=>x.n).join(' vs ')} (${f.w})`).join('\n');
    L.push('BEGIN:VEVENT',`UID:${e.id}@sportwekker`,`DTSTAMP:${icsDate(new Date())}`,`DTSTART:${icsDate(e.start)}`,`DTEND:${icsDate(end)}`,
      `SUMMARY:${icsEsc(sum)}`,`LOCATION:${icsEsc(chOf(e)+(e.venue?' · '+e.venue:''))}`,`DESCRIPTION:${icsEsc(desc)}`);
    for(const [m,lab] of ALERTS)L.push('BEGIN:VALARM','ACTION:DISPLAY',`DESCRIPTION:${icsEsc(`Over ${lab}: ${sum} · ${chOf(e)}`)}`,`TRIGGER:-PT${m}M`,'END:VALARM');
    L.push('END:VEVENT');
  }
  L.push('END:VCALENDAR');return L.join('\r\n');
}
G.SW={loadLive,hijriMD:s=>HF?hijri(s):[0,0],infoOf,hijriLabel,fTR,API,TEAMS,DEF_CH,ALERTS,TAGN,fT,fD,dk,ymd,iso,addD,holidays,loadSports,sortEv,buildICS,emo};
})(typeof window!='undefined'?window:globalThis);
