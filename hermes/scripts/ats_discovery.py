#!/usr/bin/env python3
"""Deterministic ATS connector (PRD Task A).
Usage: ats_discovery.py greenhouse|lever|ashby [--dry-run]
Reads the curated board list from ats-boards.json (same folder)."""
import html, json, re, sys, time, urllib.request
from datetime import datetime, timezone
from pathlib import Path
import jobapi

URLS = {
    'greenhouse': 'https://boards-api.greenhouse.io/v1/boards/{}/jobs?content=true',
    'lever': 'https://api.lever.co/v0/postings/{}?mode=json',
    'ashby': 'https://api.ashbyhq.com/posting-api/job-board/{}',
}
WORK_MODE = {'remote': 'remote', 'hybrid': 'hybrid', 'on-site': 'onsite', 'onsite': 'onsite'}


def fetch(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'job-discovery-agent/1.0 (personal use)'})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def plain(s):
    return ' '.join(re.sub('<[^>]+>', ' ', html.unescape(s or '')).split())


def iso(v):
    if isinstance(v, (int, float)):
        return datetime.fromtimestamp(v / 1000, timezone.utc).isoformat()
    return v or None


def greenhouse(d):
    for j in d.get('jobs', []):
        yield dict(externalId=str(j['id']), sourceJobUrl=j['absolute_url'], applicationUrl=j['absolute_url'],
                   jobTitle=j['title'], description=plain(j.get('content')),
                   location=(j.get('location') or {}).get('name'),
                   postedAt=iso(j.get('first_published') or j.get('updated_at')))


def lever(d):
    for j in d:
        c = j.get('categories') or {}
        yield dict(externalId=j['id'], sourceJobUrl=j['hostedUrl'], applicationUrl=j.get('applyUrl'),
                   jobTitle=j['text'], description=j.get('descriptionPlain') or '', location=c.get('location'),
                   employmentType=c.get('commitment'), workMode=j.get('workplaceType'),
                   postedAt=iso(j.get('createdAt')))


def ashby(d):
    for j in d.get('jobs', []):
        yield dict(externalId=j['id'], sourceJobUrl=j['jobUrl'], applicationUrl=j.get('applyUrl'),
                   jobTitle=j['title'], description=j.get('descriptionPlain') or plain(j.get('descriptionHtml')),
                   location=j.get('location'), employmentType=j.get('employmentType'),
                   postedAt=iso(j.get('publishedAt')))


NORM = {'greenhouse': greenhouse, 'lever': lever, 'ashby': ashby}


def main(src, dry):
    boards = json.loads((Path(__file__).parent / 'ats-boards.json').read_text(encoding='utf-8-sig'))[src]
    name = src.capitalize()
    run_id = None if dry else jobapi.call('POST', '/api/internal/discovery-runs',
                                          {'runType': 'daily_source', 'source': name})['runId']
    jobs, errors = [], []
    for b in boards:  # one failing board never stops the others
        try:
            for j in NORM[src](fetch(URLS[src].format(b['id']))):
                wm = (j.pop('workMode', None) or '').lower()
                # closingAt stays null: these public APIs publish no deadline and we never invent one
                jobs.append(dict(j, sourceName=name, companyName=b['company'],
                                 workMode=WORK_MODE.get(wm, 'unknown'), closingAt=None))
        except Exception as e:
            errors.append(b['id'] + ': ' + str(e))
            if getattr(e, 'code', 0) == 429:  # rate limited: stop this source
                break
        time.sleep(1)
    if dry:
        print(json.dumps(jobs[:3], indent=2))
        print('%d jobs, %d errors %s' % (len(jobs), len(errors), errors), file=sys.stderr)
        return 0
    totals = jobapi.ingest(run_id, jobs)
    status = 'failed' if errors and not jobs else 'partial' if errors else 'success'
    jobapi.call('PATCH', '/api/internal/discovery-runs/' + run_id,
                dict(totals, status=status, errorSummary='; '.join(errors)[:1000] or None))
    print(json.dumps(dict(totals, runId=run_id, source=name, status=status, errors=errors), indent=2))
    return 1 if status == 'failed' else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1], '--dry-run' in sys.argv))
