from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import math
import sys

# Use provider artwork solely to label their corresponding CLI adapters.
# The artwork is not part of Focisive's MIT code grant.
MARKS = Path(sys.argv[1]) if len(sys.argv) > 1 else Path.cwd() / 'candidate' / 'src' / 'marks'

ROOT = Path.cwd() / "docs" / "images"
ROOT.mkdir(parents=True, exist_ok=True)
DARK = "#142F3C"
INK = "#183640"
MUTED = "#52686B"
BG = "#EFF3F0"
PAPER = "#FFFFFF"
LINE = "#C6D7D0"
TEAL = "#247363"
MINT = "#DCF4E8"
GOLD = "#E9BD78"
WARM = "#FFF3DC"
EN = "/System/Library/Fonts/Supplemental/Arial.ttf"
EN_B = "/System/Library/Fonts/Supplemental/Arial Bold.ttf"
ZH = "/System/Library/Fonts/Hiragino Sans GB.ttc"
SMOOTH = 2

class Canvas:
    def __init__(self, w, h):
        self.im = Image.new("RGB", (w*SMOOTH,h*SMOOTH), BG)
        self.d=ImageDraw.Draw(self.im)
    def scale(self, v):
        return tuple(round(x*SMOOTH) for x in v)
    def box(self,x,y,w,h,fill=PAPER,stroke=LINE,r=20,sw=1):
        self.d.rounded_rectangle(self.scale((x,y,x+w,y+h)),radius=r*SMOOTH,fill=fill,outline=stroke,width=sw*SMOOTH)
    def text(self,x,y,s,n=20,b=False,fill=INK,zh=False,anchor="lt"):
        self.d.text(self.scale((x,y)),s,font=ImageFont.truetype(ZH if zh else EN_B if b else EN,n*SMOOTH),fill=fill,anchor=anchor)
    def line(self,points,fill=LINE,sw=2):
        self.d.line([self.scale(p) for p in points],fill=fill,width=sw*SMOOTH,joint="curve")
    def arrow(self,points,fill=TEAL,sw=2):
        self.line(points,fill,sw)
        a,b=points[-2],points[-1]
        dx,dy=b[0]-a[0],b[1]-a[1]
        length=math.hypot(dx,dy); dx/=length; dy/=length
        corners=[b,(b[0]-13*dx+7*dy,b[1]-13*dy-7*dx),(b[0]-13*dx-7*dy,b[1]-13*dy+7*dx)]
        self.d.polygon([self.scale(p) for p in corners],fill=fill)
    def circle(self,x,y,r,fill,outline=None,sw=1):
        self.d.ellipse(self.scale((x-r,y-r,x+r,y+r)),fill=fill,outline=outline,width=sw*SMOOTH)
    def save(self,name):
        self.im.save(ROOT/name, optimize=True)

def heading(c, label, title, zh):
    c.text(65,48,label,16,True,TEAL)
    c.text(65,82,title,50,True)
    c.text(65,146,zh,25,False,MUTED,zh=True)

def stage(c,x,y,w,h,title,zh,note,fill=PAPER):
    c.box(x,y,w,h,fill,LINE,15)
    c.text(x+20,y+17,title,24,True)
    c.text(x+20,y+48,zh,20,False,TEAL,zh=True)
    if note: c.text(x+20,y+h-22,note,14,False,MUTED)

def pill(c,x,y,w,label,fill=MINT,ink=TEAL):
    c.box(x,y,w,32,fill,fill,16)
    c.text(x+w/2,y+16,label,15,True,ink,anchor="mm")

# Architectural diagram: make the on-device app/process distinction concrete.
c=Canvas(1460,850)
heading(c,"01   /   SYSTEM ARCHITECTURE","Your Mac. Your agents. Your call.","一个本机工作台，调用既有 CLI，决策权仍在你手上。")
# Person
c.box(65,279,266,284,DARK,DARK,24)
c.circle(198,329,26,MINT)
c.circle(198,321,7,DARK)
c.d.rounded_rectangle(c.scale((185,331,211,345)),radius=7*SMOOTH,fill=DARK)
c.text(198,373,"YOU",28,True,"#FFFFFF",anchor="mt")
c.text(198,414,"你选择主控与授权",22,False,"#CAEBDD",zh=True,anchor="mt")
c.line([(90,460),(306,460)],"#40616A",1)
c.text(198,482,"Final decision",20,True,"#FFD995",anchor="mt")
c.text(198,514,"最终决策",19,False,"#FFD995",zh=True,anchor="mt")
# Mac app boundary
c.box(385,204,642,552,PAPER,LINE,23)
c.box(385,204,642,74,DARK,DARK,23)
c.d.rectangle(c.scale((385,251,1027,277)),fill=DARK)
c.text(411,224,"FOCISIVE   /   macOS App",25,True,"#FFFFFF")
c.text(1002,259,"Swift · AppKit · WebKit",14,False,"#C5DEDA",anchor="rb")
stage(c,415,298,583,92,"Chat & task rail","聊天与全局任务区",None)
stage(c,415,411,583,92,"Permission & quota gate","权限、额度与计费门控",None,MINT)
stage(c,415,524,583,92,"Task router & receipts","任务路由、协作与回执",None)
c.arrow([(706,390),(706,411)])
c.arrow([(706,503),(706,524)])
c.box(415,642,583,85,"#F2F7F4",LINE,13)
c.text(435,656,"Local task state",20,True)
c.text(435,683,"聊天、任务、附件保存在本机",19,False,MUTED,zh=True)
c.arrow([(706,616),(706,642)],MUTED,2)
# User -> app and back
c.arrow([(331,348),(385,348)])
c.arrow([(385,568),(345,568),(345,513),(331,513)],TEAL,2)
# CLI boundary
c.box(1080,260,315,322,PAPER,LINE,23)
c.text(1104,280,"Installed CLI processes",23,True)
c.text(1104,314,"独立的本机进程",20,False,TEAL,zh=True)
for i,(name,mark) in enumerate([("Codex","codex"),("Antigravity","agy"),("Kimi Code","kimi"),("MiniMax Code","mcode"),("Claude Code","claude"),("CodeBuddy","codebuddy")]):
    x=1104+(i%2)*140; y=358+(i//2)*60
    c.box(x,y,130,44,"#F0F5F1",LINE,10)
    logo=Image.open(MARKS/(mark+".png")).convert("RGBA")
    logo.thumbnail((46,46),Image.Resampling.LANCZOS)
    c.im.paste(logo,(round((x+7)*SMOOTH),round((y+10)*SMOOTH)),logo)
    c.text(x+36,y+22,name,13,True,INK,anchor="lm")
c.text(1104,550,"Adapter entries, not support claims",13,False,MUTED)
c.arrow([(1027,547),(1080,547)])
c.arrow([(1080,512),(1027,512)],MUTED,2)
# Network
c.box(1080,635,315,121,WARM,"#E1C594",20)
c.text(1104,652,"Provider endpoint",23,True)
c.text(1104,684,"请求可能发往网络",20,False,MUTED,zh=True)
c.text(1104,722,"Existing account / billing",14,False,MUTED)
c.arrow([(1237,582),(1237,635)],"#8D774F",2)
c.text(65,795,"Architecture, not a cloud gateway or a full security sandbox.",17,False,MUTED)
c.text(1395,795,"架构示意 · 非完全隔离沙箱",16,False,MUTED,zh=True,anchor="rt")
c.save("architecture.png")

# Workflow diagram: choose lead task-by-task, independent lane with authorization.
c=Canvas(1460,805)
heading(c,"02   /   WORKFLOW","Same workspace. Separate tasks.","一次授权一条任务，不必等上一个任务结束。")
# User card
c.box(65,254,250,334,DARK,DARK,23)
c.text(190,287,"YOU",34,True,"#FFFFFF",anchor="mt")
c.text(190,332,"一处对话",25,False,"#C8E7DA",zh=True,anchor="mt")
c.line([(87,386),(293,386)],"#45646C",1)
c.text(190,414,"Choose a lead",19,True,"#FFFFFF",anchor="mt")
c.text(190,444,"每次任选主控",21,False,"#C8E7DA",zh=True,anchor="mt")
c.text(190,509,"No fixed supervisor",16,False,"#FFD995",anchor="mt")
c.text(190,535,"没有固定调度者",18,False,"#FFD995",zh=True,anchor="mt")
# Task A lane
c.box(380,203,752,246,PAPER,LINE,20)
pill(c,403,221,100,"TASK A")
c.text(521,225,"授权后可请伙伴协助",18,False,TEAL,zh=True)
stage(c,403,275,290,121,"Agent A leads","A 主控","Owns task A")
stage(c,818,275,290,121,"Agent C helps","C 只读协作","Authorized helper")
c.arrow([(693,306),(818,306)])
c.arrow([(818,371),(693,371)])
c.text(756,287,"Delegate",14,True,TEAL,anchor="mb")
c.text(756,393,"Receipt",14,True,TEAL,anchor="mt")
c.text(403,419,"Authorized request → helper result → lead receives result",15,False,MUTED)
# Task B lane
c.box(380,484,752,182,PAPER,LINE,20)
pill(c,403,502,100,"TASK B")
c.text(521,506,"无需等待任务 A",18,False,TEAL,zh=True)
stage(c,403,552,290,94,"Agent B leads","B 主控",None)
c.text(724,574,"Parallel if compatible;",22,True)
c.text(724,606,"conflicting workspace access queues.",16,False,MUTED)
c.text(724,627,"无冲突时并行，读写冲突时排队",16,False,MUTED,zh=True)
# Branches user to lead
c.arrow([(315,325),(350,325),(350,334),(403,334)])
c.arrow([(315,514),(350,514),(350,599),(403,599)])
# result lane
c.box(1191,282,204,284,WARM,"#E1C594",21)
c.circle(1293,334,21,"#E9BC77")
c.line([(1283,333),(1291,341),(1303,325)],DARK,3)
c.text(1293,379,"DECIDE",25,True,INK,anchor="mt")
c.text(1293,420,"你拍板",25,False,INK,zh=True,anchor="mt")
c.line([(1210,468),(1376,468)],"#E0C38D",1)
c.text(1293,489,"Lead answers",17,True,MUTED,anchor="mt")
c.text(1293,516,"主控结果汇总",17,False,MUTED,zh=True,anchor="mt")
c.arrow([(548,396),(548,409),(1158,409),(1158,333),(1191,333)],TEAL,2)
c.arrow([(1132,598),(1168,598),(1168,516),(1191,516)])
c.text(65,725,"Design flow: cross-provider support depends on actual CLI and account readiness.",17,False,MUTED)
c.text(1395,756,"流程示意 · 不是所有跨厂商组合已验收的证明",17,False,MUTED,zh=True,anchor="rt")
c.save("workflow.png")
