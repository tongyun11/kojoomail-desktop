import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { availableMonitors, currentMonitor, getCurrentWindow, PhysicalPosition, PhysicalSize, type Monitor } from '@tauri-apps/api/window'

const win = getCurrentWindow()
const key = 'mail-strip-pin-v1'
const WIDTH = 360, BAR = 62, FULL = 584
type Point = { x:number; y:number }
type Drag = { id:number; x:number; y:number; moved:boolean; start:Promise<PhysicalPosition>; monitors:Promise<Monitor[]> }
const clamp = (n:number,min:number,max:number)=>Math.round(Math.max(min,Math.min(max,n)))
function screenBounds(m:Monitor){
  const a=m.workArea
  return {x:a.position.x,y:a.position.y,right:a.position.x+a.size.width,bottom:a.position.y+a.size.height,scale:m.scaleFactor}
}
function within(p:Point,m:Monitor){
  const a=screenBounds(m)
  return p.x>=a.x && p.x<a.right && p.y>=a.y && p.y<a.bottom
}
function lastPin():Point|null {
  try {
    const p=JSON.parse(localStorage.getItem(key)||'null')
    return Number.isFinite(p?.x)&&Number.isFinite(p?.y)?p:null
  } catch {return null}
}
export function useStripPosition(open:boolean, fail:(e:unknown)=>void) {
  const [pinned,setPinned]=useState(false)
  const [up,setUp]=useState(false)
  const [dragging,setDragging]=useState(false)
  const drag=useRef<Drag>()
  const suppress=useRef(false)
  const height=useRef(BAR)
  const upward=useRef(false)
  const initialized=useRef(false)
  const queue=useRef(Promise.resolve())
  const schedule=(fn:()=>Promise<void>)=>{ queue.current=queue.current.then(fn).catch(fail) }
  const barPosition=(point:Point,scale:number)=>({x:point.x,y:point.y+(upward.current?height.current-Math.round(BAR*scale):0)})

  useEffect(()=>{
    async function layout(){
      let m=await currentMonitor()
      if (!m) throw Error('无法读取屏幕尺寸')
      let pos=barPosition(await win.outerPosition(),m.scaleFactor)
      if(!initialized.current){
        const saved=lastPin()
        if(saved) {
          const found=(await availableMonitors()).find(mon=>within(saved,mon))
          if(found) {m=found;pos=saved;setPinned(true)}
          else localStorage.removeItem(key)
        }
        initialized.current=true
      }
      const a=screenBounds(m), scale=a.scale
      const w=Math.min(Math.round(WIDTH*scale),a.right-a.x)
      const bar=Math.round(BAR*scale)
      const x=clamp(pos.x,a.x,a.right-w)
      const y=clamp(pos.y,a.y,a.bottom-bar)
      const below=a.bottom-y, above=y+bar-a.y
      const full=Math.round(FULL*scale)
      const flip=open && below<full && above>below
      const h=open ? Math.min(full,flip?above:below) : bar
      const top=flip?y+bar-h:y
      if(!open) await win.setSize(new PhysicalSize(w,h))
      await win.setPosition(new PhysicalPosition(x,top))
      if(open) await win.setSize(new PhysicalSize(w,h))
      height.current=h
      upward.current=flip
      setUp(flip)
    }
    schedule(layout)
    // Only deliberate opening and closing change the dimensions.
  },[open])

  function pin(){
    if(pinned) {
      setPinned(false)
      try{localStorage.removeItem(key)}catch{}
    } else {
      setPinned(true)
      schedule(async()=>{
        const m=await currentMonitor()
        const p=barPosition(await win.outerPosition(),m?.scaleFactor||1)
        try{localStorage.setItem(key,JSON.stringify(p))}catch{}
      })
    }
  }
  function down(e:PointerEvent<HTMLButtonElement>){
    suppress.current=false
    if(e.button!==0 || !e.isPrimary)return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current={id:e.pointerId,x:e.screenX,y:e.screenY,moved:false,start:win.outerPosition(),monitors:availableMonitors()}
  }
  function move(e:PointerEvent<HTMLButtonElement>){
    const d=drag.current
    if(!d||d.id!==e.pointerId||!(e.buttons&1))return
    const dx=e.screenX-d.x,dy=e.screenY-d.y
    if(!d.moved && Math.hypot(dx,dy)<5)return
    if(!d.moved){d.moved=true;suppress.current=true;setDragging(!pinned)}
    if(pinned)return
    const scale=window.devicePixelRatio||1
    const width=document.documentElement.clientWidth
    const h=height.current
    schedule(async()=>{
      const [start,monitors]=await Promise.all([d.start,d.monitors])
      const x=Math.round(start.x+dx*scale),y=Math.round(start.y+dy*scale)
      const monitor=monitors.find(m=>within({x:x+width*scale/2,y:y+h/2},m))||monitors.find(m=>within(start,m))||monitors[0]
      if(!monitor)return
      const a=screenBounds(monitor)
      const w=Math.min(Math.round(WIDTH*a.scale),a.right-a.x)
      await win.setPosition(new PhysicalPosition(clamp(x,a.x,a.right-w),clamp(y,a.y,a.bottom-h)))
    })
  }
  function end(){
    drag.current=undefined
    setDragging(false)
  }
  return {pinned,pin,up,dragging,events:{
    onPointerDown:down,onPointerMove:move,onPointerUp:end,onPointerCancel:end,onLostPointerCapture:end,
    onClickCapture:(e:React.MouseEvent)=>{if(suppress.current && e.detail>0){e.preventDefault();e.stopPropagation()}suppress.current=false}
  }}
}
