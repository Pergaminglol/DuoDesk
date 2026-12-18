"""Integration test with fake CLI executables; no provider calls."""
import json, os, pathlib, re, shutil, subprocess, tempfile, time
from urllib import request, error

root = pathlib.Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as tmp:
    path = pathlib.Path(tmp)
    for name in ('claude', 'codex'):
        f = path / name
        f.write_text('#!/bin/sh\nprintf "%s\\n" "$0 $*"\ncat\n')
        f.chmod(0o700)
    env = dict(os.environ, PATH=tmp + ':' + os.environ['PATH'], DUO_PORT='14317')
    with subprocess.Popen([shutil.which('node'), str(root/'server.mjs'), tmp], env=env, stdout=subprocess.PIPE) as proc:
        try:
            url = 'http://127.0.0.1:14317'
            assert proc.stdout.readline().decode().strip().endswith(url)
            page = request.urlopen(url).read().decode()
            assert 'DuoDesk' in page and 'SESSION_TOKEN' not in page
            token = re.search(r"const token='([a-f0-9]{64})'", page).group(1)
            def call(step, approved=False, origin=url):
                req=request.Request(url+'/run',json.dumps(dict(step=step,approved=approved,task='Test ÆØÅ',handoff='plan')).encode(),headers={'Origin':origin,'Content-Type':'application/json','X-Duo-Token':token})
                try:
                    with request.urlopen(req, timeout=5) as response:
                        return response.status, json.load(response)
                except error.HTTPError as e:
                    return e.code, json.load(e)
            assert call('plan',origin='https://example.test')[0]==403
            assert call('build')[0]==400
            assert call('__proto__')[0]==400
            for step,arg in [('plan','--permission-mode plan'),('build','--sandbox workspace-write'),('review','--restricted')]:
                status,data=call(step,True)
                assert status==200 and arg in data['output'] and 'Test ÆØÅ' in data['output'],data
            print('Passed: HTML, origin check, build approval, invalid steps, plan/build/review and UTF-8.')
        finally:
            proc.terminate()
