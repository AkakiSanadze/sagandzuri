#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Sagandzuri daily Telegram digest.

Reads the public today.json / week.json (falls back to the local repo copy),
builds a Georgian text digest and sends it via the Telegram Bot API.
Prints nothing on success (silent cron job); prints errors on failure.
Flags: --dry (print messages instead of sending), --week (also force weekly message).
"""
import json
import os
import re
import sys
import urllib.request
from datetime import datetime, timezone, timedelta

SITE = 'https://sagandzuri.vercel.app'
REPO = os.path.expanduser('~/Desktop/sagandzuri')
ENV_FILE = os.path.expanduser('~/.hermes/.env')
MONTHS = ['იანვარი', 'თებერვალი', 'მარტი', 'აპრილი', 'მაისი', 'ივნისი', 'ივლისი', 'აგვისტო', 'სექტემბერი', 'ოქტომბერი', 'ნოემბერი', 'დეკემბერი']
MONTHS_FROM = [
    'იანვრიდან', 'თებერვლიდან', 'მარტიდან', 'აპრილიდან', 'მაისიდან', 'ივნისიდან',
    'ივლისიდან', 'აგვისტოდან', 'სექტემბრიდან', 'ოქტომბრიდან', 'ნოემბრიდან', 'დეკემბრიდან'
]
TBILISI = timezone(timedelta(hours=4))


def log(msg):
    print(msg)


def read_secret(key):
    try:
        with open(ENV_FILE, encoding='utf-8') as f:
            for line in f:
                m = re.match(r'\s*(?:export\s+)?([A-Z0-9_]+)\s*=\s*(.*)\s*$', line)
                if m and m.group(1) == key:
                    return m.group(2).strip().strip('"').strip("'")
    except OSError:
        pass
    return ''


def fetch_json(name):
    url = SITE + '/data/' + name + '?t=' + str(int(datetime.now(timezone.utc).timestamp()))
    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'sagandzuri-digest/1.0'})
        with urllib.request.urlopen(req, timeout=25) as r:
            return json.loads(r.read().decode('utf-8'))
    except Exception as e:
        log('FETCH_FAIL ' + name + ' ' + str(e))
    path = os.path.join(REPO, 'data', name)
    with open(path, encoding='utf-8') as f:
        return json.load(f)


def fmt_day(iso_date):
    y, m, d = iso_date.split('-')
    return str(int(d)) + ' ' + MONTHS[int(m) - 1]


def fmt_day_from(iso_date):
    y, m, d = iso_date.split('-')
    return str(int(d)) + ' ' + MONTHS_FROM[int(m) - 1]


def cut(s, n):
    s = ' '.join(str(s or '').split())
    return s if len(s) <= n else s[:n - 1].rstrip() + '…'


def item_lines(items, limit=80):
    out = []
    for it in items:
        line = str(it.get('rank', '?')) + '. ' + cut(it.get('title'), limit)
        meta = []
        if it.get('channel'):
            meta.append(cut(it.get('channel'), 22))
        meta.append(str(it.get('score', '')) + ' ქულა')
        out.append(line + ' — ' + ' · '.join(meta))
        out.append(it.get('url', ''))
    return '\n'.join(out)


def build_messages():
    today = fetch_json('today.json')
    msgs = []
    day_head = '📦 საგანძური — დღის ათეული'
    if today.get('date'):
        day_head += ' · ' + fmt_day(today['date'])
    msgs.append(day_head + '\n\n' + item_lines(today.get('items', [])) + '\n\nსრული ათეული და პლეერი: ' + SITE + '/')
    now = datetime.now(TBILISI)
    if now.weekday() == 0 or '--week' in sys.argv:
        week = fetch_json('week.json')
        wk_head = '🏆 საგანძური — კვირის ოცეული'
        if week.get('weekStart'):
            wk_head += ' · ' + fmt_day_from(week['weekStart'])
        msgs.append(wk_head + '\n\n' + item_lines(week.get('items', []), 70) + '\n\nსრული ოცეული: ' + SITE + '/#/week')
    return msgs


def send(text):
    token = read_secret('TELEGRAM_BOT_TOKEN')
    chat = read_secret('CHAT_ID') or '1685111303'
    if not token:
        log('FAIL no TELEGRAM_BOT_TOKEN')
        return False
    url = 'https://api.telegram.org/bot' + token + '/sendMessage'
    payload = json.dumps({
        'chat_id': chat,
        'text': text,
        'link_preview_options': {'is_disabled': True}
    }).encode('utf-8')
    req = urllib.request.Request(url, data=payload, headers={'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            body = r.read().decode('utf-8', 'replace')
        if '"ok":true' in body.replace(' ', ''):
            return True
        log('FAIL telegram response: ' + body[:300])
        return False
    except Exception as e:
        log('FAIL telegram error: ' + str(e)[:300])
        return False


def main():
    msgs = build_messages()
    if '--dry' in sys.argv:
        for m in msgs:
            print('--- len', len(m))
            print(m)
        return 0
    ok_all = True
    for m in msgs:
        if len(m) > 4096:
            m = m[:4090] + '\n…'
        if not send(m):
            ok_all = False
    return 0 if ok_all else 1


if __name__ == '__main__':
    sys.exit(main())
