import React,{useState,useEffect} from 'react';
import {createRoot} from 'react-dom/client';
import {Search,Code,FileText,ShieldCheck,Sun,Moon,Menu,ArrowRight,Mail,Send} from 'lucide-react';
import {T} from './i18n.js';
import {Facebook,Github,X,Instagram} from './icons.jsx';
import Shell from './Dash.jsx';
import Matrix from './Matrix.jsx';
import {EMAIL,SOCIALS,RESOURCES} from './config.js';
import {configured,watch,signIn,logOut} from './auth.js';
import './style.css';

const DASH=['overview','scan','code','history','vulns','explore','news','reports','prefs'];
const PAGES=['home','about','login',...DASH];
const NAV=[['home','nHome'],['scan','nScan'],['reports','nReports'],['about','nAbout']];
const store=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}catch(e){}return null};
const current=()=>{const h=location.hash.slice(1);return PAGES.includes(h)?h:'home'};
const CARDS=[[Search,'c1'],[Code,'c2'],[FileText,'c3'],[ShieldCheck,'c4']];
const ICON={Facebook,GitHub:Github,X,Instagram,Telegram:Send};
const G=()=><svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>;

function App(){
 const[page,setPage]=useState(current),[menu,setMenu]=useState(false),[user,setUser]=useState(undefined),[msg,setMsg]=useState(null);
 const[theme,setTheme]=useState(()=>store('gasha-theme')==='light'?'light':'dark');
 const[lang,setLang]=useState(()=>store('gasha-lang')==='am'?'am':'en');
 const t=k=>T[lang][k];
 useEffect(()=>watch(u=>setUser(u)),[]);
 useEffect(()=>{if(user&&page==='login')location.hash='overview'},[user,page]);
 useEffect(()=>{const f=()=>{setPage(current());setMenu(false);setMsg(null);window.scrollTo(0,0)};addEventListener('hashchange',f);return()=>removeEventListener('hashchange',f)},[]);
 useEffect(()=>{document.documentElement.dataset.theme=theme;store('gasha-theme',theme)},[theme]);
 useEffect(()=>{document.documentElement.lang=lang;document.title=t('brand');store('gasha-lang',lang)},[lang]);
 async function go(k){if(!configured)return setMsg('authSetup');try{await signIn(k)}catch(e){setMsg('authFail')}}
 const protectedPage=DASH.includes(page),gated=protectedPage&&!user,view=gated?'login':page;
 const out=<button className="btn s" type="button" onClick={()=>logOut()}>{t('logout')}</button>;
 return <>
 <Matrix theme={theme}/>
 <header><div className="bar">
  <a className="logo" href="#home" aria-label="GASHA"><img src="/logo.webp" alt="" width="34" height="34"/><span>{t('brand')}</span></a>
  <nav className={menu?'open':''}>{NAV.map(([p,k])=><a key={p} href={'#'+p} className={page===p?'active':''}>{t(k)}</a>)}
   {user?<button className="mob" type="button" onClick={()=>logOut()}>{t('logout')}</button>:<a className="mob" href="#login">{t('login')}</a>}</nav>
  <div className="tools">
   <select value={lang} onChange={e=>setLang(e.target.value)} aria-label="Language"><option value="en">{t('langEn')}</option><option value="am">{t('langAm')}</option></select>
   <button className="ib" type="button" onClick={()=>setTheme(theme==='dark'?'light':'dark')} aria-label={t('themeL')} title={t('themeL')}>{theme==='dark'?<Moon size={16}/>:<Sun size={16}/>}</button>
   {user?out:<a className="btn s" href="#login">{t('login')}</a>}
   <button className="ib" id="menu" type="button" aria-label="Menu" onClick={()=>setMenu(!menu)}><Menu size={16}/></button>
  </div></div></header>
 <main>
 {view==='home'&&<section className="page on">
  <div className="hero"><div>
   <div className="eyebrow">{t('eyebrow')}</div>
   <h1>{t('h1a')} <span className="grad">{t('h1b')}</span></h1>
   <p className="lead">{t('lead')}</p>
   <div className="cta"><a className="btn p" href="#scan">{t('start')} <ArrowRight size={16}/></a><a className="btn" href="#about">{t('more')}</a></div>
  </div><img className="art shieldimg" src="/shield.webp" alt="GASHA shield" width="460" height="460"/></div>
  <div className="cards">{CARDS.map(([I,k])=><div className="card" key={k}><div className="ico"><I/></div><h3>{t(k+'t')}</h3><p>{t(k+'d')}</p></div>)}</div>
 </section>}
 {protectedPage&&user&&<Shell page={page} t={t} lang={lang} setLang={setLang} theme={theme} setTheme={setTheme}/>}
 {view==='about'&&<section className="page on"><div className="wrap">
  <h2>{t('aTitle')}</h2><p className="lead">{t('a1')}</p>
  <div className="panel"><h3>{t('aH')}</h3><p>{t('a2')}</p></div>
  <div className="panel"><h3>{t('aH2')}</h3><p>{t('a3')}</p></div>
 </div></section>}
 {view==='login'&&user===undefined&&gated?null:view==='login'&&<section className="page on"><div className="auth">
  <div className="auth-l"><img src="/logo.webp" alt="" width="84" height="84"/><h2>{t('brand')}</h2><p>{t('fDesc')}</p>
   <ul>{['aBen1','aBen2','aBen3'].map(k=><li key={k}><ShieldCheck size={18}/>{t(k)}</li>)}</ul></div>
  <div className="auth-r"><h2>{t('authTitle')}</h2><p className="lead">{gated?t('need'):t('authSub')}</p>
   <button className="btn prov" type="button" onClick={()=>go('google')}><G/>{t('gG')}</button>
   <button className="btn prov" type="button" onClick={()=>go('facebook')}><Facebook size={20} color="#1877F2"/>{t('gF')}</button>
   <button className="btn prov" type="button" onClick={()=>go('github')}><Github size={20}/>{t('gH')}</button>
   {msg&&<p className="note" role="status">{t(msg)}</p>}
   <p className="fine">{t('authNote')}</p></div>
 </div></section>}
 </main>
 <footer className="foot"><div className="fgrid">
  <div className="fb"><a className="logo" href="#home"><img src="/logo.webp" alt="" width="34" height="34"/><span>{t('brand')}</span></a><p>{t('fDesc')}</p></div>
  <div><h4>{t('fProd')}</h4>{[['home','nHome'],['scan','nScan'],['reports','nReports'],['news','dNews']].map(([p,k])=><a key={p} href={'#'+p}>{t(k)}</a>)}</div>
  <div><h4>{t('fComp')}</h4><a href="#about">{t('nAbout')}</a><a href="#explore">{t('dExplore')}</a></div>
  <div><h4>{t('fRes')}</h4>{RESOURCES.map(([n,u])=><a key={n} href={u} target="_blank" rel="noreferrer">{n}</a>)}</div>
  <div><h4>{t('fContact')}</h4><a href={'mailto:'+EMAIL}>{EMAIL}</a>
   <div className="soc">{SOCIALS.map(([n,u])=>{const I=ICON[n];return <a key={n} href={u} target="_blank" rel="noreferrer" aria-label={n} title={n}><I size={18}/></a>})}</div></div>
 </div><div className="fbar"><span>{t('foot')}</span><span>{t('fAuth')}</span></div></footer>
 </>
}
createRoot(document.getElementById('root')).render(<App/>);
