#!/usr/bin/python3
"""Deterministic fake executable. It never reads any user files or networks."""
import json
import os
from pathlib import Path
import re
import sys
import time
import uuid

ROOT = Path(os.environ['FOCISIVE_QA_ROOT']).resolve()
HOME = Path(os.environ['HOME']).resolve()
AGENT = Path(sys.argv[0]).name
assert HOME == ROOT / 'home' and Path(sys.argv[0]).resolve() == ROOT / 'fixture'
assert AGENT in {'codex','agy','kimi','mcode','claude','codebuddy'}
PROMPT = sys.argv[sys.argv.index("-p")+1] if "-p" in sys.argv else sys.argv[-1]
assert '【用户本轮原话】\n' in PROMPT, 'not a QA prompt'
USER = PROMPT.split('【用户本轮原话】\n',1)[1].splitlines()[0]
SCENARIO = next((s for token,s in [('FQ_CHAIN','chain'),('FQ_PARALLEL_A','parallel-A'),('FQ_PARALLEL_B','parallel-B'),('FQ_ORDINARY','ordinary'),('FQ_DENY','deny')] if token in USER),None)
assert SCENARIO, USER
PROTOCOL = PROMPT.rsplit('【定焦·本次可用协作桥】',1)[1] if '【定焦·本次可用协作桥】' in PROMPT else ''
NONCE = re.search(r'\[\[FOCISIVE_HANDOFF:([^\]\n]+)\]\]',PROTOCOL)
STEP = ''
if SCENARIO == 'chain':
    continuation='【你上次交出的分工和本次真实回信】' in PROMPT
    STEP = {'codex':'A1' if continuation else 'A0','kimi':'B1' if continuation else 'B0','claude':'C0'}.get(AGENT,'unexpected')
else:
    STEP=SCENARIO
CALL_ID = str(uuid.uuid4())


def log(event, **extra):
    t={'event':event,'scenario':SCENARIO,'step':STEP,'agent':AGENT,'call_id':CALL_ID,'pid':os.getpid(),'cwd':os.getcwd(),'time_ns':time.time_ns(),'fake':True,**extra}
    if event=='start':
        t['nonce']=NONCE.group(1) if NONCE else ''
        t['model']=sys.argv[sys.argv.index('--model')+1] if '--model' in sys.argv else ''
        t['effort']=sys.argv[sys.argv.index('--effort')+1] if '--effort' in sys.argv else ''
    fd=os.open(HOME/'handoff-trace.jsonl',os.O_CREAT|os.O_WRONLY|os.O_APPEND,0o600)
    try: os.write(fd,(json.dumps(t,ensure_ascii=False)+'\n').encode())
    finally: os.close(fd)


def handoff(to,task,body):
    assert NONCE, 'dispatch did not carry a current nonce'
    return body+'\n[[FOCISIVE_HANDOFF:'+NONCE.group(1)+']]\n'+json.dumps({'to':to,'task':task},ensure_ascii=False,separators=(',',':'))+'\n[[/FOCISIVE_HANDOFF]]'


def output(body):
    # Exercise the real production parser paths in Runner.swift, not JS mocks.
    if AGENT=='codex':
        print(json.dumps({'type':'item.completed','item':{'type':'agent_message','text':body}},ensure_ascii=False))
        print(json.dumps({'type':'turn.completed','usage':{'input_tokens':1,'output_tokens':1}}))
    elif AGENT=='kimi':
        print(body)
    else:
        print(json.dumps({'type':'result','result':body,'is_error':False},ensure_ascii=False))


log('start')
assert Path.cwd()==ROOT/'project'
assert (Path.cwd()/'TASK.md').read_text()=='NATIVE-HANDOFF-PROJECT-PROOF\n'
if SCENARIO=='chain':
    assert 'FQ_PARALLEL' not in PROMPT
    assert sys.argv[sys.argv.index('--model')+1]=='qa-old-'+AGENT, (AGENT,'model snapshot changed')
    if AGENT!='kimi':
        assert sys.argv[sys.argv.index('--effort')+1]=='high'
    assert 'NATIVEQA_ROLE_OLD_'+AGENT in PROMPT
    if AGENT!='codex':
        assert 'FQ_PRIVATE_DO_NOT_SHARE' not in PROMPT, 'private lead context was forwarded to a delegated Agent'
        assert '本次只读' in PROMPT
    if STEP=='A0':
        assert 'FQ_PRIVATE_DO_NOT_SHARE' in PROMPT, 'lead did not retain its own completed private history'
        assert NONCE
        time.sleep(.22)
        body=handoff('kimi','FQ_SUB_B 跨成员验证','A_PREPARE')
    elif STEP=='B0':
        assert 'FQ_SUB_B' in PROMPT and '委派' in PROMPT
        time.sleep(.22)
        body=handoff('claude','FQ_SUB_C 查阅共享项目实际返回','B_PREPARE')
    elif STEP=='C0':
        assert 'FQ_SUB_C' in PROMPT and '委派' in PROMPT
        assert '可请求伙伴 ID：' in PROMPT
        # Ancestors codex/kimi must not be offered, while the remaining roster may be used.
        choices=re.search(r'可请求伙伴 ID：([^。]+)',PROTOCOL).group(1).split('、')
        assert 'codex' not in choices and 'kimi' not in choices, choices
        body='C_PROOF_NATIVE_CHILD'
    elif STEP=='B1':
        assert 'C_PROOF_NATIVE_CHILD' in PROMPT and 'B_PREPARE' in PROMPT
        body='B_RETURN_NATIVE_C_PROOF_NATIVE_CHILD'
    elif STEP=='A1':
        assert 'B_RETURN_NATIVE_C_PROOF_NATIVE_CHILD' in PROMPT and 'A_PREPARE' in PROMPT
        body='A_FINAL_NATIVE_B_RETURN_NATIVE_C_PROOF_NATIVE_CHILD'
    else:
        raise AssertionError(STEP)
elif SCENARIO.startswith('parallel-'):
    assert AGENT=='codex'
    # These tasks are sent after the chain completed. Their user text and native
    # arguments are independent. Completed earlier history may be present.
    assert sys.argv[sys.argv.index('--model')+1]=='qa-new-codex'
    time.sleep(1.0 if SCENARIO=='parallel-A' else .10)
    body='PARALLEL_NATIVE_A' if SCENARIO=='parallel-A' else 'PARALLEL_NATIVE_B'
elif SCENARIO=='ordinary':
    # The literal current nonce is deliberately present inside a code fence.
    assert AGENT=='codex' and NONCE
    body='ORDINARY_NATIVE @Claude 只是解释\n```text\n'+handoff('claude','DO_NOT_RUN','example')+'\n```'
else:
    assert SCENARIO=='deny' and AGENT=='codex' and NONCE
    choices=re.search(r'可请求伙伴 ID：([^。]+)',PROTOCOL).group(1).split('、')
    assert 'claude' not in choices, choices
    body=handoff('claude','FORBIDDEN_CHILD','DENY_NATIVE')
# Log completion before returning the actual process output; the app must start
# the next dependent call only after this process produced a valid result.
log('end')
output(body)
