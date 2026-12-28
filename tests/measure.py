"""Sample the isolated test app and observed descendants. Never log command lines."""
import subprocess,sys,time,json
from pathlib import Path
exe=Path(sys.argv[1]).resolve()
assert exe.parents[3].parent.name=='.work' and exe.parts[-4:] == ('ParallelQA.app','Contents','MacOS','Desk')
def snapshot():
    data=subprocess.check_output(['/bin/ps','-axo','pid=,ppid=,pgid=,rss=,pcpu='],text=True)
    return {int(i):(int(p),int(g),int(r),float(c)) for i,p,g,r,c in (s.split() for s in data.splitlines())}
seen=set()
samples=[]
proc=subprocess.Popen([str(exe)])
started=time.monotonic()
while proc.poll() is None:
    ps=snapshot()
    live={proc.pid}
    while True:
        found={i for i,(p,g,r,c) in ps.items() if p in live}
        if found<=live:break
        live.update(found)
    seen.update(live)
    samples.append((len(live),sum(ps[i][2] for i in live if i in ps),sum(ps[i][3] for i in live if i in ps),ps.get(proc.pid,(0,0,0))[2]))
    time.sleep(.25)
elapsed=time.monotonic()-started
time.sleep(2)
rest=seen.intersection(snapshot())
report=dict(seconds=round(elapsed,2),samples=len(samples),sample_interval_s=.25,observed_pid_count=len(seen),after_exit_seconds=2,survivors=len(rest))
for k,v in zip(['processes','sum_rss_kib','cpu_percent','app_rss_kib'],zip(*samples)):
    report['peak_'+k]=round(max(v),2)
report['scope']='NativeQA parallel test app and observed descendants only. RSS may include shared pages. Does not include detached services or system-wide WebKit helpers.'
(exe.parents[3]/'resources.json').write_text(json.dumps(report,indent=2))
print('RESOURCE',report,file=sys.stderr)
sys.exit(proc.returncode or int(bool(rest)))
