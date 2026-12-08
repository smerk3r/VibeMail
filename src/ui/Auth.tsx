import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Globe2, Mail, ShieldCheck, UserRound } from 'lucide-react';

type Account = { id:number; first_name:string; last_name:string; birth_month:number; birth_year:number; nickname:string; email:string; avatar:string; role:string; created_at:string };
type Props = { onSuccess:(user:Account, token:string)=>void };
const API = (import.meta as any).env?.VITE_API_URL || 'http://127.0.0.1:8000';
const months = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
const labels:Record<string,Record<string,string>> = {
  ru:{welcome:'Добро пожаловать в VibeMail',sub:'Создай аккаунт, чтобы начать пользоваться почтой.',first:'Имя',last:'Фамилия (необязательно)',next:'Далее',back:'Назад',birth:'Когда ты родился?',birthSub:'Укажи месяц и год рождения.',month:'Месяц',year:'Год',nickname:'Никнейм',address:'Адрес VibeMail',password:'Пароль (минимум 8 символов)',check:'Проверить адрес',available:'Адрес свободен',taken:'Такая почта уже занята',create:'Создать аккаунт',login:'Уже есть аккаунт? Войти',register:'Создать аккаунт',email:'Почта',signIn:'Войти',wrong:'Не удалось подключиться к серверу аккаунтов.',language:'Язык',profile:'Создание профиля',birthday:'Дата рождения',account:'Твой адрес',passwordMismatch:'Проверь данные и попробуй ещё раз.',system:'Как в системе',owner:'Специальный адрес владельца',loading:'Проверяем…'},
  en:{welcome:'Welcome to VibeMail',sub:'Create an account to start using your mailbox.',first:'First name',last:'Last name (optional)',next:'Continue',back:'Back',birth:'When were you born?',birthSub:'Choose your birth month and year.',month:'Month',year:'Year',nickname:'Nickname',address:'VibeMail address',password:'Password (at least 8 characters)',check:'Check address',available:'Address is available',taken:'This email is already taken',create:'Create account',login:'Already have an account? Sign in',register:'Create account',email:'Email',signIn:'Sign in',wrong:'Could not connect to the account server.',language:'Language',profile:'Create profile',birthday:'Date of birth',account:'Your address',passwordMismatch:'Check your details and try again.',system:'Use system language',owner:'Reserved owner address',loading:'Checking…'}
};
export default function Auth({onSuccess}:Props) {
  const detected = (navigator.language || 'en').toLowerCase().startsWith('ru') ? 'ru' : 'en';
  const [language,setLanguage]=useState(detected);
  const t=labels[language];
  const [mode,setMode]=useState<'register'|'login'>('register');
  const [step,setStep]=useState(0);
  const [first,setFirst]=useState('');
  const [last,setLast]=useState('');
  const [month,setMonth]=useState('');
  const [year,setYear]=useState('');
  const [nickname,setNickname]=useState('');
  const [local,setLocal]=useState('');
  const [password,setPassword]=useState('');
  const [ownerKey,setOwnerKey]=useState('');
  const [loginEmail,setLoginEmail]=useState('');
  const [available,setAvailable]=useState<boolean|null>(null);
  const [resolvedEmail,setResolvedEmail]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const deviceId=useMemo(()=>{
    const key='vibemail.device-id';
    let id=localStorage.getItem(key);
    if(!id){id=crypto.randomUUID();localStorage.setItem(key,id);}
    return id;
  },[]);
  const years=useMemo(()=>Array.from({length:new Date().getFullYear()-1899},(_,i)=>String(new Date().getFullYear()-i)),[]);
  const email=local.trim().toLowerCase()==='owner'?'owner@vibe.dev':(local.trim()?local.trim().toLowerCase()+'@vibe.new':'');
  async function checkAddress(){
    setBusy(true);setError('');setAvailable(null);
    try{
      const response=await fetch(API+'/auth/check-email?local='+encodeURIComponent(local.trim().toLowerCase()));
      const data=await response.json();
      if(!response.ok) throw new Error(data.detail||t.passwordMismatch);
      setAvailable(data.available);setResolvedEmail(data.email);
      if(!data.available)setError(t.taken);
    }catch(e){setError(e instanceof Error?e.message:t.wrong);}
    finally{setBusy(false);}
  }
  async function submit(){
    setBusy(true);setError('');
    try{
      const payload=mode==='register'
        ? {first_name:first.trim(),last_name:last.trim(),birth_month:Number(month),birth_year:Number(year),nickname:nickname.trim(),email_local:local.trim().toLowerCase(),password,device_id:deviceId,owner_setup_key:local.trim().toLowerCase()==='owner'?ownerKey:''}
        : {email:loginEmail.trim(),password,device_id:deviceId};
      const response=await fetch(API+(mode==='register'?'/auth/register':'/auth/login'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
      const data=await response.json();
      if(!response.ok)throw new Error(data.detail||t.passwordMismatch);
      onSuccess(data.user,data.token);
    }catch(e){setError(e instanceof Error?e.message:t.wrong);}
    finally{setBusy(false);}
  }
  function next(){
    setError('');
    if(step===0&&!first.trim()){setError(t.passwordMismatch);return;}
    if(step===1&&(!month||!year)){setError(t.passwordMismatch);return;}
    if(step===2&&(!/^[a-zA-Z0-9_.-]{3,24}$/.test(nickname)||!/^[a-z0-9._-]{3,32}$/i.test(local)||password.length<8)){setError(t.passwordMismatch);return;}
    if(step<2)setStep(s=>s+1);else void submit();
  }
  return <main className="auth-shell">
    <div className="auth-top"><div className="brand"><div className="brand-mark"><Mail size={21}/></div><span>VibeMail</span></div><div className="auth-language"><Globe2 size={16}/><select aria-label={t.language} value={language} onChange={e=>setLanguage(e.target.value)}><option value={detected}>{t.system}</option><option value="ru">Русский</option><option value="en">English</option></select></div></div>
    <section className="auth-card">
      <div className="auth-progress"><i style={{width:mode==='login'?'100%':((step+1)/3*100)+'%'}}/></div>
      <div className="auth-content" key={mode+'-'+step}>
        <div className="auth-symbol">{mode==='login'?<ShieldCheck size={27}/>:step===0?<UserRound size={27}/>:step===1?<Globe2 size={27}/>:<Mail size={27}/>}</div>
        <h1>{mode==='login'?t.signIn:step===0?t.welcome:step===1?t.birth:t.profile}</h1>
        <p className="auth-sub">{mode==='login'?t.sub:step===0?t.sub:step===1?t.birthSub:t.account}</p>
        {mode==='login'?<div className="auth-fields">
          <label>{t.email}<input value={loginEmail} onChange={e=>setLoginEmail(e.target.value)} placeholder="name@vibe.new" autoComplete="username"/></label>
          <label>{t.password}<input type="password" value={password} onChange={e=>setPassword(e.target.value)} autoComplete="current-password"/></label>
        </div>:step===0?<div className="auth-fields">
          <label>{t.first}<input autoFocus value={first} onChange={e=>setFirst(e.target.value)} maxLength={50} placeholder={t.first}/></label>
          <label>{t.last}<input value={last} onChange={e=>setLast(e.target.value)} maxLength={50} placeholder={t.last}/></label>
        </div>:step===1?<div className="auth-fields auth-birthday">
          <label>{t.month}<select value={month} onChange={e=>setMonth(e.target.value)}><option value="">—</option>{months.map((m,i)=><option key={m} value={i+1}>{language==='ru'?m:new Date(2024,i,1).toLocaleString('en',{month:'long'})}</option>)}</select></label>
          <label>{t.year}<select value={year} onChange={e=>setYear(e.target.value)}><option value="">—</option>{years.map(y=><option key={y}>{y}</option>)}</select></label>
        </div>:<div className="auth-fields">
          <label>{t.nickname}<input value={nickname} onChange={e=>setNickname(e.target.value)} maxLength={24} placeholder="nickname"/></label>
          <label>{t.address}<div className="auth-email"><input value={local} onChange={e=>{setLocal(e.target.value);setAvailable(null);setResolvedEmail('');}} maxLength={32} placeholder="yourname"/><span>@{local.trim().toLowerCase()==='owner'?'vibe.dev':'vibe.new'}</span></div></label>
          <button type="button" className="auth-check" onClick={()=>void checkAddress()} disabled={busy||local.trim().length<3}>{busy?t.loading:t.check}</button>
          {available===true&&<p className="auth-available">✓ {t.available}: {resolvedEmail||email}</p>}
          {local.trim().toLowerCase()==='owner'&&<label>Owner setup key<input type="password" value={ownerKey} onChange={e=>setOwnerKey(e.target.value)} autoComplete="off"/></label>}
          <label>{t.password}<input type="password" value={password} onChange={e=>setPassword(e.target.value)} autoComplete="new-password"/></label>
        </div>}
        {error&&<p className="auth-error">{error}</p>}
        <div className="auth-actions">
          {mode==='register'&&step>0&&<button className="auth-back" onClick={()=>setStep(s=>s-1)}><ArrowLeft size={16}/>{t.back}</button>}
          <button className="auth-next" disabled={busy||(mode==='register'&&step===2&&available===false)} onClick={()=>mode==='login'?void submit():next()}>{busy?t.loading:mode==='login'?t.signIn:step===2?t.create:t.next}<ArrowRight size={17}/></button>
        </div>
        <button className="auth-switch" onClick={()=>{setMode(mode==='register'?'login':'register');setStep(0);setError('');setPassword('');}}>{mode==='register'?t.login:t.register}</button>
        <p className="auth-note"><ShieldCheck size={14}/> {t.owner}: owner@vibe.dev</p>
      </div>
    </section>
    <p className="auth-footer">VibeMail · {t.language}: {navigator.language || 'system'}</p>
  </main>;
}
