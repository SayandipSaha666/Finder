#!/usr/bin/env python3
"""Thin client for the job backend (stdlib only). Every Hermes task talks to the backend through this file.

Usage:
  jobapi.py profile | sources
  jobapi.py start-run RUN_TYPE [SOURCE]
  jobapi.py ingest RUN_ID JOBS_FILE.json
  jobapi.py finish-run RUN_ID STATUS SUMMARY_FILE.json
  jobapi.py recalc | summary | stale [N] | recheck RESULTS_FILE.json
"""
import json, os, sys, time, urllib.error, urllib.request

BASE = os.environ['HERMES_BACKEND_BASE_URL'].rstrip('/')
TOKEN = os.environ['AGENT_INGEST_TOKEN']
REQUIRED = ('sourceName', 'sourceJobUrl', 'companyName', 'jobTitle')


def call(method, path, body=None):
    data = json.dumps(body).encode() if body is not None else None
    for attempt in range(4):  # retry transient failures with backoff
        req = urllib.request.Request(BASE + path, data=data, method=method, headers={
            'Authorization': 'Bearer ' + TOKEN, 'Content-Type': 'application/json'})
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code < 500 and e.code != 429:
                sys.exit('HTTP %s on %s: %s' % (e.code, path, e.read().decode()[:300]))
        except urllib.error.URLError:
            pass
        time.sleep(5 * 2 ** attempt)
    sys.exit('backend unreachable: ' + path)


def ingest(run_id, jobs):
    good = [j for j in jobs if all(j.get(k) for k in REQUIRED)]
    t = {'jobsFound': len(jobs), 'invalidSkipped': len(jobs) - len(good),
         'jobsInserted': 0, 'jobsUpdated': 0, 'duplicatesSkipped': 0}
    for i in range(0, len(good), 50):  # safe to retry: the backend is idempotent
        r = call('POST', '/api/internal/jobs/bulk-ingest', {'runId': run_id, 'jobs': good[i:i + 50]})
        for k in ('jobsInserted', 'jobsUpdated', 'duplicatesSkipped'):
            t[k] += r.get(k, 0)
    return t


def main(a):
    cmd = a[0] if a else ''
    if cmd == 'profile':
        out = call('GET', '/api/internal/profile')
    elif cmd == 'sources':
        out = call('GET', '/api/internal/sources')
    elif cmd == 'start-run':
        out = call('POST', '/api/internal/discovery-runs', {'runType': a[1], 'source': a[2] if len(a) > 2 else None})
    elif cmd == 'ingest':
        out = ingest(a[1], json.load(open(a[2], encoding='utf-8-sig')))
    elif cmd == 'finish-run':
        out = call('PATCH', '/api/internal/discovery-runs/' + a[1],
                   dict(json.load(open(a[3], encoding='utf-8-sig')), status=a[2]))
    elif cmd == 'recalc':
        out = call('POST', '/api/internal/recommendations/recalculate', {})
    elif cmd == 'stale':
        out = call('GET', '/api/internal/jobs/stale?limit=' + (a[1] if len(a) > 1 else '50'))
    elif cmd == 'recheck':
        out = call('POST', '/api/internal/jobs/recheck', json.load(open(a[1], encoding='utf-8-sig')))
    elif cmd == 'summary':  # adjust field names and the since parameter to match your API
        runs = call('GET', '/api/discovery-runs?since=24h')
        for r in runs.get('runs', runs):
            print('%-8s %-16s found=%s new=%s upd=%s dup=%s %s' % (
                r['status'], r['runType'], r['jobsFound'], r['jobsInserted'],
                r['jobsUpdated'], r['duplicatesSkipped'], r.get('errorSummary') or ''))
        return 0
    else:
        sys.exit(__doc__)
    print(json.dumps(out, indent=2))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
