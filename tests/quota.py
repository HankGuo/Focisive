"""Offline protocol and account-window regressions, no user config or API calls."""
from pathlib import Path
import runpy,unittest,datetime as dt,time,os,sys,tempfile
q=runpy.run_path(str(Path(__file__).resolve().parents[1]/'candidate/src/quota.py'))
parse=q['terminal_result']
class QuotaChecks(unittest.TestCase):
    def test_codex_invert(self):
        rows=q['codex']({'rateLimits':{'primary':{'windowDurationMins':300,'usedPercent':100,'resetsAt':1900000000},'secondary':{'windowDurationMins':10080,'usedPercent':0,'resetsAt':1900000000000}}})['rows']
        self.assertEqual([x['left'] for x in rows],[0,100])
        self.assertEqual(rows[0]['reset'],rows[1]['reset'])
    def test_missing_not_zero(self):
        self.assertFalse(q['codex']({'rateLimits':{'primary':{}}})['rows'])
        self.assertFalse(q['agy']({'usage':{'total_tokens':999}})['rows'])
    def test_bounds(self):
        for n in (-1,101,float('inf'),float('nan')):
            with self.assertRaises(q['QueryError']):q['percent'](n)
    def test_agy_distinct(self):
        data={'response':'Gemini Models\tWeekly Limit Remaining\t0%\t2026-12-30T10:13:04Z\nClaude and GPT models\tFive Hour Limit Remaining\t100%\t\nGemini Models\tWeekly Limit Remaining\tN/A'}
        rows=q['agy'](data)['rows']
        self.assertEqual(len(rows),2)
        self.assertEqual(rows[0]['group'],'Claude and GPT models')
        self.assertEqual(rows[0]['left'],100)
        self.assertEqual(rows[1]['left'],0)
        self.assertEqual(rows[1]['reset'],int(dt.datetime(2026,12,30,10,13,4,tzinfo=dt.timezone.utc).timestamp())*1000)
    def test_kimi_context_ignored(self):
        data=parse('kimi','Context window 99% (1 / 1M) │ Plan usage │ 5h limit ░░░░░░ 0% used resets in 4h 7m │ Monthly limit █████░░░ 48% used resets in 3d 4h 7m')
        self.assertEqual([r['left'] for r in data['rows']],[100,52])
        self.assertAlmostEqual(data['rows'][0]['reset']/1000-time.time(),14820,delta=4)
    def test_mcode_balance(self):
        d=parse('mcode','Credits 0 │ 5-hour [████] 98% left · resets in 3h 20m │ Weekly [█] 11% left')
        self.assertEqual(d['credits'],'0')
        self.assertEqual([r['left'] for r in d['rows']],[98,11])
    def test_terminal_repaint(self):
        self.assertEqual(parse('mcode','Weekly [█] 33% left Weekly [█] 31% left')['rows'],[dict(name='每周',left=31)])
    def test_claude_no_quota(self):
        self.assertFalse(parse('claude','Estimated cost $9.9, Usage 99 input tokens, 0 output tokens')['rows'])
    def test_claude_windows(self):
        self.assertEqual([r['left'] for r in parse('claude','Current session ████ 32% used Current week (all models) ██ 70% used')['rows']],[68,30])
    def test_skill_and_untrusted_not_submitted(self):
        for agent in ('mcode','kimi','claude'):
            self.assertFalse(q['confirmed'](agent,'❯ /pico-emulator-usage ...'))
            self.assertFalse(q['confirmed'](agent,'Trust this project?'))
            self.assertFalse(q['confirmed'](agent,'/usage'))
    def test_unknown_client(self):
        self.assertFalse(q['agy']({'response':'Warning: 30% used'})['rows'])
    def test_strip_escape_codes(self):
        self.assertEqual(q['plain'](b'\x1b[32m15%\x1b[0m'),'15%')
    def test_pty_clean_shutdown(self):
        import subprocess,signal
        with tempfile.TemporaryDirectory() as tmp:
            script=Path(tmp)/'fake'
            script.write_text('#!/bin/bash\necho $$ > child.pid\ntrap "" TERM HUP\nexec /bin/sleep 20\n')
            script.chmod(0o700)
            p=subprocess.Popen([sys.executable,'-IB',str(Path(__file__).resolve().parents[1]/'candidate/src/quota.py'),'kimi',str(script)],cwd=tmp,stdout=subprocess.PIPE)
            try:
                for _ in range(100):
                    if (Path(tmp)/'child.pid').exists():break
                    time.sleep(.03)
                pid=int((Path(tmp)/'child.pid').read_text().strip())
                p.terminate()
                self.assertIn(b'cancel',p.communicate(timeout=3)[0])
                with self.assertRaises(ProcessLookupError):os.kill(pid,0)
            finally:
                if p.poll() is None:p.kill();p.wait()

if __name__=='__main__':unittest.main(verbosity=2)
