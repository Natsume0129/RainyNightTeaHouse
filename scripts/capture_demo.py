"""One local UI walkthrough. Run only against a fresh, offline development server."""
from pathlib import Path
import sys

from playwright.sync_api import sync_playwright

OUT = Path(__file__).resolve().parents[1] / "docs" / "evidence"
OUT.mkdir(exist_ok=True, parents=True)

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome", headless=True)
    page = browser.new_page(viewport={"width": 1672, "height": 941})
    page.set_default_timeout(15000)
    if page.request.get("http://127.0.0.1:5173/health").json()["mode"] != "MOCK_LLM":
        raise SystemExit("截图脚本仅可在离线茶馆运行。请先切换至离线脚本。")
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.goto("http://127.0.0.1:5173/#teahouse")
    page.locator('[role="application"] canvas').last.wait_for()
    page.get_by_text("离线脚本", exact=True).wait_for()
    page.wait_for_timeout(450)

    def capture(name):
        page.screenshot(path=OUT / (name + ".jpg"), quality=90)

    capture("02-exploration")
    page.keyboard.press("h")
    capture("01-teahouse")
    page.keyboard.press("h")
    page.get_by_role("button", name="掷碎银").click()
    page.get_by_text("王掌柜收下茶钱", exact=False).first.wait_for()
    page.get_by_role("button", name="拍案拔刀").click()
    page.locator(".conversation").wait_for()
    page.wait_for_timeout(1300)
    capture("03-conflict")
    page.get_by_text("拦下盘问 · 请先收刀").wait_for()
    page.get_by_role("button", name="收刀").first.click()
    page.get_by_text("向雷捕头陈述", exact=False).wait_for()
    page.get_by_role("button", name="天机", exact=True).click()
    page.get_by_role("button", name="核对茶钱", exact=True).click()
    assert "收钱的人" in page.get_by_label("交谈内容").input_value()
    page.get_by_label("发送").click()
    page.get_by_text("已当面发问", exact=True).wait_for()
    page.wait_for_timeout(240)
    capture("04-inspector")
    if "--screens-only" in sys.argv:
        assert not errors, errors
        browser.close()
        sys.exit(0)
    page.locator(".status").filter(has_text="让路").wait_for()
    page.get_by_role("button", name="复盘", exact=True).click()
    page.get_by_text("一案始末", exact=True).wait_for()
    page.get_by_role("button", name="回到茶馆", exact=True).click()
    page.locator(".inspector").get_by_text("现场重试", exact=True).click()
    page.get_by_role("button", name="保持沉默").wait_for()
    page.get_by_role("button", name="保持沉默").click()
    page.locator(".status").filter(has_text="让路").wait_for()
    assert not errors, errors
    print("Offline UI: payment, report, inquiry, release, retry and silent release passed.")
    browser.close()
