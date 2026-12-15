/* British DLC: a miniature roadworks set, rendered in the top of Pothole Patrol. */
(function (PN) {
  'use strict';
  if (!PN.Theme?.geezer) return;
  const T = THREE, U = PN.U;
  const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
  const group = (p, x, y, z) => {
    const g = new T.Group();
    g.position.set(x, y, z); p.add(g); return g;
  };
  const mat = (color, opts) => new T.MeshStandardMaterial({ color, roughness: .73, ...opts });
  const mesh = (p, geo, m, x, y, z) => {
    const o = new T.Mesh(geo, m);
    o.position.set(x, y, z); p.add(o); return o;
  };
  const cube = new T.BoxGeometry(1, 1, 1);
  function box(p, m, x, y, z, w, h, d) {
    const o = mesh(p, cube, m, x, y, z);
    o.scale.set(w, h, d); return o;
  }
  const cylinder = (p, m, x, y, z, top, base, h) =>
    mesh(p, new T.CylinderGeometry(top, base, h, 20), m, x, y, z);
  function plate(p, m, w, h, r, d, z) {
    const s = new T.Shape(), x = w / 2, y = h / 2;
    s.moveTo(-x+r, -y);
    s.lineTo(x-r, -y); s.quadraticCurveTo(x,-y,x,-y+r);
    s.lineTo(x,y-r); s.quadraticCurveTo(x,y,x-r,y);
    s.lineTo(-x+r,y); s.quadraticCurveTo(-x,y,-x,y-r);
    s.lineTo(-x,-y+r); s.quadraticCurveTo(-x,-y,-x+r,-y);
    const geo = new T.ExtrudeGeometry(s, { depth: d, bevelThickness: .007, bevelSize: .007, bevelSegments: 2, curveSegments: 5 });
    const { position, uv } = geo.attributes;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, .5 + position.getX(i) / (w+.015), .5 + position.getY(i) / (h+.015));
    return mesh(p, geo, m, 0, 0, z);
  }
  // Outlines of the eight letters from the game's DynaPuff 600 (fonts/OFL-DynaPuff.txt), in font units.
  const GLYPHS = {
    P: [608,[343,719,403,715,455,704,498,685,533,658,567,613,587,560,594,498,586,434,562,380,526,336,478,302,420,282,356,275,300,280,240,298,248,322,262,266,270,196,274,132,271,90,261,56,244,28,221,9,191,-3,154,-7,113,-1,82,16,60,48,46,94,38,156,35,236,37,319,42,394,50,460,62,518,77,567,95,608,118,640,149,667,187,689,232,706,284,716,343,719],[317,413,364,420,403,440,422,460,433,484,437,514,432,542,417,566,390,581,351,586,318,582,290,571,266,554,248,532,237,506,233,478,238,451,254,430,280,417,317,413]],
    o: [640,[309,-3,253,1,203,13,157,32,117,60,83,93,56,134,37,181,25,233,21,291,25,352,37,407,57,457,84,501,118,538,159,568,205,590,256,604,312,608,372,604,426,591,474,570,517,540,552,505,581,462,602,413,615,360,619,301,615,241,602,187,580,139,551,97,516,62,473,34,424,13,369,1,309,-3],[323,185,351,189,375,201,395,220,415,261,422,313,415,365,395,406,375,425,351,437,323,441,294,437,270,426,250,406,231,366,224,313,231,261,250,220,270,201,294,189,323,185]],
    t: [548,[201,602,188,602,191,686,202,721,222,750,251,768,290,774,329,769,356,752,371,727,376,692,370,641,352,598,341,600,383,614,429,619,474,613,509,596,526,578,536,552,539,520,535,489,524,464,504,444,466,424,418,417,374,420,328,428,336,442,359,370,379,286,393,202,398,128,395,88,385,55,370,27,347,6,318,-6,282,-10,247,-6,220,6,198,24,181,47,162,107,156,177,161,260,176,354,200,449,213,426,172,406,121,400,74,406,38,425,22,445,12,470,9,501,13,534,23,562,41,584,79,607,128,614,168,610,201,602]],
    h: [657,[175,792,205,789,228,779,244,762,258,726,263,675,258,579,242,482,236,482,272,528,316,565,367,589,420,597,470,590,514,571,552,538,583,491,603,441,616,382,627,262,625,204,620,155,610,114,591,67,565,34,534,16,497,10,463,15,437,29,418,53,407,87,403,130,408,224,414,313,410,357,398,388,378,406,351,412,318,404,292,378,276,338,270,284,276,208,281,122,278,80,268,46,252,22,219,-1,178,-9,124,0,102,15,84,40,69,76,58,127,47,212,38,315,32,420,30,510,32,579,39,637,51,686,68,724,88,754,113,775,142,788,175,792]],
    l: [349,[169,-2,131,2,102,15,79,38,61,72,47,124,38,192,32,276,30,376,36,508,50,630,60,679,71,714,89,750,109,774,132,787,160,791,189,786,213,773,231,749,244,713,251,677,256,634,261,535,254,405,236,272,208,151,133,148,196,186,230,196,261,199,294,194,318,180,333,157,338,123,332,91,315,62,288,36,254,16,214,2,169,-2]],
    e: [641,[347,-8,272,-4,209,7,156,25,113,50,79,82,53,120,35,164,25,213,21,268,26,337,41,399,66,454,99,501,140,540,188,571,241,594,300,607,363,612,418,609,464,600,503,585,534,564,565,529,583,487,589,438,581,381,556,332,516,291,462,262,399,243,326,237,252,244,189,261,213,314,210,266,214,236,225,212,244,195,286,179,341,174,392,177,435,186,502,208,556,219,590,210,618,184,627,164,630,138,622,99,598,64,558,34,503,12,432,-3,347,-8],[289,336,339,342,380,361,401,379,413,399,417,422,412,446,399,464,377,476,348,480,314,477,283,466,256,451,235,432,222,410,217,385,222,364,236,348,259,339,289,336]],
    a: [636,[500,-10,469,-7,446,2,431,16,418,51,414,101,429,96,403,57,370,26,328,4,279,-9,221,-13,157,-7,105,12,65,41,36,78,20,120,14,167,21,219,41,263,75,300,120,327,174,344,237,349,296,344,348,330,391,307,427,277,399,279,394,330,383,369,366,398,342,418,313,430,277,434,220,426,162,408,105,399,73,404,49,419,34,442,29,471,33,499,46,526,67,550,111,581,168,606,233,621,303,626,363,622,417,610,466,589,507,560,539,522,563,476,583,415,596,348,604,274,606,195,605,145,601,103,595,70,581,32,560,8,534,-6,500,-10],[297,128,344,135,384,156,397,172,401,191,398,208,388,222,353,240,306,246,267,242,238,229,218,210,212,185,218,162,235,144,262,132,297,128]],
    r: [484,[30,423,33,490,42,543,56,583,76,610,101,627,130,632,160,627,182,610,199,586,211,558,220,494,215,496,236,546,266,589,290,611,318,624,350,628,388,622,420,606,444,578,460,541,471,499,474,452,471,392,461,345,444,312,423,290,397,276,367,272,335,278,313,294,301,323,300,365,300,400,296,421,288,432,277,436,262,431,251,416,244,393,242,363,247,312,258,246,269,174,274,109,271,73,262,44,247,24,215,4,172,-2,130,4,96,23,72,56,56,105,50,148,44,200,34,316,30,423]],
  };
  function lettering(p, word, y, width, ivory, edge) {
    const paths = [];
    let cursor = 0;
    for (const letter of word) {
      const [advance, outer, ...holes] = GLYPHS[letter];
      function trace(points, path) {
        path.moveTo(cursor + points[0], points[1]);
        for (let i = 2; i < points.length; i += 2) path.lineTo(cursor + points[i], points[i+1]);
        return path;
      }
      const shape = trace(outer, new T.Shape());
      shape.holes = holes.map(loop => trace(loop, new T.Path()));
      paths.push(shape); cursor += advance + 24;
    }
    const geo = new T.ExtrudeGeometry(paths, { depth: 85, bevelSize: 8, bevelThickness: 7, bevelSegments: 1 });
    geo.center();
    const shadow = mesh(p, geo, new T.MeshBasicMaterial({ color: 0x0a0c12 }), .008, y-.014, .058);
    shadow.scale.set(width / cursor, .00032, .000015);
    const label = mesh(p, geo, [ivory, edge], 0, y, .079);
    label.scale.set(width / cursor, .000326, .00032);
  }
  function stripes(a, b, count, slant) {
    return U.tex(512, 256, (c, w, h) => {
      c.fillStyle = a; c.fillRect(0, 0, w, h);
      c.transform(1, 0, slant, 1, 0, 0);
      c.fillStyle = b;
      for (let i = -count; i < count * 2; i++) c.fillRect(w * i / count, 0, w / (count * 2), h);
    });
  }
  function makeSign(scene) {
    const post = mat(0x3a4750, { metalness: .28 }), bolt = mat(0xc1c8c6, { metalness: .43, roughness: .25 });
    const rim = mat(0xffffff, { map: stripes('#fff2d1','#ff6e11',7,-.64) });
    const face = mat(0x222635), side = mat(0x111722);
    const sign = group(scene, .39, 1.267, -.51);
    sign.scale.setScalar(1.114);
    sign.rotation.set(-.045, -.19, .047);
    for (const x of [-.4,.4]) {
      box(sign, post, x, -.53, -.056, .054, 1.48, .052);
      box(sign, bolt, x - .019, -.53, -.026, .009, 1.44, .008);
    }
    plate(sign, side, 1.173, .8, .089, .035, -.038);
    plate(sign, rim, 1.16, .782, .085, .018, 0);
    plate(sign, face, 1.072, .682, .057, .022, .028);
    for (const x of [-.502,.502]) for (const y of [-.301,.301]) {
      const nut = cylinder(sign, bolt, x, y, .058, .017,.021,.012);
      nut.rotation.x = Math.PI/2;
      box(sign, side, x,y,.065,.02,.004,.003).rotation.z = x + y;
    }
    const ivory = mat(0xfff3d1, { emissive: 0x574433 }), edge = mat(0xa06236);
    lettering(sign, 'Pothole', .143, .981, ivory, edge);
    lettering(sign, 'Patrol', -.14, .84, ivory, edge);
    return sign;
  }

  // One instanced batch per finish for the static street furniture, window frames and rooftops.
  function terraces(scene) {
    const batches = new Map(), dummy = new T.Object3D();
    function block(m, x, y, z, w, h, d) {
      if (!batches.has(m)) batches.set(m, []);
      dummy.position.set(x,y,z); dummy.scale.set(w,h,d); dummy.updateMatrix();
      batches.get(m).push(dummy.matrix.clone());
    }
    const brick = U.tex(256,256, (c,w,h) => {
      const rnd = U.rng(64);
      c.fillStyle = '#825d50'; c.fillRect(0,0,w,h);
      for (let i = 0; i < 16; i++) for (let j = -1; j < 8; j++) {
        c.fillStyle = ['#88493a','#a25846','#914233','#79392f'][Math.floor(rnd()*4)];
        c.fillRect(j*32+(i%2)*16,i*16,30,14);
      }
    });
    const wall = mat(0xffffff, { map: brick }), stone = mat(0xb4a495), slate = mat(0x313348);
    const frame = mat(0x182535), lit = mat(0xffc56b, { emissive: 0xff9c39, emissiveIntensity: 1.2 });
    const glass = mat(0x3c5472), green = mat(0x11483e), red = mat(0x8d2634);
    const road = mat(0x393f50, { roughness: .3 });
    block(road,0,-.08,0,25,.16,26);
    for (let i = -2; i <= 2; i++) {
      const x = i * 2.1, z = -3.7 + Math.abs(i)*.48, h = 3.07 + (i%2)*.18;
      block(wall,x,h/2,z-1.04,2.09,h,2.08);
      block(slate,x,h+.08,z-1,.15+2,.19,2.18);
      block(wall,x+.68,h+.32,z-.43,.28,.61,.28);
      block(stone,x+.68,h+.6,z-.43,.33,.09,.34);
      block(stone,x,1.65,z,2.1,.1,.18);
      const fascia = i%2 ? green : red;
      block(fascia,x,.8,z+.035,2.05,1.58,.1);
      for (let j = -1; j <= 1; j++) {
        for (let k = 0; k < 2; k++) {
          const a = x + j * .632, b = k ? 2.28 : .86, c = z + (k ? .06 : .14);
          block(frame,a,b,c,.546,.91,.082);
          block(!k || (i+j)%2 ? lit : glass,a,b,c+.046,.457,.809,.016);
          block(frame,a,b,c+.064,.036,.827,.032);
          block(frame,a,b+.111,c+.066,.47,.045,.04);
          block(stone,a,b-.46,c+.05,.59,.067,.147);
        }
      }
      block(fascia,x,1.42,z+.144,2.06,.21,.23);
      block(stone,x,1.54,z+.25,2.1,.038,.13);
    }
    // A red pillar box on the pavement, with its black plinth, letter slot and white collection plate.
    const scarlet = mat(0xd93122);
    cylinder(scene,scarlet,-1.36,.7,-1.36,.225,.225,1.2);
    cylinder(scene,scarlet,-1.36,1.36,-1.36,.18,.28,.14);
    cylinder(scene,frame,-1.36,.18,-1.36,.244,.244,.36);
    block(frame,-1.36,1.13,-1.138,.25,.065,.033);
    block(stone,-1.36,.905,-1.134,.136,.165,.03);
    // Lanterns against the cool, rainy shopfronts.
    const halo = U.tex(128,128,c => {
      const g = c.createRadialGradient(64,64,0,64,64,63);
      g.addColorStop(0,'#ffdc8eee'); g.addColorStop(.25,'#ffab3766'); g.addColorStop(1,'#ffb83d00');
      c.fillStyle=g; c.fillRect(0,0,128,128);
    });
    const glow = new T.SpriteMaterial({ map: halo, blending: T.AdditiveBlending, depthWrite: false, opacity: .68 });
    for (const x of [-.36,1.49]) {
      const z = -1.97;
      cylinder(scene,frame,x,.9,z,.031,.052,1.8);
      cylinder(scene,frame,x,1.79,z,.114,.043,.091);
      cylinder(scene,lit,x,1.972,z,.131,.088,.27);
      cylinder(scene,frame,x,2.16,z,.028,.17,.13);
      cylinder(scene,frame,x,2.24,z,.018,.035,.12);
      for (const k of [-1,1]) block(frame,x+k*.087,1.976,z+.067,.019,.278,.024);
      const lamp = new T.Sprite(glow); lamp.position.set(x,1.98,z+.16); lamp.scale.setScalar(.8); scene.add(lamp);
    }
    for (const [m, transforms] of batches) {
      const batch = new T.InstancedMesh(cube, m, transforms.length);
      transforms.forEach((matrix,i) => batch.setMatrixAt(i, matrix));
      scene.add(batch);
    }
    return glow;
  }
  function works(scene, glow) {
    const orange = mat(0xff4e0c), black = mat(0x202433), white = mat(0xfbf4df);
    const rail = group(scene, -.61, .838, .647);
    rail.rotation.y = -.12;
    box(rail,orange,0,0,0,1.14,.157,.075);
    box(rail,mat(0xffffff,{map:stripes('#fffbe6','#e2331b',5,-.15)}),0,0,.04,1.12,.107,.006);
    for (const x of [-.44,-.22,0,.22,.44]) box(rail,orange,x,-.21,0,.055,.36,.05);
    const lens = mat(0xffb206, { emissive: 0xff7305 });
    const lamp = group(rail,-.155,.114,0);
    cylinder(lamp,black,0,0,0,.075,.082,.077);
    cylinder(lamp,lens,0,.092,0,.059,.069,.125);
    cylinder(lamp,orange,0,.164,0,.047,.064,.017);
    const light = new T.Sprite(glow.clone());
    light.position.set(0,.102,.078); light.scale.setScalar(.47); lamp.add(light);
    const cone = group(scene, -.307, .548, .849);
    cone.scale.setScalar(.844);
    cylinder(cone,orange,0,.185,0,.104,.163,.255);
    cylinder(cone,white,0,.375,0,.071,.104,.126);
    cylinder(cone,orange,0,.513,0,.037,.071,.15);
    cylinder(cone,black,0,.589,0,.027,.027,.004);
    box(cone,black,0,.038,0,.39,.066,.39).rotation.y = .22;
    return (t) => {
      const pulse = Math.pow(Math.max(0,Math.sin(4.6*t)), 5);
      lens.emissiveIntensity = .2 + pulse * 2;
      light.material.opacity = .17 + pulse * .82;
    };
  }

  // A fitted cuff and a curled glove close each of the model's open wrists.
  function glove(actor, side) {
    const g = group(actor.g,0,0,0), leather = mat(0x37303a), cuff = mat(0xf28512);
    const rubber = mat(0x1b2031);
    const sphere = new T.SphereGeometry(1,12,9);
    cylinder(g, cuff, 0,.035,0,.078,.081,.079);
    cylinder(g, rubber, 0,.066,0,.079,.079,.015);
    mesh(g,sphere,leather,0,.116,0).scale.set(.083,.078,.066);
    for (let i=0; i<4; i++) mesh(g,sphere,rubber,(i-1.5)*.033,.15,-.032).scale.set(.023,.042,.042);
    mesh(g,sphere,leather,side*.063,.125,-.036).scale.set(.041,.041,.04);
    const elbow = new T.Vector3(), wrist = new T.Vector3(), up = new T.Vector3(0,1,0);
    const arm = 'mixamorig:' + (side > 0 ? 'Left' : 'Right');
    return bones => {
      actor.g.worldToLocal(bones[arm+'ForeArm'].getWorldPosition(elbow));
      actor.g.worldToLocal(bones[arm+'Hand'].getWorldPosition(wrist));
      const axis = elbow.sub(wrist).normalize().negate();
      g.position.copy(wrist).addScaledVector(axis,-.074);
      g.quaternion.setFromUnitVectors(up,axis);
    };
  }

  // DaveActor loans the same skeleton to several games. Restore its clothing and owner on exit.
  class RoadWorker extends PN.DaveActor {
    attach(model) {
      this.model = model;
      if (this.offDuty) return;
      this.owner = model.parent;
      this.oldScale = model.scale.x;
      super.attach(model);
      if (!this.gloves) this.gloves = [glove(this,1), glove(this,-1)];
      this.face = [];
      model.traverse(o => {
        if (!o.isMesh) return;
        // The seated belly overhang pokes through the front of the upright jacket.
        if (o.parent.name === 'Belly') {
          this.belly = o; this.hadBelly = o.visible; o.visible = false;
        }
        if (o.parent.name === 'Vest') {
          this.vest = o; this.cotton = o.material;
          if (!this.hiVis) {
            // Bind-space bands follow the actual skinned clothing, including the shoulder seams.
            this.hiVis = mat(0xffffff, { vertexColors: true, side: T.DoubleSide });
            this.hiVis.onBeforeCompile = sh => {
              sh.vertexShader = 'varying vec3 jacket;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\njacket = position;');
              sh.fragmentShader = 'varying vec3 jacket;\n' + sh.fragmentShader.replace('#include <color_fragment>', `
                #include <color_fragment>
                float u = abs(jacket.x), h = jacket.y;
                float open = smoothstep(.05,.06,u) + step(jacket.z,0.);
                float stripe = max(1.-smoothstep(.022,.026,abs(h-.87)),
                               1.-smoothstep(.029,.034,abs(u-.198)));
                stripe = max(stripe,1.-smoothstep(.017,.02,abs(h-.954)));
                vec3 fabric = mix(vec3(.71,.94,.015),vec3(.76,.84,.85),stripe);
                fabric *= 1.-.84*(1.-smoothstep(.005,.011,abs(u-.061)))*step(.0,jacket.z);
                diffuseColor.rgb *= mix(vec3(.97,.92,.86), fabric, min(open,1.));
              `);
            };
          }
          o.material = this.hiVis;
        }
        if (o.morphTargetDictionary) {
          for (const [key, idx] of Object.entries(o.morphTargetDictionary)) {
            this.face.push({ key, idx, weights: o.morphTargetInfluences, initial: o.morphTargetInfluences[idx] });
          }
        }
      });
    }
    release() {
      this.offDuty = true;
      if (!this.model) return;
      if (this.vest) this.vest.material = this.cotton;
      if (this.belly) this.belly.visible = this.hadBelly;
      this.face.forEach(f => { f.weights[f.idx] = f.initial; });
      this.model.removeFromParent(); this.model.scale.setScalar(this.oldScale);
      if (this.owner) this.owner.add(this.model);
      this.owner = null;
    }
    animate(dt, t, moment, outcome, cone) {
      if (!this.model) return;
      this.update(dt, t);
      const blink = Math.max(0, 1 - Math.abs(t % 3.93 - 2.85) * 9);
      const look = Math.sin(t * 1.29) * .48 + .23;
      const nod = Math.max(0, Math.sin(Math.PI * Math.min(1, cone / .51)));
      const cheer = outcome === 'win' ? Math.min(1, moment * 5) : 0;
      const shock = outcome === 'loss' ? Math.min(1, moment * 9) : 0;
      const squint = shock * Math.max(0,1 - Math.abs(moment - .31) * 5);
      const face = { blink, wide: shock*(1-squint), squint, quirk: .12 + .88*nod, cheer, sip: 0,
        nod: .85*shock, lookLeft: Math.max(0,-look), lookRight: Math.max(0,look) };
      for (const f of this.face) f.weights[f.idx] = face[f.key] || 0;
      this.turn('Head',Y, .12*Math.sin(t*.9) - .09 + shock*.16*Math.sin(moment*13));
      this.turn('Head',X, .08 + .21*nod + shock*(.16-.32*Math.sin(Math.min(1,moment)*Math.PI)));
      this.turn('Head',Z, -.04 + .034*Math.sin(1.3*t));
      this.turn('Spine2',Z,.025*Math.sin(t*.84));
      this.turn('RightForeArm',X,-.74);
      this.turn('LeftForeArm',X,-.54);
      // Bend the elbow in front of the torso so a fist pump clears the road sign.
      const pump = cheer * Math.sin(Math.PI * Math.min(1,moment / 1.25));
      this.turn('LeftArm',X,-.55*pump - .19*nod);
      this.turn('LeftForeArm',X,-1.45*pump - .28*nod);
      this.turn('RightArm',Z,-.18*pump);
      this.turn('Spine',X,-.09*pump);
      if (cheer) this.sq.position.y = .042*pump;
      this.gloves.forEach(update => update(this.model.bones));
    }
  }

  function rain(scene) {
    const rnd = U.rng(378), count = 158, coords = new Float32Array(count*6);
    const geo = new T.BufferGeometry(), pos = new T.BufferAttribute(coords,3);
    geo.setAttribute('position',pos);
    const lines = new T.LineSegments(geo,new T.LineBasicMaterial({ color: 0xd7edff, transparent: true, opacity: .27, depthWrite: false }));
    lines.frustumCulled = false; scene.add(lines);
    for (let i = 0; i < coords.length; i+=6) {
      coords[i] = rnd()*3.8-1.9; coords[i+1] = rnd()*3; coords[i+2] = rnd()*3.4-2.51;
    }
    return dt => {
      for (let i = 0; i < coords.length; i+=6) {
        coords[i] -= dt*.32; coords[i+1] -= dt*2.8;
        if (coords[i+1] < 0) { coords[i+1] += 3; coords[i] = rnd()*3.8-1.9; }
        coords[i+3] = coords[i]+.009; coords[i+4] = coords[i+1]+.08; coords[i+5] = coords[i+2];
      }
      pos.needsUpdate = true;
    };
  }

  function spray(scene) {
    const drops = new T.InstancedMesh(new T.SphereGeometry(1,6,5), mat(0xa6d8ed, { roughness: .18 }), 32);
    drops.visible = false; drops.frustumCulled = false; scene.add(drops);
    const dummy = new T.Object3D(), rnd = U.rng(82);
    const arcs = Array.from({ length: drops.count }, () => [rnd()*1.65-1.1, 2.1+rnd()*2, rnd()*.31, .008+rnd()*.014]);
    return time => {
      drops.visible = time < 1.05;
      if (!drops.visible) return;
      arcs.forEach(([dx,dy,dz,r],i) => {
        dummy.position.set(-.555+time*dx,.55+time*(dy-4.9*time),.74+time*dz);
        dummy.scale.set(r,r*(1+Math.abs(dy-9.8*time)*.44),r);
        dummy.rotation.z = -Math.atan2(dx,dy-9.8*time);
        dummy.updateMatrix(); drops.setMatrixAt(i,dummy.matrix);
      });
      drops.instanceMatrix.needsUpdate = true;
    };
  }

  PN.potholeStreet = function (header, reduce) {
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(21, 1.5, .05, 18);
    scene.background = new T.Color(0x849bb5);
    scene.fog = new T.Fog(0x4e607d, 4.35, 9.8);
    scene.add(new T.HemisphereLight(0xfff9ff, 0xa4b4e3, 1.27));
    const key = new T.DirectionalLight(0xffe7c2,2.54);
    key.position.set(-3,4,3); scene.add(key);
    const rim = new T.DirectionalLight(0xffbe68,3.1);
    rim.position.set(2,3,-3); scene.add(rim);
    const glow = terraces(scene), beacon = works(scene,glow), sign = makeSign(scene);
    const showers = rain(scene), splash = spray(scene);
    const viewport = new T.Vector4();
    let actor, rect, width, height, last, flags, clock, outcome, moment, cone;
    const observer = new ResizeObserver(() => { rect = null; });

    // Limit drawing to the responsive opening in the HUD. Reuse the game's canvas and restore
    // the renderer's viewport after each frame, including during the first-tap tutorial.
    scene.matrixWorldAutoUpdate = false;
    scene.onBeforeRender = renderer => {
      renderer.getViewport(viewport);
      if (!rect || width !== innerWidth || height !== innerHeight) {
        rect = header.getBoundingClientRect(); width = innerWidth; height = innerHeight;
      }
      renderer.setViewport(rect.left, height - rect.bottom, rect.width, rect.height);
      const now = performance.now(), dt = Math.min(.08, (now-last)/1000);
      last = now;
      const stats = PN.Games.ext.puff.peek();
      if (stats.flags > flags && !outcome) cone = 0;
      flags = stats.flags;
      if (!reduce.matches) { clock += dt; cone += dt; moment += dt; }
      const drift = .135*Math.sin(clock*.61);
      camera.position.set(drift,1.41,3.8); camera.lookAt(0,1.191,0);
      camera.updateMatrixWorld();
      sign.rotation.z = .047 + .005*Math.sin(clock*2.46);
      beacon(clock); showers(reduce.matches ? 0 : dt);
      splash(outcome === 'loss' && !reduce.matches ? moment : 2);
      actor.animate(reduce.matches ? 0 : dt, clock, moment, outcome, cone);
      scene.updateMatrixWorld(true);
    };
    scene.onAfterRender = renderer => renderer.setViewport(viewport);
    return {
      scene, camera,
      start() {
        observer.observe(header);
        rect = null; outcome = ''; moment = clock = flags = 0; cone = 1; last = performance.now();
        if (!actor) {
          actor = new RoadWorker({ stand: true });
          actor.shadow.visible = false;
          actor.place(-.553,0,.069,.2);
          scene.add(actor.g);
        } else {
          actor.offDuty = false;
          if (actor.model) actor.attach(actor.model);
        }
        actor.gest = null;
      },
      finish(won) {
        outcome = won ? 'win' : 'loss'; moment = reduce.matches ? 2 : 0;
        if (!reduce.matches && !won) actor.gesture('bonk',true);
      },
      stop() { observer.disconnect(); actor.release(); },
    };
  };
})(window.PN);
