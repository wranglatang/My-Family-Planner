"""Only publish a versioned, checked commit from main; allow CI to finish first."""
import json
import os
import re
import subprocess
import time
from pathlib import Path


def git(*args):
    return subprocess.check_output(['git', *args], text=True).strip()


tag = os.environ['RELEASE_TAG']
if not re.fullmatch(r'v(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)', tag):
    raise SystemExit('Use a stable tag such as v0.1.0.')
sha = git('rev-parse', '--verify', f'refs/tags/{tag}^{{commit}}')
subprocess.run(['git', 'merge-base', '--is-ancestor', sha, 'origin/main'], check=True)
# Prevent publishing an old release as latest after a newer release.
versions = [tuple(map(int, t[1:].split('.'))) for t in git('tag', '--merged', 'origin/main').splitlines()
            if re.fullmatch(r'v(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)', t)]
version = tag[1:]
if tuple(map(int, version.split('.'))) < max(versions):
    raise SystemExit('An older version cannot replace latest. Publish the newest version tag.')
subprocess.run(['git', 'checkout', '--detach', f'refs/tags/{tag}'], check=True)
package = json.loads(Path('package.json').read_text())
lock = json.loads(Path('package-lock.json').read_text())
if any(v != version for v in [package['version'], lock['version'], lock['packages']['']['version']]):
    raise SystemExit('Tag, package.json, and package-lock.json versions must match.')
required = {'Test and build', 'Docker startup and persistence'}
for attempt in range(60):
    data = json.loads(subprocess.check_output([
        'gh', 'api', '--paginate', '--slurp',
        f'repos/{os.environ["GITHUB_REPOSITORY"]}/commits/{sha}/check-runs?filter=latest&per_page=100'
    ], text=True))
    checks = [c for page in data for c in page['check_runs'] if c['app']['slug'] == 'github-actions']
    failed = {c['name'] for c in checks if c['name'] in required and c['status'] == 'completed' and c['conclusion'] != 'success'}
    if failed:
        raise SystemExit(f'Required checks did not pass: {sorted(failed)}')
    passed = {c['name'] for c in checks if c['conclusion'] == 'success'}
    if required <= passed:
        break
    print(f'Waiting for checks on {sha}: {sorted(required - passed)}', flush=True)
    time.sleep(10)
else:
    raise SystemExit('Checks did not finish within ten minutes. Rerun after they pass.')
with open(os.environ['GITHUB_OUTPUT'], 'a') as output:
    output.write(f'version={version}\nsha={sha}\nimage=ghcr.io/{os.environ["GITHUB_REPOSITORY"].lower()}\n')
