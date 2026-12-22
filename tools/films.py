"""Original procedural pixel films and sound for REALITY.exe.

Python 3.10+, Pillow, numpy and imageio-ffmpeg. Run python films.py [outdir] [v1 ... fv].
Each clip is generated from geometric primitives and sound synthesis. No external art or samples.
"""
from pathlib import Path
import sys, subprocess, wave, random, tempfile
from functools import lru_cache
from math import sin, cos, pi, exp
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops

W,H = 384,216
FPS,DUR,SR = 24,6,44100
P = Path(__file__).parent
sys.path.insert(0,str(P/'lib'))
Y,X = np.mgrid[0:H,0:W].astype('f')
edge = 1 - .25*((X/W-.5)**2+(Y/H-.5)**2)
rand = random.Random
def rgb(color):
    return tuple(bytes.fromhex(color.lstrip('#'))) if isinstance(color,str) else color
def mix(a,b,v):
    return tuple(int(x+(y-x)*v) for x,y in zip(rgb(a),rgb(b)))
def gradient(*stops):
    x,c=zip(*stops)
    return Image.fromarray(np.stack([np.interp(Y,x,channel) for channel in zip(*map(rgb,c))],axis=-1).astype('uint8'))
def glow(im,x,y,r,c,ratio=1):
    r=max(int(r),1)
    ry=int(r*ratio)
    x,y=int(x),int(y)
    x0,y0,x1,y1=max(x-r,0),max(y-ry,0),min(x+r+1,W),min(y+ry+1,H)
    if x0>=x1 or y0>=y1 or not ry:return
    b=(x0,y0,x1,y1)
    xs=(X[y0:y1,x0:x1]-x)/r
    ys=(Y[y0:y1,x0:x1]-y)/ry
    g=np.maximum(1-(xs*xs+ys*ys)**.5,0)**2
    im.paste(ImageChops.add(im.crop(b),Image.fromarray((g[...,None]*rgb(c)).astype('uint8'))),b)
def finish(im):
    # Restrict bloom to highlights. Keep the edges dark.
    hot=im.point([max(0,j-160) for j in range(256)]*3)
    blur=hot.filter(ImageFilter.GaussianBlur(3))
    out=ImageChops.add(im,blur)
    return Image.fromarray((np.asarray(out)*edge[...,None]).astype('uint8')).resize((W*2,H*2),0)
def stars(im,n,h):
    d=ImageDraw.Draw(im)
    r=rand(34)
    for _ in range(n):
        x,y=r.randrange(W),r.randrange(h)
        c=mix(im.getpixel((x,y)),'fffaff',r.uniform(.2,.8))
        if r.random()<0.03:
            d.line((x-1,y,x+1,y),c)
            d.line((x,y-1,x,y+1),c)
            glow(im,x,y,7,'5855b9')
        d.point((x,y),c)
def clouds(im,seed,x,y,w,c,b):
    d=ImageDraw.Draw(im)
    r=rand(seed)
    for j in range(w):
        h=int((1-abs(2*j/w-1))*(8+3*sin(j*.4)+7*sin(j*.13)+r.random()*3))
        if h>0:
            d.line((x+j,y-h,x+j,y+r.randrange(2)),c)
            d.line((x+j,y-h,x+j,y-h+r.randrange(3)),b)
    for _ in range(9):
        a=x+r.randint(-14,w)
        yy=y+r.randint(-1,6)
        d.line((a,yy,a+r.randrange(3,19),yy),c)
def sea(im,y,t,base='07102d',tide='4f6499'):
    """Reflection of the actual sky pixels with waves moving across the surface."""
    arr=np.asarray(im)
    h=H-y
    xx,yy=X[:h],Y[:h]
    jitter=np.sin(xx*.09+yy*18+t*5)+np.cos(xx*.2+yy*39-t*7)+np.sin(yy*11+t*3)
    rows=(y-1-yy*1.8-abs(jitter)*(yy*.15+1)).astype('i').clip(0,y-1)
    cols=(xx+(yy*.18+1.2)*jitter).astype('i').clip(0,W-1)
    a=(.98-.62*yy/h+.15*jitter)[...,None]
    water=np.array(rgb(base)) + a*(arr[rows,cols].astype('f') - [9,12,27])
    foam=np.sin(xx*.12+yy*11+t*3)+np.cos(xx*.065+yy*14+t*2)+np.sin(xx*.03+yy*7-t*4)
    water+=np.maximum(foam-2,0)[...,None]*rgb(tide)
    im.paste(Image.fromarray(water.clip(0,255).astype('uint8')),(0,y))
def skyline(im,seed,bottom,maxh,c,lit,thin=False):
    r=rand(seed)
    d=ImageDraw.Draw(im)
    x=-7
    while x<W:
        h=r.randint(maxh//4,maxh)
        w=r.randint(5,11) if thin else r.randint(12,30)
        y=bottom-h
        co=mix(c,'bc4583',r.random()*.1)
        d.rectangle((x,y,x+w,bottom),co)
        d.rectangle((x+w-3,y,x+w,bottom),mix(co,'020818',.35))
        if r.random()<.68:
            d.rectangle((x+2,y-5,x+w-2,y),co)
            d.line((x+w//2,y-4,x+w//2,y-13),co)
            d.point((x+w//2,y-13),'#ff677b')
        if r.random()<.25:
            d.line((x+1,y+3,x+1,bottom),r.choice(lit))
        for a in range(x+2,x+w-2,3):
            for b in range(y+2,bottom-1,4):
                if r.random()<.29:
                    d.line((a,b,a+1,b),r.choice(lit))
        x+=w+r.randint(-3,3)

# A small pixel alphabet for signs within the clips.
font={
'0':'75557','1':'26227','2':'71747','3':'71717','4':'55711','5':'74717','6':'74757','7':'71111','8':'75757',
'A':'25755','E':'74747','H':'55755','I':'72227','L':'44447','M':'57555','O':'75557','R':'75655','S':'74717',
'T':'72222','W':'55575','Y':'55222','V':'55552','U':'55557','N':'57775',' ': '00000',':':'02020','D':'65556'}
def sign(d,x,y,s,scale,col):
    x-=int((4*len(s)-1)*scale*.5)
    for ch in s:
        for j,n in enumerate(font[ch]):
            for i in range(3):
                if int(n)&(4>>i):
                    a,b=x+i*scale,y+j*scale
                    d.rectangle((a,b,a+scale-1,b+scale-1),col)
        x+=4*scale

@lru_cache
def sunset():
    im=gradient((0,'130f42'),(42,'6c318d'),(78,'ff6894'),(127,'ffce7f'),(216,'342751'))
    d=ImageDraw.Draw(im)
    stars(im,75,62)
    glow(im,264,80,96,'bd5e1c')
    for i in range(-35,36):
        w=int((35**2-i*i)**.5)
        if i<5 or i%7>=1+i//14:
            d.line((264-w,80+i,264+w,80+i),mix('fffecd','ff9872',(i+35)/70))
    for i,(x,y,w) in enumerate([(19,48,130),(185,94,97),(305,55,99),(-39,80,77)]):
        clouds(im,i,x,y,w,'#a04986','#ff96ad')
    skyline(im,24,184,97,'773d78',['#ffbb8c','#eb7892'],True)
    skyline(im,14,184,116,'421f60',['#ed7f99','#f8dfa7','#9061c2'])
    # Tall landmark.
    d.rectangle((61,48,89,185),'#211841')
    d.rectangle((66,33,84,50),'#211841')
    for x in (67,81):
        d.line((x,39,x,12),'#472250',2)
        d.point((x,11),'#fffcec')
        glow(im,x,11,8,'ff377f')
    for y in range(51,112,4):
        d.line((66,y,85,y),'#e864b1' if y%5 else '#fff892')
    d.line((87,48,87,135),'#ffca87',2)
    skyline(im,81,189,80,'19163d',['#467fb9','#fe777c','#a053bc','#fbd37e'])
    return im
def v1(t):
    im=sunset().copy()
    d=ImageDraw.Draw(im)
    sea(im,190,t)
    # Track girder and moving electric tram.
    for x in (34,162,290):
        d.polygon([(x-24,155),(x-5,178),(x-7,216),(x+8,216),(x+6,178),(x+24,155)],'#0b1029')
        d.line((x+23,155,x+4,177,x+6,216),'#6d3d7d',2)
    d.rectangle((0,151,W,161),'#0a0f28')
    for y,c in ((151,'#fac087'),(153,'#5a446e'),(159,'#86618d')):
        d.line((0,y,W,y),c)
    for x in range(0,W,11):
        d.line((x,154,x+6,158),'#383457')
    x=int(18+111*t)
    for a in (x-194,x-95):
        d.rectangle((a,119,a+97,148),'#092654')
        d.rectangle((a,120,a+96,145),'#3089ce')
        d.rectangle((a,122,a+96,136),'#0c2046')
        d.line((a,141,a+96,141),'#78ffff',2)
        d.line((a,119,a+96,119),'#e1fafa')
        for j in range(a+4,a+90,13):
            d.rectangle((j,124,j+9,134),'#a9edff')
            d.rectangle((j,132,j+9,134),'#478cb8')
            d.ellipse((j+1,127,j+4,130),'#284876')
            d.rectangle((j,130,j+6,134),'#284876')
        for j in (a+18,a+67):
            d.rectangle((j,122,j+12,145),'#25629a','#162844')
            d.rectangle((j+2,125,j+10,133),'#78c9f9')
            d.line((j+6,123,j+6,145),'#122154')
            d.rectangle((j-7,147,j+15,150),'#080e22')
        d.line((a+24,118,a+31,111,a+14,105,a+35,105),'#121b39',2)
    d.polygon([(x-15,119),(x,119),(x+14,135),(x+13,144),(x+7,148),(x-15,148)],'#338fcd')
    d.polygon([(x-15,120),(x,120),(x+14,136),(x-15,136)],'#0a1a34')
    d.polygon([(x-3,122),(x,122),(x+10,134),(x+1,134)],'#77e7f9')
    d.rectangle((x-23,121,x-5,135),'#0a1a34')
    sign(d,x-14,123,'07',2,'#ffe17f')
    d.line((x-16,141,x+11,141),'#90ffff',2)
    d.rectangle((x+9,137,x+12,140),'#fffde2')
    glow(im,x+12,139,18,'8dceff')
    glow(im,x+38,139,46,'674631',.1)
    d.line((0,105,W,105),'#221534')
    for x in (20,358):
        d.rectangle((x-2,93,x+2,151),'#121531')
        d.line((x-12,100,x+13,100),'#121531',3)
        d.line((x,97,x+9,105),'#121531')
    return im

@lru_cache
def heaven():
    im=gradient((0,'134885'),(72,'65cddd'),(130,'f6e6c7'),(216,'ec8a92'))
    glow(im,85,52,70,'a5b085')
    d=ImageDraw.Draw(im)
    d.ellipse((65,32,105,72),'#fff5da')
    for i,(x,y,w) in enumerate([(-24,57,121),(291,46,120),(56,92,151),(213,68,95),(230,122,151)]):
        clouds(im,i,x,y,w,'#ace3ee','#f1fffe')
    for x in range(0,410,8):
        y=173+int(sin(x/29)*16+cos(x/8)*8)
        d.ellipse((x-26,y-25,x+26,y+83),'#c2deef')
    return im
def island(im,x,y,w,t,main):
    d=ImageDraw.Draw(im)
    r=rand(92)
    for i in range(-w,w+1,3):
        depth=int((w-abs(i))*.65 + r.random()*15)
        shade=r.uniform(.03,.65) * (1 if i<0 else .4)
        d.rectangle((x+i,y,x+i+3,y+depth),mix('24224b','b87584',shade))
        d.line((x+i,y,x+i,y+depth),mix('4a3163','ec9e93',shade))
        d.line((x+i,y-4,x+i,y+int(depth*.26)),r.choice(('#0c6154','#0e4855','#179569')))
    for i in range(-w,w-8,5):
        h=r.randint(3,12)
        d.ellipse((x+i,y-h,x+i+9,y+2),'#188673')
        d.ellipse((x+i+1,y-h-1,x+i+8,y-2),'#67cc79')
    d.rectangle((x-w,y-4,x+w,y),'#97da73')
    d.line((x-w,y-4,x+w,y-4),'#fff08e',2)
    for xx,hh in ((x+w//2,21),(x+w//2+10,29),(x-w//2-9,14)):
        d.rectangle((xx-1,y-hh,xx+1,y-4),'#572e4d')
        d.ellipse((xx-10,y-hh-8,xx+8,y-hh+10),'#157369')
        d.ellipse((xx-11,y-hh-10,xx+5,y-hh+3),'#45b76d')
        d.arc((xx-11,y-hh-10,xx+5,y-hh+4),160,285,'#c6ec70',3)
    if main:
        cx,cy=x+9,y-30
        d.polygon([(cx-6,cy-4),(cx+6,cy-4),(cx+12,y-4),(cx-12,y-4)],'#fff5d3')
        d.polygon([(cx+4,cy-4),(cx+6,cy-4),(cx+12,y-4),(cx+4,y-4)],'#c5a9a7')
        d.polygon([(cx-11,cy-4),(cx,cy-16),(cx+11,cy-4)],'#e24051')
        d.rectangle((cx-3,y-14,cx+3,y-4),'#7a4352')
        for j in range(4):
            ang=t*1.08+j*pi/2
            def p(a,b=0):
                return (round(cx+cos(ang)*a+sin(ang)*b),round(cy+sin(ang)*a-cos(ang)*b))
            d.polygon([p(5),p(26),p(26,6),p(8,4)],'#fff8ef')
            d.line((p(0),p(26)),'#653847',2)
        d.ellipse((cx-3,cy-3,cx+3,cy+3),'#b83652')
    xx=x-w//3
    ww=15 if main else 9
    d.rectangle((xx,y-3,xx+ww,H),'#34dce4')
    d.line((xx,y-2,xx+ww,y-2),'#e2ffff',3)
    for i in range(ww):
        c=r.choice(('#58effb','#ecfcff','#91f9ff','#319feb'))
        pos=r.uniform(0,1)
        for k in range(4):
            top=y+int(((pos+t*.85+k*.25)%1)**1.5*(H-y+12))
            d.line((xx+i,top,xx+i,top+r.randint(5,20)),c)
    for _ in range(90):
        yy=y+int(((r.random()+t*.68)%1)**1.4*(H-y))
        ax=xx+r.randint(-4,ww+4)
        d.point((ax,yy),'#fafff7')
    glow(im,xx+ww//2,y+45,24,'12626f',4)
def v2(t):
    im=heaven().copy()
    island(im,83,113+round(4*sin(t*1.1)),38,t,False)
    island(im,241,96+round(5*cos(t*1.3)),62,t,True)
    for i in range(-2,7):
        x=int(i*82+4*t)
        clouds(im,i+111,x,int(181+sin(i)*12),115,'#afc9ea','#f2f8ff')
    for i in range(-2,7):
        x=int(i*85+7*t)
        clouds(im,i+127,x,int(209+sin(i)*11),117,'#7fa2dc','#c7eaff')
    d=ImageDraw.Draw(im)
    for j in range(6):
        x,y=round(7+27*t+j*9),round(40+10*sin(j+1)+6*sin(t))
        h=round(2*sin(6*t+j))
        d.line((x-3,y+h,x,y,x+3,y+h),'#2a415f')
    return im

@lru_cache
def stadium():
    im=gradient((0,'0a1336'),(99,'623988'),(212,'ce89bf'))
    d=ImageDraw.Draw(im)
    stars(im,104,80)
    skyline(im,319,151,90,'212349',['#bf8ccc','#3f8ecb','#7872db'],True)
    # High masts and their floodlamps.
    for x in (38,346):
        d.rectangle((x-3,56,x+3,151),'#14142a')
        d.rectangle((x-20,38,x+20,58),'#15203e','#7882b1',2)
        for j in range(-2,3):
            for i in range(-1,2):
                a,b=x+j*7,48+i*5
                d.rectangle((a-2,b-1,a+2,b+1),'#efffff')
        glow(im,x,48,62,'97c1ef')
        glow(im,x,48,72,'669bff',.12)
    # Scoreboard, posts and trusses.
    for x in (133,251):
        d.rectangle((x-6,110,x+6,165),'#141225')
        d.line((x-4,123,x-4,170),'#46589d',2)
    for x in range(94,276,10):
        d.line((x,33,x+5,24,x+10,33),'#251d3f',2)
    d.line((93,24,291,24),'#2f214d',3)
    d.rectangle((87,33,297,129),'#181739','#999ebe',2)
    d.rectangle((91,37,293,125),'#090e25','#615282')
    d.line((103,64,280,64),'#45487c')
    d.line((192,71,192,111),'#45487c',2)
    sign(d,192,45,'00:00',3,'#fee097')
    sign(d,142,70,'HOME',2,'#62faff')
    sign(d,242,70,'AWAY',2,'#fca6d8')
    sign(d,242,86,'1',6,'#fff2cd')
    glow(im,242,101,37,'713139')
    d.rectangle((0,151,W,183),'#21224b')
    r=rand(99)
    for row in range(4):
        y=151+row*5
        d.line((0,y+1,W,y+1),'#6f4682')
        for x in range(0,W,5):
            c=r.choice(('#232042','#171632','#11132e','#0a1233','#77509a','#3c5da7'))
            d.ellipse((x-1,y-4+r.randrange(2),x+2,y-1),c)
            d.rectangle((x-2,y-1,x+2,y+1),c)
    d.rectangle((0,170,W,181),'#30225a')
    d.line((0,170,W,170),'#a57dcc')
    d.rectangle((0,182,W,216),'#106959')
    for i in range(-10,11):
        x=192+i*30
        d.polygon([(x,182),(x+15,182),(x+15+i*14,216),(x+i*14,216)],'#0c5654')
    d.line((192,182,192,216),'#b9ebd4',2)
    d.ellipse((118,192,266,231),outline='#b9ebd4',width=2)
    return im
def v3(t):
    im=stadium().copy()
    d=ImageDraw.Draw(im)
    sign(d,142,86,'2' if t<2.5 else '8',6,'#fff2cd')
    glow(im,142,101,37,'713139')
    for j in range(9):
        x=int(j*54+t*27)%486-54
        for i in range(4):
            dx=x+i*6
            d.line((dx-4,178,dx,173),'#56ecf9' if j%2 else '#eb8ce9',3)
    for i in range(5):
        x=round(14+i*87+9*sin(.8*t+i*3))
        y=139+int(3*sin(t*4+i))
        d.line((x,149,x+4,y-6),'#0b0d26',2)
        d.polygon([(x+4,y-6),(x+16,y-3),(x+14,y+3),(x+3,y+1)],'#38cbd3' if i%2 else '#fb559e')
    return im

def pine(d,x,y,h,c,lit):
    d.line((x,y,x,y-h),c,2)
    for i in range(1,6):
        top=y-h+int((i-1)*h*.13)
        bot=top+int(h*.34)
        w=int(h*(.035*i+.03))
        d.polygon([(x,top),(x-w,bot),(x+w,bot)],c)
        d.line((x,top,x-w,bot-2),lit,2)
        d.line((x,top,x+w-1,bot-3),lit)
@lru_cache
def winter():
    im=gradient((0,'0a1332'),(50,'253676'),(99,'5768b5'),(158,'b882d8'),(216,'dfaecf'))
    d=ImageDraw.Draw(im)
    stars(im,170,90)
    d.ellipse((60,24,100,64),'#fffae6')
    d.ellipse((68,16,108,56),'#1f2f6a')
    glow(im,80,44,51,'49589a')
    # Layered snowy peaks.
    r=rand(104)
    for i in range(13):
        x=r.randrange(W)
        y=r.randrange(67,126)
        w=r.randrange(36,100)
        d.polygon([(x,y),(x-w,167),(x+w,167)],'#435591')
        d.polygon([(x,y),(x+5,y+20),(x-6,y+22),(x-9,y+37),(x-w,167)],'#a8c0eb')
        d.polygon([(x,y),(x-14,y+23),(x-2,y+17),(x+17,y+26)],'#d4e3ff')
    d.rectangle((0,155,W,H),'#8fabe4')
    for i in range(67):
        pine(d,r.randrange(W),r.randint(152,166),r.randrange(12,38),'#2c4277','#668dca')
    d.polygon([(0,169),(31,172),(88,157),(188,140),(266,140),(343,151),(384,149),(384,216),(0,216)],'#c9ddfc')
    d.polygon([(0,184),(176,154),(256,154),(384,174),(384,216),(0,216)],'#829ad4')
    # Riveted observatory with shutter.
    d.rectangle((169,104,291,151),'#273964')
    d.rectangle((182,119,198,151),'#5470a4')
    for i in range(7):
        x=176+i*16
        d.rectangle((x,124,x+10,133),'#ffd78f','#182349')
        d.line((x+5,124,x+5,133),'#584461')
        glow(im,x+5,128,15,'7e3b1f')
    d.pieslice((169,47,291,169),180,360,'#7d95cd')
    d.pieslice((170,48,253,168),180,360,'#c0d7fa')
    d.pieslice((180,49,225,167),180,320,'#e1f6ff')
    for i in range(1,5):
        d.arc((169+i*10,47,291-i*10,169),180,360,'#6680bb')
    d.polygon([(231,47),(241,47),(249,52),(263,72),(273,108),(248,108),(243,74)],'#122248')
    d.line((232,48,245,71,250,108),'#5269a4',4)
    d.line((236,47,250,56,263,77,272,108),'#e4f4ff',3)
    d.rectangle((162,107,298,116),'#18274b')
    d.line((162,107,298,107),'#effcff',3)
    d.line((162,112,298,112),'#4a6bad',2)
    d.line((231,48,231,33),'#333569',2)
    d.polygon([(0,174),(110,163),(203,155),(384,175),(384,186),(0,192)],'#b1c8fa')
    d.polygon([(0,190),(80,175),(195,189),(384,169),(384,216),(0,216)],'#465690')
    for x,y,h in [(0,194,107),(28,206,87),(49,179,48),(89,192,81),(113,219,51),(304,200,48),(345,187,85),(367,215,125)]:
        pine(d,x,y,h,'#0b1c3f','#6785be')
    d.polygon([(0,195),(90,204),(175,208),(241,198),(317,193),(384,180),(384,216),(0,216)],'#252e66')
    return im
def v4(t):
    im=winter().copy()
    d=ImageDraw.Draw(im)
    v=.5+.5*cos(2*pi*t)
    d.ellipse((229,31,233,35),mix('a21946','ff697a',v))
    glow(im,231,33,8+13*v,'ff2445')
    r=rand(42)
    for _ in range(480):
        a=r.uniform(.1,1)
        x=int(r.randrange(W)-18*a*t+5*sin(3*t+a*61)+2*t)%W
        y=int(r.randrange(H)+53*a*t)%H
        col=mix('869cca','ffffff',a)
        d.line((x,y,x-int(a>.84),y+int(a>.58)),col)
    return im

@lru_cache
def ocean():
    im=gradient((0,'060b22'),(42,'0c214e'),(78,'223874'),(121,'7d488a'),(140,'d57891'))
    d=ImageDraw.Draw(im)
    stars(im,262,122)
    for i,(x,y,w) in enumerate([(-17,96,87),(270,113,144),(70,125,96),(216,135,55)]):
        clouds(im,i+1,x,y,w,'#432e67','#825393')
    d.line((0,140,W,140),'#fd939a')
    return im
def v5(t):
    im=ocean().copy()
    d=ImageDraw.Draw(im)
    v=.25+.75*(.5+.5*cos(pi*t))**2
    for i in (-1,0,1):
        x=round(176+57*i+6*t)
        y=round(53+22*abs(i)+3*sin(2*t+i))
        glow(im,x,y,45,mix('03111d','0496b7',v))
        glow(im,x,y,32,mix('041527','4cb0f2',v),.16)
        d.ellipse((x-3,y-1,x+3,y+1),mix('52dae2','ffffff',v))
    sea(im,141,t,'060e22','293c65')
    return im

bursts=[(.13,70,65,'ffc161'),(.66,296,47,'42f6ff'),(1.18,190,73,'ff7187'),(1.99,339,65,'f58cff'),
        (2.51,66,53,'ff9650'),(2.64,273,39,'57fcff'),(2.79,185,50,'ff5dc9'),(3.61,110,61,'bafc94'),
        (4.25,320,51,'ffa076'),(4.72,59,77,'9a8afc'),(5.13,171,44,'ffc451'),(5.31,268,67,'fa5eaf')]
@lru_cache
def dusk():
    im=gradient((0,'070924'),(77,'381a62'),(118,'923673'),(153,'fd8b69'))
    stars(im,193,122)
    return im
@lru_cache
def bridge():
    im=Image.new('RGB',(W,H))
    d=ImageDraw.Draw(im)
    skyline(im,88,155,31,'351c51',['#ffcc7b','#c865af','#8470cb'],True)
    skyline(im,87,155,20,'221640',['#ffd68c','#f96e87','#788cdf'],True)
    for x in (100,284):
        d.rectangle((x-9,147,x+9,155),'#0a1131')
        d.rectangle((x-5,80,x+5,151),'#0f1741')
        d.rectangle((x-2,77,x+2,81),'#ffe8b8')
        d.line((x-3,85,x-3,144),'#ffc897')
        d.line((x+3,85,x+3,144),'#ef63a5')

    for x in range(W):
        dist=min(abs(100-x),abs(284-x))
        y=round(82+38*(1-(1-dist/94)**2))
        d.point((x,y),'#f5bc85')
        if x%8==0:
            d.line((x,y+1,x,127),'#091339')
            d.point((x,y),'#ffffff')
    d.rectangle((0,127,W,134),'#0e1635')
    d.line((0,127,W,127),'#ffbd7d',2)
    d.line((0,133,W,133),'#ff657b')
    for x in range(0,W,7):
        d.point((x,126),'#fcfaff')
    return im
def fv(t):
    im=dusk().copy()
    d=ImageDraw.Draw(im)
    for i,(start,x,y,c) in enumerate(bursts):
        age=t-start
        if age<-.44 or age>1.32:continue
        if age<0:
            h=int(y+(135-y)*(-age/.44)**1.5)
            d.line((x,h,x-1,h+7),'#ffe8ae')
            glow(im,x,h,7,'fb8b54')
            continue
        r=rand(i*33+42)
        spread=48*(1-exp(-3*age))
        fade=1-(age/1.32)**1.6
        glow(im,x,y,74,mix('000000',c,.63*fade**3))
        for j in range(90):
            ang=2*pi*j/90
            ds=r.uniform(.38,1)
            dx=cos(ang)*ds
            dy=sin(ang)*ds
            tail=spread*(.67+.3*age)
            a,b=x+dx*spread,y+dy*spread+23*age**2
            co=mix('000000',c,fade)
            if fade>.3:
                d.line((x+dx*tail,y+dy*tail+22*age**2,a,b),co)
            if r.random()+.2>age*.6:
                d.point((a,b),mix(co,'ffffff',r.uniform(.1,.9)*fade))
    obj=bridge()
    im.paste(obj,(0,0),obj.convert('L').point([0]+[255]*255))
    for xx in (100,284):glow(im,xx,80,11,'fc714c')
    sea(im,155,t,'0e102a','462257')
    if 2<=t<4.5:
        d=ImageDraw.Draw(im)
        d.rectangle((111,171,273,203),'#080e27','#e8faff',2)
        sign(d,192,178,'REHEARSAL',4,'#ffffff')
    return im


def soundtrack(name):
    rng=np.random.default_rng(10295)
    t=np.arange(SR*DUR)/SR
    def noise(k):
        a=np.convolve(rng.standard_normal(len(t)),np.ones(k)/k,mode='same')
        return a/a.std()
    def tone(f):
        return np.sin(2*np.pi*f*t)
    def bell(start,f,decay=.7):
        dt=np.maximum(t-start,0)
        return (1-np.exp(-150*dt))*np.exp(-dt/decay)*(
            np.sin(2*pi*f*dt)+.31*np.sin(2*pi*2.002*f*dt)+.11*np.sin(2*pi*2.997*f*dt))
    if name=='v1':
        # Tires over joints, motor whine and a two-note platform chime.
        env=np.exp(-((t-2.55)/1.69)**2)
        a=(1.1*noise(122)+.24*noise(8)+2*np.sin(2*pi*(223*t-3*t**2))+.6*tone(123))*env
        a+=noise(83)*np.exp(-((t%.43-.21)/.02)**2)*env
        a+=4*bell(2.5,784)+3.8*bell(2.89,1046.5)
    elif name=='v2':
        a=(noise(11)*.85+noise(84))*(.85+.14*tone(.51))
        for j,f in enumerate((493.88,739.99,988,1108.73,830.6,740)):
            a+=1.6*bell(.4+.84*j,f,.69)
    elif name=='v3':
        # Diffuse distant crowd. No response to the score change.
        a=noise(60)*(.68+.1*tone(.33)+.07*tone(.52))+.12*noise(9)
        for n in range(30):
            a+=.08*tone(rng.uniform(210,650))*tone(rng.uniform(.3,1.1))
        a+=.13*tone(119)
    elif name=='v4':
        a=(noise(280)+.25*noise(45)+.02*noise(3))*(.59+.23*tone(.19)+.1*tone(.81))
        a+=.33*np.sin(2*pi*(267*t+3*tone(.28)))*np.exp(-((t-3.7)/1.49)**2)
    elif name=='v5':
        a=(.2*noise(6)+.59*noise(51)+noise(220))*(.62+.39*tone(.3)+.1*tone(.8))
        a+=.11*tone(98)+.17*tone(73.42)
    else:
        a=.4*noise(91)+.05*noise(4)
        for start,*_ in bursts:
            dt=np.maximum(t-start-.16,0)
            env=(1-np.exp(-370*dt))*np.exp(-dt/.21)
            a+=env*(noise(120)*4.8+noise(7)+6*np.sin(2*pi*(47*dt+18*(1-np.exp(-dt*6)))))
            for j in range(11):
                a+=noise(5)*np.exp(-((t-start-rng.uniform(.26,.81))/.008)**2)*.5
    a*=np.minimum(1,t*20)*np.minimum(1,(DUR-t)*7)
    a=np.tanh(a/a.std()*.23)
    return (a*20200).astype('<i2').tobytes()
def encode(name,folder):
    from imageio_ffmpeg import get_ffmpeg_exe
    ff=get_ffmpeg_exe()
    output=folder/(name+'.mp4')
    with tempfile.TemporaryDirectory() as tmp:
        wav=Path(tmp)/'signal.wav'
        with wave.open(str(wav),'wb') as f:
            f.setnchannels(1)
            f.setsampwidth(2)
            f.setframerate(SR)
            f.writeframes(soundtrack(name))
        cmd=[ff,'-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{2*W}x{2*H}',
             '-r',str(FPS),'-i','pipe:0','-i',str(wav),'-c:v','libx264','-threads','3',
             '-g','24','-pix_fmt','yuv420p','-preset','medium','-crf','21',
             '-profile:v','main','-level','3.1','-c:a','aac','-b:a','80k',
             '-movflags','+faststart',str(output)]
        with subprocess.Popen(cmd,stdin=subprocess.PIPE) as enc:
            for k in range(DUR*FPS):
                enc.stdin.write(finish(globals()[name](k/FPS)).tobytes())
            enc.stdin.close()
            if enc.wait()!=0:raise RuntimeError(name+' encode failed')
    # Decode and verify both streams.
    subprocess.run([ff,'-v','error','-xerror','-i',str(output),'-map','0:v:0','-map','0:a:0','-f','null','-'],check=True)
    print(f"{output} decoded, {output.stat().st_size:,} bytes",flush=True)
if __name__=='__main__':
    out=Path(sys.argv[1]) if len(sys.argv)>1 else P/'videos'
    out.mkdir(exist_ok=True,parents=True)
    for name in (sys.argv[2:] or ['v1','v2','v3','v4','v5','fv']):
        encode(name,out)
