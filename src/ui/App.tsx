import { useEffect, useMemo, useState } from 'react';
import Auth from './Auth';
import { Archive, AtSign, Bell, ChevronDown, File, Inbox, Mail, Menu, MoreHorizontal, PenSquare, Search, Send, Settings, ShieldAlert, Star, Trash2, X } from 'lucide-react';

type Folder = 'Inbox' | 'Starred' | 'Sent' | 'Drafts' | 'Archive' | 'Spam' | 'Trash';
type Message = { id: number; sender: string; email: string; recipient?: string; subject: string; preview: string; time: string; folder: Folder; unread?: boolean; starred?: boolean };
type Draft = { to: string; subject: string; body: string };
const initial: Message[] = [];
const folders: { name: Folder; icon: typeof Inbox }[] = [{ name: 'Inbox', icon: Inbox }, { name: 'Starred', icon: Star }, { name: 'Sent', icon: Send }, { name: 'Drafts', icon: File }, { name: 'Archive', icon: Archive }, { name: 'Spam', icon: ShieldAlert }, { name: 'Trash', icon: Trash2 }];
const readStoredMessages = (): Message[] => {
  try {
    const raw = localStorage.getItem('vibemail.messages.v2');
    if (raw) { const parsed: unknown = JSON.parse(raw); if (Array.isArray(parsed)) return parsed as Message[]; }
  } catch { /* Use demo messages when local storage is unavailable. */ }
  return initial;
};
type Account = { id:number; first_name:string; last_name:string; nickname:string; email:string; avatar:string; role:string };
export default function App() {
  const [account,setAccount] = useState<Account | null>(null);
  const [authReady,setAuthReady] = useState(false);
  useEffect(() => {
    const token = localStorage.getItem('vibemail.auth-token');
    if (!token) { setAuthReady(true); return; }
    fetch(((import.meta as any).env?.VITE_API_URL || 'http://127.0.0.1:8000') + '/me', { headers: { Authorization: 'Bearer ' + token } })
      .then(async response => { if (!response.ok) throw new Error('Session expired'); return response.json(); })
      .then(data => setAccount(data.user))
      .catch(() => { localStorage.removeItem('vibemail.auth-token'); setAccount(null); })
      .finally(() => setAuthReady(true));
  }, []);
  const [folder, setFolder] = useState<Folder>('Inbox');
  const [messages, setMessages] = useState<Message[]>(readStoredMessages);
  const [selected, setSelected] = useState<number | null>(1);
  const [query, setQuery] = useState('');
  const [compose, setCompose] = useState(false);
  const [settings, setSettings] = useState(false);
  const [profileNickname, setProfileNickname] = useState('');
  const [profileAvatar, setProfileAvatar] = useState('');
  const [profileNotice, setProfileNotice] = useState('');
  const [adminAccounts, setAdminAccounts] = useState<Array<{id:number;nickname:string;email:string;role:string}>>([]);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [draft, setDraft] = useState<Draft>({ to: '', subject: '', body: '' });
  const [dark, setDark] = useState(() => {
    try { const saved = localStorage.getItem('vibemail.theme'); return saved ? saved === 'dark' : (window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false); }
    catch { return false; }
  });
  useEffect(() => { try { localStorage.setItem('vibemail.messages.v2', JSON.stringify(messages)); } catch { /* Storage may be disabled. */ } }, [messages]);
  useEffect(() => { try { localStorage.setItem('vibemail.theme', dark ? 'dark' : 'light'); } catch { /* Storage may be disabled. */ } }, [dark]);
  const visible = useMemo(() => messages.filter(m => (folder === 'Starred' ? m.starred : m.folder === folder) && (m.sender + ' ' + m.email + ' ' + m.subject + ' ' + m.preview).toLowerCase().includes(query.toLowerCase())), [messages, folder, query]);
  const active = messages.find(m => m.id === selected);
  const move = (id: number, to: Folder) => { setMessages(old => old.map(m => m.id === id ? { ...m, folder: to } : m)); setSelected(null); };
  useEffect(() => { if (account) { setProfileNickname(account.nickname); setProfileAvatar(account.avatar || ''); } }, [account]);
  const saveProfile = async () => {
    const token = localStorage.getItem('vibemail.auth-token');
    try {
      const response = await fetch(((import.meta as any).env?.VITE_API_URL || 'http://127.0.0.1:8000') + '/profile', { method:'PATCH', headers:{'Content-Type':'application/json', Authorization:'Bearer '+token}, body:JSON.stringify({nickname:profileNickname,avatar:profileAvatar}) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || 'Could not save profile');
      setAccount(data.user); setProfileNotice('Profile saved on VibeMail server.');
    } catch (e) { setProfileNotice(e instanceof Error ? e.message : 'Could not save profile'); }
  };
  const loadAdminAccounts = async () => {
    const token = localStorage.getItem('vibemail.auth-token');
    try { const response = await fetch(((import.meta as any).env?.VITE_API_URL || 'http://127.0.0.1:8000') + '/admin/accounts', {headers:{Authorization:'Bearer '+token}}); const data=await response.json(); if(!response.ok) throw new Error(data.detail || 'Access denied'); setAdminAccounts(data.accounts); setProfileNotice('Admin account list loaded.'); }
    catch(e) { setProfileNotice(e instanceof Error ? e.message : 'Admin panel unavailable'); }
  };
  const saveDraft = () => {
    if (draft.to.trim() || draft.subject.trim() || draft.body.trim()) {
      setMessages(old => [...old.filter(m => !(m.folder === 'Drafts' && m.id === -1)), { id: -1, sender: 'Draft', email: draft.to, recipient: draft.to, subject: draft.subject || '(no subject)', preview: draft.body, time: 'Now', folder: 'Drafts' }]);
    }
    setDraft({ to: '', subject: '', body: '' }); setCompose(false);
  };
  const sendLocal = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const sent: Message = { id: Date.now(), sender: 'You', email: 'you@local.vibemail', recipient: draft.to, subject: draft.subject || '(no subject)', preview: draft.body, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), folder: 'Sent' };
    setMessages(old => [...old.filter(m => !(m.folder === 'Drafts' && m.id === -1)), sent]);
    setDraft({ to: '', subject: '', body: '' }); setCompose(false); setFolder('Sent'); setSelected(sent.id);
  };
  if (!authReady) return <div className="auth-loading">VibeMail</div>;
  if (!account) return <Auth onSuccess={(user, token) => { localStorage.setItem('vibemail.auth-token', token); setAccount(user); }} />;
  return <div className={dark ? 'app dark' : 'app'}>
    <header className="topbar"><button className="icon-btn mobile-menu" aria-label="Toggle menu" onClick={() => setSidebarOpen(v => !v)}><Menu /></button><div className="brand"><div className="brand-mark"><Mail size={21}/></div><span>VibeMail</span></div><label className="search"><Search size={18}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search mail" /></label><button className="icon-btn" title="Settings" onClick={() => setSettings(true)}><Settings /></button><button className="avatar" title={account.email} onClick={() => { localStorage.removeItem('vibemail.auth-token'); setAccount(null); }}>{account.avatar ? <img src={account.avatar} alt="" /> : account.nickname.slice(0,1).toUpperCase()}</button></header>
    <div className="layout"><aside className={sidebarOpen ? 'sidebar' : 'sidebar sidebar-hidden'}><button className="compose-btn" onClick={() => setCompose(true)}><PenSquare size={18}/> Compose</button><nav>{folders.map(({ name, icon: Icon }) => <button key={name} className={folder === name ? 'nav-item active' : 'nav-item'} onClick={() => { setFolder(name); setSelected(null); }}><Icon size={18}/><span>{name}</span>{name === 'Inbox' && <small>{messages.filter(m => m.folder === 'Inbox' && m.unread).length || ''}</small>}</button>)}</nav><div className="sidebar-bottom"><button className="nav-item" onClick={() => setSettings(true)}><Settings size={18}/> <span>Settings</span></button><div className="storage"><div className="storage-line"><span>Storage</span><span>Local</span></div><div className="storage-track"><i/></div><small>Messages are saved on this device</small></div></div></aside>
    <main className="content"><section className="message-list"><div className="list-heading"><div><h1>{folder}</h1><p>{visible.length} messages</p></div><button className="icon-btn" title="More options"><MoreHorizontal/></button></div>{visible.length ? visible.map(m => <button key={m.id} className={selected === m.id ? 'message selected' : 'message'} onClick={() => { setSelected(m.id); setMessages(old => old.map(x => x.id === m.id ? {...x, unread: false} : x)); }}><span className="sender-row"><b className={m.unread ? 'unread' : ''}>{m.sender}</b><time>{m.time}</time></span><span className="subject">{m.subject}</span><span className="preview">{m.preview}</span></button>) : <div className="empty">No messages here</div>}</section>
    <section className="reader">{active ? <><div className="reader-toolbar"><button className="icon-btn" onClick={() => move(active.id, 'Archive')} title="Archive"><Archive/></button><button className="icon-btn" onClick={() => move(active.id, 'Spam')} title="Report spam"><ShieldAlert/></button><button className="icon-btn" onClick={() => move(active.id, 'Trash')} title="Move to trash"><Trash2/></button><button className="icon-btn" onClick={() => setMessages(old => old.map(m => m.id === active.id ? { ...m, starred: !m.starred } : m))} title={active.starred ? 'Unstar' : 'Star'}><Star fill={active.starred ? 'currentColor' : 'none'}/></button><span className="toolbar-spacer"/><button className="icon-btn" title="Notifications"><Bell/></button></div><article><h2>{active.subject}</h2><div className="sender-detail"><div className="avatar large">{active.sender[0]}</div><div><b>{active.sender}</b><p>{active.email}{active.recipient ? ' · to ' + active.recipient : ''}</p></div><time>{active.time}</time></div><p className="body-copy">{active.preview || '(Empty message)'}</p>{active.folder === 'Sent' && <p className="body-copy muted">Saved in your local Sent folder. Real email delivery is not connected in this preview.</p>}</article></> : <div className="reader-empty"><AtSign size={42}/><h2>Select a message</h2><p>Choose an email to read it here.</p></div>}</section></main></div>
    {compose && <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) saveDraft(); }}><form className="compose-modal" onSubmit={sendLocal}><div className="compose-head">New message<button type="button" className="icon-btn" aria-label="Save draft and close" onClick={saveDraft}><X/></button></div><input required type="email" value={draft.to} onChange={e => setDraft(v => ({ ...v, to: e.target.value }))} placeholder="To"/><input value={draft.subject} onChange={e => setDraft(v => ({ ...v, subject: e.target.value }))} placeholder="Subject"/><textarea value={draft.body} onChange={e => setDraft(v => ({ ...v, body: e.target.value }))} placeholder="Write your message…"/><div className="compose-foot"><button className="send-btn" type="submit">Save to Sent</button><span>Local demo — this does not deliver email</span></div></form></div>}
    {settings && <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setSettings(false); }}><section className="compose-modal settings-modal"><div className="compose-head">VibeMail settings<button className="icon-btn" aria-label="Close settings" onClick={() => setSettings(false)}><X/></button></div><div className="settings-content"><h3>Profile</h3><p>{account.email}</p><label className="profile-label">Nickname<input value={profileNickname} onChange={e=>setProfileNickname(e.target.value)} maxLength={24}/></label><label className="profile-label">Avatar<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{const file=e.target.files?.[0];if(file&&file.size<350000){const reader=new FileReader();reader.onload=()=>setProfileAvatar(String(reader.result||''));reader.readAsDataURL(file);}else if(file){setProfileNotice('Avatar must be smaller than 350 KB.');}}}/></label>{profileAvatar&&<img className="profile-preview" src={profileAvatar} alt="Avatar preview"/>}<button className="send-btn" onClick={()=>void saveProfile()}>Save profile</button>{account.role==='owner'&&<><h3>Owner admin panel</h3><button className="theme-option" onClick={()=>void loadAdminAccounts()}>Load accounts</button>{adminAccounts.map(user=><p key={user.id}>{user.nickname} · {user.email} · {user.role}</p>)}</>}{profileNotice&&<p>{profileNotice}</p>}<h3>Appearance</h3><p>Choose how VibeMail looks on this device.</p><div className="theme-options"><button className={!dark ? 'theme-option chosen' : 'theme-option'} onClick={() => setDark(false)}>Light</button><button className={dark ? 'theme-option chosen' : 'theme-option'} onClick={() => setDark(true)}>Dark</button><button className="theme-option" onClick={() => setDark(window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false)}>System</button></div><h3>Mail service</h3><p>Account registration and profile are stored by the VibeMail account server. Mail delivery requires a separately configured mail server.</p></div></section></div>}
    <footer className="status"><span><span className="status-dot"/> Account connected · VibeMail</span><span>{account.email} · {account.role === 'owner' ? 'OWNER' : account.nickname} <ChevronDown size={13}/></span></footer>
  </div>;
}
