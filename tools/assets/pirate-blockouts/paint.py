"""Bake the twelve designs in hull coordinates using the original face-atlas workflow."""
import json,sys,random
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw,ImageFont
from scipy.ndimage import distance_transform_edt,gaussian_filter
model=sys.argv[1]
ship=model.split('-')[0]
root=Path(__file__).resolve().parents[3]
kit=root/'authoring/models'/ship/'v3'/model
out=root/'assets/models'/('turrets' if model!=ship else 'ships')/'liveries'
out.mkdir(parents=True,exist_ok=True)
entries=json.loads((kit/'uv-regions.json').read_text())
N=512 if model!=ship else 1536
# Body, secondary panels, belly, accent, registries.
schemes={
 'jackal':[('original','d7cdb1','bcb49f','68717a','b12b23','J-17'),
           ('red-talons','383d44','52565c','24292f','a81722','J-24'),
           ('independent-militia','baa077','91845e','655f4c','147579','31')],
 'maul':[('original','626d43','aaa077','4c5141','e7b733','M-06'),
         ('red-talons','393d43','50545b','262831','aa1822','M-34'),
         ('independent-salvage','e3a728','f7c440','535d66','24262b','M-82')],
 'reaver':[('original','811325','5b101a','242830','e4dac0','R-39'),
           ('night-raider','20232c','30333b','15181d','bd1823','R-08'),
           ('independent-mercenary','52667d','748597','303b4b','e57026','R-62')],
 'longshot':[('original','91492e','713b29','4e3730','d98045','L-51'),
             ('red-talons','3b4047','292e37','262930','ba2026','L-72'),
             ('independent-bounty','c7a773','a88864','654733','93502d','L-19')]}
def color(s):return np.array(list(bytes.fromhex(s)),float)
metal=color('454f5b');iron=color('737f8c');black=color('141a22');white=color('ebefea');bone=color('e9dfc5')
def fontmask(text):
    im=Image.new('L',(640,142))
    f=ImageFont.truetype('/System/Library/Fonts/Supplemental/DIN Condensed Bold.ttf',122)
    d=ImageDraw.Draw(im);d.text((0,0),text,fill=255,font=f)
    im=im.crop(im.getbbox());ImageDraw.Draw(im).line((0,im.height*.55,im.width,im.height*.55),fill=0,width=5)
    return im
def rgb(v):return np.uint8(np.clip(v,0,255))
def bake(index,settings):
    key,basecol,patchcol,bellycol,accentcol,serial=settings
    hull,patch,belly,accent=map(color,(basecol,patchcol,bellycol,accentcol))
    wear={'jackal':1,'maul':.78,'reaver':.35,'longshot':.65}[ship]
    rnd=random.Random(67);rng=np.random.default_rng(952)
    base=np.zeros((N,N,3));orm=np.zeros_like(base);orm[:]=[255,195,53];emit=base.copy();rel=np.full((N,N),128.)
    markings=[]
    for i,e in enumerate(entries):
        x,y,w,h,t=e['x'],e['y'],e['w'],e['h'],e['t']
        name=e['label'];q=e['region'];nx,ny,nz=e['n'];cx,cy,cz=e['p']
        vy,ux=np.mgrid[0:h,0:w];u=ux/(w-1);v=vy/(h-1)
        X,Y,Z=[e['origin'][j]+u*e['u'][j]+v*e['v'][j] for j in range(3)]
        Xabs=abs(X)
        mask=Image.new('L',(w,h));d=ImageDraw.Draw(mask)
        verts=[(round(a*(w-1)),round(b*(h-1))) for a,b in e['uv']]
        d.polygon(verts,fill=255)
        inside=np.asarray(mask)>0;dist=distance_transform_edt(np.pad(inside,1))[1:-1,1:-1]
        mr=np.zeros((h,w,3));mr[:]=[255,181,54]
        glow=np.zeros_like(mr);height=np.full((h,w),128.)
        film=np.zeros_like(mr)
        def ink(test,col):film[test]=col
        def dab(weight,col):
            a=np.clip(weight,0,1)[...,None];film[:]=film*(1-a)+np.array(col)*a
        def stencil(text,width=.65,col=white,cy0=.5,cx0=.5):
            stencil=fontmask(text)
            sw=min(round(width*w),round(h*.65*stencil.width/stencil.height))
            # Fit the whole mark inside the polygon, even on swept mirrored plates.
            while sw>=10:
                ht=max(3,round(sw*stencil.height/stencil.width))
                left=round(cx0*w-sw/2);top=round(h*cy0-ht/2)
                if left>=0 and left+sw<=w and top>=0 and top+ht<=h and np.min(dist[top:top+ht,left:left+sw])>1.5:break
                sw-=1
            if sw<10:return
            inkmap=Image.new('L',(w,h))
            inkmap.paste(stencil.resize((sw,ht),Image.Resampling.LANCZOS),(left,top))
            dab(np.asarray(inkmap)/255,col)
            markings.append(dict(centre=[(left+sw*.5)/w,(top+ht*.5)/h],text=text,part=e['part'],label=name,region=q,pixels=[sw,ht],
                normal=e['n'],right=e['u'],down=e['v']))
        def talon(scale=1,col=bone,vertical=.5,stretch=1):
            # One fan of three tapered, swept slashes.
            a=(u-.5)/scale+.5;b=(v-vertical)/(scale*stretch)+.5
            for j in (-1,0,1):
                k=(b-.09-.075*abs(j))/.76
                line=.38+.25*k+j*(.16+.032*k)-.06*np.sin(3.14*k)
                ink((k>0)&(k<1)&(a>line-.072*k-.006)&(a<line+.052*k+.009),col)
        def nav(a,b):
            r=np.hypot((u-a)*w,(v-b)*h)
            lamp=np.array([249,30,11] if cx<0 or key=='night-raider' else [10,240,178])
            size=min(4.4,max(2.4,min(h,w)*.055))
            ink(r<1.6*size,black);ink(r<size,lamp*.66)
            glow[:]=np.maximum(glow,lamp[None,None,:]*np.clip(1.5-r[...,None]/size,0,1))
        hardware=t in ('steel','well','dark') or 'vane' in name or name in ('Thrust bell','Nozzle lip','Muzzle','Sleeve',
            'Shoulder bearing','Deck bearing','Sensor ring','Recessed lens','Fixed ring','Turntable','Upper plug','Lower plug',
            'Sealed plug','Sealed aft cap','Drive core','Drive jacket','Shoulder spool','Spool band','Pressure band')
        if hardware:mr[:]=[255,161,136]
        film[:]=metal if hardware else belly if nz<-.36 else patch if t in ['edge','trim'] else hull
        if 'vane' in name:film[:]=color('59616a')
        elif t in ['dark','well']:film[:]=color('0b0f15');mr[:]=[255,218,35]
        elif name in ['Nozzle lip','Sleeve','Sensor ring','Deck bearing','Drive jacket','Upper plug','Lower plug']:film[:]=iron
        if ship=='jackal':
            if name in ['Cranked wing','Outer wing panel','Inner wing panel','Swept tip cap']:
                film[:]=hull if nz>.35 else belly
                if index==0:
                    ink((Xabs>4.96)&(Xabs<5.54)|(Xabs>5.65),accent)
                elif index==1:
                    if ny<-.35:film[:]=accent
                    ink(Y<(.252*Xabs-.05),accent)
                if name=='Inner wing panel' and q==1 and nz>.6:
                    if index==1:talon(.77)
                    else:stencil(serial,.58,black if index==0 else white,.632)
                if name=='Outer wing panel' and q==1 and nz>.6:nav(.30 if cx>0 else .70,.43)
            if name in ['Wedge prong','Foredeck','Lower chine','Keel','Service plate','Side port']:
                if index==0:ink(Y<(-4.04 if name not in ['Keel','Service plate'] else -3.43),accent)
                if index==1 and name not in ['Keel','Service plate']:film[:]=accent if nz>-.3 else belly
            if name in ['Drive cowl','Crown plate','Reinforcement']:film[:]=hull
            if name=='Drive cowl' and q==1:stencil(serial,.16 if index==2 else .265,black if index==0 else white,.371,.36 if cx>0 else .64)
            if index==2 and name in ['Cranked wing','Inner wing panel','Outer wing panel','Swept tip cap','Dorsal spine','Hatch','Reinforcement','Side hatch','Drive cowl','Crown plate','Intake trunks','Keel','Wedge prong','Foredeck']:
                ink((abs(Y-1.11)<.145)|(abs(Y-1.63)<.15),accent)
        if ship=='maul':
            if name in ['Saddle plate','Shoulder plate','Cheek inset','Shoulder crown','Raised spine','Stepped dorsal belt','Cooler step','Engine shell']:
                film[:]=hull if name in ['Cheek inset','Raised spine','Engine shell'] else patch
            if name in ['Skirt','Lower drive block','Lower bell housing','Lower engine collar','Chin lug']:film[:]=belly
            if index==1 and name in ['Central ram','Ram plate','Rising cheek','Cheek inset','Skirt','Brow scoop']:ink(Y<-3.11,accent)
            if index==2 and not hardware:ink(Z<-.22,belly)
            if name in ['Ordnance pod','Strap','Shutter','Casing hatch']:
                film[:]=[patch,accent,hull][index]
                if name=='Ordnance pod' and index==2:
                    mark=(Y+.76*abs(Xabs-3.38) if abs(nz)>.7 else Y+.76*abs(Z+.39))
                    ink((mark%.82<.32)&(Y>-.99)&(Y<.66),black)
                if name=='Strap':
                    film[:]=bone if index==1 else black
                    if index==0:
                        cross=Xabs if abs(nz)>.7 else Z
                        ink(((Y+cross*1.1)%.39)<.195,accent)
                if name in ['Casing hatch','Shutter'] and q==1:
                    film[:]=[color('39402f'),color('731421'),belly][index]
                    stencil('07' if cx>0 else '08',.78,white)
            if name=='Saddle plate' and q==1:
                if index==1:talon()
                else:stencil(serial,.79,black)
            if name=='Engine shell' and q==1:nav(.5,.72)
        if ship=='reaver':
            prong=name in ['Fork lip','Tine','Chine plate','Bevel seam','Magazine rail','Magazine band']
            if prong:film[:]=hull if nz>-.3 else belly
            if name in ['Engine foundation','Engine return','Engine skirt','High drive','Engine mouth vane','Recess liner','Shoulder baffle','Intake back','Fork walls','Thrust bell']:
                film[:]=belly if t not in ('well','dark') else color('0b0d13')
            if name in ['Shoulder','Citadel','Citadel side plate','Canopy tail','Centre blade','Stern spine','Turret cheek','Faceted turret housing','Octagonal barbette','Turret hatch']:
                film[:]=hull if nz>-.28 else belly
            if name=='Fork lip':
                if index==0:ink(((Y<-5.78)&(Y>-6.34))|(abs(Y+5.60)<.045),bone)
                if index==2:ink(Y<-5.69,accent)
            if index==1:
                if not hardware:mr[:]=[255,225,38]
                if prong and nz>.1:ink(abs(Xabs-(.94+(Y+6.6)*.149))<.041,accent)
                if name=='Bevel seam':film[:]=accent
            if name=='Drive strap':
                film[:]=belly if index==1 else accent
                if index==1:ink(abs(Y-5.73)<.042,accent)
            if name=='Thrust bell' and abs(ny)<.75:ink(abs(Y-(6.43 if cz>0 else 6.17))<(.032 if index==1 else .096),accent)
            if name=='Shoulder baffle':film[:]=color('4a545e') if q==0 else color('232936')
            if name=='Canopy tail' and q==2:
                if index==0:talon(1.07,bone,.38,.77)
                if index==1:talon(.65,color('9a3136'),.39)
            if name=='Citadel side plate' and q==1 and cy<1.6 and cz>.7 and index==2:stencil(serial,.71)
            if name=='Chine plate' and q==1 and -3.9<cy<-2.35 and index==2:stencil(serial,.67)
            if name=='High drive' and q==2:nav(.5,.46)
            if name in ['Split sleeve','Seat collar','Turret cheek insert','Mantlet centre']:
                film[:]=accent if name in ['Split sleeve','Turret cheek insert'] and index!=1 else belly
                if index==1 and name=='Turret cheek insert':ink(abs(v-.51)<.052,accent)
        if ship=='longshot':
            gun=e['part']<64 and name not in ['Lower hub','Truss floor']
            if gun and t not in ['well','dark','bore']:
                film[:]=[color('353f4d'),color('343941'),color('54392d')][index]
                mr[:]=[255,162,127]
                if name in ['Slide cheek','Slide flank','Collar cap','Raked recoil cover','Heavy octagonal collar','Recoil ridge','Auxiliary bush']:
                    film[:]=[color('515c6b'),color('4a5159'),color('775541')][index]
                if name in ['Brake lip','Brake sleeve','Muzzle collar','Recoil band']:
                    film[:]=color('375680') if index==0 else iron
                    if index==0:dab(np.exp(-((Y+8.45)/.08)**2),color('79687d'))
                if index==1 and name in ['Octagonal slide','Raked recoil cover','Recoil ridge','Slide panel','Recoil bezel','Heavy octagonal collar','Collar cap']:
                    ink(abs(X-.08)<.14,accent)
                if index==1 and name=='Slide flank':ink(abs(v-.5)<.2,accent)
                if name=='Slide flank' and q==1 and -3.9<cy<-2:
                    if index==2:stencil(serial,.62)
                    else:
                        for j in range(9):
                            ink((abs(u-v*.032-.157-.072*j-.042*(j>=5))<.012)&(v>.22)&(v<.78),white if not index else bone)
                        ink((abs(v-.96+1.53*u)<.039)&(u>.137)&(u<.52),white if not index else bone)
            if name in ['Pressure hull','Cabin aft shell','Lower cheek','Cage roof','Upper wing panel','Lower wing panel','Upper tip pod','Lower tip pod','Level port boom','Port inner panel','Port outer panel']:
                film[:]=hull if nz>-.6 else patch
            if name in ['Cage top rail','Cage sill','Cage rake','Cage haunch','Cage return','Cage diagonal','Cage tie']:
                # Keep the recessed sides in shadow. Pick out the continuous
                # front of the X against the two raked spars and the dark well.
                rail=[color('af5c38'),accent,color('d0b183')][index]
                cross=[color('da9260'),color('dbbda7'),color('f4dfb6')][index]
                film[:]=(cross if name=='Cage tie' else rail) if q==0 else metal if name in ('Cage diagonal','Cage tie') else hull
            if name in ['Upper tip pod','Lower tip pod','Upper pod hatch','Lower pod hatch'] and index==1:film[:]=accent
            if name in ['Upper wing socket','Lower wing socket','Wing hinge','Strut seat','Boom heel'] and index==2:film[:]=belly
            if name=='Port inner panel' and q==1 and index==2:
                for j in range(5):
                    a=u-.786;b=(v-.16-j*.143)*h/w
                    r=np.hypot(a,b)
                    ink(((r<.081)&(r>.056))|((abs(a)<.021)&(abs(b)<.035)),white)
                    ink((abs(a)<.064)&(abs(b-.081)<.012),white)
            if name=='Cabin side hatch' and q==1:stencil(serial,.58)
            if name in ['Upper wing panel','Lower wing panel'] and q==1 and cx>3.5 and abs(nz)>.75 and nz*cz>0:
                if index==2:stencil(serial,.66)
                if index==1:talon(.71)
            if name in ['Upper tip pod','Lower tip pod'] and q==12:nav(.66,.5)
            if name=='Cabin side hatch' and q==1 and nx<0:nav(.17,.55)
        if t in ('core','bore'):
            r=np.hypot(u-.5,v-.5)*2
            film[:]=metal;ink(r<.84,black)
            if t=='core':
                strength=np.clip((.84-r)*10,0,1)*(.73+.24*np.cos(r*17))
                glow[:]=strength[...,None]*[250,114,42]+np.exp(-(r/.46)**2)[...,None]*[125,140,130]
                film[:]+=glow*.23;ink((r>.84)&(r<.9),iron)
            else:ink(r<.68,[6,9,13]);ink((r>.7)&(r<.77),iron)
        elif t=='glass':
            mr[:]=[255,52,109]
            k=.56*u+v;light=np.maximum(0,1-abs(k-.54)*1.6)
            film[:]=[6,19,32]+light[...,None]*[17,55,80]
            ink((k>.32)&(k<.48),[56,109,144]);ink((k>.52)&(k<.546),[74,129,157])
            glow[:]=[5,24,39]+np.maximum(0,1-dist/5)[...,None]*[0,14,20]
        elif t not in ['well','dark']:
            # Recessed plate seams, inset fasteners and isolated flakes.
            # Sample only along real borders. Keep the centre of each plate clean.
            cuts=np.zeros_like(u)
            if not e['common'] and min(w,h)>15:
                rim=np.exp(-((dist-2.25)/.8)**2)
                dab(rim*.67,[12,16,20]);height-=rim*49
                film+=np.exp(-((dist-3.4)/.75)**2)[...,None]*16
                if min(w,h)>32:
                    rivets=Image.new('L',(w,h));pen=ImageDraw.Draw(rivets)
                    for a,b in verts:
                        a+=np.sign(w/2-a)*5;b+=np.sign(h/2-b)*5
                        pen.ellipse([a-1,b-1,a+1,b+1],fill=183)
                    if min(w,h)>42 and max(w,h)>72 and name in ['Wedge prong','Foredeck','Rising cheek','Skirt','Shoulder','Outer wing panel','Cabin aft shell','Lower hub','Tine','Engine foundation','Upper wing panel','Lower wing panel'] and q%3!=0:
                        a,b=.18*w,.21*h;c,d=.79*w,.71*h
                        if w>h*1.6:c=w*.53
                        if h>w*1.6:d=h*.52
                        pen.line([(a,b+5),(a+5,b),(c,b),(c,d-5),(c-5,d),(a,d),(a,b+5)],fill=174,width=1)
                        for j in range(3):pen.line((c-10,d-j*3-5,c-4,d-j*3-5),fill=169)
                    cuts=np.asarray(rivets)/255
                    dab(cuts,[9,15,22]);height-=cuts*55
                    film+=np.roll(cuts,1,axis=0)[...,None]*22
            if not e['common'] and min(w,h)>12:
                candidates=np.argwhere(((dist<=2)&inside)|(cuts>.55))
                marks=Image.new('L',(w,h));pen=ImageDraw.Draw(marks)
                count=round((w+h)*wear*(.007 if hardware else .023))
                for j in range(count):
                    b,a=candidates[rnd.randrange(len(candidates))]
                    length=rnd.randint(3,11);depth=rnd.randint(2,5)
                    pen.polygon([(a-length//2,b),(a,b-depth),(a+length,b-1),(a+2,b+1),(a,b+depth//2)],fill=213)
                chips=np.asarray(marks)/255
                dab(chips,color('6c7277') if ship=='jackal' and not index else color('939999'))
                height-=chips*28;mr[chips>.5]=[255,138,181]
            patina=rng.uniform(-1,1,(max(2,h//23),max(2,w//23))).astype('f')
            film+=np.asarray(Image.fromarray(patina).resize((w,h),Image.Resampling.BICUBIC))[...,None]*(2.2+wear*4)
            film+=np.exp(-(dist-1)**2)[...,None]*(8 if hardware else 16)
        if 'ao' in e:
            ao=np.asarray(Image.fromarray(np.uint8(e['ao'])).resize((w,h),Image.Resampling.BICUBIC))/255
            # The wing overlaps the back of this thin cowl. Avoid printing
            # its internal shadow through the front of the registration.
            if name=='Drive cowl' and q==1:ao=np.maximum(ao,.87)
            film*=np.clip(ao,.3,1)[...,None]**1.25;mr[:,:,0]=np.clip(ao*270,0,255)
        nearest=distance_transform_edt(~inside,return_indices=True,return_distances=False)
        for dst,source in [(base,film),(orm,mr),(rel,height),(emit,glow)]:
            dst[y-4:y+h+4,x-4:x+w+4]=np.pad(source[tuple(nearest)],[(4,4),(4,4)]+([(0,0)] if dst.ndim==3 else []),'edge')
    def image(a,n):return Image.fromarray(rgb(a)).resize((n,n),Image.Resampling.LANCZOS)
    (kit/(key+'-marks.json')).write_text(json.dumps(markings,indent=2))
    if not index:
        dy,dx=np.gradient(gaussian_filter(rel,.65)/255)
        norm=np.stack([-dx*2.85,dy*2.85,np.ones_like(dy)],-1);norm/=np.linalg.norm(norm,axis=-1,keepdims=True)
        for arr,name,n in [(base,'albedo',N),(norm*127.5+127.5,'normal',N//2),(orm,'orm',N//4),(emit,'emission',N//2)]:
            image(arr,n).save(kit/(name+'.png'))
    else:
        def webp(arr,suffix,n):image(arr,n).save(out/(model+'-'+key+suffix+'.webp'),quality=92,method=6)
        webp(base,'',N)
        if key=='night-raider':
            webp(orm,'-orm',N//4)
            if ship==model:webp(emit,'-emission',N//2)
    print(model,key,len(markings),'stencils',flush=True)
for idx,scheme in enumerate(schemes[ship]):bake(idx,scheme)
