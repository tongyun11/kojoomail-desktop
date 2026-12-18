import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { useStripPosition } from './useStripPosition'
import { api, errText, on, type Boot, type MsgFull, type MsgLite, type DraftIn } from './lib/api'
import { shortTime, validEmail } from './lib/format'
import { mailHtml, textWithSig } from './lib/md'
import './capsule.css'

const icons = {
  pin:'M6 3h12M8 3l-.5 7L5 13v1.5h14V13l-2.5-3L16 3M12 14.5V22',
  inbox:'M3 13l3-8h12l3 8v5a2 2 0 01-2 2H5a2 2 0 01-2-2zM3 13h5l1.5 3h5l1.5-3h5',
  mail: 'M4 4.5h16a2 2 0 012 2v11a2 2 0 01-2 2H4a2 2 0 01-2-2v-11a2 2 0 012-2ZM3 6l8 6a1.7 1.7 0 002 0l8-6',
  down: 'M6 9l6 6 6-6',
  write: 'M12 5H5a2 2 0 00-2 2v12a2 2 0 002 2h12a2 2 0 002-2v-7M10 14l1-4 9-9 3 3-9 9-4 1Z',
  back: 'M14 5l-7 7 7 7',
  main: 'M4 4h16a2 2 0 012 2v12a2 2 0 01-2 2H4a2 2 0 01-2-2V6a2 2 0 012-2ZM9 4v16',
  reply: 'M9 6l-6 6 6 6M3 12h12q6 0 6 6',
  send: 'M21 3L3 10l8 3 3 8 7-18ZM11 13L21 3',
}
function Glyph({name}:{name:keyof typeof icons}) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={icons[name]}/></svg>
}
type Letter = {from:number; to:string; subject:string; body:string; reply?:number}
const strip = getCurrentWindow()
const root = document.getElementById('capsule')!
if ('__KJM_GLASS__' in window) root.classList.add('acrylic')

function Capsule() {
  const [open, setOpen] = useState(false)
  const [boot, setBoot] = useState<Boot>()
  const [locked, setLocked] = useState(false)
  const [filter, setFilter] = useState(0)
  const [items, setItems] = useState<MsgLite[]>([])
  const [message, setMessage] = useState<MsgFull>()
  const [letter, setLetter] = useState<Letter>()
  const pending = useRef<Letter>()
  pending.current = letter
  const sending = useRef(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [countdown, setCountdown] = useState(0)
  const generation = useRef(0)
  const undo = useRef(false)
  const [version, setVersion] = useState(0)
  const refresh = () => setVersion(n => n+1)
  const fail = (e:unknown) => setNotice(errText(e))
  const placement=useStripPosition(open,fail)
  const main = () => { setOpen(false); api.showMain().catch(fail) }
  const accounts = boot?.accounts || []
  const address = (id:number) => accounts.find(a=>a.id === id)

  useEffect(()=>{
    let timer = 0
    const update = () => {
      if (!timer) timer = window.setTimeout(()=>{ timer=0; refresh() },300)
    }
    const clear = () => {
      const d = pending.current
      pending.current = undefined
      if (d && !sending.current && (d.body.trim() || (!d.reply && (d.to.trim() || d.subject.trim())))) {
        api.saveDraft({accountId:d.from,to:d.to?[{name:'',email:d.to}]:[],cc:[],bcc:[],subject:d.subject,
          body:d.body,html:'',replyMsg:d.reply??null,mode:d.reply?'reply':'new',attachments:[],sig:1}).catch(()=>{})
      }
      generation.current++
      undo.current = true
      setLocked(true); setBoot(undefined); setMessage(undefined); setLetter(undefined)
      setItems([]); setFilter(0); setOpen(false); setNotice('')
    }
    const subs = [on('mail-changed',update), on('capsule-refresh',update),
      on('app-lock-request',clear),on('app-lock',clear),on('capsule-collapse',()=>setOpen(false))]
    const poll = window.setInterval(update,60000)
    strip.show().catch(()=>api.showMain())
    return ()=>{clearTimeout(timer);clearInterval(poll);subs.forEach(s=>s.then(f=>f()))}
  },[])

  useEffect(()=>{
    let live = true
    const id = generation.current
    const ok = ()=>live && id===generation.current
    async function load() {
      const lock = await api.lockStatus()
      if (!ok()) return
      setLocked(lock.locked)
      if (lock.locked) { setBoot(undefined);setItems([]);setMessage(undefined);setLetter(undefined);setOpen(false);return }
      const data = await api.bootstrap()
      if (!ok()) return
      setBoot(data)
      setMessage(prev=>prev && data.accounts.some(a=>a.id===prev.accountId) ? prev : undefined)
      if (filter && !data.accounts.some(a=>a.id===filter)) {setFilter(0);setItems([]);return}
      if (open) {
        const result = await api.list({view:'all',accountId:filter||null,limit:40,offset:0})
        if(ok()) setItems(result.items)
      }
    }
    load().catch(e=>{if(ok()) fail(e)})
    return ()=>{live=false}
  },[version,filter,open])

  async function read(row:MsgLite) {
    const id = generation.current
    setBusy(true); setNotice('正在读信…')
    try {
      const full = await api.get(row.id)
      if (id!==generation.current) return
      setMessage(full); setNotice('')
      if (!full.seen) await api.mark([full.id],{seen:true})
      refresh()
    } catch(e) { if(id===generation.current) fail(e) }
    finally { setBusy(false) }
  }

  function compose(base?:MsgFull){
    const from = base?.accountId || filter || address(boot?.settings.defaultAccount||0)?.id || accounts[0]?.id
    if(!from) return
    setNotice('')
    setLetter({from, to:base?.replyTo || base?.fromAddr || '', subject:base ? (/^re:/i.test(base.subject)?base.subject:'Re: '+base.subject) : '', body:'',reply:base?.id})
  }
  async function send(){
    if(!letter || busy) return
    const sender = address(letter.from)
    if (!sender || !validEmail(letter.to.trim()) || !letter.body.trim()) {setNotice('请检查发件账号、收件地址和正文');return}
    const id = generation.current
    const d:DraftIn = {accountId:sender.id,to:[{email:letter.to.trim(),name:''}],cc:[],bcc:[],subject:letter.subject,
      mode:letter.reply?'reply':'new', replyMsg:letter.reply??null,attachments:[],
      body:textWithSig(letter.body,sender.signature),html:mailHtml(letter.body,sender.signature)}
    setBusy(true);setNotice('');undo.current=false
    try {
      await api.precheckSend(d)
      for(let n=boot?.settings.undoSendSecs??5;n>0 && !undo.current;n--){
        setCountdown(n)
        await new Promise(done=>setTimeout(done,1000))
      }
      setCountdown(0)
      if(undo.current || id!==generation.current) return
      sending.current=true
      await api.send(d)
      if(id===generation.current){setLetter(undefined);setMessage(undefined);setNotice('已发送');refresh()}
    } catch(e) { if(id===generation.current) fail(e) }
    finally {sending.current=false;setBusy(false);setCountdown(0)}
  }

  const selected = address(filter)
  const toggle = () => locked ? main() : setOpen(!open)
  const pinLabel=placement.pinned?'取消固定，允许拖动':'固定在当前位置'
  return <section className={'glass'+(open?' expanded':'')+(placement.up?' up':'')}>
    <header>
    <button className="strip" onClick={toggle} aria-expanded={open} {...placement.events}
      data-draggable={!placement.pinned} data-dragging={placement.dragging}
      title={placement.pinned?'点击展开或收起':'点击展开或收起，按住拖动'}>
      <span className="stamp"><Glyph name="mail"/></span>
      <strong>{locked?'点击解锁':'收件箱'}</strong>
      <span className="meta">{locked?'已锁定':boot?accounts.length?accounts.length+' 个邮箱':'添加账号':'连接中'}</span>
      {!locked && boot && accounts.length>0 && <span className="counter"><b className="badge">{boot.counts.inboxUnread}</b> 未读</span>}
      <Glyph name="down"/>
    </button>
    <button className="pin" aria-label={pinLabel} title={pinLabel} aria-pressed={placement.pinned} onClick={placement.pin}><Glyph name="pin"/></button>
    </header>
    {open && !locked && <div className="body">
      {notice && <div role="status">{notice}</div>}
      {!boot || !accounts.length ? <div className="empty">
        <span className="stamp"><Glyph name="mail"/></span>
        <strong>{boot?'还没有邮箱账号':'正在连接邮箱'}</strong>
        <button className="blue" onClick={main}>{boot?'打开主窗口添加账号':'打开主窗口'}</button>
      </div> : letter ? <>
        <div className="bar"><button disabled={busy} onClick={()=>{setLetter(undefined);setNotice('')}}>取消</button>
        <strong>{letter.reply?'快速回复':'写邮件'}</strong>
        {countdown ? <button onClick={()=>undo.current=true}>撤销 {countdown}</button> :
        <button disabled={busy} onClick={send}><Glyph name="send"/>{busy?'发送中':'发送'}</button>}</div>
        <fieldset disabled={busy}>
          <label>发件人<select value={letter.from} onChange={e=>setLetter({...letter,from:Number(e.target.value)})}>
            {!address(letter.from)&&<option value={letter.from} disabled>请选择发件账号</option>}
            {accounts.map(a=><option value={a.id} key={a.id}>{a.email}</option>)}</select></label>
          <label>收件人<input type="email" value={letter.to} onChange={e=>setLetter({...letter,to:e.target.value})}/></label>
          <label>主题<input value={letter.subject} onChange={e=>setLetter({...letter,subject:e.target.value})}/></label>
          <textarea aria-label="正文" placeholder="写点什么…" value={letter.body} onChange={e=>setLetter({...letter,body:e.target.value})}/>
        </fieldset>
      </> : message && address(message.accountId) ? <>
        <div className="bar"><button onClick={()=>{setMessage(undefined);setNotice('')}}><Glyph name="back"/>返回</button>
        <button onClick={()=>compose(message)}><Glyph name="reply"/>回复</button></div>
        <article><h2>{message.subject||'无主题'}</h2>
        <small>{message.fromName} &lt;{message.fromAddr}&gt;<br/>收至 {address(message.accountId)?.email}</small>
        <p>{message.text||message.snippet||'请在完整邮箱中查看这封邮件'}</p></article>
      </> : <>
        <div className="accounts">
          {accounts.map(a=><button key={a.id} title={a.email} aria-pressed={filter===a.id} onClick={()=>{setFilter(filter===a.id?0:a.id);setItems([]);setNotice('')}}>
            <span>{a.label||a.email.split('@')[1]}</span>
            <b>{boot.folders.find(f=>f.accountId===a.id&&f.role==='inbox')?.unread||0}</b><small>{a.email}</small>
          </button>)}
        </div>
        <div className="bar sub"><strong>{selected?(selected.label||selected.email):'最近邮件'}</strong>
          {selected&&<button onClick={()=>{setFilter(0);setItems([])}}>全部</button>}
          <button className="write" onClick={()=>compose()}><Glyph name="write"/>写信</button></div>
        <div className="list">{items.length===0 && <small>暂无邮件</small>}
          {items.map(m=><button key={m.id} disabled={busy} onClick={()=>read(m)} data-read={m.seen} title={address(m.accountId)?.email}>
            <span className="avatar" aria-hidden="true">{Array.from(m.fromName||m.fromAddr||'?')[0].toUpperCase()}</span>
            <div><div className="line"><strong>{m.fromName||m.fromAddr}</strong><small>{shortTime(m.date)}</small></div>
              <span>{m.subject||'无主题'}</span><small>{m.snippet||address(m.accountId)?.email}</small></div>
          </button>)}
        </div>
      </>}
      {accounts.length>0 && <button className="foot" onClick={main}><Glyph name="main"/>打开完整邮箱</button>}
    </div>}
  </section>
}
createRoot(root).render(<Capsule/>)
