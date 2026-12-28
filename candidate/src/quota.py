"""One bounded, read-only account query. Never send a prompt or return a terminal transcript."""
import datetime as dt
import fcntl
import json
import os
import pty
import re
import select
import signal
import struct
import stat
import subprocess
import sys
import termios
import time

class QueryError(Exception):
    pass

def child_environment(who,source):
    # Same narrow provider/connection boundary as the native task runner.
    # CLI files remain in their original HOME; we never return credentials.
    common={'HOME','PATH','TMPDIR','USER','LOGNAME','SHELL','TERM','LANG','NO_COLOR',
            'HTTP_PROXY','HTTPS_PROXY','ALL_PROXY','NO_PROXY','http_proxy','https_proxy','all_proxy','no_proxy',
            'SSL_CERT_FILE','SSL_CERT_DIR','NODE_EXTRA_CA_CERTS','REQUESTS_CA_BUNDLE','CURL_CA_BUNDLE'}
    provider={
        'codex':('OPENAI_','CODEX_API_KEY','CODEX_SQLITE_HOME'),
        'agy':('GEMINI_','GOOGLE_API_KEY','GOOGLE_APPLICATION_CREDENTIALS','GOOGLE_CLOUD_PROJECT','GOOGLE_CLOUD_LOCATION','ANTIGRAVITY_','AGY_'),
        'kimi':('KIMI_','MOONSHOT_'),
        'mcode':('MINIMAX_','MCODE_'),
        'claude':('ANTHROPIC_',),
        'codebuddy':('CODEBUDDY_','TENCENTCLOUD_')
    }
    return {k:v for k,v in source.items() if k in common or any(k.startswith(x) if x.endswith('_') else k==x for x in provider.get(who,()))}

def percent(value):
    n=float(value)
    if not (0 <= n <= 100):
        raise QueryError('unknown')
    return round(n,2)

def window(label,remaining,reset=None,group=''):
    w={'name':label,'left':percent(remaining)}
    if group:
        w['group']=group
    if isinstance(reset,(float,int)) and reset>0:
        w['reset']=int(reset if reset>100000000000 else reset*1000)
    return w

def codex(data):
    r=data.get('rateLimits') or (data.get('rateLimitsByLimitId') or {}).get('codex') or {}
    result={'rows':[]}
    for key,name in [('primary','主额度'),('secondary','次额度')]:
        entry=r.get(key)
        if not entry or entry.get('usedPercent') is None:
            continue
        mins=entry.get('windowDurationMins')
        if isinstance(mins,int) and 0<mins<100000:
            name={300:'5 小时',10080:'每周',1440:'每日'}.get(mins,str(mins//60)+' 小时' if mins%60==0 else str(mins)+' 分钟')
        result['rows'].append(window(name,100-percent(entry['usedPercent']),entry.get('resetsAt')))
    credits=r.get('credits') or {}
    if credits.get('hasCredits') and re.fullmatch(r'[\d.]{1,16}',str(credits.get('balance'))):
        result['credits']=str(credits['balance'])
    return result

def agy(obj):
    # CLI JSON includes tab-separated display rows. Ignore its per-call "usage".
    rows=[]
    for line in obj.get('response','').splitlines():
        parts=line.split('\t')
        if len(parts)<3:
            continue
        group,label,value=parts[:3]
        if not re.fullmatch(r'[\w +()./-]{1,52}',group) or not re.fullmatch(r'\d+(?:\.\d+)?%',value):
            continue
        if 'remaining' not in label.lower():
            continue
        name='5 小时' if 'five hour' in label.lower() else '每周' if 'weekly' in label.lower() else ''
        if not name:
            continue
        stamp=None
        if len(parts)>3 and parts[3]:
            try:stamp=dt.datetime.fromisoformat(parts[3].replace('Z','+00:00')).timestamp()
            except ValueError:pass
        rows.append(window(name,value[:-1],stamp,group))
    return {'rows':sorted(rows,key=lambda x:x['name']!='5 小时')[:16]}

def plain(data):
    s=data.decode('utf-8','replace')
    s=re.sub(r'\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)','',s)
    s=re.sub(r'\x1b\[[\d;?]*[ABCDEFGHfJK]',' ',s)
    s=re.sub(r'\x1b\[[0-?]*[ -/]*[@-~]','',s)
    return re.sub(r'\s+',' ',s)

def duration(text):
    part=re.match(r'[\s·|]*resets? in\s*((?:\d+\s*[dhms]\s*){1,4})',text,re.I)
    if not part:return None
    return time.time()+sum(int(n)*{'d':86400,'h':3600,'m':60,'s':1}[u] for n,u in re.findall(r'(\d+)\s*([dhms])',part.group(1).lower()))

def terminal_result(who,text):
    patterns={
      'kimi':r'(5h|Weekly|Monthly|Daily)\s+limit\b[^%│\d]{0,110}(\d+(?:\.\d+)?)%\s*(used|left|remaining)',
      'mcode':r'(5-hour|Weekly|Monthly|Daily)\b[^%│\d]{0,110}(\d+(?:\.\d+)?)%\s*(left|remaining|used)',
      'claude':r'(Current session|Current week(?:\s*\((?:all models|sonnet only|opus only)\))?)[^%│\d]{0,125}(\d+(?:\.\d+)?)%\s*(used|left|remaining)'
    }
    labels={'5h':'5 小时','5-hour':'5 小时','weekly':'每周','monthly':'每月','daily':'每日','current session':'当前窗口','current week':'每周','current week (all models)':'每周','current week (sonnet only)':'Sonnet 每周','current week (opus only)':'Opus 每周'}
    rows={}
    for m in re.finditer(patterns[who],text,re.I):
        name=labels.get(m[1].lower())
        if not name:continue
        pct=percent(m[2])
        if m[3].lower()=='used':pct=100-pct
        rows[name]=window(name,pct,duration(text[m.end():m.end()+60]))
    result={'rows':list(rows.values())}
    if who=='mcode':
        values=re.findall(r'\bCredits\s+([\d,]+(?:\.\d+)?)\b',text)
        if values:result['credits']=values[-1][:20]
    return result

def bound():
    if os.getppid()!=parent or time.monotonic()>deadline:
        raise QueryError('timeout')

def read_part(fd):
    bound()
    if not select.select([fd],[],[],.15)[0]:return b''
    try:chunk=os.read(fd,32768)
    except OSError:raise QueryError('ended')
    if not chunk:raise QueryError('ended')
    return chunk

def terminate(pid):
    if pid<=1 or pid==os.getpgrp():return
    try:os.killpg(pid,signal.SIGTERM)
    except (ProcessLookupError,PermissionError):return
    time.sleep(.18)
    try:os.killpg(pid,signal.SIGKILL)
    except (ProcessLookupError,PermissionError):pass

def exit_classification(raw):
    # Never relay terminal stderr, tracebacks, paths, or credential contents.
    text=plain(raw).lower()
    if re.search(r'trust this (?:folder|project|directory)|trust the files|safety check|信任此|信任这|信任当前',text):return 'trust'
    # A real installed MCode startup requires a migration.lock. Never
    # loosen the quota sandbox to authorize migration of the user's account.
    if re.search(r'migration/migration\.lock|migration\.lock|migration lock',text):return 'migration'
    if re.search(r'permission denied|operation not permitted|sandbox|unable to open database|readonly database|disk i/o error|read-only file system|\beperm\b|\beacces\b',text):return 'permission'
    if re.search(r'not logged in|unauthorized|authentication failed|login required|please sign in|sign in to view account usage',text):return 'account'
    return 'ended'

def default_codex_provider(home,env):
    # Inspect only the top-level provider/profile selectors, never return
    # config content. Unknown/custom API routes are not subscription quotas.
    if env.get('OPENAI_BASE_URL','').rstrip('/') not in ('','https://api.openai.com','https://api.openai.com/v1'):
        return False
    config=os.path.join(home,'.codex','config.toml')
    try:
        with open(config,'r',encoding='utf-8') as handle:
            count=0
            for line in handle:
                count+=len(line)
                if count>4_000_000:return False
                line=line.strip()
                if line.startswith('['):break
                m=re.match(r'^(model_provider|openai_base_url|profile|default_profile)\s*=\s*(.*)$',line)
                if not m:continue
                value=re.match(r"""^(['"])([^'"]*)\1\s*(?:#.*)?$""",m[2])
                if not value:return False
                setting=value[2]
                if m[1]=='model_provider' and setting!='openai':return False
                if m[1]=='openai_base_url' and setting.rstrip('/') not in ('https://api.openai.com','https://api.openai.com/v1'):return False
                if m[1] in ('profile','default_profile') and setting:return False
    except FileNotFoundError:return True
    except (OSError,UnicodeError):return False
    return True

def codex_chatgpt_status(exe,env):
    # Official non-inference CLI account check. No terminal text is returned.
    proc=subprocess.Popen([exe,'login','status'],stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,
                          stderr=subprocess.STDOUT,start_new_session=True,env=env)
    data=b''
    try:
        while True:
            try:chunk=read_part(proc.stdout.fileno())
            except QueryError as issue:
                if str(issue)=='ended':break
                raise
            data+=chunk
            if len(data)>16_384:raise QueryError('overflow')
        code=proc.wait(timeout=.5)
        text=plain(data)
        if code==0 and re.search(r'logged in using chatgpt',text,re.I):return
        if re.search(r'logged in using (?:an? )?api key|api(?: key)? account',text,re.I):raise QueryError('api')
        classification=exit_classification(data)
        raise QueryError(classification if classification!='ended' else 'account')
    finally:
        try:proc.stdout.close()
        finally:
            terminate(proc.pid)
            proc.wait(timeout=.5)

def codex_quota_environment(exe,env,scratch):
    home=env.get('HOME','')
    if not home or not default_codex_provider(home,env):raise QueryError('config')
    # Check the actual configured CLI login before creating any auth reference.
    codex_chatgpt_status(exe,env)
    original=os.path.join(home,'.codex','auth.json')
    try:info=os.stat(original,follow_symlinks=False)
    except OSError:raise QueryError('account')
    if not stat.S_ISREG(info.st_mode) or info.st_uid!=os.getuid():raise QueryError('account')
    # Only a private 0700 scratch symlink, no reading/copying credential
    # bytes; the native seatbelt denies writes to the original file.
    try:
        os.symlink(original,os.path.join(scratch,'auth.json'))
    except OSError:raise QueryError('permission')
    env['CODEX_HOME']=scratch
    for name in ('OPENAI_API_KEY','CODEX_API_KEY','OPENAI_BASE_URL'):
        env.pop(name,None)
    return env

def machine(who,exe):
    env=child_environment(who,os.environ)
    scratch=os.environ.get('FOCISIVE_CODEX_QUOTA_HOME') if who=='codex' else None
    argv=[exe]+(['app-server','--stdio'] if who=='codex' else ['usage','--json'])
    if scratch:
        env=codex_quota_environment(exe,env,scratch)
        argv+=['--forced-login-method','chatgpt']
    if who=='codex' and env.get('CODEX_SQLITE_HOME'):
        # The native app supplies a fresh private scratch directory; do not
        # create or migrate databases inside the user's original Codex home.
        argv+=['--log-dir',os.path.join(os.path.dirname(env['CODEX_SQLITE_HOME']),'logs')]
    proc=subprocess.Popen(argv,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,start_new_session=True,env=env)
    os.set_blocking(proc.stderr.fileno(),False)
    err=b'';error_count=0
    def drain_error():
        nonlocal err,error_count
        while True:
            try:part=os.read(proc.stderr.fileno(),8192)
            except BlockingIOError:return
            if not part:return
            error_count+=len(part)
            if error_count>2_000_000:raise QueryError('overflow')
            err=(err+part)[-8192:]
    def send(obj):
        proc.stdin.write(json.dumps(obj).encode()+b'\n');proc.stdin.flush()
    try:
        buf=b'';count=0
        if who=='codex':
            version=os.environ.get('FOCISIVE_APP_VERSION','0.1.2')
            if not re.fullmatch(r'\d+\.\d+\.\d+(?:[-.][A-Za-z0-9.-]{1,30})?',version):version='0.1.2'
            send({'id':1,'method':'initialize','params':{'clientInfo':{'name':'focisive','title':'Focisive','version':version}}})
        while True:
            drain_error()
            try:chunk=read_part(proc.stdout.fileno())
            except QueryError as issue:
                drain_error()
                if who=='agy' and str(issue)=='ended' and buf:return agy(json.loads(buf))
                if str(issue)=='ended':raise QueryError(exit_classification(err))
                raise
            count+=len(chunk)
            if count>2_000_000:raise QueryError('overflow')
            buf+=chunk
            if who=='agy':continue
            while b'\n' in buf:
                msg,buf=buf.split(b'\n',1)
                try:data=json.loads(msg)
                except ValueError:continue
                if data.get('id')==1:
                    send({'method':'initialized'})
                    send({'id':2,'method':'account/rateLimits/read'})
                if data.get('id')==2:
                    if 'error' in data:raise QueryError('account')
                    return codex(data['result'])
    finally:
        try:
            proc.stdin.close();proc.stdout.close();proc.stderr.close()
        finally:
            terminate(proc.pid)
            proc.wait(timeout=.5)

# Only submit when the interactive client's own autocomplete confirms the
# built-in /usage action. Never confirm a trust/login dialog or run a skill.
def confirmed(who,s):
    return bool(re.search({
      'kimi':r'usage\s+Show session tokens \+ context window \+ plan quotas',
      'mcode':r'(?:/usage|→ usage)\s+Show session usage',
      'claude':r'/usage\s+Show session cost, plan usage'
    }[who],s,re.I))

def interactive(who,command):
    pid,fd=pty.fork()
    if pid==0:
        try:
            env=child_environment(who,os.environ)
            env.update(TERM='xterm-256color',LANG='en_US.UTF-8',COLUMNS='142',LINES='48')
            os.execve(command[0],command,env)
        finally:os._exit(1)
    try:
        fcntl.ioctl(fd,termios.TIOCSWINSZ,struct.pack('HHHH',48,142,0,0))
        stage='start';buf=b'';count=0;last=time.monotonic();started=last;api=False
        while True:
            try:chunk=read_part(fd)
            except QueryError as issue:
                if str(issue)=='ended':raise QueryError(exit_classification(buf))
                raise
            if chunk:
                count+=len(chunk)
                if count>2_000_000:raise QueryError('overflow')
                if b'\x1b[6n' in chunk:os.write(fd,b'\x1b[1;1R')
                if b'\x1b[c' in chunk:os.write(fd,b'\x1b[?1;2c')
                buf=(buf+chunk)[-250000:]
                last=time.monotonic()
            elapsed=time.monotonic()-started
            if time.monotonic()-last<.32 and elapsed<3:continue
            text=plain(buf)
            if re.search(r'\btrust this (?:folder|project|directory)|trust the files|safety check|信任此|信任这|信任当前',text,re.I):raise QueryError('trust')
            if stage=='start':
                marker={'mcode':r'Ask Mcode|/ autocomplete','kimi':r'No session yet|context:\s*\d+%|Kimi Code now starts','claude':r'Claude Code v[\d.]+'}[who]
                if not re.search(marker,text,re.I):continue
                api='API Usage Billing' in text
                os.write(fd,b'/usage');stage='check';buf=b'';started=time.monotonic()
            elif stage=='check':
                if not confirmed(who,text):
                    if elapsed>3:raise QueryError('unconfirmed')
                    continue
                os.write(fd,b'\r');stage='answer';buf=b'';started=time.monotonic()
            else:
                reply=terminal_result(who,text)
                if (reply['rows'] or reply.get('credits')) and elapsed>1.35:return reply
                if api and 'Estimated cost' in text and elapsed>1.5:raise QueryError('api')
                if elapsed>9:raise QueryError('unknown')
    finally:
        try:
            os.close(fd)
        finally:
            terminate(pid)
            os.waitpid(pid,0)

def main():
    global deadline,parent
    deadline=time.monotonic()+20
    parent=os.getppid()
    def stop(sig,frame):
        signal.signal(signal.SIGTERM,signal.SIG_IGN)
        raise QueryError('cancel')
    signal.signal(signal.SIGTERM,stop)
    who,exe=sys.argv[1:3]
    if who in ('agy','codex'):return machine(who,exe)
    if who not in ('mcode','claude','kimi'):raise QueryError('unsupported')
    for name in ('CLAUDECODE','CODEX_THREAD_ID','NO_COLOR','CODEX_CI','CODEX_INTERNAL_ORIGINATOR_OVERRIDE','CODEX_MANAGED_BY_NPM'):
        os.environ.pop(name,None)
    argv=[exe]
    if who=='kimi':
        # Installed Kimi Code supplies these per-process opt-outs. A passive
        # quota check must not start a CLI updater or alter local installation.
        os.environ['KIMI_CODE_NO_AUTO_UPDATE']='1'
        os.environ['KIMI_CLI_NO_AUTO_UPDATE']='1'
    if who=='mcode' and len(sys.argv)==4:argv+=['--preserve-symlinks','--preserve-symlinks-main',sys.argv[3]]
    if who=='claude':argv+=['--strict-mcp-config','--tools','Read']
    return interactive(who,argv)

if __name__=='__main__':
    try:
        obj=main()
        if not obj.get('rows') and not obj.get('credits'):raise QueryError('unknown')
    except QueryError as err:obj={'error':str(err)}
    except Exception:obj={'error':'unknown'}
    print(json.dumps(obj,ensure_ascii=False))
