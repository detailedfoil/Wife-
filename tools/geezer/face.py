"""Dave's facial parts in portrait coordinates. Each expression shares a rest topology."""
import numpy as np
from scipy.ndimage import gaussian_filter


def neutral_skin(photo):
    y, x = np.indices(photo.shape[:2])
    ax = abs(x - 231)
    eyes = ((ax - 59) / 50) ** 2 + ((y - 145) / 48) ** 2 < 1
    brow_y = 68 + .008 * (ax - 41) ** 2
    brows = (ax > 14) & (ax < 112) & (abs(y - brow_y) < 20)
    smile_y = 273 - 40 * (ax / 87) ** 2.6
    mouth = (ax < 97) & (abs(y - smile_y) < 10)
    keep = (~(eyes | brows | mouth)).astype(float)
    support = gaussian_filter(keep, 16)
    blend = gaussian_filter(1 - keep, 2).clip(0, 1)
    fill = np.stack([gaussian_filter(channel * keep, 16) / support.clip(.001)
                     for channel in photo.transpose(2, 0, 1)], axis=-1)
    return photo + (fill - photo) * blend[:, :, None]


def features(project, emit):
    # Each strip runs left to right. v runs from its lower edge to its upper edge.
    def strip(name, color, shape, expressions=(), cols=40, rows=9):
        u, v = np.meshgrid(np.linspace(-1, 1, cols + 1), np.linspace(0, 1, rows + 1))
        a = (np.arange(rows)[:, None] * (cols + 1) + np.arange(cols)).ravel()
        faces = np.stack((a, a+1, a+cols+1, a+1, a+cols+2, a+cols+1),axis=1)
        def points(state):
            x, y, depth = shape(u, v, state)
            return project(x, y, depth)
        emit(name, color, points('rest'), faces, {s: points(s) for s in expressions})

    for sign, side in [(-1, 'Right'), (1, 'Left')]:
        cx = 231 + sign * 59
        def dome(x, y):
            radius = ((x-cx)/46)**2 + ((y-148)/38)**2
            return .002 + .019 * np.maximum(0, 1-radius)
        def eye(u, v, state, part):
            arc = np.sqrt(np.maximum(.00001, 1-u*u))
            x = cx + 44*u
            mid = 148 + sign*5*u
            top, bottom = mid-35*arc, mid+35*arc
            lid = {'blink': .58, 'wide': -.65, 'squint': .23}.get(state, -.08)
            lower = {'blink': .58, 'wide': .91, 'squint': .66}.get(state, .88)
            if part == 'UpperLid':
                bottom = mid + 35*arc*lid
            elif part == 'LowerLid':
                top = mid + 35*arc*lower
            y = bottom + (top-bottom)*v
            raised = .005 + .003*np.sin(v*np.pi)*arc if part != 'White' else 0
            return x,y,dome(x,y)+raised
        for part, color in [('White','#fff1dd'),('UpperLid','#f0a073'),('LowerLid','#e7a07d')]:
            strip(side+part,color,lambda u,v,s: eye(u,v,s,part),
                  () if part=='White' else ('blink','wide','squint'))
        for part, radius, color, offset, dz in [('Iris',17,'#754529',0,.0015),
                ('Pupil',9,'#301f20',0,.0025),('Glint',3.2,'#fff7e4',-4,.0033)]:
            def disk(u,v,state):
                x = cx-sign*6 + offset + radius*u + {'lookLeft':-6,'lookRight':6}.get(state,0)
                y = 149 + offset + radius*(1-2*v)*np.sqrt(np.maximum(.00001,1-u*u))
                return x,y,dome(x,y)+dz
            strip(side+part,color,disk,('lookLeft','lookRight'),cols=24,rows=6)
        def brow(u,v,state):
            outward = sign*u
            x = cx+40*u
            y = 76 + 13*outward + 8*outward*outward + (1-2*v)*13*(1-u*u+.0001)**.32
            y += {'wide':-12,'squint':5,'quirk':-8*(1-outward)}.get(state,0)
            return x,y,.003+.010*np.sin(np.pi*v)*np.sqrt(np.maximum(0,1-u*u))
        strip(side+'Brow','#65412f',brow,('wide','squint','quirk'))

    for part, color in [('Mouth','#582f2b'),('LowerLip','#d98b67')]:
        def lip(u,v,state):
            w, curve, gap = {'rest':(86,37,3.4),'cheer':(88,34,29),
                             'sip':(28,4,9),'nod':(79,24,5)}[state]
            arc = np.maximum(0,1-u*u)**.65
            x = 231+w*u
            y = 269-curve*abs(u)**2.45
            if part=='LowerLip':
                y += (gap + 6*(1-v))*arc
            else:
                y += gap*arc*(1-v)
            return x,y,.0025+(.003*np.sin(np.pi*v)*arc if part=='LowerLip' else 0)
        strip(part,color,lip,('cheer','sip','nod'))

    def tongue(u,v,state):
        # Rest the tongue just inside the closed mouth. It shows as the jaw opens.
        x = 231+46*u
        y = 289-9*u*u + (1-2*v)*3*np.maximum(0,1-u*u)
        return x,y,.004 if state=='cheer' else -.016
    strip('Tongue','#b66e68',tongue,('cheer',))
