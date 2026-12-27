"""Tyr. Paired scissor spars carry the guns into the lower intake roots."""
from finish import (BLUE as OLIVE, WHITE, GOLD, DARK, GUN, IRON, STEEL, BLACK,
                    RIBS, LOUVRE, FLAG, PORT, BRASS)
from yard import Craft, AFT, skin


def tyr():
    h=Craft('Tyr',6.2)
    h.group='Kite forebody'
    h.shell(0,[(-6.18,-.087,.208,.1),(-5.81,-.068,.357,.167),(-4.3,.011,.59,.274),
               (-3.81,.006,.681,.345),(-1.41,.016,.916,.427),(-.643,.074,1.08,.544),
               (1.39,.097,1.283,.658),(3.62,.137,1.048,.713),(5.456,0,.485,.512)],
            [IRON,skin(WHITE+2,OLIVE,OLIVE),GOLD,skin(WHITE+1,GUN,OLIVE),skin(WHITE,IRON),
             skin(OLIVE+2,OLIVE),skin(OLIVE+3,GUN),GUN],(BLACK,IRON),.41)
    h.shell(0,[(-2.01,-.367,.249,.198),(-1.34,-.464,.347,.217),
               (1.734,-.527,.468,.282),(4.122,-.47,.375,.204)],GUN,(IRON,LOUVRE))
    h.launcher(0,-.5,-2.2,.147,.56,compact=True)
    h.cockpit([(-3.74,.349,.441,.387,.21,.76),(-2.09,.372,1.134,.59,.29,.573),
               (-.714,.432,1.235,.617,.38,.641)],(-1.544,.43),IRON,.045)
    h.group='Raised racing spine'
    h.shell(0,[(-.86,.728,.674,.51),(-.638,.773,.718,.547),(-.475,.773,.716,.544),
               (.029,.785,.653,.517),(1.692,.737,.513,.325),(3.342,.731,.38,.141)],
            [OLIVE,WHITE,GOLD,WHITE+3,OLIVE+2],(DARK,LOUVRE),.445)
    h.vent(0,.808,3.55,.65,.79,.146)
    h.flange((0,-.019,5.586),AFT,.324,.29)
    for s in (-1,1):
        h.group='Staggered nose cannons '+str(s)
        for pair,(x,z,d) in enumerate([(.788,-4.169897,.816),(1.65,-1.149,.914)]):
            h.cannon(2*pair+(s>0),s*x,-.434,z,.094,d,compact=True)
            h.shell(s*x,[(z+.429,-.434,.192,.183),(z+.718,-.362,.221,.276),
                          (z+1.93,-.271,.279,.31),(z+2.644,-.206,.197,.193)],
                    [GUN,GOLD if x>1 else WHITE,OLIVE+3],(BLACK,GUN))
        h.mirror_plate(s,[(.36,-.132,-4.083),(.738,-.201,-3.39),(1.946,-.264,.156),
                          (1.563,-.143,1.269),(.604,-.136,-.323)],.246,OLIVE+4)
        h.group='Split diamond wing '+str(s)
        # A true opening between the two spars reveals the sky as the fighter rolls.
        h.foil(s,[(.824,.103,-2.187,1.848,.373),(1.81,.083,-.913,1.518,.343),
                  (3.836,.174,.777,1.981,.217),(4.96,.499,1.364,2.52,.151)],
               [OLIVE+2,FLAG,WHITE],STEEL)
        h.foil(s,[(1.55,.118,3.041,4.629,.36),(3.094,.181,2.633,3.948,.292),
                  (4.265,.312,1.855,3.246,.188),(4.975,.48,1.478,2.652,.158)],
               [OLIVE+3,PORT,GOLD])
        h.shell(s*4.866,[(.96,.418,.051,.056),(1.858,.447,.151,.167),
                           (2.711,.522,.129,.125),(3.371,.668,.047,.068)],
                [GUN,OLIVE,WHITE],(IRON,DARK))
        h.beacon(s*4.94,.533,2.429)
        h.mirror_plate(s,[(4.793,.442,1.33),(4.975,.497,2.673),(4.62,1.018,3.776),
                          (4.584,1.034,3.179)],.114,OLIVE+2)
        h.group='Beaked turbine cowl '+str(s)
        x=s*1.426
        h.shell(x,[(-.553,.347,.289,.207),(.075,.471,.551,.438),(1.282,.611,.733,.654),
                   (1.622,.613,.802,.726),(1.844,.616,.792,.719),(3.338,.617,.82,.778),
                   (4.336,.592,.734,.701),(4.53,.59,.685,.638),(5.151,.589,.673,.632)],
                [IRON,skin(OLIVE+1,GUN,WHITE),WHITE,GOLD,skin(OLIVE+4,OLIVE+1,WHITE+2),
                 OLIVE+3,IRON,RIBS],(BLACK,GUN),.44)
        h.vent(x,1.336,2.557,.727,1.11,.12)
        h.mirror_plate(s,[(1.481,.49,-.632),(1.874,.851,.154),(1.872,.584,.611),
                          (1.647,.36,-.232)],.116,GUN)
        h.umbilical([(s*1.889,.718,.382),(s*2.114,.782,1.47),
                     (s*2.24,.816,2.748),(s*2.153,.598,3.61)],.055)
        h.tube((x,.589,0),AFT,[(4.627,.649),(5.19,.685),(5.29,.698),(5.668,.655),(5.867,.629)],
               [GUN,BRASS,IRON,RIBS],12,(None,DARK))
        h.engine(x,.589,6.1645,.616)
        h.group='Canted stabilizer '+str(s)
        h.mirror_plate(s,[(1.507,1.129,2.432),(1.851,2.041,4.606),
                          (1.857,2.063,5.233),(1.531,1.045,4.593)],.157,OLIVE+3)
        h.mirror_plate(s,[(1.771,1.741,3.954),(1.897,2.047,4.593),
                          (1.903,2.061,5.19),(1.783,1.738,4.954)],.104,GOLD)
    return h
