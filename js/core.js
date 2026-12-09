/* Edye - Centro de Reportes · núcleo compartido (formatos, filtros, navegación, gráficos SVG) */
(function(){
const D=window.CLEENG;
const $=id=>document.getElementById(id);
const NS='http://www.w3.org/2000/svg';
const pad=n=>String(n).padStart(2,'0');

/* ---------- fechas: siempre MM/DD/YYYY ---------- */
const toDate=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(Date.UTC(y,m-1,d||1))};
const iso=dt=>dt.getUTCFullYear()+'-'+pad(dt.getUTCMonth()+1)+'-'+pad(dt.getUTCDate());
const fmtD=s=>{if(!s)return'';const p=s.split('-');return p[1]+'/'+(p[2]||'01')+'/'+p[0]};
const lastDayOfMonth=s=>{const [y,m]=s.split('-').map(Number);return iso(new Date(Date.UTC(y,m,0)))};
const parseMDY=t=>{const m=/^\s*(\d{1,2})\/(\d{1,2})\/(\d{4})\s*$/.exec(t||'');if(!m)return null;const dt=new Date(Date.UTC(+m[3],+m[1]-1,+m[2]));if(dt.getUTCMonth()!==+m[1]-1)return null;return iso(dt)};
const addDays=(s,n)=>{const d=toDate(s);d.setUTCDate(d.getUTCDate()+n);return iso(d)};
const weekStart=s=>{const d=toDate(s);const w=(d.getUTCDay()+6)%7;d.setUTCDate(d.getUTCDate()-w);return iso(d)};

/* ---------- números ---------- */
const nf0=new Intl.NumberFormat('es-US',{maximumFractionDigits:0});
const nf2=new Intl.NumberFormat('es-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const fmtN=v=>v==null||isNaN(v)?'—':nf0.format(v);
const fmtUSD=v=>v==null||isNaN(v)?'—':(v<0?'-':'')+'$'+nf2.format(Math.abs(v));
const fmtUSD0=v=>v==null||isNaN(v)?'—':(v<0?'-':'')+'$'+nf0.format(Math.abs(v));
const fmtPct=(v,dec=1)=>v==null||isNaN(v)?'—':(v*100).toFixed(dec)+'%';
const fmtSigned=(v,f=fmtN)=>v==null||isNaN(v)?'—':(v>0?'+':'')+f(v);
const compact=v=>{const a=Math.abs(v);if(a>=1e6)return (v/1e6).toFixed(1).replace('.0','')+'M';if(a>=1e3)return (v/1e3).toFixed(a>=1e4?0:1).replace('.0','')+'K';return nf0.format(v)};

/* ---------- Roku Pay: ventas directas del canal EDYE en Roku (no pasan por Cleeng) ----------
   Fuente: Roku · Sales Activity Report (js/roku.js). Se suma a los datos de Cleeng como la plataforma "Roku Pay".
   Activos = compras (pagadas + pruebas) de los últimos 30 días; MRR = monto bruto de esas compras en USD;
   altas = cambio en activos + bajas; bajas = cancelaciones; ingresos = parte de Edye (80 %), en USD. */
const ROKU_PLAT='Roku Pay';
const RK_ISO={AR:'Argentina',BO:'Bolivia',BR:'Brazil',CL:'Chile',CO:'Colombia',CR:'Costa Rica',CU:'Cuba',DO:'Dominican Republic',EC:'Ecuador',SV:'El Salvador',GT:'Guatemala',HN:'Honduras',MX:'Mexico',NI:'Nicaragua',PA:'Panama',PY:'Paraguay',PE:'Peru',PR:'Puerto Rico',UY:'Uruguay',VE:'Venezuela',US:'United States',CA:'Canada'};
const RK=(window.ROKU&&window.ROKU.rows&&window.ROKU.rows.length)?window.ROKU:null;
const RKT=new Map(); // fecha -> totales Roku Pay del día
(function mergeRoku(){
  if(!RK)return;
  const addD=(s,n)=>iso(new Date(toDate(s).getTime()+n*864e5));
  const lastData=D.mrr[D.mrr.length-1][0],end=lastData>RK.last?lastData:RK.last,valid=addD(RK.first,29);
  const days=[];for(let d=RK.first;d<=end;d=addD(d,1))days.push(d);
  const byC=new Map();RK.rows.forEach(r=>{if(!byC.has(r[1]))byC.set(r[1],new Map());byC.get(r[1]).set(r[0],r)});
  const G=D.geo||null;if(G&&!G.platforms.includes(ROKU_PLAT))G.platforms.push(ROKU_PLAT);
  const pi=G?G.platforms.indexOf(ROKU_PLAT):-1,g0=G&&G.active.length?G.active.reduce((a,x)=>x[0]<a?x[0]:a,'9999'):null;
  const ci=c=>{const n=RK_ISO[c]||'';let i=G.countries.indexOf(n);if(i<0){G.countries.push(n);i=G.countries.length-1}return i};
  byC.forEach((m,c)=>{
    const idx=G?ci(c):-1;let w=0,wm=0,prev=0,prevM=0;const q=[];
    days.forEach(d=>{
      const r=m.get(d);let a=r?r[2]+r[3]:0,am=r?r[5]:0;w+=a;wm+=am;q.push([a,am]);if(q.length>30){const o=q.shift();w-=o[0];wm-=o[1]}
      const act=d>RK.last?prev:w,mrr=d>RK.last?prevM:wm,ch=d>RK.last?0:(r?r[4]:0);
      const nw=d===RK.first?0:Math.max(0,act-prev+ch);prev=act;prevM=mrr;
      if(d<valid)return;
      let t=RKT.get(d);if(!t){t={act:0,mrr:0,nw:0,ch:0,tx:0,rev:0};RKT.set(d,t)}
      t.act+=act;t.mrr+=mrr;t.nw+=nw;t.ch+=ch;if(d<=RK.last&&r){t.tx+=r[2]+r[3];t.rev+=r[6]}
      if(G&&g0&&d>=g0){if(act)G.active.push([d,idx,pi,act,act]);if(nw||ch)G.mov.push([d,idx,pi,nw,ch,0,0,0])}
    });
  });
  if(G){G.active.sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);G.mov.sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0)}
  // completa fechas faltantes dentro del rango de cada serie y suma Roku Pay
  const fill=(rows,mk)=>{if(!rows.length)return rows;const have=new Set(rows.map(r=>r[0]));const a=rows[0][0],b=rows[rows.length-1][0];
    RKT.forEach((t,d)=>{if(d>=a&&d<=b&&!have.has(d))rows.push(mk(d))});rows.sort((x,y)=>x[0]<y[0]?-1:x[0]>y[0]?1:0);return rows};
  const at=d=>RKT.get(d);
  fill(D.activeSubscribers,d=>[d,0]).forEach(r=>{const t=at(r[0]);if(t)r[1]=(r[1]||0)+t.act});
  fill(D.activeSubscriptions,d=>[d,0]).forEach(r=>{const t=at(r[0]);if(t)r[1]=(r[1]||0)+t.act});
  fill(D.subscriberMovement,d=>[d,0,0,0,0]).forEach(r=>{const t=at(r[0]);if(t){r[1]=(r[1]||0)+t.nw;r[3]=(r[3]||0)-t.ch;r[4]=(r[4]||0)+t.nw-t.ch}});
  fill(D.subscriptionMovement,d=>[d,0,0,0]).forEach(r=>{const t=at(r[0]);if(t){r[1]=(r[1]||0)+t.nw;r[2]=(r[2]||0)-t.ch;r[3]=(r[3]||0)+t.nw-t.ch}});
  fill(D.transactions,d=>[d,0,0]).forEach(r=>{const t=at(r[0]);if(t){r[1]=(r[1]||0)+t.tx;r[2]=(r[2]||0)+t.rev}});
  D.atv=D.transactions.map(r=>[r[0],r[1]?r[2]/r[1]:null]);
  D.mrr.forEach(r=>{const t=at(r[0]);if(t)r[1]=(r[1]||0)+t.mrr});
  (D.churn||[]).forEach(r=>{let b=0;RKT.forEach((t,d)=>{if(d.slice(0,7)===r[0])b+=t.ch});const st=at(addD(r[0]+'-01',-1));
    r[2]=(r[2]||0)+b;r[3]=(r[3]||0)+(st?st.act:0);r[1]=r[3]?r[2]/r[3]:null});
})();

/* ---------- estado de filtros ---------- */
const S={preset:'all',from:null,to:null,gran:'day',noMig:true,ctry:'',plat:[],camp:[]};
const MIG_DAYS=new Set(['2026-08-18','2026-08-24','2026-08-25','2026-08-26']);
const LAST=D.mrr[D.mrr.length-1][0]; // último día con datos
const START='2026-08-23'; // inicio del reporte (opción "Todo (desde el 08/23/2026)")
const MES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const fmtLong=s=>{const p=s.split('-');return (+p[2])+' de '+MES[+p[1]-1]+' '+p[0]};
function range(){
  if(S.preset==='all')return [START,LAST];
  if(S.preset==='custom')return [S.from,S.to||LAST];
  return [addDays(LAST,-(+S.preset-1)),LAST];
}
const inRange=(d,[a,b])=>(!a||d>=a)&&(!b||d<=b);
const monthIn=ym=>{const [a,b]=range();const s=ym+'-01',e=lastDayOfMonth(s);return (!a||e>=a)&&(!b||s<=b)};
function readURL(){try{const q=new URLSearchParams(location.search);const p=q.get('p');if(p&&/^(all|7|30|90|custom)$/.test(p))S.preset=p;
  const f=q.get('from'),t=q.get('to');if(/^\d{4}-\d{2}-\d{2}$/.test(f||''))S.from=f;if(/^\d{4}-\d{2}-\d{2}$/.test(t||''))S.to=t;
  const g=q.get('g');if(/^(day|week|month)$/.test(g||''))S.gran=g;const c=q.get('c');if(c&&GEO&&GEO.countries.includes(c))S.ctry=c;const cm=q.get('cm');if(cm&&D.campaigns)S.camp=cm.split('|').filter(x=>D.campaigns.some(c=>c[0]===x));const pl=q.get('pl');if(pl&&GEO)S.plat=pl.split('|').filter(x=>GEO.platforms.includes(x===PLAT_NONE?'':x)).map(x=>x===PLAT_NONE?'':x)}catch(_){}}
function syncURL(){const q=new URLSearchParams();if(S.preset!=='all')q.set('p',S.preset);if(S.preset==='custom'){if(S.from)q.set('from',S.from);if(S.to)q.set('to',S.to)}if(S.gran!=='day')q.set('g',S.gran);if(S.ctry)q.set('c',S.ctry);if(S.camp.length)q.set('cm',S.camp.join('|'));if(S.plat.length)q.set('pl',S.plat.map(x=>x===''?PLAT_NONE:x).join('|'));
  const qs=q.toString()?('?'+q.toString()):'';try{history.replaceState(null,'',location.pathname+qs+location.hash)}catch(_){}
  document.querySelectorAll('a[href]').forEach(a=>{const h=a.getAttribute('href');const m=/^([a-z]+\.html)(\?[^#]*)?(#.*)?$/.exec(h);if(m)a.setAttribute('href',m[1]+qs+(m[3]||''))})}
function filt(rows,flow){const r=range();return rows.filter(x=>inRange(x[0],r)&&!(flow&&S.noMig&&MIG_DAYS.has(x[0])))}

/* agregación por granularidad. agg: 'sum' | 'last' | 'avg' por columna */
function group(rows,aggs){
  if(S.gran==='day')return rows.map(r=>({key:r[0],label:fmtD(r[0]),tip:fmtD(r[0]),vals:r.slice(1)}));
  const keyOf=S.gran==='week'?weekStart:(s=>s.slice(0,7)+'-01');
  const m=new Map();
  rows.forEach(r=>{const k=keyOf(r[0]);if(!m.has(k))m.set(k,{rows:[]});m.get(k).rows.push(r)});
  return [...m.entries()].sort((a,b)=>a[0]<b[0]?-1:1).map(([k,g])=>{
    const vals=aggs.map((a,i)=>{const col=g.rows.map(r=>r[i+1]).filter(v=>v!=null);if(!col.length)return null;
      if(a==='last')return g.rows[g.rows.length-1][i+1];if(a==='avg')return col.reduce((s,v)=>s+v,0)/col.length;return col.reduce((s,v)=>s+v,0)});
    const end=S.gran==='week'?addDays(k,6):lastDayOfMonth(k);
    const first=g.rows[0][0],last=g.rows[g.rows.length-1][0];
    return {key:k,label:fmtD(k),tip:fmtD(first)+' – '+fmtD(last),vals};
  });
}
const granName=()=>({day:'por día',week:'por semana',month:'por mes'})[S.gran];

/* ---------- navegación flotante ---------- */
function deepLink(){
  /* links directos: ...#usuarios/churn abre esa página y sección; ...#glosario va a la sección de esta página */
  let h='';try{h=decodeURIComponent(location.hash.slice(1))}catch(e){return}
  if(!h)return;
  const m=h.match(/^(usuarios|paises|conversiones|ingresos|campanas|consumo)(?:\/([\w-]+))?$/);
  if(m){const a=document.createElement('a');a.href=m[1]+'.html'+(m[2]?'#'+m[2]:'');a.style.display='none';document.body.appendChild(a);a.click();return}
  if(!/^[\w-]+$/.test(h))return;
  const go=n=>{const el=document.getElementById(h);if(el){el.scrollIntoView({block:'start'});const l=document.querySelector('nav a[href="#'+h+'"]');if(l)document.querySelectorAll('nav a[href^="#"]').forEach(x=>x.classList.toggle('on',x===l))}else if(n<10)setTimeout(()=>go(n+1),300)};
  setTimeout(()=>go(0),350);
}
function scrollHints(){
  /* tablas anchas en celular: aviso "Desliza" que se oculta al llegar al final */
  document.querySelectorAll('.heat,#tb,.card,.tw,.tblwrap').forEach(b=>{
    const cs=getComputedStyle(b);if(!/auto|scroll/.test(cs.overflowX))return;
    const need=b.scrollWidth>b.clientWidth+4;let h=b.previousElementSibling;
    if(!(h&&h.classList.contains('shint'))){if(!need)return;h=document.createElement('div');h.className='shint';h.innerHTML='<span>Desliza para ver más</span> <b>→</b>';b.parentNode.insertBefore(h,b);
      b.addEventListener('scroll',()=>h.classList.toggle('end',b.scrollLeft+b.clientWidth>=b.scrollWidth-6),{passive:true})}
    h.style.display=need?'':'none';
  });
}
setTimeout(scrollHints,1200);addEventListener('resize',()=>setTimeout(scrollHints,200));document.addEventListener('click',()=>setTimeout(scrollHints,350));
function initNav(){
  const nav=$('nav');setTimeout(deepLink,0);if(!nav)return;let lock=0;
  /* celular: el menú se vuelve un desplegable con la sección actual */
  const tog=document.createElement('button');tog.type='button';tog.className='navtog';tog.setAttribute('aria-expanded','false');
  const cur=()=>{const a=nav.querySelector('a.on[href^="#"]')||nav.querySelector('a[href^="#"]');tog.innerHTML='<span class="nt-l">Secciones</span><span class="nt-c">'+(a?a.textContent:'')+'</span><span class="nt-a" aria-hidden="true"></span>'};
  nav.prepend(tog);cur();
  tog.addEventListener('click',e=>{e.stopPropagation();const o=nav.classList.toggle('open');tog.setAttribute('aria-expanded',o)});
  document.addEventListener('click',e=>{if(!nav.contains(e.target))nav.classList.remove('open')});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')nav.classList.remove('open')});
  nav.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{nav.classList.remove('open');setTimeout(cur,0)}));
  new MutationObserver(cur).observe(nav,{subtree:true,attributes:true,attributeFilter:['class']});
  nav.querySelectorAll('a[href^="#"]').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();lock=Date.now()+1200;nav.querySelectorAll('a[href^="#"]').forEach(x=>x.classList.toggle('on',x===a));const el=document.getElementById(a.getAttribute('href').slice(1));if(el)el.scrollIntoView({behavior:'smooth',block:'start'})}));
  if('IntersectionObserver' in window){const io=new IntersectionObserver(es=>{if(Date.now()<lock)return;es.forEach(en=>{if(en.isIntersecting)nav.querySelectorAll('a[href^="#"]').forEach(a=>{const on=a.getAttribute('href')==='#'+en.target.id;a.classList.toggle('on',on);if(on&&nav.scrollWidth>nav.clientWidth)nav.scrollTo({left:a.offsetLeft-20,behavior:'smooth'})})})},{rootMargin:'-35% 0px -60% 0px'});document.querySelectorAll('[data-sec]').forEach(x=>io.observe(x))}
}


/* ---------- país y plataforma (ChurnIQ Studio) ---------- */
const GEO=D.geo||null;
// Solo países de Latinoamérica (se usa en Países y Plataformas)
const LATAM=new Set(['Argentina','Bolivia','Brazil','Chile','Colombia','Costa Rica','Cuba','Dominican Republic','Ecuador','El Salvador','Guatemala','Haiti','Honduras','Mexico','Nicaragua','Panama','Paraguay','Peru','Puerto Rico','Uruguay','Venezuela']);
function latamOnly(){if(!GEO)return;const keep=GEO.countries.map((c,i)=>LATAM.has(c)?i:-1).filter(i=>i>=0),mp=new Map(keep.map((o,n)=>[o,n]));
  const fix=a=>a.filter(r=>mp.has(r[1])).map(r=>{r=r.slice();r[1]=mp.get(r[1]);return r});
  GEO.countries=keep.map(i=>GEO.countries[i]);GEO.active=fix(GEO.active);GEO.mov=fix(GEO.mov);if(S.ctry&&!LATAM.has(S.ctry))S.ctry=''}const PLAT_NONE='sin-canal';
const PLAT_ES={'':'Sin canal','Custom (API driven)':'Custom API','Web':'Web','Apple':'Apple (iOS / tvOS)','Android':'Android','Roku':'Roku (vía Cleeng)','Roku Pay':'Roku Pay (directo)','Amazon':'Amazon'};
const PLAT_COL={'Roku Pay':'#B48CE6','Custom (API driven)':'#214099','Web':'#4084C5','Apple':'#08114D','Android':'#2E9E6A','Roku':'#7B4FB5','Amazon':'#F39C12','':'#9AA3BD'};
const CTRY={'Argentina':['AR','Argentina'],'Bolivia':['BO','Bolivia'],'Cuba':['CU','Cuba'],'Ecuador':['EC','Ecuador'],'Honduras':['HN','Honduras'],'Nicaragua':['NI','Nicaragua'],'Panama':['PA','Panamá'],'Paraguay':['PY','Paraguay'],'Peru':['PE','Perú'],'Puerto Rico':['PR','Puerto Rico'],'Uruguay':['UY','Uruguay'],'Venezuela':['VE','Venezuela'],'Canada':['CA','Canadá'],'Brazil':['BR','Brasil'],'Chile':['CL','Chile'],'Colombia':['CO','Colombia'],'Costa Rica':['CR','Costa Rica'],'Dominican Republic':['DO','República Dominicana'],'El Salvador':['SV','El Salvador'],'Guatemala':['GT','Guatemala'],'Israel':['IL','Israel'],'Macedonia [FYROM]':['MK','Macedonia del Norte'],'Mexico':['MX','México'],'Philippines':['PH','Filipinas'],'Spain':['ES','España'],'United States':['US','Estados Unidos']};
const ctryEs=c=>(CTRY[c]||[null,c||'Sin país'])[1];const ctryIso=c=>(CTRY[c]||[null])[0];
const platEs=p=>PLAT_ES[p]!=null?PLAT_ES[p]:p;const platCol=p=>PLAT_COL[p]||'#9AA3BD';
const geoOn=()=>!!(S.ctry||S.plat.length);
const geoOk=(c,p)=>(!S.ctry||GEO.countries[c]===S.ctry)&&(!S.plat.length||S.plat.includes(GEO.platforms[p]));
const geoLabel=()=>[S.ctry?ctryEs(S.ctry):'',S.plat.length?S.plat.map(platEs).join(', '):''].filter(Boolean).join(' · ');
/* filas geo filtradas por fecha (y opcionalmente sin cargas masivas) y por país/plataforma */
function geoRows(kind,flow,ignoreGeo){if(!GEO)return[];const r=range();return GEO[kind].filter(x=>inRange(x[0],r)&&!(flow&&S.noMig&&MIG_DAYS.has(x[0]))&&(ignoreGeo||geoOk(x[1],x[2])))}
/* series diarias con el mismo formato que las globales */
function geoActiveSeries(){const m=new Map();geoRows('active').forEach(x=>{const v=m.get(x[0])||[x[0],0,0];v[1]+=x[3];v[2]+=x[4];m.set(x[0],v)});return [...m.values()].sort((a,b)=>a[0]<b[0]?-1:1)}
function geoMovSeries(){const m=new Map();geoRows('mov',1).forEach(x=>{const v=m.get(x[0])||[x[0],0,0,0,0,0,0];v[1]+=x[3];v[2]+=x[7];v[3]-=x[4];v[5]+=x[6];v[6]+=x[5];m.set(x[0],v)});const out=[...m.values()].sort((a,b)=>a[0]<b[0]?-1:1);out.forEach(v=>v[4]=v[1]+v[2]+v[3]);return out}
/* mapa de calor: rows [{label,color?}], cols [{label,tip}], vals[r][c] */
function heat(host,o){host=typeof host==='string'?$(host):host;
  if(!o.rows.length||!o.cols.length){host.innerHTML='<div class="empty">Sin datos para esta combinación de filtros.</div>';return}
  let mx=0;o.vals.forEach(r=>r.forEach(v=>{if(v!=null&&isFinite(v))mx=Math.max(mx,Math.abs(v))}));
  const f=o.fmt||fmtN,lg=o.log!==false;const t=v=>!v||!mx?0:(lg?Math.log1p(Math.abs(v))/Math.log1p(mx):Math.abs(v)/mx);
  const stops=o.neg?[[253,236,238],[243,119,128],[176,40,52]]:[[238,243,252],[120,160,222],[16,36,120]];
  const col=v=>{if(v==null)return '#fff';if(!v)return '#F7F8FB';const k=Math.max(.06,t(v));const [a,b,w]=k<.5?[stops[0],stops[1],k*2]:[stops[1],stops[2],(k-.5)*2];return 'rgb('+a.map((x,i)=>Math.round(x+(b[i]-x)*w)).join(',')+')'};
  const show=o.showVals!=null?o.showVals:o.cols.length<=14;
  let h='<div class="heat"><table><thead><tr><th class="rh">'+(o.corner||'')+'</th>'+o.cols.map(c=>'<th><span>'+c.label+'</span></th>').join('')+(o.total?'<th class="tot">'+o.total+'</th>':'')+'</tr></thead><tbody>';
  o.rows.forEach((r,i)=>{h+='<tr><th class="rh">'+(r.color?'<i style="background:'+r.color+'"></i>':'')+r.label+'</th>'+o.cols.map((c,j)=>{const v=o.vals[i][j];const dark=v&&t(v)>.55;
    return '<td data-r="'+i+'" data-c="'+j+'" style="background:'+col(v)+';color:'+(dark?'#fff':'#08114D')+'">'+(show&&v?(o.cellFmt||compact)(v):'')+'</td>'}).join('')+(o.total?'<td class="tot">'+(o.rowTotal?o.rowTotal(i):'')+'</td>':'')+'</tr>'});
  if(o.colTotal){h+='<tr class="csep"><td colspan="'+(o.cols.length+1+(o.total?1:0))+'"></td></tr><tr class="ctot"><th class="rh">'+(o.colTotalLabel||'Total')+'</th>'+o.cols.map((c,j)=>'<td>'+(o.cellFmt||compact)(o.vals.reduce((a,r)=>a+(r[j]||0),0))+'</td>').join('')+(o.total?'<td class="tot">'+(o.grandTotal||'')+'</td>':'')+'</tr>'}
  h+='</tbody></table></div><div class="hscale"><span>'+(o.neg?'menos':'menos')+'</span><b style="background:linear-gradient(90deg,'+stops.map(s=>'rgb('+s+')').join(',')+')"></b><span>más</span>'+(lg?'<em>escala logarítmica: permite ver países y plataformas pequeños junto a los grandes</em>':'')+'</div>';
  host.innerHTML=h;host.style.position='relative';const tip=document.createElement('div');tip.className='tip';host.appendChild(tip);
  host.querySelector('tbody').addEventListener('mousemove',e=>{const td=e.target.closest('td[data-r]');if(!td){tip.style.display='none';return}const i=+td.dataset.r,j=+td.dataset.c;
    tip.innerHTML='<b>'+o.rows[i].label+'</b><br>'+(o.cols[j].tip||o.cols[j].label)+'<br>'+(o.metric||'Valor')+': <b>'+f(o.vals[i][j])+'</b>'+(o.extra?o.extra(i,j):'');tip.style.display='block';
    const hr=host.getBoundingClientRect(),cr=td.getBoundingClientRect();let x=cr.left-hr.left+cr.width+8;if(x+tip.offsetWidth>hr.width)x=cr.left-hr.left-tip.offsetWidth-8;tip.style.left=Math.max(0,x)+'px';tip.style.top=(cr.top-hr.top)+'px'});
  host.querySelector('tbody').addEventListener('mouseleave',()=>tip.style.display='none');
  host.querySelector('tbody').addEventListener('click',e=>e.target.dispatchEvent(new MouseEvent('mousemove',{bubbles:true,clientX:e.clientX,clientY:e.clientY})));
}

/* ---------- barra de filtros ---------- */
function initFilters(onChange,opts={}){
  const host=$('filters');if(!host)return;readURL();
  host.innerHTML=`<div class="wrap"><div class="fbar">
    <div class="f"><label>Periodo</label><select id="fPreset"><option value="all">Todo (desde el 08/23/2026)</option><option value="7">Últimos 7 días</option><option value="30">Últimos 30 días</option><option value="90">Últimos 90 días</option><option value="custom">Personalizado…</option></select></div>
    <div class="f custom" id="fFromW"><label>Desde (MM/DD/YYYY)</label><input id="fFrom" placeholder="MM/DD/YYYY" inputmode="numeric"></div>
    <div class="f custom" id="fToW"><label>Hasta (MM/DD/YYYY)</label><input id="fTo" placeholder="MM/DD/YYYY" inputmode="numeric"></div>
    ${opts.geo&&GEO?`<div class="f"><label>País</label><select id="fCtry"><option value="">Todos los países</option>${GEO.countries.map(c=>[c,ctryEs(c)]).sort((a,b)=>a[1].localeCompare(b[1],'es')).map(([c,l])=>`<option value="${c}">${l}</option>`).join('')}</select></div>
    <div class="f"><label>Plataforma</label><div class="dd" id="fPlat"><button type="button" class="ddb" id="fPlatB">Todas las plataformas</button><div class="ddp"><label class="all"><input type="checkbox" data-p="*">Todas</label>${GEO.platforms.map(p=>`<label><input type="checkbox" data-p="${p===''?PLAT_NONE:p}"><i style="background:${platCol(p)}"></i>${platEs(p)}</label>`).join('')}</div></div></div>`:''}
    ${opts.camp?`<div class="f"><label>Campaña</label><div class="dd" id="fCamp"><button type="button" class="ddb" id="fCampB">Todas las campañas</button><div class="ddp"><label class="all"><input type="checkbox" data-v="*">Todas</label>${opts.camp.map(c=>`<label><input type="checkbox" data-v="${c.v}"><i style="background:${c.color}"></i>${c.label}</label>`).join('')}</div></div></div>`:''}
  </div><div class="showing" id="showing"></div></div>`;
  if(!opts.noGran){const k=$('kpis'),g=document.createElement('div');g.className='granbar';g.innerHTML='<label>Agrupar</label><div class="seg" id="fGran"><button data-g="day" class="on">Día</button><button data-g="week">Semana</button><button data-g="month">Mes</button></div>';if(k)k.after(g);else host.querySelector('.fbar').appendChild(g)}
  const fire=()=>{const [a,b]=range();$('showing').innerHTML='Mostrando datos del <b>'+(a?fmtD(a):'inicio')+'</b> al <b>'+fmtD(b)+'</b>'+(opts.noGran?'':' · <b>'+granName()+'</b>')+(opts.geo&&geoOn()?' · <b class="geo">'+geoLabel()+'</b>':'')+(opts.camp&&S.camp.length?' · <b class="geo">'+S.camp.map(v=>(opts.camp.find(c=>c.v===v)||{label:v}).label).join(', ')+'</b>':'')+(opts.note?'<span class="snote">'+opts.note+'</span>':'');syncURL();onChange()};
  $('fPreset').onchange=e=>{S.preset=e.target.value;const c=S.preset==='custom';$('fFromW').classList.toggle('on',c);$('fToW').classList.toggle('on',c);
    if(c&&!S.from){S.from=addDays(LAST,-29);S.to=LAST;$('fFrom').value=fmtD(S.from);$('fTo').value=fmtD(S.to)}fire()};
  const dt=(id,k)=>$(id).oninput=e=>{const v=parseMDY(e.target.value);e.target.classList.toggle('bad',!v&&e.target.value.length>0);if(v){S[k]=v;fire()}};
  dt('fFrom','from');dt('fTo','to');
  $('fPreset').value=S.preset;if(S.preset==='custom'){$('fFromW').classList.add('on');$('fToW').classList.add('on');if(!S.from)S.from=addDays(LAST,-29);$('fFrom').value=fmtD(S.from);$('fTo').value=fmtD(S.to||LAST)}
  if(!opts.noGran)$('fGran').querySelectorAll('button').forEach(x=>x.classList.toggle('on',x.dataset.g===S.gran));
  if(!opts.noGran)$('fGran').querySelectorAll('button').forEach(b=>b.onclick=()=>{S.gran=b.dataset.g;$('fGran').querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));fire()});
  if(opts.geo&&GEO){const fc=$('fCtry');fc.value=S.ctry;fc.onchange=()=>{S.ctry=fc.value;fire()};
    const dd=$('fPlat'),pb=dd.querySelectorAll('input');const val=b=>b.dataset.p==='*'?null:(b.dataset.p===PLAT_NONE?'':b.dataset.p);
    const paint=()=>{pb.forEach(b=>{const p=val(b);b.checked=p===null?!S.plat.length:S.plat.includes(p)});$('fPlatB').textContent=!S.plat.length?'Todas las plataformas':S.plat.length===1?platEs(S.plat[0]):S.plat.length+' plataformas'};
    pb.forEach(b=>b.onchange=()=>{const p=val(b);if(p===null)S.plat=[];else S.plat=b.checked?[...S.plat,p]:S.plat.filter(x=>x!==p);if(S.plat.length===GEO.platforms.length)S.plat=[];paint();fire()});
    $('fPlatB').onclick=e=>{e.stopPropagation();dd.classList.toggle('open')};dd.querySelector('.ddp').onclick=e=>e.stopPropagation();document.addEventListener('click',()=>dd.classList.remove('open'));document.addEventListener('keydown',e=>{if(e.key==='Escape')dd.classList.remove('open')});paint()}
  if(opts.camp){const dd=$('fCamp'),pb=dd.querySelectorAll('input');const paint=()=>{pb.forEach(b=>b.checked=b.dataset.v==='*'?!S.camp.length:S.camp.includes(b.dataset.v));$('fCampB').textContent=!S.camp.length?'Todas las campañas':S.camp.length===1?(opts.camp.find(c=>c.v===S.camp[0])||{label:S.camp[0]}).label:S.camp.length+' campañas'};
    pb.forEach(b=>b.onchange=()=>{const v=b.dataset.v;if(v==='*')S.camp=[];else S.camp=b.checked?[...S.camp,v]:S.camp.filter(x=>x!==v);if(S.camp.length===opts.camp.length)S.camp=[];paint();fire()});
    $('fCampB').onclick=e=>{e.stopPropagation();document.querySelectorAll('.dd.open').forEach(x=>x!==dd&&x.classList.remove('open'));dd.classList.toggle('open')};dd.querySelector('.ddp').onclick=e=>e.stopPropagation();document.addEventListener('click',()=>dd.classList.remove('open'));document.addEventListener('keydown',e=>{if(e.key==='Escape')dd.classList.remove('open')});paint()}
  fire();
}

/* ---------- gráficos SVG ---------- */
function el(tag,attrs,parent){const e=document.createElementNS(NS,tag);for(const k in attrs)e.setAttribute(k,attrs[k]);if(parent)parent.appendChild(e);return e}
function niceTicks(min,max,n=5){if(min===max){max=min+1}const span=max-min;const step0=span/n;const mag=Math.pow(10,Math.floor(Math.log10(step0)));const step=[1,2,2.5,5,10].map(s=>s*mag).find(s=>span/s<=n)||mag*10;const lo=Math.floor(min/step)*step,hi=Math.ceil(max/step)*step;const t=[];for(let v=lo;v<=hi+step/2;v+=step)t.push(+v.toFixed(10));return t}

/* opts: labels[], tips[], series:[{name,color,values,type:'line'|'area'|'bar',dash}], stacked, yFmt, tipFmt, events:[{key,label}], keys[], height */
function chart(host,o){
  host=typeof host==='string'?$(host):host;host.innerHTML='';host.classList.add('chart');
  const n=o.labels.length;if(!n){host.innerHTML='<div class="empty">Sin datos en el periodo seleccionado.</div>';return}
  const W=Math.max(320,host.clientWidth||800),H=o.height||300,m={l:58,r:16,t:14,b:34};
  const iw=W-m.l-m.r,ih=H-m.t-m.b;
  const svg=el('svg',{viewBox:`0 0 ${W} ${H}`,role:'img'},host);
  const bars=o.series.filter(s=>s.type==='bar');
  let lo=0,hi=0;
  if(o.stacked&&bars.length){for(let i=0;i<n;i++){let p=0,q=0;bars.forEach(s=>{const v=s.values[i]||0;if(v>=0)p+=v;else q+=v});hi=Math.max(hi,p);lo=Math.min(lo,q)}}
  o.series.forEach(s=>{if(o.stacked&&s.type==='bar')return;s.values.forEach(v=>{if(v==null)return;hi=Math.max(hi,v);lo=Math.min(lo,v)})});
  if(o.yMin!=null)lo=Math.min(lo,o.yMin);if(o.yMax!=null)hi=Math.max(hi,o.yMax);
  if(!o.zero&&lo>0&&o.series.every(s=>s.type!=='bar')){let mn=Infinity;o.series.forEach(s=>s.values.forEach(v=>{if(v!=null)mn=Math.min(mn,v)}));lo=mn*0.9}
  const ticks=niceTicks(lo,hi);const y0=ticks[0],y1=ticks[ticks.length-1];
  const Y=v=>m.t+ih-(v-y0)/(y1-y0)*ih;
  const bw=iw/n;const X=i=>m.l+bw*i+bw/2;
  const yf=o.yFmt||compact;
  ticks.forEach(t=>{el('line',{x1:m.l,x2:W-m.r,y1:Y(t),y2:Y(t),stroke:t===0?'#C9D1E6':'#EEF1F8','stroke-width':t===0?1.5:1},svg);const tx=el('text',{x:m.l-8,y:Y(t)+4,'text-anchor':'end'},svg);tx.textContent=yf(t)});
  // x labels
  const step=Math.max(1,Math.ceil(n/Math.floor(iw/86)));
  for(let i=0;i<n;i+=step){const tx=el('text',{x:X(i),y:H-10,'text-anchor':'middle'},svg);tx.textContent=o.labels[i]}
  // events (líneas verticales)
  (o.events||[]).forEach(ev=>{const i=o.keys?o.keys.findIndex(k=>k>=ev.key):-1;if(i<0)return;const x=X(i)-bw/2;el('line',{x1:x,x2:x,y1:m.t,y2:m.t+ih,stroke:'#F37780','stroke-width':1.5,'stroke-dasharray':'4 4'},svg);const tx=el('text',{x:x+6,y:m.t+12,'font-size':11},svg);tx.style.fill='#C33A45';tx.setAttribute('paint-order','stroke');tx.setAttribute('stroke','#fff');tx.setAttribute('stroke-width','4');tx.setAttribute('stroke-linejoin','round');tx.textContent=ev.label;try{if(x+6+tx.getBBox().width>W-m.r){const d=(ev.label.match(/\d\d\/\d\d\/\d{4}/)||[''])[0];tx.textContent=(d?'Llegada '+d:ev.label);if(x+6+tx.getBBox().width>W-m.r&&x-6-tx.getBBox().width>m.l){tx.setAttribute('x',x-6);tx.setAttribute('text-anchor','end')}}}catch(e){}});
  // bars
  if(bars.length){const gap=Math.min(6,bw*0.25);const w=o.stacked?bw-gap:(bw-gap)/bars.length;
    for(let i=0;i<n;i++){let p=0,q=0;bars.forEach((s,j)=>{const v=s.values[i];if(v==null||v===0)return;let ya,yb;
      if(o.stacked){if(v>=0){ya=Y(p+v);yb=Y(p);p+=v}else{ya=Y(q);yb=Y(q+v);q+=v}el('rect',{x:X(i)-w/2,y:ya,width:Math.max(1,w),height:Math.max(1,yb-ya),fill:s.color,rx:Math.min(3,w/3)},svg)}
      else{ya=Y(Math.max(0,v));yb=Y(Math.min(0,v));el('rect',{x:X(i)-(bw-gap)/2+w*j,y:ya,width:Math.max(1,w),height:Math.max(1,yb-ya),fill:s.color,rx:Math.min(3,w/3)},svg)}})}}
  // lines / areas
  o.series.filter(s=>s.type!=='bar').forEach(s=>{let d='',pen=false,first=null,lastX=null;s.values.forEach((v,i)=>{if(v==null){pen=false;return}d+=(pen?'L':'M')+X(i).toFixed(1)+','+Y(v).toFixed(1);if(first==null)first=X(i);lastX=X(i);pen=true});
    if(s.type==='area'&&first!=null){el('path',{d:d+`L${lastX},${Y(Math.max(y0,0))}L${first},${Y(Math.max(y0,0))}Z`,fill:s.color,opacity:.16},svg)}
    el('path',{d,fill:'none',stroke:s.color,'stroke-width':s.width||2.5,'stroke-linejoin':'round','stroke-linecap':'round','stroke-dasharray':s.dash||''},svg);
    if(n<=40)s.values.forEach((v,i)=>{if(v!=null)el('circle',{cx:X(i),cy:Y(v),r:3,fill:'#fff',stroke:s.color,'stroke-width':2},svg)})});
  // tooltip
  const tip=document.createElement('div');tip.className='tip';host.appendChild(tip);
  const guide=el('line',{y1:m.t,y2:m.t+ih,stroke:'#08114D','stroke-width':1,opacity:0},svg);
  const ov=el('rect',{x:m.l,y:m.t,width:iw,height:ih,fill:'transparent'},svg);
  const tf=o.tipFmt||(v=>fmtN(v));
  const move=e=>{const r=svg.getBoundingClientRect();const sx=(e.clientX-r.left)*W/r.width;let i=Math.floor((sx-m.l)/bw);i=Math.max(0,Math.min(n-1,i));
    guide.setAttribute('x1',X(i));guide.setAttribute('x2',X(i));guide.setAttribute('opacity',.25);
    let h='<b>'+(o.tips?o.tips[i]:o.labels[i])+'</b>';o.series.forEach(s=>{const v=s.values[i];h+=`<br><i style="background:${s.color}"></i>${s.name}: <b>${(s.fmt||tf)(v)}</b>`});if(o.extraTip)h+=o.extraTip(i);
    tip.innerHTML=h;tip.style.display='block';const px=X(i)*r.width/W;const tw=tip.offsetWidth;tip.style.left=Math.max(0,Math.min(r.width-tw,px+14>r.width-tw?px-tw-14:px+14))+'px';tip.style.top='10px'};
  ov.addEventListener('mousemove',move);ov.addEventListener('touchstart',e=>move(e.touches[0]),{passive:true});
  ov.addEventListener('mouseleave',()=>{tip.style.display='none';guide.setAttribute('opacity',0)});
  if(o.legend!==false&&o.series.length>1){const lg=document.createElement('div');lg.className='legend';lg.innerHTML=o.series.map(s=>`<span><i style="background:${s.color}"></i>${s.name}</span>`).join('');host.appendChild(lg)}
}

/* barras horizontales */
function hbars(host,items,fmt=fmtN,total){
  host=typeof host==='string'?$(host):host;const max=Math.max(...items.map(i=>i.value),1);
  host.innerHTML=items.map(it=>`<div style="margin:10px 0"><div style="display:flex;justify-content:space-between;font-size:14px;margin-bottom:4px"><span>${it.label}</span><b style="color:var(--navy)">${fmt(it.value)}${it.extra?` <span style="color:var(--muted);font-weight:400">${it.extra}</span>`:''}</b></div><div style="background:var(--bg);border-radius:999px;height:14px;overflow:hidden"><div style="width:${(it.value/max*100).toFixed(1)}%;height:100%;background:${it.color||'var(--blue)'};border-radius:999px;min-width:${it.value>0?4:0}px"></div></div></div>`).join('')+(total?`<div class="hbtot"><span>${total.label||'Total'}</span><b>${fmt(total.value!=null?total.value:items.reduce((a,b)=>a+b.value,0))}${total.extra?` <span>${total.extra}</span>`:''}</b></div>`:'');
}

const kpi=(cls,v,l,s)=>`<div class="kpi ${cls}"><div class="v">${v}</div><div class="l">${l}</div>${s?`<div class="s">${s}</div>`:''}</div>`;

/* redibujar al cambiar tamaño */
let rz;const onResize=fn=>window.addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(fn,150)});

/* sello del encabezado */
function stamp(){const s=$('stamp');if(s)s.textContent='Datos al '+fmtD(LAST)+' · se actualiza todos los días'}

const MIGRATION={key:'2026-08-24',label:'Llegada de suscriptores existentes 08/24/2026'};
const ACCOUNTS={key:'2026-08-18',label:'Llegada de cuentas existentes 08/18/2026'};

window.R={latamOnly,GEO,PLAT_ES,platEs,platCol,ctryEs,ctryIso,geoOn,geoOk,geoLabel,geoRows,geoActiveSeries,geoMovSeries,heat,inRange,weekStart,D,$,S,monthIn,LAST,fmtD,fmtN,fmtUSD,fmtUSD0,fmtPct,fmtSigned,compact,filt,group,range,granName,initNav,initFilters,chart,hbars,kpi,onResize,stamp,MIGRATION,ACCOUNTS,addDays,lastDayOfMonth};
})();
