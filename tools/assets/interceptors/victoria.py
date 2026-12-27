"""Victoria. A broad forward crescent and a swept rear blade straddle a
narrow armoured spine. Four cannons run through the rear wing spars.
"""
from finish import (BLUE, WHITE, IRON, STEEL, GUN, DARK, RIBS, LOUVRE, CYAN, BRONZE,
                    FLAG, PORT, LOWER, TAIL, GOLD)
from yard import Craft, AFT, skin


def coat(top,side,shoulder=None,low=None,belly=GUN):
    shoulder=top if shoulder is None else shoulder
    low=IRON if low is None else low
    return (top,shoulder,side,low,belly,low,side,shoulder)


def command(h):
    h.group='Command hull'
    h.shell(0,[(-7.42,-.23,.174,.123),(-7.03,-.198,.462,.218),(-6.393,-.157,.773,.312),
               (-5.433,-.102,1.144,.422),(-3.957,-.019,1.39,.538),
               (-2.184,.062,1.349,.662),(-.829,.008,1.376,.756),
               (.868,.012,1.649,.926),(2.261,.041,1.299,.814),
               (3.511,.118,1.116,.709),(3.984,.153,.723,.591)],
            [IRON,WHITE+1,skin(WHITE,BLUE,BLUE),skin(BLUE+2,BLUE,WHITE+2),
             skin(BLUE+4,BLUE+1),skin(BLUE,IRON,BLUE),skin(BLUE+3,BLUE+2),
             skin(BLUE+2,IRON),skin(BLUE+4,BLUE+1),IRON],(GUN,IRON),.353)
    h.box((0,-.213,-7.426),(.24,.044,.033),CYAN)
    h.flange((0,.154,4.104),AFT,.563,.315)
    # Narrow storm pane, two larger lights and a wraparound rear bow.
    h.group='Glazing sill'
    h.shell(0,[(-6.471,.113,.44,.062),(-5.325,.281,.743,.073),
               (-3.76,.483,.993,.106),(-2.307,.624,1.103,.137)],GUN,(BLUE,IRON))
    h.cockpit([(-6.418,.168,.251,.424,.33,.673),(-5.28,.357,.835,.762,.38,.609),
               (-4.254,.516,1.29,.946,.41,.631),(-2.359,.744,1.436,1.086,.41,.666)],
              (-3.367,.647),STEEL,.045,sill=.859)
    h.group='Instrument hood and cheek armour'
    h.shell(0,[(-5.756,.261,.329,.046),(-4.307,.552,.569,.137),(-3.926,.6,.594,.141)],
            [GUN,DARK],(GUN,DARK))
    for s in (-1,1):
        h.mirror_plate(s,[(.711,.038,-6.314),(1.205,.161,-5.339),
                          (1.627,.232,-3.629),(1.014,.197,-4.562)],.137,BLUE+3,IRON)
        h.rod((s*.649,.44,-4.672),(s*.9,.742,-2.433),.055,IRON)
        h.mirror_plate(s,[(1.056,.194,-5.344),(1.609,.326,-3.791),
                          (1.378,.356,-2.966),(1.123,.337,-3.625)],.135,WHITE,BLUE)
    h.group='Dorsal transmission'
    h.shell(0,[(-2.517,.918,1.089,.536),(-2.186,.936,1.14,.55),(-1.45,.924,1.214,.532),
               (.254,.871,1.11,.493),(1.986,.826,.834,.402),
               (3.184,.734,.665,.266),(3.88,.595,.486,.189)],
            [BLUE,skin(WHITE+2,BLUE),skin(BLUE+4,BLUE),skin(BLUE+3,IRON),BLUE+2,IRON],
            (DARK,GUN),.352)
    # Armoured backbone. The canopy locks into its white yoke and the feed
    # drums sit under the rear half, on the ship's centre of mass.
    h.shell(0,[(-2.329,1.417,.231,.087),(-1.677,1.493,.291,.127),(-.147,1.469,.283,.139),
               (1.427,1.311,.229,.129),(2.217,1.187,.171,.087)],
            [WHITE,coat(WHITE+2,GOLD,WHITE),coat(WHITE+2,GOLD,WHITE),coat(WHITE,GOLD,WHITE)],(IRON,IRON),.319)
    for s in (-1,1):
        h.mirror_plate(s,[(.411,1.411,-1.173),(.803,1.411,-1.173),
                          (.773,1.367,.241),(.397,1.367,.241)],.089,LOUVRE,IRON)
        h.mirror_plate(s,[(.373,1.351,.461),(.737,1.351,.461),
                          (.631,1.257,1.553),(.339,1.257,1.553)],.097,BLUE+2,GOLD)
    h.shell(0,[(1.849,1.182,.341,.125),(2.21,1.151,.369,.196),
               (2.938,.93,.309,.139)], [IRON,BLUE+4],(DARK,IRON))
    h.group='Keel armour'
    h.shell(0,[(-4.126,-.451,.448,.185),(-2.694,-.59,.763,.302),
               (.667,-.693,.782,.507),(2.478,-.496,.66,.398),(3.398,-.407,.389,.205)],
            [IRON,coat(BLUE+2,BLUE+4,belly=BLUE+2),coat(BLUE,BLUE+2,belly=BLUE+4),IRON],(DARK,LOUVRE))


def foreplane(h,s):
    h.group='Forward crescent '+str(s)
    # A shallow gull section sweeps round the bridge and tucks in behind
    # the last window. Leave open sky right through to the rear blade.
    h.foil(s,[(.231,-.158,-7.322,-2.16,.41),(.84,-.088,-7.084,-2.32,.592),
              (1.372,.017,-6.870,-2.527,.737),(1.786,.046,-6.717,-3.066,.741),
              (2.398,.033,-6.493,-3.392,.681),(3.042,-.198,-6.011,-3.697,.49),
              (3.368,-.393,-5.483,-4.022,.328),(3.508,-.516,-4.996,-4.472,.167)],
           [BLUE+3,BLUE+2,BLUE+4,LOWER,LOWER,BLUE+2,WHITE],WHITE)
    # The only ordnance in the foreplane is a pair of flush launch cells.
    x=s*1.942
    h.group='Recessed bow cell '+str(s)
    h.shell(x,[(-6.557,.038,.277,.243),(-6.162,.097,.438,.307),
               (-5.074,.167,.479,.355),(-4.207,.186,.47,.322),
               (-3.546,.159,.256,.187,s*1.855)],
            [IRON,skin(BLUE+2,WHITE,WHITE),BLUE+4,BLUE+2],(GUN,IRON),.338)
    h.launcher(x,.05,-6.71,.19,.623)
    h.mirror_plate(s,[(1.625,.513,-5.034),(2.21,.513,-5.034),
                      (2.159,.495,-4.349),(1.674,.495,-4.349)],.065,LOUVRE,IRON)
    h.mirror_plate(s,[(1.117,.341,-3.312),(1.664,.384,-3.49),
                      (1.449,.516,-1.167),(1.087,.554,-.942)],.122,BLUE+4,STEEL)
    # Exposed ribs tie the upper and lower halves of the waist together.
    h.shell(s*1.318,[(-3.001,-.127,.075,.211),(-2.586,-.057,.115,.297),
                      (-1.133,.008,.113,.36),(-.535,.163,.119,.335)],
            [BLUE,GUN,BLUE+4],(IRON,IRON))
    h.rod((s*1.407,.052,-2.707),(s*1.426,.106,-.94),.045,BRONZE,6)
    h.beacon(s*3.45,-.462,-4.741)
    # Bow verniers sit as far from the centre of mass as they can. They
    # give the heavy hull its turn-in, and vent above and below the blade.
    for sign,tile in [(1,LOUVRE),(-1,LOUVRE)]:
        top=[(2.553,.287,-5.527),(2.989,.087,-5.327),(2.989,.047,-4.677),(2.553,.227,-4.677)]
        low=[(2.553,-.291,-5.527),(2.989,-.413,-5.327),(2.989,-.391,-4.677),(2.553,-.247,-4.677)]
        h.mirror_plate(s,top if sign>0 else low,.083,tile,GOLD,.07)


def wing(h,s):
    h.group='Aft blade '+str(s)
    h.foil(s,[(.677,.041,-1.337,4.355,1.311),(1.088,.066,-1.298,4.172,1.262),
              (1.484,.103,-1.082,3.984,1.213),(1.893,.169,-.642,3.853,1.092),
              (2.815,.188,.021,3.829,.962),(3.864,.214,.716,4.308,.861),
              (4.805,.268,1.222,4.939,.778),
              (5.819,.471,1.88,5.344,.616),(6.328,.656,2.184,5.314,.505),
              (6.954,.897,2.926,4.763,.301),(7.231,1.044,3.354,4.143,.136)],
           [BLUE+2,BLUE+2,BLUE+4,BLUE+3,PORT,FLAG,FLAG,FLAG,BLUE+4,WHITE],WHITE)
    h.mirror_plate(s,[(.883,.671,2.553),(1.419,.665,2.398),
                      (1.544,.551,3.644),(.933,.533,3.956)],.106,BLUE+4,IRON)
    h.box((s*1.193,.605,3.714),(.276,.106,.098),CYAN)
    h.mirror_plate(s,[(4.366,.614,2.29),(5.176,.731,2.757),
                      (5.183,.699,4.235),(4.38,.575,3.767)],.094,LOUVRE,BLUE)
    # Fins rise inside the clipped tips instead of adding to their span.
    h.group='Canted wing end '+str(s)
    def fin(points,d,tile,trim=BLUE):
        h.mirror_plate(s,[(6.132+.303*(y-.619),y,z) for z,y in points],d,tile,trim,.035)
    fin([(2.132,.642),(3.904,3.011),(4.652,3.297),
         (4.997,3.078),(5.204,.571)],.203,TAIL,BLUE+1)
    fin([(3.643,2.662),(3.904,3.019),(4.652,3.307),
         (5.002,3.081),(5.006,2.946)],.225,WHITE,WHITE)
    fin([(4.949,2.542),(5.127,2.329),(5.362,.947),(5.136,.821)],.117,IRON)
    h.shell(s*6.124,[(2.103,.62,.094,.084),(2.451,.68,.193,.173),
                      (4.877,.714,.166,.169),(5.341,.64,.079,.081)],
            [WHITE+2,BLUE+3,GUN],(IRON,DARK))
    h.beacon(s*7.143,1.031,3.746)
    # The outer and inner guns end on the same transverse line. Keep the
    # inner pair above the forward crescent for converging fire.
    for slot,x,y,z in [(0,5.769,.278,1.708),(2,4.14,1.314,.753)]:
        h.group='Wing cannon '+str(slot+1+(s>0))
        if slot==2:
            # Low pedestal and a full-length recoil fairing on the firewall.
            h.shell(s*x,[(1.049,.877,.117,.319),(1.573,.791,.237,.467),
                         (2.957,.637,.231,.411),(3.771,.499,.107,.173)],
                    [IRON,BLUE+4,BLUE+2],(GUN,IRON))
            h.shell(s*x,[(z,y,.143,.151),(.983,1.309,.213,.227),(1.727,1.243,.269,.321),
                         (2.867,1.051,.221,.261),(3.857,.789,.071,.083)],
                    [IRON,coat(WHITE,BLUE+2,WHITE),coat(BLUE+2,BLUE+4,BLUE),BLUE],(GUN,GOLD),.353)
        else:
            h.shell(s*x,[(z,y,.154,.162),(z+.218,y+.033,.206,.231),
                         (z+.831,y+.078,.249,.307),(z+2.183,y+.147,.171,.241),(z+2.873,y+.197,.071,.119)],
                    [IRON,skin(WHITE+2,BLUE,BLUE),BLUE+2,BLUE],(GUN,GOLD))
        h.cannon(slot+(s>0),s*x,y,-.414 if slot else -.062,.116,z+(.722 if slot else .486),GOLD)
    h.group='Lower defence gondola '+str(s)
    h.shell(s*2.401,[(.107,-.317,.231,.193),(.631,-.571,.607,.547),
                      (1.273,-.737,.757,.737),(1.834,-.741,.761,.739),(2.557,-.627,.701,.601),
                      (3.783,-.331,.399,.293)],
            [IRON,coat(BLUE,BLUE+4,BLUE+2,BLUE+2),coat(WHITE,WHITE,WHITE,WHITE,WHITE),coat(BLUE+2,BLUE+3,BLUE+2,BLUE+2),
             coat(BLUE,BLUE+4,BLUE,BLUE+2)],(IRON,LOUVRE),.341)
    h.flange((s*3.229,-1.023,1.56),(s,0,0),.559,.424)


def drives(h,s):
    # The upper and lower engines share a sloping firewall and one shroud.
    # It carries the raised cannon as well as the outer half of the wing.
    h.group='Paired drive shroud '+str(s)
    rim=[(1.661,-.117),(1.661,.997),(1.987,1.393),(2.803,1.393),(4.017,.721),
         (4.231,.377),(4.231,-.193),(3.917,-.503),(2.301,-.503)]
    loops=[]
    for z,x,y,f in [(-.787,1.619,.541,.067),(-.053,2.049,.553,.411),(.863,2.617,.487,.799),
                    (1.687,2.871,.467,.973),(2.867,2.946,.452,1.029),
                    (3.223,2.946,.449,1.013),(3.331,2.946,.448,1.009),(3.617,2.946,.445,.983)]:
        loops.append([(s*(x+f*(u-2.946)),y+f*(v-.445),z) for u,v in rim])
    h.loft(loops,[
        (BLUE,WHITE,WHITE,WHITE,WHITE,BLUE,IRON,GUN,GUN),
        (BLUE,WHITE,BLUE+2,BLUE+4,BLUE,BLUE+4,BLUE,GUN,GUN),
        (BLUE+2,BLUE,BLUE+4,BLUE+3,BLUE,BLUE+2,BLUE,GUN,GUN),
        (BLUE,BLUE,BLUE+2,LOUVRE,BLUE,BLUE+4,BLUE,GUN,GUN),
        (BLUE,BLUE,BLUE+4,BLUE+2,BLUE,BLUE,BLUE,GUN,GUN),
        (GOLD,GOLD,GOLD,GOLD,GOLD,GOLD,GOLD,GUN,GUN),
        (IRON,IRON,IRON,IRON,IRON,IRON,IRON,GUN,GUN)],(WHITE,GUN))
    h.mirror_plate(s,[(2.017,1.437,1.841),(2.777,1.437,1.841),
                      (2.777,1.429,2.747),(2.017,1.429,2.747)],.119,LOUVRE,IRON)
    for offset,y,z,r in [(2.39,.656,4.118,.619),(3.603,.116,4.526,.491)]:
        h.tube((s*offset,y,0),AFT,[(z-.972,r*1.026),(z-.569,r*1.065),
               (z-.452,r*1.065),(z-.294,r*.939)],[IRON,RIBS,BRONZE],14,(GUN,None))
        h.engine(s*offset,y,z,r,.255)
    # Ammunition runs over the shroud from the armoured spine drum.
    h.group='Cannon feed '+str(s)
    route=[(.871,1.281),(1.727,1.401),(2.013,1.451),(2.777,1.451),(3.913,1.137)]
    for (x1,y1),(x2,y2) in zip(route,route[1:]):
        h.mirror_plate(s,[(x1,y1,1.293),(x2,y2,1.293),(x2,y2,1.579),(x1,y1,1.579)],.127,RIBS,IRON,.03)
    for x,y in route[1:4:2]:
        h.box((s*x,y+.021,1.436),(.093,.143,.377),GOLD)


def victoria():
    h=Craft('Victoria',7)
    command(h)
    for s in (-1,1):
        foreplane(h,s)
        wing(h,s)
        drives(h,s)
    return h
