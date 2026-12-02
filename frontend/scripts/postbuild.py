"""Runs after `ng build` (CI and local). Stamps the build so the deployed app, version.json
and the service-worker cache all agree on one version + build id.

  * dist/version.json  <- src/app/release.json + build sha + build time
  * every dist *.js     : __BUILD_SHA__ -> short sha   (shown in Profile)
  * dist/sw.js          : __BUILD__     -> <version>-<sha>  (new cache per build)
  * dist/precache.json  : every file of the build, for offline use and atomic updates

Fails (exit 1) if the version string is missing from the bundle or a token was not replaced.
Usage: python3 scripts/postbuild.py [dist_dir]   (sha from $GITHUB_SHA, else `git rev-parse`)
"""
import json, os, subprocess, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..'))
DIST = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'dist', 'frontend', 'browser')


def sha() -> str:
    s = os.environ.get('GITHUB_SHA')
    if not s:
        try:
            s = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=ROOT, text=True).strip()
        except Exception:
            s = 'local'
    return s[:7]


def main() -> int:
    release = json.load(open(os.path.join(ROOT, 'src', 'app', 'release.json'), encoding='utf-8'))
    version = release['version']
    if release['releases'][0]['version'] != version:
        print('ERROR: release.json: first release entry must match "version"')
        return 1
    build = sha()

    replaced = 0
    found_version = False
    for name in os.listdir(DIST):
        if not name.endswith('.js') or name == 'sw.js':
            continue
        p = os.path.join(DIST, name)
        s = open(p, encoding='utf-8').read()
        if '__BUILD_SHA__' in s:
            s = s.replace('__BUILD_SHA__', build)
            open(p, 'w', encoding='utf-8').write(s)
            replaced += 1
        if f'"{version}"' in s or f"'{version}'" in s or f'version:"{version}"' in s:
            found_version = True
    if not replaced:
        print('ERROR: __BUILD_SHA__ not found in any bundle')
        return 1
    if not found_version:
        print(f'ERROR: version {version} not found in the bundle')
        return 1

    swp = os.path.join(DIST, 'sw.js')
    sw = open(swp, encoding='utf-8').read()
    if '__BUILD__' not in sw:
        print('ERROR: __BUILD__ token missing in sw.js')
        return 1
    open(swp, 'w', encoding='utf-8').write(sw.replace('__BUILD__', f'{version}-{build}'))

    meta = {
        'version': version,
        'build': build,
        'builtAt': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()),
        'releases': release['releases'],
    }
    json.dump(meta, open(os.path.join(DIST, 'version.json'), 'w', encoding='utf-8'), ensure_ascii=False)

    files = []
    for dirpath, _, names in os.walk(DIST):
        for n in names:
            rel = os.path.relpath(os.path.join(dirpath, n), DIST).replace(os.sep, '/')
            if rel in ('sw.js', 'precache.json', 'version.json', '404.html', '.nojekyll') or rel.startswith('.git'):
                continue
            files.append(rel)
    files.sort()
    json.dump(files, open(os.path.join(DIST, 'precache.json'), 'w'), separators=(',', ':'))
    print(f'postbuild: version {version}, build {build}, {len(files)} files precached, {replaced} bundle(s) stamped')
    return 0


if __name__ == '__main__':
    sys.exit(main())
