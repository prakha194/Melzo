#!/usr/bin/env python3
"""Announce a Melzo release on Discord (webhook): name, version, date, link. Nothing else.

usage: tools/discord_release.py TAG [--dry-run]
env:   DISCORD_WEBHOOK_URL (required unless --dry-run), GITHUB_TOKEN (optional, API rate limit),
       GITHUB_REPOSITORY (default prakha194/Melzo)
"""
import json
import os
import sys
import subprocess
import time
import urllib.error
import urllib.request
from datetime import datetime

REPO = os.environ.get("GITHUB_REPOSITORY", "prakha194/Melzo")
APP = "Melzo"


def github(path):
    req = urllib.request.Request(
        f"https://api.github.com/repos/{REPO}/{path}",
        headers={"Accept": "application/vnd.github+json", "User-Agent": "melzo-release-bot"},
    )
    token = os.environ.get("GITHUB_TOKEN")
    if token:
        req.add_header("Authorization", f"Bearer {token}")
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.load(r)


def date_of(iso):
    """2026-11-29T10:11:12Z -> 29 Nov 2026."""
    if not iso:
        return ""
    try:
        return datetime.strptime(iso[:10], "%Y-%m-%d").strftime("%d %b %Y")
    except ValueError:
        return iso[:10]


def payload(release):
    tag = release["tag_name"]
    version = tag.removeprefix("v")
    url = release["html_url"]
    when = date_of(release.get("published_at") or release.get("created_at"))
    lines = [f"**{APP} {version}**"]
    if when:
        lines.append(f"Released: {when}")
    lines.append(f"Download: {url}")
    return {
        "username": APP,
        "content": "\n".join(lines),
        "allowed_mentions": {"parse": []},
    }


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    dry = "--dry-run" in sys.argv
    tag = args[0] if args else None
    release = github(f"releases/tags/{tag}") if tag else github("releases/latest")
    data = payload(release)
    if dry:
        print(json.dumps(data, indent=2, ensure_ascii=False))
        return
    hook = os.environ.get("DISCORD_WEBHOOK_URL", "").strip()
    if not hook:
        print("DISCORD_WEBHOOK_URL is not set: nothing posted.")
        return
    req = urllib.request.Request(
        hook,
        data=json.dumps(data).encode(),
        method="POST",
        headers={"Content-Type": "application/json", "User-Agent": "melzo-release-bot"},
    )
    with urllib.request.urlopen(req, timeout=20) as r:
        print(f"Posted {release['tag_name']} to Discord ({r.status}).")

    send_telegram(data["content"])


def send_telegram(text):
    """Same three lines to a Telegram group, when the two secrets are set."""
    token = os.environ.get("TELEGRAM_BOT_TOKEN", "").strip()
    chat = os.environ.get("TELEGRAM_CHAT_ID", "").strip()
    if not token or not chat:
        print("Telegram not configured: skipped.")
        return
    body = json.dumps({"chat_id": chat, "text": text, "disable_web_page_preview": False}).encode()
    req = urllib.request.Request(
        f"https://api.telegram.org/bot{token}/sendMessage",
        data=body,
        method="POST",
        headers={"Content-Type": "application/json", "User-Agent": "melzo-release-bot"},
    )
    # The runner's route to Telegram occasionally resets; retry, then fall back to curl.
    last = ""
    for attempt in range(1, 4):
        try:
            with urllib.request.urlopen(req, timeout=25) as r:
                print(f"Posted to Telegram ({r.status}).")
                return
        except urllib.error.HTTPError as e:
            print(f"Telegram refused it: {e.code} {e.read().decode(errors='replace')[:200]}")
            return
        except Exception as e:
            last = str(e)
            print(f"Telegram attempt {attempt} failed: {e}")
            time.sleep(2 * attempt)

    print("Trying Telegram through curl...")
    done = subprocess.run(
        ["curl", "-sS", "-m", "30", "-X", "POST",
         f"https://api.telegram.org/bot{token}/sendMessage",
         "-H", "Content-Type: application/json",
         "-d", json.dumps({"chat_id": chat, "text": text})],
        capture_output=True, text=True)
    if done.returncode == 0 and '"ok":true' in done.stdout:
        print("Posted to Telegram (curl).")
    else:
        print(f"Telegram failed: {last} | curl: {done.stderr.strip()[:160]} {done.stdout.strip()[:160]}")


if __name__ == "__main__":
    main()
