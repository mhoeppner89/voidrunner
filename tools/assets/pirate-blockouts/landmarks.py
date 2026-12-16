"""Far u,v then near u,v. Last number below 1 identifies an occluded estimate."""
jackal = {
 'muzzle':(77,581,182,649),
 'tipOuter':(83,545,217,630), 'tipInner':(108,559,187,610),
 'tipFoot':(111,588,217,657,.55),
 'prow1':(145,481,326,585),'prow2':(196,426,416,548),
 'prow3':(264,356,538,497), 'prow4':(319,293,648,454),
 'slotFront':(168,468,333,565),'slotRear':(207,441,369,532),
 'bridgeNose':(197,513,265,549),
 'glassFoot':(284,427,341,458), 'glassPeak':(374,329,426,354),
 'glassRear':(430,297,482,319), 'hatch':(463,272,517,295),
 'spine':(548,243,599,265),'rail':(625,204,686,226),
 'foilElbow':(291,269,748,490),'foilTip':(222,249,873,564),
 'foilRear':(290,212,934,510),'foilCut':(369,205,887,429),
 'foilRoot':(471,190,804,309),
 'scoopInner':(471,271,584,336),'scoopOuter':(388,269,670,402),
 'scoopCrown':(430,212,677,322),'scoopRoof':(483,229,615,291),
 'scoopShoulder':(456,192,698,308),
 'clampOutside':(558,141,802,236),'clampInside':(611,156,739,211),
 'tailOutside':(582,129,823,222),'tailInside':(630,144,763,197),
 'engineSide':(645,189,837,271)
}
maul = {
 'muzzle':(95,574,230,661),
 'gunSeat':(140,524,294,617), 'tipOuter':(128,498,321,608),
 'tipInner':(174,522,268,579), 'tipFoot':(132,548,324,663),
 'ventLip':(150,490,287,578),'ventPeak':(174,454,314,533),
 'chine1':(193,422,387,527),'chine2':(237,369,434,472),
 'glassFoot':(202,486,264,524), 'glassPeak':(262,392,325,424),
 'glassRear':(320,352,389,384), 'hatch':(366,309,448,346),
 'nose':(158,546,231,586),'keel':(165,598,236,635),
 'inletCorner':(228,321,546,485), 'inletFoot':(233,369,546,596,.32),
 'chine3':(302,281,622,431),'bridge':(311,295,503,391),
 'saddle':(302,265,635,421),'saddleTop':(371,261,560,349),
 'saddleBack':(450,221,639,310),'saddleEdge':(373,231,711,378),
 'spine':(477,208,610,252),'podLip':(228,291,647,499),
 'podRoof':(249,269,661,479),'podStrap':(276,260,681,465),
 'podBack':(368,210,778,393),
 'driveCorner':(497,156,775,272),'driveCrown':(514,141,759,244),
 'driveInside':(571,163,695,217),'driveBevel':(587,185,673,234),
 'driveBand':(534,131,781,231),'driveRing':(618,88,860,181),
 'driveEnd':(652,81,883,167),'driveSide':(712,124,899,196),
 'driveRoof':(674,108,794,154)
}
reaver = {
 'tipOuter':(59,554,192,643), 'tipInner':(88,570,159,612),
 'lip':(63,582,194,668),'keel':(92,605,164,650),
 'lens':(82,574,180,638), 'gun':(141,551,180,586),
 'gunFoot':(143,570,182,605,.3), 'gunRoot':(227,501,267,538,.45),
 'chine1':(144,492,293,593),'chine2':(206,435,390,540),
 'inner1':(176,504,246,550),'inner2':(262,443,332,485),
 'prow3':(272,380,481,495),'prow4':(346,324,595,437),
 'glassFoot':(335,411,368,430), 'glassPeak':(380,353,414,371),
 'glassRear':(422,324,464,345),'hatch':(463,278,530,310),
 'centreProw':(248,496,274,511),'centreCrown':(259,473,290,490),
 'platform':(374,252,731,418),'platformTop':(384,246,719,402),
 'platformFoot':(377,299,722,484),'shoulder':(434,269,588,368),
 'shoulderRear':(511,216,699,296),'nacelleFoot':(505,208,762,324),
 'nacelleCrown':(552,144,804,249),'nacelleRoof':(589,158,764,229),
 'driveBand':(622,107,875,204),'driveRear':(636,100,888,198),
 'driveInner':(671,113,842,180),'driveCap':(677,92,904,180),
 'turretCentre':(458,231,704,354),'gunBore':(451,266,491,284),
 'mantlet':(519,226,563,246),'cassette':(253,364,539,513),
 'cassetteCorner':(270,356,527,501),'cassetteBack':(323,324,591,471)
}
if __name__=='__main__':
    from reconstruct import View
    for name in ('jackal','maul','reaver'):
        v=View(name)
        v.solve(globals()[name])
        v.dump()
