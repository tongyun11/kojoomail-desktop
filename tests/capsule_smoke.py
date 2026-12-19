"""Windows-only offline smoke test for the capsule and original main window."""
from pathlib import Path
import os, time, sqlite3, subprocess, tempfile, socket, ctypes, sys
from ctypes import wintypes as w
from playwright.sync_api import sync_playwright, expect

exe=Path(sys.argv[1]).resolve()
user=ctypes.windll.user32
user.SetProcessDPIAware()
def visible(pid):
    windows={}
    @ctypes.WINFUNCTYPE(w.BOOL,w.HWND,w.LPARAM)
    def visit(hwnd,_):
        owner=w.DWORD()
        user.GetWindowThreadProcessId(hwnd,ctypes.byref(owner))
        if owner.value==pid and user.IsWindowVisible(hwnd):
            rect=w.RECT()
            user.GetWindowRect(hwnd,ctypes.byref(rect))
            if rect.right-rect.left<10 and rect.bottom-rect.top<10:
                name=ctypes.create_unicode_buffer(128)
                user.GetClassNameW(hwnd,name,128)
                print('helper',name.value)
                return True
            windows[hwnd]=(rect.left,rect.top,rect.right-rect.left,rect.bottom-rect.top)
        return True
    user.EnumWindows(visit,0)
    return windows

with tempfile.TemporaryDirectory(prefix='kojoo-strip-') as temp, sync_playwright() as p:
    with socket.socket() as s:
        s.bind(('127.0.0.1',0))
        port=s.getsockname()[1]
    proc=subprocess.Popen([str(exe)],env=dict(os.environ,KOJOOMAIL_DATA=temp,KOJOOMAIL_CDP_PORT=str(port)))
    try:
        for _ in range(45):
            time.sleep(.4)
            assert proc.poll() is None,proc.returncode
            try:
                browser=p.chromium.connect_over_cdp('http://127.0.0.1:'+str(port),timeout=1500)
                break
            except Exception: pass
        else: raise RuntimeError('WebView2 runtime did not start')
        for _ in range(50):
            pages=browser.contexts[0].pages
            if len(pages)>=2 and any('capsule.html' in x.url for x in pages):break
            if pages: pages[0].wait_for_timeout(230)
            else: time.sleep(.2)
        print('windows', [x.url for x in pages],visible(proc.pid),flush=True)
        strip=next(x for x in pages if 'capsule.html' in x.url)
        main=next(x for x in pages if x!=strip)
        strip.set_default_timeout(6500)
        strip.on('pageerror',lambda e:print(e))
        def call(cmd,**args):
            return main.evaluate('([cmd,args])=>window.__TAURI_INTERNALS__.invoke(cmd,args)', [cmd,args])
        header=strip.locator('.strip')
        try:
            call('check_update')
        except Exception as ex:
            assert 'tongyun11/kojoomail-desktop' in str(ex),str(ex)
        else:
            raise AssertionError('upstream updates must be disabled in this build')
        expect(header).to_contain_text('添加账号',timeout=10000)
        header.hover()
        strip.wait_for_timeout(4500)
        initial=visible(proc.pid)
        print('visible after startup',initial,flush=True)
        assert len(initial)==1
        handle=next(iter(initial))
        assert user.GetForegroundWindow()!=handle, 'widget stole focus at startup'
        # Keep the test fixture away from any real instance in the corner.
        def position():
            def free(x,y):
                name=ctypes.create_unicode_buffer(100)
                root=user.GetAncestor(user.WindowFromPoint(w.POINT(x,y)),2)
                user.GetClassNameW(root,name,100)
                return name.value in ('WorkerW','Progman') or root==handle
            def vacant(x,y):
                return all(free(X,Y) for X in range(x-16,x+380,20) for Y in range(y-16,y+605,20))
            px,py=next((a,b) for a in (130,90,user.GetSystemMetrics(0)-410,72)
                       for b in (85,user.GetSystemMetrics(1)-675,240) if b>0 and vacant(a,b))
            user.SetWindowPos(handle, 0, px, py, 0, 0, 21)
            strip.wait_for_timeout(250)
        if os.environ.get('KOJOO_TEST_GLASS'):
            position()
            initial=visible(proc.pid)
        x,y,width,h=initial[handle]
        assert width/h>5 and y>=0 and x>0
        def check_desktop():
            # The real desktop may already be covered. Verify relative stacking
            # without reading the contents or titles of any other windows.
            stack=[]
            @ctypes.WINFUNCTYPE(w.BOOL,w.HWND,w.LPARAM)
            def visit(hwnd,_):
                if user.IsWindowVisible(hwnd):stack.append(hwnd)
                return True
            user.EnumWindows(visit,0)
            shell=next(k for k in stack if user.FindWindowExW(k,0,'SHELLDLL_DefView',0))
            print('widget and desktop indices',stack.index(handle),stack.index(shell),flush=True)
            assert stack.index(handle)<stack.index(shell)
            assert not user.GetWindowLongW(handle,-20)&8
        check_desktop()
        def check_cover(editing=False):
            import tkinter as tk
            cover=tk.Tk()
            try:
                left,top,_,_=visible(proc.pid)[handle]
                cover.geometry(f'160x115+{left+90}+{top+2}')
                cover.title('Kojoo test A')
                cover.configure(bg='#8c4254')
                other=tk.Toplevel(cover)
                other.title('Kojoo test B')
                other.geometry(f'180x115+{left+210}+{top+2}')
                cover.update()
                native=user.GetAncestor(cover.winfo_id(),2)
                second=user.GetAncestor(other.winfo_id(),2)
                assert not user.GetWindowLongW(native,-20)&8
                def focus(hwnd):
                    call('plugin:window|set_focus',label='capsule')
                    for i in range(60):
                        cover.update()
                        strip.wait_for_timeout(30)
                        if user.GetForegroundWindow()==hwnd:break
                        if i==10:print('Waiting for focus',hwnd,flush=True)
                    assert user.GetForegroundWindow()==hwnd, 'test window did not activate'
                    strip.wait_for_timeout(160)
                def order(front):
                    above=set()
                    window=user.GetWindow(handle,3)
                    while window:
                        above.add(window)
                        window=user.GetWindow(window,3)
                    assert (native in above,second in above)==(not front,not front), 'wrong stacking order'
                    assert not user.GetWindowLongW(handle,-20)&8
                if os.environ.get('KOJOO_TEST_FOCUS') or user.GetForegroundWindow()==handle:
                    call('show_main',boot=False)
                    strip.wait_for_timeout(450)
                    assert user.GetForegroundWindow()!=handle
                    order(False)
                user.SetWindowPos(handle,0,0,0,0,0,19)
                strip.wait_for_timeout(240)
                order(False)
                # Mouse activation must allow Windows to focus the exposed
                # card and pass the same click through to the WebView.
                assert user.SendMessageW(handle,0x21,handle,(0x201<<16)|1)==1
                if not os.environ.get('KOJOO_TEST_FOCUS'):
                    call('plugin:window|hide',label='main')
                    return
                folded=header.get_attribute('aria-expanded')=='false'
                focus(handle)
                order(True)
                if folded:
                    header.click(position={'x':24,'y':30})
                    expect(header).to_have_attribute('aria-expanded','true')
                    strip.wait_for_timeout(350)
                    order(True)
                    header.click()
                    strip.wait_for_timeout(350)
                    expect(header).to_have_attribute('aria-expanded','false')
                    order(True)
                if editing:
                    strip.locator('input').last.click()
                    strip.locator('textarea').click()
                    expect(strip.locator('textarea')).to_have_value('unsent')
                    order(True)
                call('show_main',boot=False)
                strip.wait_for_timeout(350)
                assert user.GetForegroundWindow()!=handle
                order(False)
                check_desktop()
                call('plugin:window|hide',label='main')
                strip.wait_for_timeout(200)
                print('PASS behind both apps, activated above both, then behind both',flush=True)
            finally:cover.destroy()
        check_cover()
        pin=strip.locator('.pin')
        def move_header(dx,dy):
            box=header.bounding_box()
            left=box['x']+95
            top=box['y']+30
            strip.mouse.move(left,top)
            strip.mouse.down()
            strip.mouse.move(left+dx,top+dy)
            strip.mouse.up()
            strip.wait_for_timeout(480)
            return visible(proc.pid)[handle]
        expect(pin).to_have_attribute('aria-pressed','false')
        moved=move_header(-64,26)
        print('drag from',initial[handle],'to',moved,flush=True)
        assert moved[0]<x-40 and moved[1]>y+12 and moved[2:]==(width,h)
        pin.click()
        expect(pin).to_have_attribute('aria-pressed','true')
        check_cover()
        assert move_header(54,17)==moved
        strip.reload()
        expect(header).to_contain_text('添加账号')
        strip.wait_for_timeout(900)
        expect(pin).to_have_attribute('aria-pressed','true')
        restored=visible(proc.pid)[handle]
        print('pin stored',strip.evaluate("localStorage.getItem('mail-strip-pin-v1')"),'restored',restored,flush=True)
        assert restored==moved
        pin.click()
        moved_back=move_header(64,-26)
        assert moved_back==initial[handle], moved_back
        print('PASS drag, pin, restore, unpin',flush=True)
        if os.environ.get('KOJOO_TEST_GLASS'):
            # Two synthetic solid backgrounds, sample only the blank area inside our own strip.
            import tkinter as tk
            swatch=tk.Tk()
            try:
                swatch.overrideredirect(True)
                swatch.geometry(f'{width+36}x{h+90}+{x-18}+{y-18}')
                swatch.lift()
                values=[]
                for color in ('#c52d19','#194ac5'):
                    swatch.configure(background=color)
                    swatch.update()
                    bg=user.GetAncestor(swatch.winfo_id(),2)
                    user.SetWindowPos(bg,handle,0,0,0,0,19)
                    strip.wait_for_timeout(500)
                    at=user.WindowFromPoint(w.POINT(x+width//2,y+h//2))
                    print('top window',user.GetAncestor(at,2),'test background',bg)
                    assert user.GetAncestor(at,2)==handle
                    dc=user.GetDC(0)
                    px=ctypes.windll.gdi32.GetPixel(dc,x+width//2,y+h//2)
                    user.ReleaseDC(0,dc)
                    values.append(tuple((px>>i)&255 for i in (0,8,16)))
                print('glass RGB over red and blue',values,flush=True)
                assert values[0][0]>values[0][2]+25 and values[1][2]>values[1][0]+25
                assert values[0]!=(197,45,25) and values[1]!=(25,74,197)
                # Hard red/blue edge behind the pane must become a gradient.
                tk.Frame(swatch,bg='#c52d19').place(x=0,y=0,width=width//2+18,height=h+90)
                swatch.update()
                strip.wait_for_timeout(450)
                dc=user.GetDC(0)
                edge=[ctypes.windll.gdi32.GetPixel(dc,x+width//2+j,y+h//2)&255 for j in (-20,-1,1,20)]
                user.ReleaseDC(0,dc)
                print('edge red channel',edge,flush=True)
                assert edge[0]-edge[-1]>12 and abs(edge[1]-edge[2])<30
            finally:swatch.destroy()
        db=sqlite3.connect(Path(temp)/'kojoomail.db')
        now=int(time.time())
        for i in (1,2):
            db.execute("INSERT INTO accounts(id,email,username,imap_host,imap_port,smtp_host,smtp_port,created) VALUES(?,?,'me','127.0.0.1',1,'127.0.0.1',1,?)",(i,f'test{i}@example.invalid',now))
            db.execute("INSERT INTO folders(id,account_id,path,name,role,unread,total) VALUES(?,?,'INBOX','INBOX','inbox',1,1)",(i,i))
            db.execute("INSERT INTO messages(id,account_id,folder_id,uid,subject,date,from_addr,has_body,body_text) VALUES(?,?,?,1,?,?,'sender@example.invalid',1,'Offline sample')",(i,i,i,f'Hello {i}',now))
        db.commit()
        db.close()
        call('mark',ids=[1],flagged=True,seen=None)
        expect(header.locator('.badge')).to_have_text('2',timeout=7500)
        assert visible(proc.pid)[handle]==initial[handle]
        header.click()
        expect(strip.locator('.list button')).to_have_count(2)
        strip.wait_for_timeout(450)
        wide=visible(proc.pid)[handle]
        print('open',wide,flush=True)
        assert wide[:3]==(x,y,width) and wide[3]>h*4
        check_cover()
        if os.environ.get('KOJOO_TEST_GLASS'):
            from PIL import ImageGrab
            pane=tk.Tk()
            try:
                pane.overrideredirect(True)
                pane.geometry(f'{width+60}x{wide[3]+60}+{x-30}+{y-30}')
                canvas=tk.Canvas(pane,bg='#0064e8',borderwidth=0,highlightthickness=0)
                canvas.pack(fill='both',expand=True)
                canvas.create_oval(110,360,550,490,fill='#ffddc2',outline='')
                canvas.create_polygon(0,420,180,505,450,430,450,540,0,530,fill='#8e68af',outline='')
                pane.update()
                bg=user.GetAncestor(pane.winfo_id(),2)
                user.SetWindowPos(bg,handle,0,0,0,0,19)
                for active in (0,1,0,1):
                    user.SendMessageW(handle,0x86,active,0)
                strip.wait_for_timeout(650)
                style=user.GetWindowLongW(handle,-16)&0xffffffff
                ex=user.GetWindowLongW(handle,-20)&0xffffffff
                print('frame style',hex(style),hex(ex))
                sx,sy,sw,sh=visible(proc.pid)[handle]
                assert (sx,sy)==(x,y)
                assert user.GetAncestor(user.WindowFromPoint(w.POINT(x+80,y+30)),2)==handle
                def unobstructed():
                    return all(user.GetAncestor(user.WindowFromPoint(w.POINT(px,py)),2) in (bg,handle)
                        for px in range(x-12,x+sw+13,16) for py in range(y-12,y+sh+13,16))
                assert unobstructed()
                screenshot=ImageGrab.grab((x-12,y-12,x+sw+12,y+sh+12),include_layered_windows=True)
                screenshot.save('node_modules/native-strip.png')
                corners=[screenshot.getpixel((12+i,12+j)) for i in (1,sw-2) for j in (1,sh-2)]
                print('corners',corners,flush=True)
                assert not style & 0x00cf0000 and not ex & 0x00020301
                assert all(max(abs(a-b) for a,b in zip(c,(0,100,232)))<=2 for c in corners)
            finally:pane.destroy()
        strip.locator('.accounts button').nth(1).click()
        expect(strip.locator('.list button')).to_have_count(1)
        strip.locator('.list button').first.click()
        expect(strip.locator('article')).to_contain_text('Offline sample')
        assert call('get_counts')['inboxUnread']==1
        strip.get_by_text('回复',exact=True).click()
        expect(strip.locator('select')).to_have_value('2')
        strip.locator('textarea').fill('unsent')
        check_cover(editing=True)
        expect(strip.locator('textarea')).to_have_value('unsent')
        if os.environ.get('KOJOO_TEST_GLASS'):
            from PIL import ImageChops
            pane=tk.Tk()
            try:
                pane.overrideredirect(True)
                pane.geometry(f'{width+60}x{wide[3]+60}+{x-30}+{y-30}')
                pane.configure(background='#0064e8')
                pane.update()
                bg=user.GetAncestor(pane.winfo_id(),2)
                user.SetWindowPos(bg,handle,0,0,0,0,19)
                call('plugin:window|set_focus',label='capsule')
                field=strip.locator('textarea')
                field.click()
                field.fill('你好，周末的拍摄时间已经确认。\n下午三点在门口见。')
                field.press('Control+End')
                strip.wait_for_timeout(350)
                print('input style',field.evaluate('e=>[document.hasFocus(),document.activeElement===e,getComputedStyle(e).outlineStyle,getComputedStyle(e).caretColor]'))
                box=field.bounding_box()
                assert user.GetAncestor(user.WindowFromPoint(w.POINT(x+80,y+30)),2)==handle
                frames=[]
                for i in range(9):
                    assert unobstructed()
                    frame=ImageGrab.grab((x-12,y-12,x+width+12,y+wide[3]+12),include_layered_windows=True)
                    frames.append(frame)
                    strip.wait_for_timeout(145)
                diff=None
                for i,f in enumerate(frames[1:]):
                    crop=ImageChops.difference(frames[0],f).convert('L').point(lambda n:255 if n>40 else 0).getbbox()
                    if crop:
                        diff=crop
                        frames[0].save('node_modules/caret-first.png')
                        f.save('node_modules/caret-next.png')
                        break
                frames[0].save('node_modules/native-compose.png')
                print('caret blink',diff,flush=True)
                assert diff and 1<=diff[2]-diff[0]<=5 and diff[3]-diff[1]>=10
                field.fill('unsent')
            finally:pane.destroy()
        header.click()
        strip.wait_for_timeout(500)
        assert visible(proc.pid)[handle]==initial[handle]
        header.click()
        expect(strip.locator('textarea')).to_have_value('unsent')
        strip.locator('.foot').click()
        strip.wait_for_timeout(900)
        print('main opened',visible(proc.pid),flush=True)
        assert len(visible(proc.pid))==2
        call('mark',ids=[1],seen=True,flagged=None)
        expect(header.locator('.badge')).to_have_text('0')
        if os.environ.get('KOJOO_TEST_GLASS'):
            # Exercise three digits in both places using only the throwaway store.
            with sqlite3.connect(Path(temp)/'kojoomail.db') as fixture:
                fixture.execute("DELETE FROM messages WHERE account_id=2")
                fixture.execute("DELETE FROM folders WHERE account_id=2")
                fixture.execute("DELETE FROM accounts WHERE id=2")
                fixture.execute("UPDATE accounts SET label='QQ 邮箱', email='test@example.invalid' WHERE id=1")
                fixture.executemany("INSERT INTO messages(account_id,folder_id,uid,subject,date,from_name,from_addr,has_body,snippet) VALUES(1,1,?,?,?,?, 'team@example.invalid',1,?)",
                  [(i,'周末拍摄安排',now+i,'林一','下午三点在灯塔旁边见。') for i in range(2,910)])
                fixture.execute('UPDATE folders SET unread=908,total=909 WHERE id=1')
            fixture.close()
            call('mark',ids=[1],flagged=False,seen=True)
            expect(header.locator('.badge')).to_have_text('908')
            pane=tk.Tk()
            try:
                pane.overrideredirect(True)
                pane.geometry(f'{width+60}x{wide[3]+60}+{x-30}+{y-30}')
                pane.configure(background='#0064e8')
                pane.update()
                bg=user.GetAncestor(pane.winfo_id(),2)
                user.SetWindowPos(bg,handle,0,0,0,0,19)
                strip.wait_for_timeout(500)
                def capture(label,height):
                    for px in range(x-10,x+width+13,18):
                        for py in range(y-10,y+height+13,14):
                            assert user.GetAncestor(user.WindowFromPoint(w.POINT(px,py)),2) in (handle,bg)
                    ImageGrab.grab((x-12,y-12,x+width+12,y+height+12),include_layered_windows=True).save('node_modules/'+label+'.png')
                capture('small-908',h)
                header.click()
                if strip.locator('textarea').count():strip.get_by_text('取消',exact=True).click()
                expect(strip.locator('.accounts b')).to_have_text('908')
                strip.wait_for_timeout(420)
                capture('large-908',min(165,wide[3]))
                print('PASS 908 count in compact and expanded view')
            finally:pane.destroy()
        print('PASS native size, startup, event sync, reading, reply identity, main window')
    finally:
        try:
            call('quit')
            proc.wait(timeout=3)
        except Exception:
            if proc.poll() is None:proc.terminate()
            proc.wait(timeout=5)
        time.sleep(2)

