"""Short first-night browser playthrough. Launches an offline server with a disposable database."""
import os
from pathlib import Path
import socket
import subprocess
import sys
from tempfile import TemporaryDirectory
from time import sleep
from urllib.request import urlopen

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs" / "evidence" / "story"


def play(port):
    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", headless=True)
        p = browser.new_page(viewport={"width": 1536, "height": 864})
        p.set_default_timeout(8500)
        errors = []
        p.on("pageerror", lambda e: errors.append(str(e)))

        def shot(name, delay=540):
            p.wait_for_timeout(delay)
            p.screenshot(path=OUT / f"{name}.jpg", quality=91)

        def click(text):
            p.get_by_role("button", name=text, exact=True).click()

        def travel(index):
            p.locator(".ch-walk nav button").nth(index).click()
            p.locator('.river-stage[data-ready="done"]').wait_for()

        def visit(key):
            p.locator(f'button[data-node="{key}"]').click()
            p.locator(".ch-choices").wait_for()

        def take():
            p.locator(".ch-choices>button:not(:disabled)").first.click()
            p.locator(".ch-forward").wait_for()

        p.goto(f"http://127.0.0.1:{port}/")
        p.locator(".ch-menu").wait_for()
        shot("01-title", 1500)
        click("新游戏")
        click("开始调查")
        p.locator('.river-stage[data-ready="done"]').wait_for()
        shot("02-teahouse")
        p.locator(".ch-extra").click()
        click("注汤")
        click("添末")
        shot("03-tea")
        click("击拂")
        click("奉茶")
        click("继续")
        visit("paper_boat")
        shot("04-question")
        take()
        shot("05-discovery", 800)
        click("继续")
        travel(1)
        p.locator('button[data-node="night_gate"]').wait_for()
        shot("06-river")
        p.locator(".ch-extra").click()
        for cell in (1, 2, 8, 14, 15, 21, 22):
            p.locator(f'[data-cell="{cell}"]').click()
        shot("07-ferry")
        for cell in (23, 29):
            p.locator(f'[data-cell="{cell}"]').click()
        click("靠岸")
        click("继续")
        visit("night_gate")
        take()
        click("继续")
        travel(3)
        visit("loss_paper")
        p.get_by_role("button",name="再问一句").click()
        click("你最担心什么？")
        click("发问")
        p.get_by_text("离线对话",exact=True).wait_for()
        click("收起问话")
        take()
        click("继续")
        p.locator(".ch-deduce").click()
        click("初六沉报")
        click("三更过闸签")
        p.locator(".nb-claim").nth(1).click()
        click("覆核")
        p.locator(".nb-note").wait_for()
        shot("08-proof")
        click("落笔定案")
        click("确认落笔")
        p.locator(".ch-verdict").wait_for()
        shot("09-ruling")
        take()
        p.locator(".ch-dawn").wait_for()
        shot("10-dawn", 850)
        assert not errors, errors
        browser.close()
        print("First night complete. No browser errors.")


def main():
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    with TemporaryDirectory() as tmp:
        env = dict(os.environ, STORY_DB=str(Path(tmp) / "save.sqlite3"), TEAHOUSE_OFFLINE="1", ADMIN_TOKEN="")
        server = subprocess.Popen([sys.executable, "-m", "uvicorn", "backend.main:app",
                                   "--host", "127.0.0.1", "--port", str(port), "--no-access-log"],
                                  cwd=ROOT, env=env)
        try:
            for _ in range(60):
                try:
                    with urlopen(f"http://127.0.0.1:{port}/health", timeout=1):
                        break
                except OSError:
                    if server.poll() is not None:
                        raise RuntimeError("Server unavailable")
                    sleep(.1)
            play(port)
        finally:
            server.terminate()
            server.wait(timeout=6)


if __name__ == "__main__":
    main()
