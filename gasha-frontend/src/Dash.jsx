import React,{useState} from 'react';
import {Home,Link2,Code,Clock,ShieldAlert,Compass,FileText,Settings,Globe,AlertTriangle,CheckCircle2,Activity,Lock,Wrench,BookOpen,ArrowRight,ExternalLink,Bug,Shield,BarChart3,Newspaper,PanelLeftClose,PanelLeftOpen} from 'lucide-react';

const GROUPS=[['gMain',[['overview',Home,'dOverview']]],['gScan',[['scan',Link2,'dUrl'],['code',Code,'dCode'],['history',Clock,'dHist']]],['gInsights',[['vulns',ShieldAlert,'dVuln'],['reports',FileText,'nReports'],['news',Newspaper,'dNews'],['explore',Compass,'dExplore']]],['gSys',[['prefs',Settings,'dSettings']]]];
const NEWS=[['n1','https://thehackernews.com/'],['n2','https://krebsonsecurity.com/'],['n3','https://www.bleepingcomputer.com/news/security/'],['n4','https://www.cisa.gov/news-events/cybersecurity-advisories'],['n5','https://owasp.org/blog/']];
const TITLE={overview:'oTitle',scan:'dUrl',code:'dCode',history:'dHist',vulns:'dVuln',explore:'dExplore',news:'dNews',reports:'rTitle',prefs:'dSettings'};
const SUB={overview:'oSub',scan:'sSub',code:'cSub',history:'hSub',vulns:'vSub',explore:'eSub',news:'nwSub',reports:'rSub',prefs:'stSub'};
const LINKS=[['x1',ShieldAlert,'https://owasp.org/www-project-top-ten/'],['x2',Lock,'https://cheatsheetseries.owasp.org/'],['x3',Wrench,'https://owasp.org/projects/'],['x4',BookOpen,'https://portswigger.net/web-security']];
const TOP=['SQL Injection','Cross-Site Scripting (XSS)','Security Misconfiguration','Sensitive Data Exposure','Broken Access Control'];
const SEV=['#5B42FF','#ff3d9a','#287BFF','#19d3c5'];

export default function Shell({page,t,lang,setLang,theme,setTheme}){
 const[col,setCol]=useState(()=>{try{return localStorage.getItem('gasha-side')==='1'}catch(e){return false}});
 const toggle=()=>{setCol(!col);try{localStorage.setItem('gasha-side',col?'0':'1')}catch(e){}};
 const[url,setUrl]=useState(''),[ok,setOk]=useState(false),[note,setNote]=useState(null);
 const Head=({i:I,k})=><h3 className="ph"><I size={18}/>{t(k)}</h3>;
 const Empty=({a,b})=><div className="empty" role="status"><b>{t(a)}</b>{t(b)}</div>;
 const Table=({cols,a='sEmptyT',b='sEmptyD'})=><><div style={{overflowX:'auto'}}><table className="tbl"><thead><tr>{cols.map(c=><th key={c}>{t(c)}</th>)}</tr></thead></table></div><Empty a={a} b={b}/></>;
 function submit(e,code){e.preventDefault();if(!ok)return setNote('sNeed');if(!code&&!/^https?:\/\/.+/i.test(url.trim()))return setNote('sBad');setNote(null)}
 const form=code=><><form className="panel" onSubmit={e=>submit(e,code)}>
  {code?<><label htmlFor="src">{t('sSrc')}</label><input id="src" type="file" multiple/></>:<><label htmlFor="url">{t('sUrl')}</label><input id="url" type="url" placeholder="https://example.com" value={url} onChange={e=>setUrl(e.target.value)}/></>}
  <label className="chk" style={{marginTop:18}}><input type="checkbox" checked={ok} onChange={e=>setOk(e.target.checked)}/><span>{t('sAuth')}</span></label>
  <div className="cta"><button className="btn p" type="submit">{t('start')} <ArrowRight size={16}/></button></div></form>
  <Empty a={note||'sEmptyT'} b={note?'':'sEmptyD'}/></>;
 let body=null;
 if(page==='overview')body=<>
  <div className="metrics">{[['m1',Globe],['m2',AlertTriangle],['m3',CheckCircle2],['m4',Shield]].map(([k,I],n)=><div className={'m m'+n} key={k}><span><I size={18}/>{t(k)}</span><strong>—</strong><small>{t('noData')}</small></div>)}</div>
  <div className="two">
   <div className="panel"><Head i={BarChart3} k="fSev"/><div className="sevbox"><div className="donut"><span>{t('total')}<b>—</b></span></div>
    <div className="leg">{['sv1','sv2','sv3','sv4'].map((k,n)=><div className="row" key={k}><span><i style={{background:SEV[n]}}/>{t(k)}</span><b>—</b></div>)}</div></div></div>
   <div className="panel"><Head i={Activity} k="fAct"/><div className="chart" aria-hidden="true"/></div>
   <div className="panel"><Head i={ShieldAlert} k="fCat"/>{['SQL Injection','XSS','fHdr','TLS/SSL'].map(c=><div className="row" key={c}><span style={{minWidth:130}}>{c==='fHdr'?t(c):c}</span><div className="bar"/><b>—</b></div>)}</div>
   <div className="panel"><Head i={Clock} k="fRecent"/><Table cols={['tD','tS','tI','tDt']}/></div>
  </div></>;
 if(page==='scan')body=form(false);
 if(page==='code')body=form(true);
 if(page==='history')body=<div className="panel"><Table cols={['tD','tS','tDt']}/></div>;
 if(page==='vulns')body=<div className="panel"><Empty a="vEmptyT" b="vEmptyD"/></div>;
 if(page==='reports')body=<><div className="grid3" style={{marginTop:0}}>{['rA','rB','rC'].map(k=><div className="panel" key={k} style={{marginTop:0}}><h3>{t(k)}</h3><p>{t('rNone')}</p></div>)}</div><Empty a="rEmptyT" b="rEmptyD"/></>;
 if(page==='prefs')body=<div className="panel" style={{maxWidth:460}}>
  <label htmlFor="th">{t('theme')}</label><select id="th" style={{width:'100%'}} value={theme} onChange={e=>setTheme(e.target.value)}><option value="dark">{t('night')}</option><option value="light">{t('day')}</option></select>
  <label htmlFor="lg">{t('langL')}</label><select id="lg" style={{width:'100%'}} value={lang} onChange={e=>setLang(e.target.value)}><option value="en">{t('langEn')}</option><option value="am">{t('langAm')}</option></select></div>;
 if(page==='news')body=<><div className="xc" style={{gridTemplateColumns:'repeat(auto-fit,minmax(220px,1fr))'}}>{NEWS.map(([k,u])=><a key={k} href={u} target="_blank" rel="noreferrer"><h3><Newspaper size={20}/>{t(k+'t')}<ExternalLink size={14} style={{marginLeft:'auto'}}/></h3><p>{t(k+'d')}</p></a>)}</div><p className="lead">{t('nwNote')}</p></>;
 if(page==='explore')body=<>
  <div className="xc">{LINKS.map(([k,I,u])=><a key={k} href={u} target="_blank" rel="noreferrer"><h3><I size={20}/>{t(k+'t')}<ExternalLink size={14} style={{marginLeft:'auto'}}/></h3><p>{t(k+'d')}</p></a>)}</div>
  <div className="two">
   <div className="panel"><Head i={Bug} k="xTop"/>{TOP.map(n=><div className="row" key={n}><span>{n}</span></div>)}</div>
   <div className="panel"><Head i={Shield} k="xTips"/>{[1,2,3,4,5].map(n=><div className="tip" key={n}><span className="num">{n}</span><div><b>{t('p'+n+'t')}</b><small>{t('p'+n+'d')}</small></div></div>)}</div>
  </div></>;
 return <section className="page on"><div className="shell" style={{'--sw':col?'68px':'230px'}}>
  <aside className={'side'+(col?' c':'')}>
   <button type="button" className="tg" onClick={toggle} aria-expanded={!col} aria-label={t(col?'expand':'collapse')} title={t(col?'expand':'collapse')}>{col?<PanelLeftOpen size={18}/>:<PanelLeftClose size={18}/>}<span>{t('collapse')}</span></button>
   {GROUPS.map(([g,items])=><div className="grp" key={g}><div className="gl">{t(g)}</div>{items.map(([p,I,k])=><a key={p} href={'#'+p} title={t(k)} aria-label={t(k)} className={page===p?'on':''}><I size={18}/><span>{t(k)}</span></a>)}</div>)}
  </aside>
  <div className="dash"><h2>{t(TITLE[page])}</h2><p className="lead">{t(SUB[page])}</p>{body}</div>
 </div></section>}
