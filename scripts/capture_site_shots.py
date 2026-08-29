# -*- coding: utf-8 -*-
import json
import os
import sys
import urllib.request
from pathlib import Path

from playwright.sync_api import sync_playwright

EMAIL = os.environ["SS_EMAIL"].strip()
PASSWORD = os.environ["SS_PASSWORD"].strip()
BASE = "http://127.0.0.1:3000"
STRAPI = "http://127.0.0.1:1337"
OUT = Path(r"C:\Users\HP\OneDrive\Desktop\SignSight\docs\presentation-images\site-shots")
CHROME = r"C:\Users\HP\AppData\Local\Google\Chrome\Application\chrome.exe"

PAGES = [
    ("01-dashboard", "/dashboard"),
    ("02-dictionary", "/dashboard/DictionaryPage"),
    ("03-training", "/dashboard/DictionaryPage/TrainingPage"),
    ("04-learning", "/dashboard/Learning"),
    ("05-practice", "/dashboard/Practice"),
    ("06-profile", "/dashboard/profile"),
    ("07-student", "/student"),
    ("08-student-lessons", "/student/lessons"),
]


def shot(page, name):
    path = OUT / f"{name}.png"
    page.wait_for_timeout(900)
    page.screenshot(path=str(path), full_page=False)
    print("saved", path.name, path.stat().st_size, "url=", page.url)


def login_strapi():
    # try classroom login first then local
    for url, payload in [
        (
            f"{STRAPI}/api/classroom/login",
            {"identifier": EMAIL, "password": PASSWORD, "accountType": "student"},
        ),
        (
            f"{STRAPI}/api/auth/local",
            {"identifier": EMAIL, "password": PASSWORD},
        ),
    ]:
        req = urllib.request.Request(
            url,
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            if data.get("jwt"):
                print("auth via", url, "ok user=", data.get("user", {}).get("username") or data.get("user", {}).get("email"))
                return data["jwt"], data.get("user") or {}
            print("auth response without jwt from", url, list(data.keys()))
        except Exception as e:
            print("auth fail", url, e)
    return None, None


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    jwt, user = login_strapi()
    if not jwt:
        print("Could not authenticate via API", file=sys.stderr)
        sys.exit(2)

    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=CHROME, headless=True)
        context = browser.new_context(
            viewport={"width": 1440, "height": 900},
            locale="ar",
            device_scale_factor=1.25,
        )
        page = context.new_page()

        page.goto(BASE + "/", wait_until="domcontentloaded", timeout=90000)
        page.wait_for_timeout(1500)
        shot(page, "00-home")

        page.goto(BASE + "/login", wait_until="domcontentloaded", timeout=90000)
        page.wait_for_timeout(1500)
        shot(page, "00-login")

        # inject session
        page.evaluate(
            """([jwt, user]) => {
              localStorage.setItem('jwt', jwt);
              localStorage.setItem('token', jwt);
              localStorage.setItem('user', JSON.stringify(user));
              localStorage.setItem('signsight_active_user_id', String(user.id || ''));
              document.cookie = 'signsight_auth=1; path=/; max-age=604800; SameSite=Lax';
              window.dispatchEvent(new Event('signsight-auth-changed'));
            }""",
            [jwt, user],
        )

        for name, path in PAGES:
            try:
                page.goto(BASE + path, wait_until="domcontentloaded", timeout=90000)
                page.wait_for_timeout(2200)
                # if bounced to login, reinject
                if "/login" in page.url:
                    page.evaluate(
                        """([jwt, user]) => {
                          localStorage.setItem('jwt', jwt);
                          localStorage.setItem('token', jwt);
                          localStorage.setItem('user', JSON.stringify(user));
                          document.cookie = 'signsight_auth=1; path=/; max-age=604800; SameSite=Lax';
                        }""",
                        [jwt, user],
                    )
                    page.goto(BASE + path, wait_until="domcontentloaded", timeout=90000)
                    page.wait_for_timeout(2200)
                shot(page, name)
            except Exception as e:
                print("FAIL", name, e)

        browser.close()
    print("DONE")


if __name__ == "__main__":
    main()
