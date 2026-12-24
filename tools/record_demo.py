"""Record verified synthetic browser workflow."""
from pathlib import Path
from tempfile import TemporaryDirectory
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright,expect
import json
import subprocess
ROOT=Path(__file__).resolve().parents[1]
with TemporaryDirectory() as tmp, TemporaryDirectory() as frames:
    frames=Path(frames)
    for name in ("index.html","style.css","stock.js","app.js"):
        (Path(tmp)/name).write_bytes((ROOT/name).read_bytes())
    server=ThreadingHTTPServer(("127.0.0.1",0),partial(SimpleHTTPRequestHandler,directory=tmp))
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            chrome=Path("C:/Program Files/Google/Chrome/Application/chrome.exe")
            b=p.chromium.launch(executable_path=str(chrome) if chrome.exists() else None,headless=True)
            page=b.new_page(viewport={"width":1440,"height":1000},accept_downloads=True)
            errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
            page.goto(f"http://127.0.0.1:{server.server_port}/")
            counter=[0]
            def hold(n=8):
                for _ in range(n):
                    page.screenshot(path=str(frames/f"{counter[0]:04d}.png"),animations="disabled")
                    counter[0]+=1
            page.click("#sample")
            hold(10)
            expect(page.locator("#reorder tr")).to_have_count(2)
            page.locator("#target").scroll_into_view_if_needed()
            page.select_option("#target","2")
            hold(10)
            expect(page.locator("#reorder-total")).to_have_text("2 ürün · 32 adet gerekli")
            page.select_option("#target","1")
            expect(page.locator("#products")).to_have_text("4")
            expect(page.locator("#units")).to_have_text("174")
            expect(page.locator("#low")).to_have_text("2")
            page.select_option("#filter","low")
            hold(10)
            expect(page.locator("#inventory tr")).to_have_count(2)
            page.select_option("#filter","all")
            page.fill("#search","USB")
            expect(page.locator("#inventory tr")).to_have_count(1)
            page.fill("#search","")
            page.select_option("#move-sku","KBL-01")
            page.select_option("#kind","out")
            page.fill("#qty","43")
            page.locator("#move-form button").click()
            expect(page.locator("#moves")).to_have_text("4")
            expect(page.locator("#message")).to_have_class("error")
            page.fill("#qty","30")
            page.locator("#move-form button").click()
            expect(page.locator("#units")).to_have_text("144")
            hold(10)
            expect(page.locator("#low")).to_have_text("3")
            page.reload()
            expect(page.locator("#moves")).to_have_text("5")
            with page.expect_download() as d:page.click("#export-json")
            backup=Path(d.value.path()).read_text(encoding="utf-8")
            assert len(json.loads(backup)["moves"])==5
            with page.expect_download() as d:page.click("#export-csv")
            assert "KBL-01" in Path(d.value.path()).read_text(encoding="utf-8-sig")
            page.fill("#sku","NEW-01")
            page.fill("#name","Test")
            page.locator("#product-form button").click()
            expect(page.locator("#products")).to_have_text("5")
            page.once("dialog",lambda d:d.accept())
            page.set_input_files("#restore",{"name":"backup.json","mimeType":"application/json","buffer":backup.encode()})
            expect(page.locator("#products")).to_have_text("4")
            page.fill("#batch-input","KBL-01;out;999")
            page.locator("#batch-form button").click()
            expect(page.locator("#batch-commit")).to_be_disabled()
            expect(page.locator("#moves")).to_have_text("5")
            page.fill("#batch-input","KBL-01;in;2\nKBL-01;out;2")
            page.locator("#batch-form button").click()
            expect(page.locator("#batch-preview tr")).to_have_count(2)
            expect(page.locator("#batch-commit")).to_be_enabled()
            page.locator("#batch").scroll_into_view_if_needed()
            hold(12)
            page.locator("#batch").screenshot(path=str(ROOT/"docs/batch-preview.png"),animations="disabled")
            page.fill("#batch-input","KBL-01;in;3")
            expect(page.locator("#batch-commit")).to_be_disabled()
            page.select_option("#audit-sku","KBL-01")
            expect(page.locator("#audit-balance")).to_have_text("12")
            page.locator(".count-panel").scroll_into_view_if_needed()
            hold(10)
            page.fill("#count-qty","10")
            page.fill("#count-note","Raf sayimi")
            page.locator("#count-form button").click()
            expect(page.locator("#audit-balance")).to_have_text("10")
            expect(page.locator("#audit-history tr")).to_have_count(3)
            hold(12)
            page.screenshot(path=str(ROOT/"docs/stocktake.png"),animations="disabled")
            page.locator("#target").scroll_into_view_if_needed()
            page.select_option("#target","2")
            hold(10)
            page.screenshot(path=str(ROOT/"docs/replenishment.png"),animations="disabled")
            page.emulate_media(color_scheme="dark")
            hold(10)
            page.screenshot(path=str(ROOT/"docs/dark.png"),animations="disabled")
            page.emulate_media(color_scheme="light")
            page.set_viewport_size({"width":390,"height":844})
            assert page.evaluate("document.documentElement.scrollWidth<=window.innerWidth")

            assert not errors,errors
            b.close()
            base=["ffmpeg","-hide_banner","-loglevel","error","-y","-framerate","8","-i",str(frames/"%04d.png")]
            subprocess.run(base+["-vf","scale=1200:-2","-c:v","libx264","-crf","20","-pix_fmt","yuv420p","-movflags","+faststart",str(ROOT/"docs/demo.mp4")],check=True)
            subprocess.run(base+["-filter_complex","scale=1000:-2:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=bayer","-loop","0",str(ROOT/"docs/demo.gif")],check=True)
            print("Recorded",counter[0],"actual browser frames.")
            print("Browser workflow passed: sample, filtering, rejected oversell, valid movement, reload, exports, restore, mobile.")
    finally:server.shutdown();server.server_close()
