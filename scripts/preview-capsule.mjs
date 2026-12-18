// Standalone offline demo. No Tauri host, network or real mail.
import {build} from 'esbuild'
import {writeFileSync} from 'node:fs'
const bundle=await build({entryPoints:['src/capsule.tsx'],bundle:true,write:false,outdir:'temp',minify:true,jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'}})
function demo(){
 const widget=document.getElementById('capsule')
 const scale=()=>window.devicePixelRatio||1
 const monitor=()=>{
   const size={width:Math.round(innerWidth*scale()),height:Math.round(innerHeight*scale())},position={x:0,y:0}
   return {scaleFactor:scale(),name:'Preview',position,size,workArea:{position,size}}
 }
 const wall=document.querySelector('#landscape')
 const choices=[...document.querySelectorAll('nav button')]
 function show(i){
   choices.forEach((el,j)=>el.setAttribute('aria-pressed',String(i===j)))
   wall.src=choices[i].dataset.src
   document.body.dataset.wall=String(i)
 }
 choices.forEach((btn,i)=>btn.onclick=()=>show(i))
 show(0)
 window.addEventListener('resize',()=>{
   const r=widget.getBoundingClientRect()
   widget.style.left=Math.max(0,Math.min(r.left,innerWidth-r.width))+'px'
   widget.style.top=Math.max(0,Math.min(r.top,innerHeight-r.height))+'px'
 })
 const data=[['QQ 邮箱','yun***@qq.com','#168afe'],['Gmail','hello***@gmail.com','#f25d57'],['网易 163','studio***@163.com','#ff942d'],['Outlook','work***@outlook.com','#885aed']]
 const accounts=data.map(([label,email,color],i)=>({id:i+1,label,email,color,signature:''}))
 const items=[
 [1,'林一','周末去海边拍照吗？','周六下午四点在灯塔旁边见，刚好能赶上日落。你看这个时间方便吗？'],
 [2,'GitHub','你的项目有一条新回复','新的界面我看过了，长条的尺寸刚刚好。'],
 [3,'网易云音乐','你的私人歌单已更新','新的一周，从一首喜欢的歌开始。'],
 [4,'陈安','确认下周的碰面时间','周一上午十点，还是我们上次见面的咖啡馆。'],
 [2,'Google','日历提醒','今晚八点，线上读书会。'],
 [1,'小周','相册已整理好','周末的照片都整理好啦。']
 ].map(([accountId,fromName,subject,text],i)=>({accountId,fromName,subject,text,snippet:text,fromAddr:'sender'+i+'@example.com',id:i+1,seen:false,date:Date.now()/1000-60*(i*i*4+1)}))
 const listeners={},callbacks={}
 window.demoEvent=name=>listeners[name]?.forEach(id=>callbacks[id]({payload:null}))
 window.__KJM_GLASS__=true
 window.__TAURI_INTERNALS__={metadata:{currentWindow:{label:'capsule'}},transformCallback:fn=>{const id=Object.keys(callbacks).length+1;callbacks[id]=fn;return id},invoke:async(cmd,p)=>{
 switch(cmd){
 case 'plugin:event|listen':(listeners[p.event]??=[]).push(p.handler);return p.handler
 case 'plugin:window|show':return
 case 'plugin:window|current_monitor':return monitor()
 case 'plugin:window|available_monitors':return [monitor()]
 case 'plugin:window|outer_position':{
   const r=widget.getBoundingClientRect()
   return {x:Math.round(r.left*scale()),y:Math.round(r.top*scale())}
 }
 case 'plugin:window|set_position':
   widget.style.left=p.value.position.x/scale()+'px'
   widget.style.top=p.value.position.y/scale()+'px'
   widget.style.right='auto'
   return
 case 'plugin:window|set_size':
   widget.style.height=p.value.size.height/scale()+'px'
   widget.style.width=p.value.size.width/scale()+'px'
   return
 case 'lock_status':return {locked:!!window.demoLock}
 case 'bootstrap':return {accounts,settings:{undoSendSecs:2,theme:'light'},folders:accounts.map(a=>({accountId:a.id,role:'inbox',unread:items.filter(m=>m.accountId===a.id&&!m.seen).length})),counts:{inboxUnread:items.filter(m=>!m.seen).length}}
 case 'list_messages':return {items:items.filter(m=>!p.q.accountId||p.q.accountId===m.accountId)}
 case 'get_message':return items.find(m=>m.id===p.id)
 case 'mark':items.find(m=>m.id===p.ids[0]).seen=true;return
 case 'show_main':document.querySelector('dialog').showModal();return
 case 'precheck_send':return {}
 case 'send_mail':throw new Error('这是交互预览，邮件没有实际发出。')
 default:throw new Error(cmd)
 }
 }}
}
const js=bundle.outputFiles.find(f=>f.path.endsWith('.js')).text
const css=bundle.outputFiles.find(f=>f.path.endsWith('.css')).text
writeFileSync('../邮件速览-交互预览.html',`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src file: data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'"><title>邮件速览 · 离线预览</title><style>${css}
body{margin:0;background:#577abc}
.wall{position:absolute;width:100%;height:100%;inset:0}
#capsule{position:absolute;right:18px;top:18px;width:min(360px,100%);height:62px;max-height:100%;border-radius:19px}
#landscape{object-fit:cover;color:transparent}
body[data-wall="1"] svg.wall{filter:hue-rotate(-60deg)}
body[data-wall="2"] svg.wall{filter:hue-rotate(118deg)}
body[data-wall="3"] svg.wall{filter:hue-rotate(165deg) brightness(.7)}
nav{position:absolute;bottom:22px;left:22px;display:flex;gap:5px;padding:5px;border-radius:16px;background:#16161660;backdrop-filter:blur(20px);box-shadow:inset 0 1px 1px #fff6;color:white;font:13px "Microsoft YaHei UI"}
nav button{padding:9px 13px;border-radius:12px}
nav button[aria-pressed=true]{background:#fff3}
@media(max-width:665px){nav{left:6px;bottom:6px}nav button{padding:7px 8px}}
dialog{font:14px/1.7 "Microsoft YaHei UI";border:none;border-radius:20px;color:#213458;padding:24px}
dialog button{width:100%;padding-top:12px;color:#0765ff}
dialog::backdrop{background:#26385740;backdrop-filter:blur(12px)}
</style>
<svg class="wall" viewBox="0 0 1200 780" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
<defs>
<linearGradient id="sky" x2=".15" y2="1"><stop stop-color="#416dc5"/><stop offset=".35" stop-color="#85b8f4"/><stop offset=".57" stop-color="#fee2cd"/><stop offset=".7" stop-color="#faaba3"/><stop offset="1" stop-color="#afb8fa"/></linearGradient>
<radialGradient id="sun"><stop stop-color="#ffefd6"/><stop offset="1" stop-color="#ffd7c0" stop-opacity="0"/></radialGradient>
<linearGradient id="sea" x2=".06" y2="1"><stop stop-color="#ffc6ae"/><stop offset=".27" stop-color="#a2b4e1"/><stop offset="1" stop-color="#235296"/></linearGradient>
<linearGradient id="hill" x2=".6" y2=".9"><stop stop-color="#152b68"/><stop offset="1" stop-color="#5577bf"/></linearGradient>
<filter id="noise"><feTurbulence type="fractalNoise" baseFrequency=".62" numOctaves="3" stitchTiles="stitch"/></filter>
</defs>
<path fill="url(#sky)" d="M0 0H1200V780H0Z"/>
<circle fill="url(#sun)" cx="350" cy="384" r="310"/><circle fill="#fffae6" cx="350" cy="384" r="50"/>
<path fill="#a6a3c9" d="M0 375Q80 370 208 440T470 486C756 455 789 311 1200 265V640H0Z"/>
<path fill="#7e8cbb" d="M0 312C125 375 223 490 480 509C890 461 801 327 1200 355V633H0Z"/>
<path fill="url(#sea)" d="M0 510H1200V780H0Z"/>
<path fill="url(#hill)" d="M1200 325C1050 300 960 454 776 492L602 522L1200 537Z"/>
<path fill="url(#hill)" d="M0 357C128 428 84 483 321 535L0 573Z"/>
<path fill="#223c76" d="M1200 448C1083 495 992 566 809 573L1200 594Z"/>
<path fill="#112d63" d="M1200 559C830 634 890 662 589 701L1200 765Z"/>
<path fill="#102853" d="M0 534Q74 567 126 641T543 763L634 780H0Z"/>
<g stroke="#fff7d9" stroke-linecap="round" opacity=".6">${Array.from({length:130},(_,i)=>{const y=i*1.74,x=350+Math.sin(i*42)*(16+i*.4);return '<path d="M'+x+' '+(511+y)+'h'+(Math.cos(i*7)*42)+'" opacity="'+(1-i/135)+'"/>'}).join('')}</g>
<path d="M221 307q10-3 17 5q3-10 14-12M269 288q8-1 11 4q3-7 9-8M244 271q6 0 9 4q1-6 9-7" stroke="#314d81" stroke-width="2" fill="none"/>
<path fill="#fff" filter="url(#noise)" opacity=".105" d="M0 0H1200V780H0Z"/>
</svg>
<img class="wall" id="landscape" alt="" draggable="false">
<nav aria-label="预览壁纸">
<button data-src="file:///C:/Windows/Web/Wallpaper/ThemeC/img29.jpg">山林</button>
<button data-src="file:///C:/Windows/Web/Wallpaper/ThemeC/img28.jpg">湖蓝</button>
<button data-src="file:///C:/Windows/Web/Wallpaper/ThemeD/img34.jpg">暖粉</button>
<button data-src="file:///C:/Windows/Web/Wallpaper/ThemeB/img26.jpg">流光</button>
</nav>
<div id="capsule"></div><dialog>离线预览仅演示小窗，正式版从这里打开 Kojoo Mail。<form method="dialog"><button>知道了</button></form></dialog>
<script>(${demo.toString()})();${js.replaceAll('</script','<\\/script')}</script></html>`)
