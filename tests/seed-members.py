"""Opt-in live tests use an isolated roster, never seed the user's app."""
from pathlib import Path
import sys,json
d=Path(sys.argv[1]).resolve()
assert d.name=='dev-state' and d.parent.parent==Path(__file__).resolve().parents[1]/'.work'
file=d/'聊天记录.json'
state=json.loads(file.read_text()) if file.exists() else {'chats':[]}
state['members']=['codex','agy','kimi','mcode','claude','codebuddy']
file.write_text(json.dumps(state,ensure_ascii=False))
