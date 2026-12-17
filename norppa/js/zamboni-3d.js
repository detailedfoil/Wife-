/* Zamboni Run. One unit is one square. X goes right, Z down the screen.
   Only the board controller advances the puzzle. The scene reads its state. */
(function (PN) {
  'use strict';
  const T = THREE, PI = Math.PI, TAU = PI * 2;
  const clamp = v => Math.max(0, Math.min(1, v));
  const ease = v => (v = clamp(v), v * v * (3 - 2 * v));
  const hash = i => { const a = Math.sin(1.53 + i * 47.13) * 41253; return a - Math.floor(a); };
  const white = 0xf8fbff, navy = 0x142445, blue = 0x1556c5, ink = 0x17162b;
  const rubber = 0x242438, steel = 0x8a9bb5, chrome = 0xd4e4f6, orange = 0xff5025, gold = 0xffb711;

  // A bevelled cuboid, with round edges and flat faces. Subdivisions only along the bevel.
  function rounded(w, h, d, r) {
    const g = new T.BoxGeometry(w,h,d,5,5,5), p = g.attributes.position, n = g.attributes.normal;
    const inner = new T.Vector3(w/2-r,h/2-r,d/2-r), v = new T.Vector3(), q = new T.Vector3(), size = new T.Vector3(w,h,d);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p,i).divide(size).multiplyScalar(5);
      q.set(Math.sign(v.x),Math.sign(v.y),Math.sign(v.z));
      v.addScaledVector(q,-.5).normalize();
      n.setXYZ(i,v.x,v.y,v.z);
      q.multiply(inner).addScaledVector(v,r);
      p.setXYZ(i,q.x,q.y,q.z);
    }
    return g;
  }
  // Bake the rigid parts of each model into a single indexed, vertex-coloured mesh.
  function model(compact=false) {
    const pos = [], norm = [], col = [], idx = [];
    const color = new T.Color();
    function add(g,c,x,y,z,rx=0,ry=0,rz=0) {
      if (rx || ry || rz) g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz,'YXZ')));
      const a = g.attributes.position, b = g.attributes.normal, base = pos.length/3;
      color.set(c);
      for (let i=0;i<a.count;i++) {
        pos.push(x+a.getX(i),y+a.getY(i),z+a.getZ(i));
        norm.push(b.getX(i),b.getY(i),b.getZ(i));
        col.push(color.r,color.g,color.b);
      }
      if (g.index) for (const i of g.index.array) idx.push(i+base);
      else for (let i=0;i<a.count;i++) idx.push(i+base);
      g.dispose();
    }
    return {
      box(c,x,y,z,w,h,d,r=0,...rot) {
        add(r && !compact ? rounded(w,h,d,Math.min(w/2,h/2,d/2,r)) : new T.BoxGeometry(w,h,d),c,x,y,z,...rot);
      },
      ball(c,x,y,z,w,h,d,seg=12,...rot) {
        if (compact) seg = seg < 11 ? 5 : seg - (compact===2 ? 7 : 4);
        add(new T.SphereGeometry(1,seg,Math.max(3,Math.floor(seg*.67))).scale(w,h,d),c,x,y,z,...rot);
      },
      cyl(c,x,y,z,r,h,rt=r,...rot) { add(new T.CylinderGeometry(rt,r,h,compact?7:18),c,x,y,z,...rot); },
      ring(c,x,y,z,r,b,...rot) { add(new T.TorusGeometry(r,b,compact?4:7,compact?10:24),c,x,y,z,...rot); },
      geometry() {
        const g = new T.BufferGeometry();
        for (const [key,values] of [['position',pos],['normal',norm],['color',col]])
          g.setAttribute(key,new T.Float32BufferAttribute(values,3));
        g.setIndex(idx);
        return g;
      }
    };
  }
  function place(parent, obj, x=0,y=0,z=0) {
    parent.add(obj); obj.position.set(x,y,z); return obj;
  }
  function buildTruck(scene, paint, metal, lit) {
    const pivot = place(scene,new T.Group()), cab = place(pivot,new T.Group());
    const body = model(), trim = model(), lamps = model(), wheel = model(), helm = model();
    body.box(0x972a22,0,.145,.015,.51,.15,.74,.052);
    body.box(orange,0,.232,.015,.556,.16,.77,.065);
    body.box(orange,0,.325,.241,.558,.221,.383,.088);
    body.box(0xff6130,0,.427,.23,.412,.024,.234,.012);
    body.box(rubber,0,.304,-.167,.382,.075,.32,.035);
    body.box(0x343447,0,.376,-.316,.393,.226,.094,.045,-.12);
    body.box(orange,0,.31,-.36,.528,.185,.079,.036);
    trim.box(steel,0,.155,.413,.586,.075,.092,.035);
    trim.box(chrome,0,.186,.431,.526,.018,.066,.008);
    for (let i=0;i<3;i++) body.box(0x601f24,0,.254+i*.041,.431,.177,.021,.012,.006);
    for (const s of [-1,1]) {
      const x = s*.18;
      trim.cyl(navy,x,.304,.429,.068,.025,.068,PI/2);
      trim.ring(chrome,x,.304,.45,.057,.009);
      lamps.ball(0xffeea1,x,.304,.448,.055,.055,.017,18);
      body.box(orange,s*.234,.321,-.154,.086,.19,.414,.038);
      body.box(white,s*.277,.308,.178,.009,.053,.305,.004,.218);
      body.box(white,s*.277,.341,-.119,.009,.053,.296,.004);
      for(let k=0;k<3;k++) body.box(0x6c2524,s*.279,.265+k*.026,-.152,.01,.012,.119);
      lamps.box(0xff3924,s*.198,.334,-.401,.085,.04,.018,.008);
      trim.box(steel,s*.19,.106,-.395,.06,.09,.165,.015);
      trim.cyl(chrome,s*.211,.157,-.421,.014,.129,.014,PI/2);
    }
    // Conditioner, rubber lip and mounting bolts.
    trim.box(steel,0,.074,-.452,.675,.106,.127,.022);
    trim.box(chrome,0,.048,-.508,.69,.045,.038,.009);
    trim.box(rubber,0,.021,-.504,.68,.022,.04);
    for(let i=-3;i<=3;i++) trim.cyl(navy,.09*i,.128,-.46,.009,.007);
    trim.cyl(rubber,0,.462,.269,.071,.06);
    trim.cyl(gold,0,.497,.269,.064,.02);
    lamps.cyl(0xff9408,0,.535,.269,.061,.065,.051);
    lamps.ball(0xffd747,0,.566,.269,.051,.016,.051);
    trim.cyl(rubber,0,.412,.058,.013,.107,.013,-.55);
    place(cab,new T.Mesh(body.geometry(),paint));
    place(cab,new T.Mesh(trim.geometry(),metal));
    place(cab,new T.Mesh(lamps.geometry(),lit));
    // The lamps are actual light sources. Keep their falloff local to the cab.
    const beacon=place(cab,new T.PointLight(0xff961f,.032,.35),0,.61,.269);
    const flash = place(cab,new T.Mesh(new T.SphereGeometry(.026,10,8),new T.MeshBasicMaterial({color:0xfffee5})));
    helm.ring(rubber,0,0,0,.09,.011,PI/2);
    helm.box(steel,0,0,0,.166,.009,.014); helm.cyl(rubber,0,0,0,.023,.024);
    const steering = place(cab,new T.Mesh(helm.geometry(),paint),0,.46,.027);
    steering.rotation.x = -.64;
    wheel.cyl(rubber,0,0,0,.111,.091,.111,0,0,PI/2);
    wheel.cyl(steel,0,0,0,.074,.096,.074,0,0,PI/2);
    wheel.cyl(chrome,0,0,0,.051,.104,.051,0,0,PI/2);
    for(let i=0;i<16;i++) {
      const a=i*PI/8;
      wheel.box(0x393949,0,.11*Math.cos(a),.11*Math.sin(a),.089,.011,.02,0,a);
    }
    const wheels=[], tyre=wheel.geometry();
    for(const s of [-1,1]) for(const z of [-.23,.25]) wheels.push(place(pivot,new T.Mesh(tyre,paint),s*.258,.115,z));

    const driver = new PN.Seal(), mount = place(cab,new T.Group());
    mount.add(driver.g); driver.freeY = true; driver.shadow.visible = driver.tailG.visible = false;
    const hat = model();
    hat.ball(gold,0,.34,-.035,.62,.393,.599,28);
    hat.ball(0xffc321,0,.338,.077,.679,.06,.714,28);
    hat.ball(0xffce43,0,.42,-.006,.065,.34,.54,18);
    hat.box(white,0,.507,.486,.193,.126,.028,.014,-.36);
    hat.box(blue,-.025,.511,.502,.03,.122,.009,0,-.36);
    hat.box(blue,0,.511,.504,.192,.032,.009,0,-.36);
    const hardHat = place(driver.headP,new T.Mesh(hat.geometry(),paint));
    function dress() {
      const st = PN.Game.state;
      driver.setStage(st.stage); driver.setAppearance(st.appearance);
      driver.grow = PN.Game.seal.grow; driver.applyScale();
      for (const slot of ['head','neck','face','back']) driver.setWear(slot,st.wearing[slot]);
      hardHat.visible = !driver.worn.head;
      driver.gest = null; driver.gestQ = []; driver.setMood('ok');
      const scale = .297/Math.max(1,driver.headP.scale.x*.94);
      mount.scale.setScalar(scale/driver.size);
      mount.position.set(0,.567-driver.headHeight*scale,-.147-.82*scale);
      // Seat the long, normally prone seal upright inside the cab.
      driver.body.scale.z = .42;
      driver.body.position.set(0,.41,.63);
      driver.body.rotation.x = -.63;
      driver.backA.position.set(0,.89,.25);
      driver.backA.rotation.x = -.45;
    }
    let roll = 0;
    function animate(dt,time,distance,turn,opening) {
      roll += distance/.114;
      for (const w of wheels) w.rotation.x = roll;
      cab.rotation.z = turn*.065;
      cab.position.y = Math.sin(roll*2)*Math.min(.008,distance*.16);
      steering.rotation.y = turn*.53;
      beacon.intensity=.022+.019*Math.cos(time*9);
      flash.position.set(.05*Math.sin(time*9),.54,.269+.05*Math.cos(time*9));
      driver.update(dt,time,null);
      driver.headP.rotation.x -= .49-.25*Math.abs(opening);
      driver.headP.rotation.y += turn*.48 + opening*.3;
      for(const f of [driver.flipL,driver.flipR]) {
        const sign = f === driver.flipL ? 1 : -1;
        f.position.set(sign*.47,.40,.72);
        f.scale.set(1,1.68,1.04);
        f.rotation.set(-.08+sign*turn*.16,-sign*.38,sign*.27);
      }
    }
    return {pivot,animate,dress,driver};
  }

  // Each spectator has a solid head, muzzle, markings, clothes and separately
  // posed flippers. Share a few coats and outfits across all four stands.
  function spectator(style, simple=false) {
    const m=model(simple?2:1), fur=[0xabbfd3,0xd7c7ba,0x8897b6,0xeee7dc,0xb6b4bf,0x8ca5bc][style];
    const scarf=[blue,0x07398f,0xd73942,0x136bb5,blue,0x274293][style];
    m.ball(fur,0,.24,0,.26,.32,.238);
    m.ball(0xedeef3,0,.25,.089,.203,.264,.175);
    m.ball(fur,0,.52,.056,.304,.282,.285,16);
    for (const s of [-1,1]) {
      m.ball(ink,.12*s,.581,.304,.04,.048,.026,10);
      m.ball(white,.12*s-.012,.601,.325,.012,.013,.008,8);
      m.ball(0xffefe1,s*.055,.485,.322,.067,.052,.042,9);
      if(!simple) m.ball(0xec9999,s*.18,.494,.28,.04,.019,.018,8);
      for(let k=0;k<(simple?0:4);k++){
        const a = .4+k*.51+style*.19;
        m.ball(0x617087,s*.241,.52+Math.sin(a)*.128,.056+Math.cos(a)*.143,.031,.025,.025,7);
      }
    }
    m.ball(ink,0,.525,.365,.039,.024,.023,9);
    m.ball(0x512535,0,.427,.318,.045,.045,.018,8);
    m.ball(0xff878b,0,.407,.334,.031,.019,.009,8);
    m.ring(scarf,0,.298,.023,.237,.055,PI/2);
    if(!simple) for (let j=-2;j<=2;j++) m.box(white,.247*Math.sin(j*.6),.298,.023+.247*Math.cos(j*.6),.061,.101,.089,0,0,j*.6);
    m.box(scarf,.103,.197,.265,.08,.173,.054,0,0,.2);
    m.box(white,.114,.158,.266,.084,.029,.057,0,0,.2);
    if (style%3===1) {
      m.ball(scarf,0,.737,.016,.273,.17,.261);
      m.ring(white,0,.697,.031,.253,.035,PI/2);
      m.ball(white,.034,.911,.02,.068,.069,.068,8);
    } else if(style===2) {
      m.ring(navy,0,.52,.024,.303,.024);
      for(const s of [-1,1]) m.ball(gold,.3*s,.52,.065,.059,.099,.09,9);
    }
    return m.geometry();
  }
  function props() {
    const chair=model(true), flag=model(true), cone=model(), bench=model(), fin=model(true), flood=model(true);
    chair.box(0x123266,0,.06,0,.72,.18,.66);
    chair.box(0x2454a3,0,.28,-.25,.69,.6,.122,.06,-.14);
    chair.box(0x3162b3,0,.157,.04,.68,.115,.52,.05);
    for(const x of [-.346,.346]) chair.box(0x213e79,x,.243,.016,.048,.18,.391);
    flag.cyl(chrome,0,.35,0,.014,.72);
    flag.ball(gold,0,.72,0,.026,.026,.026,8);
    for (let i=0;i<8;i++) {
      const z=.043*Math.sin(i*.92);
      flag.box(i===2||i===3 ? blue:white,.03+i*.066,.552,z,.072,.32,.042);
      flag.box(blue,.03+i*.066,.552,z,.073,.076,.047);
    }
    fin.ball(0x8c9ab1,0,0,.116,.068,.052,.18,9);
    cone.box(0xa63322,0,.043,0,.556,.084,.556,.04);
    cone.box(orange,0,.087,0,.522,.05,.522,.024);
    for(let i=0;i<5;i++) cone.cyl(i%2 ? white:orange,0,.161+.102*i,0,.222-i*.031,.102,.191-i*.031);
    cone.cyl(0x79251a,0,.623,0,.045,.006);
    for(const s of [-1,1]){
      bench.box(navy,s*.268,.155,0,.084,.3,.39,.023);
      bench.box(steel,s*.268,.028,0,.142,.052,.466,.02);
    }
    for(let i=-1;i<=1;i++){
      bench.box(i ? 0xbd632e:0xe18944,0,.304,.154*i,.816,.094,.139,.022);
      for(const s of [-1,1]) bench.cyl(steel,s*.268,.353,.154*i,.019,.011);
    }
    flood.box(navy,0,0,0,.79,.18,.31,.04);
    for(const x of [-.248,0,.248]) flood.box(0xffdc8a,x,.096,0,.204,.045,.201,.022);
    return {chair:chair.geometry(),flag:flag.geometry(),fin:fin.geometry(),cone:cone.geometry(),bench:bench.geometry(),
      flood:flood.geometry(),fans:Array.from({length:6},(_,i)=>spectator(i)),
      simple:Array.from({length:6},(_,i)=>spectator(i,true))};
  }
  function arena(scene,lay,r,where,assets,paint,lit,glass,seed) {
    const root = place(scene,new T.Group()), w=lay.cols, h=lay.nrows;
    const stands=[], pools=new Map(), temp=new T.Object3D();
    function instance(g,x,y,z,yaw=0,scale=1) {
      if(!pools.has(g)) pools.set(g,[]);
      const list=pools.get(g), item={i:list.length,x,y,z,yaw,scale};
      list.push(item); return item;
    }
    function pose(o,x=o.x,y=o.y,z=o.z,yaw=o.yaw,pitch=0,roll=0) {
      temp.position.set(x,y,z); temp.rotation.set(pitch,yaw,roll,'YXZ'); temp.scale.setScalar(o.scale);
      temp.updateMatrix(); o.batch.setMatrixAt(o.i,temp.matrix);
    }
    const rail=model(), panels=model(), stripes=model();
    rail.box(0x102448,w/2,-.42,h/2,80,.4,80);
    // Segmented dasher boards, brass kick strip, glass and corner posts.
    function section(x,z,yaw,len,post,high) {
      rail.box(white,x,.024,z,len+.012,.41,.134,0,0,yaw);
      const k=high ? .49:.30;
      rail.box(0xffb019,x,.044,z,len+.015,.088,.148,0,0,yaw);
      rail.box(blue,x,.228,z,len+.015,.034,.15,0,0,yaw);
      panels.box(0x9bdfff,x,.23+k/2,z,len,k,.019,0,0,yaw);
      rail.box(chrome,x,.23+k,z,len+.012,.019,.029,0,0,yaw);
      if(post) rail.box(steel,x-Math.cos(yaw)*len/2,.23+k/2,z+Math.sin(yaw)*len/2,.028,k,.049,0,0,yaw);
    }
    const corner=.36;
    for (let j=0;j<4;j++) {
      const yaw=j*PI/2, sn=Math.sin(yaw),cs=Math.cos(yaw),length=j%2?h:w,depth=j%2?w:h;
      const at=(u,v)=>[w/2+u*cs-(depth/2+v)*sn,h/2-u*sn-(depth/2+v)*cs];
      const n=Math.ceil(length-.5), dx=(length-2*corner)/n;
      for(let i=0;i<n;i++) {
        const u=(i-(n-1)/2)*dx;
        section(...at(u,.083),yaw,dx,true,j!==2);
        if((i===0||i===n-1) && j!==2) {
          const [x,z]=at(u,.003);
          stripes.box(blue,x,.157,z,dx*.568,.041,.018,0,0,yaw);
          stripes.box(blue,x-dx*.08*cs,.157,z+dx*.08*sn,.05,.13,.018,0,0,yaw);
        }
      }
      for(let i=0;i<10;i++){
        const a=(i+.5)*PI/20;
        section(...at(length/2-corner+(corner+.083)*Math.sin(a),-corner+(corner+.083)*Math.cos(a)),yaw-a,.071,i===0,j!==2);
      }
      // Short ends have a full supporter section. On wide screens flank the
      // rink too. Keep the nearest spectators below the sight line.
      const extent=(j%2 ? lay.w/lay.t-w : lay.h/lay.t-h)/2;
      const tiers=Math.min(4,Math.max(1,Math.ceil((extent+.09)/.76)));
      for(let row=0;row<tiers;row++){
        const size=.94, y=(j===2 ? -.32: -.13)+row*.18;
        const seats=Math.ceil((length+row*1.62+.65)/.82);
        for(let i=0;i<seats;i++) {
          const u=(i-(seats-1)/2)*.82, v=.68+.81*row+(j===2 ? .26 : 0);
          const [x,z]=at(u,v), id=seed+row*101+j*997+i;
          const facing=j===2?0:yaw;
          const seat=instance(assets.chair,x,y,z,facing,1.1);
          seat.tier=row;
          seat.near=j===2;
          if(hash(id+700)<.1 && row>0) continue;
          const a = facing+(hash(id)*.53-.265)-u*.064;
          const fan=instance(assets.fans[Math.floor(hash(id+66)*6)],x,y+.16,z,a,size);
          const arms=[-1,1].map(()=>instance(assets.fin,x,y,z,a,size));
          const flag=(i+j*2+row*3)%5===1 ? instance(assets.flag,x,y,z,a,1.12):null;
          fan.tier=arms[0].tier=arms[1].tier=row;
          if(flag) flag.tier=row;
          stands.push({fan,arms,flag,phase:TAU*hash(id+8),j});
        }
      }
      {
        const [x,z]=at(length*.5+.226,.226);
        rail.cyl(steel,x,.25,z,.061,.88);
        rail.box(navy,x,.56,z,.566,.115,.16,0,0,yaw-PI/4);
        instance(assets.flood,x,.68,z,yaw-PI/4,.87);
      }
    }
    for(let i=0;i<r.open.length;i++) if(!r.open[i]) {
      const p=where(i);
      instance(hash(i*3)<.50 ? assets.cone:assets.bench,p.x,0,p.z,lay.side ? PI/2:0);
    }
    const surfaces = [rail.geometry(),panels.geometry(),stripes.geometry()];
    place(root,new T.Mesh(surfaces[0],paint));
    place(root,new T.Mesh(surfaces[1],glass));
    place(root,new T.Mesh(surfaces[2],paint));
    for(const [g,list] of pools) {
      const batch=place(root,new T.InstancedMesh(g,g===assets.flood?lit:paint,list.length));
      batch.frustumCulled=false;
      for(const o of list){
        o.batch=batch; pose(o);
        if(o.tier!=null) {
          const shade=1/(1+.54*o.tier);
          batch.setColorAt(o.i,new T.Color(shade,shade,Math.min(1,shade*1.2)));
        }
      }
    }
    let chairAngle;
    function wave(t,win,low,open) {
      if(open!==chairAngle) {
        const seats=pools.get(assets.chair);
        for(const seat of seats) if(seat.near) pose(seat,seat.x,seat.y,seat.z,PI*open);
        seats[0].batch.instanceMatrix.needsUpdate=true;
        chairAngle=open;
      }
      assets.fans.forEach((g,i)=>{
        const list=pools.get(g);
        if(list) list[0].batch.geometry=low?assets.simple[i]:g;
      });
      for (const {fan,arms,phase,j,flag} of stands) {
        const {x,y,z}=fan, yaw=fan.yaw+(j===2?PI*open:0), cs=Math.cos(yaw),sn=Math.sin(yaw);
        const action=win ? 1 : ease((Math.sin(t*1.21+phase)-.54)*3);
        const hop=action*.08*Math.abs(Math.sin(t*7+phase));
        const bob=y+hop+.015*Math.sin(t*2+phase);
        // Spectators on the near side look up, keeping the ice unobstructed.
        const pitch=-.68+open*.48;
        pose(fan,x,bob,z,yaw,pitch,.076*Math.sin(t*2+phase));
        const out=.22*Math.cos(pitch)+.19*Math.sin(pitch);
        for(let k=0;k<2;k++){
          const s=k*2-1;
          const clap=action*(.5+.5*Math.sin(t*16+phase));
          pose(arms[k],x+s*.166*cs+out*sn,bob+.246,z-s*.166*sn+out*cs,
            yaw+s*(.42-clap*1.06),-.28-action*(phase>3 ? .85 : .32),0);
        }
        if(flag) pose(flag,x+.24*cs+.17*sn,bob+.25,z-.24*sn+.17*cs,yaw,-.79,-.22+.26*Math.sin(t*4+phase));
      }
      for(const [g,list] of pools) if(g!==assets.chair && g!==assets.flood && g!==assets.cone && g!==assets.bench)
        list[0].batch.instanceMatrix.needsUpdate=true;
    }
    return {wave,dispose(){
      scene.remove(root); surfaces.forEach(g=>g.dispose());
      root.children.forEach(o=>{ if(o.isInstancedMesh) o.dispose(); });
    }};
  }

  // A procedural tile of fine skate cuts and chips. Generated once, no art files.
  function scratches() {
    const canvas=document.createElement('canvas'); canvas.width=canvas.height=512;
    const c=canvas.getContext('2d');
    c.fillStyle='#777'; c.fillRect(0,0,512,512);
    for(let i=0;i<780;i++){
      const x=hash(i)*512,y=hash(i+5000)*512;
      c.save(); c.translate(x,y); c.rotate(hash(i+5)*TAU);
      c.lineWidth=.4+hash(i+2)*1.2;
      const l=10+100*hash(i+16),b=hash(i+30)*13;
      for(const sign of [-1,1]){
        c.strokeStyle=sign>0?'rgba(255,255,255,.68)':'rgba(0,0,0,.34)';
        c.beginPath(); c.moveTo(-l*.5,sign*.7); c.quadraticCurveTo(0,b,l*.5,sign*.7); c.stroke();
      }
      c.restore();
    }
    for(let i=0;i<6400;i++){
      c.fillStyle=i%3?'#fff':'#444';
      c.fillRect(hash(i+85)*512,hash(i+8700)*512,1+hash(i+66),1+hash(i+55));
    }
    const tex=new T.CanvasTexture(canvas);
    tex.wrapS=tex.wrapT=T.RepeatWrapping;
    return tex;
  }
  const iceShader = `
    uniform sampler2D marks, tiles;
    uniform vec2 size, truck;
    uniform float time, replay, quality;
    varying vec2 v;
    float band(float d, float r) {
      float aa=max(.002,fwidth(d)*.63);
      return 1.-smoothstep(r-aa,r+aa,abs(d));
    }
    float has(float bits, float n) { return mod(floor(bits/n),2.); }
    float roundedBox(vec2 p,vec2 b,float r){
      vec2 q=abs(p)-b+r;
      return min(max(q.x,q.y),0.)+length(max(q,0.))-r;
    }
    void main(){
      vec2 p=v*size, q=fract(p)-.5, a=abs(q), mid=p-size*.5;
      vec4 m=texture2D(tiles,(floor(p)+.5)/9.);
      float blocked=1.-step(.25,abs(m.r-.5));
      float edge=roundedBox(mid,size*.5,.36);
      if(edge>.0) discard;
      float grain=texture2D(marks,p*.28).r-.47;
      float fleck=texture2D(marks,p*.87).r-.47;
      float noise=fract(sin(dot(floor(p*137.),vec2(45.13,13.85)))*4231.);
      float detail=grain*.24+fleck*.14+(noise-.5)*.039;
      float snow=1.-smoothstep(.01,.19,-edge);
      vec3 frost=mix(vec3(.703,.765,.869),vec3(.936,.949,1.),.53+.19*cos(p.x*3.+p.y)*sin(p.y*2.));
      frost+=detail+snow*.1;
      // Top four bits record which edge the blade entered through.
      float direction=floor((m.g*255.+.5)/16.);
      float along=direction<1.5?q.x:direction<2.5?-q.x:direction<3.5?q.y:-q.y;
      float wet=step(.8,m.r)*smoothstep(.0,.09,m.a*1.1-(.50+along));
      // Blocked cells use blue for four edge flags instead of a move hint.
      // Each side owns the wedge from its edge to the centre.
      if(blocked>.5){
        float sides=floor(m.b*255.+.5);
        float across=has(sides,q.x<0.?1.:2.);
        float down=has(sides,q.y<0.?4.:8.);
        wet=mix(down,across,smoothstep(-.014,.014,a.x-a.y));
        m.b=0.;
        m.a=1.;
      }
      vec3 clearIce=mix(vec3(.09,.606,.744),vec3(.354,.869,.895),
        .45+.3*sin(.95*p.y+p.x*.71)+.19*cos(p.x*2.1-p.y));
      clearIce+=detail*.62;
      vec3 c=mix(frost,clearIce,wet);
      // Markings under the surface show more strongly through fresh ice.
      vec2 f=size.x>size.y?mid.yx:mid, extent=size.x>size.y?size.yx:size;
      float r=min(.71,extent.x*.175);
      float circle=length(abs(f)-extent*vec2(.275,.31));
      float red=max(band(f.y,.023),max(band(circle,.062),band(length(f),.1)));
      float line=max(band(circle-r*.81,.024),band(length(f)-r,.031));
      c=mix(c,vec3(.215,.375,.746),line*(.24+.08*wet));
      c=mix(c,vec3(.916,.197,.236),red*.34);
      float glint=0.;
      if(quality>.5){
        vec2 u=p+vec2(p.y*.071+grain*.053,p.x*.019+fleck*.12);
        vec2 g=abs(fract((u+.24+vec2(.03*sin(time*.7),.0))/vec2(1.98,2.22))-.5)*vec2(1.98,2.22);
        glint=exp(-dot(g,g)*8.)*.29+band(g.x-.068,.03)*band(g.y,.203)*.54;
      } else glint=.13*max(0.,cos(p.x*3.+p.y));
      c+=vec3(1.,.95,.79)*glint*wet;
      c+=vec3(.07,.12,.12)*wet*(1.-m.a);
      float seam=.5-max(a.x,a.y);
      c-=vec3(.2,.16,.12)*band(seam,.009);
      c+=vec3(.133)*band(seam-.022,.009);
      c*=1.-.16*exp(edge*16.);
      c+=.15*step(.78,noise)*snow;
      // Contact shading and a faint displaced shadow, anchored to the models.
      vec2 delta=p-truck;
      c*=1.-.44*exp(-dot(delta,delta)*7.)-.24*exp(-dot(delta-.085,delta-.085)*6.);
      c*=1.-blocked*(.062+.47*exp(-dot(q-.043,q-.043)*8.));
      float bits=floor(m.g*255.+.5);
      float path=min(length(vec2(q.x-clamp(q.x,-.5*has(bits,1.),.5*has(bits,2.)),q.y)),
                     length(vec2(q.x,q.y-clamp(q.y,-.5*has(bits,4.),.5*has(bits,8.)))));
      float width=mix(.020,.092,replay);
      float route=step(.5,bits)*wet;
      c=mix(c,vec3(.02,.28,.36),route*band(path,width+.014)*(.23+.46*replay));
      c=mix(c,mix(vec3(.88,1.,1.),vec3(.20,1.,.39),replay),route*band(path,width)*(.59+.41*replay));
      float outline=roundedBox(q,vec2(.44),.10);
      c=mix(c,vec3(1.,.985,.78),m.b*band(outline,.027)*.79);
      c=mix(c,vec3(1.,.394,.127),m.b*band(outline,.012)*(.80+.12*sin(time*4.)));
      gl_FragColor=vec4(c,1.);
    }`;
  function surface(scene) {
    const data=new Uint8Array(9*9*4), tiles=new T.DataTexture(data,9,9);
    const uniforms={
      tiles:{value:tiles},marks:{value:scratches()},time:{value:0},replay:{value:0},
      size:{value:new T.Vector2()},truck:{value:new T.Vector2()},quality:{value:1}
    };
    const plane=place(scene,new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
      uniforms,fragmentShader:iceShader,
      vertexShader:`varying vec2 v; void main(){v=vec2(uv.x,1.-uv.y);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
    })));
    plane.rotation.x=-PI/2;
    const obstacles=[];
    let last=null, length=0, status='', firstVisit=[], indices=[], active=false;
    function reset(lay,r,where) {
      plane.scale.set(lay.cols,lay.nrows,1); plane.position.set(lay.cols/2,0,lay.nrows/2);
      uniforms.size.value.set(lay.cols,lay.nrows);
      indices=r.open.map((_,i)=>{ const p=where(i); return Math.floor(p.z)*9+Math.floor(p.x); });
      // Resolve directions in display space, including the transposed rink.
      obstacles.length=0;
      for(let i=0;i<indices.length;i++) if(!r.open[i]){
        const edges=PN.Zamboni.next(r,i).map(j=>{
          const d=indices[j]-indices[i];
          return {cell:j,bit:d===-1?1:d===1?2:d===-9?4:8};
        });
        obstacles.push({offset:indices[i]*4+2,edges});
      }
      last=null;
    }
    function update(st,mode,x,z,time,low,progress) {
      uniforms.truck.value.set(x,z); uniforms.time.value=time;
      uniforms.quality.value=low?0:1; uniforms.replay.value=mode==='replay'?1:0;
      if(st!==last || st.route.length!==length || mode!==status) {
        if(st!==last){ firstVisit=[]; length=0; }
        data.fill(0);
        for(let i=0;i<indices.length;i++) {
          const j=indices[i]*4;
          data[j]=!st.r.open[i]?128:st.clean[i]?255:0;
        }
        if(mode==='drive') for(const i of PN.Zamboni.next(st.r,st.at)) data[indices[i]*4+2]=255;
        for(let k=0;k<st.route.length;k++){
          const n=indices[st.route[k]];
          if(firstVisit[n]==null) firstVisit[n]=k;
          if(!k) continue;
          const prev=indices[st.route[k-1]], d=n-prev;
          if(!(data[n*4+1]&240)) data[n*4+1]|=d===1?16:d===-1?32:d===9?48:64;
          data[prev*4+1]|=d===1?2:d===-1?1:d===9?8:4;
          data[n*4+1]|=d===1?1:d===-1?2:d===9?4:8;
        }
        length=st.route.length; last=st; status=mode; active=true;
      }
      if(active) {
        active=false;
        // A swipe can queue several squares in one frame. Only the square
        // currently being traversed can be partly swept. Revisits stay clean.
        for(const n of indices) if(firstVisit[n]!=null) {
          const k=clamp(1+progress-firstVisit[n]);
          data[n*4+3]=Math.round(255*k); if(k<1) active=true;
        }
        for(const {offset,edges} of obstacles){
          let sides=0, remaining=0;
          for(const {cell,bit} of edges){
            if(data[indices[cell]*4+3]===255) sides|=bit;
            else remaining++;
          }
          // Walls and neighbouring obstacles never require a pass. A fully
          // enclosed square has no accessible edge, so finish it with the rink.
          data[offset]=!remaining && (edges.length || !st.rough) ? 15 : sides;
        }
        tiles.needsUpdate=true;
      }
    }
    return {reset,update};
  }

  function spray(scene,lit) {
    const g=new T.IcosahedronGeometry(.014,0);
    g.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count*3).fill(1),3));
    const mesh=place(scene,new T.InstancedMesh(g,lit,54)), tmp=new T.Object3D();
    mesh.frustumCulled=false;
    const chips=Array.from({length:54},()=>({life:0}));
    let cursor=0;
    return (x,z,yaw,dt,speed,low)=>{
      const s=Math.sin(yaw), c=Math.cos(yaw);
      for(let i=0;i<Math.ceil(Math.min(speed,12)*(low ? .22 : .64));i++) {
        const index=cursor++%54, a=(hash(cursor)-.5)*.66;
        Object.assign(chips[index],{x:x-.47*s+a*c,z:z-.47*c-a*s,
          dx:2*a*c-s*.68,dz:-2*a*s-c*.68,life:1,v:.08+.14*hash(cursor+6)});
      }
      mesh.count=0;
      for(const p of chips) if(p.life>0){
        p.life=clamp(p.life-4*dt); p.x+=p.dx*dt; p.z+=p.dz*dt;
        tmp.position.set(p.x,.026+4*p.v*p.life*(1-p.life),p.z);
        tmp.scale.setScalar(p.life*1.27); tmp.updateMatrix(); mesh.setMatrixAt(mesh.count++,tmp.matrix);
      }
      mesh.instanceMatrix.needsUpdate=true;
    };
  }
  PN.makeZamboniView = function () {
    const scene=new T.Scene(), camera=new T.OrthographicCamera(-1,1,1,-1,.05,90);
    scene.background=new T.Color(0x14294d);
    scene.add(new T.HemisphereLight(0xfffbf6,0x9fb9ea,1.84));
    place(scene,new T.DirectionalLight(0xfff0d6,2.05),-4,8,4);
    place(scene,new T.DirectionalLight(0xb9dcff,1.86),4,4,-6);
    const paint=new T.MeshPhongMaterial({vertexColors:true,shininess:32,specular:0x25293c});
    const metal=new T.MeshPhongMaterial({vertexColors:true,shininess:58,specular:0x9aa9ba});
    const lit=new T.MeshBasicMaterial({vertexColors:true});
    const glass=new T.MeshPhongMaterial({vertexColors:true,transparent:true,opacity:.28,depthWrite:false,shininess:65});
    const truck=buildTruck(scene,paint,metal,lit), ice=surface(scene), assets=props(), chips=spray(scene,lit);
    let rink, layout, current, modeBefore, progress, yaw, seed=0, reduced=false, time=0;
    let low=false, sample=0, frames=0, lastWave=-1, introAt=null;
    function introSide(l,p) {
      return (l.side ? p.z>l.nrows/2 : p.x<l.cols/2) ? -1 : 1;
    }
    function fit(l,p,yaw,open) {
      // Foreshortening is cancelled by the frustum so a square projects to
      // exactly lay.t CSS pixels on both axes, including after rotation.
      const tilt=.397+open*.78, dist=29;
      // Stand on the ice side of a corner start. Orbit by the shorter arc,
      // so neither the glass nor a front-row fan cuts across the cab.
      const angle=yaw+.73*introSide(l,p), a=Math.atan2(Math.sin(angle),Math.cos(angle))*open;
      const cx=(l.w/2-l.ox)/l.t, cz=(l.h/2-l.oy)/l.t;
      const x=cx+(p.x-cx)*open, z=cz+(p.z-cz)*open, y=.432*open;
      const half=l.h/(2*l.t), zoom=Math.min(l.w,l.h)/1.32;
      const span=half+(l.h/(2*zoom)-half)*open;
      camera.right=span*l.w/l.h; camera.left=-camera.right;
      camera.top=span*(1-(1-Math.cos(.397))*(1-open)); camera.bottom=-camera.top;
      camera.position.set(x+dist*Math.sin(a)*Math.sin(tilt),y+dist*Math.cos(tilt),z+dist*Math.cos(a)*Math.sin(tilt));
      camera.lookAt(x,y,z); camera.updateProjectionMatrix();
    }
    function start() {
      truck.dress(); seed=Math.floor(Math.random()*999);
      reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
      introAt=null; current=null; sample=frames=0;
      return !reduced;
    }
    function draw(dt,st,mode,l,opening) {
      time+=dt;
      const where=i=>{ const x=i%st.r.w, z=Math.floor(i/st.r.w);
        return l.side?{x:z+.5,z:x+.5}:{x:x+.5,z:z+.5}; };
      if(layout!==l || current!==st) {
        if(rink) rink.dispose();
        rink=arena(scene,l,st.r,where,assets,paint,lit,glass,seed);
        ice.reset(l,st.r,where); layout=l; current=st;
        lastWave=-1; progress=st.route.length-1; yaw=l.side?-PI/2:PI;
        if (st.route.length>1) {
          const b=where(st.at), a=where(st.route[st.route.length-2]);
          yaw=Math.atan2(b.x-a.x,b.z-a.z);
        }
        truck.driver.setMood('ok'); truck.driver.gest=null;
      }
      if(!opening && dt>.002) {
        // The host also adapts pixel density. Use sustained frame time with
        // hysteresis to trim reflections, spray and crowd updates independently.
        sample+=dt; frames++;
        if(sample>1.8) {
          const fps=frames/sample;
          if(fps<36) low=true; else if(fps>52) low=false;
          frames=sample=0;
        }
      }
      const last=st.route.length-1, delta=Math.min(last-progress,dt*Math.max(9,(last-progress)*14));
      progress+=delta;
      const k=Math.max(0,Math.ceil(progress)-1), p=where(st.route[k]), b=where(st.route[Math.min(last,k+1)]);
      const dx=b.x-p.x,dz=b.z-p.z;
      p.x+=dx*(progress-k); p.z+=dz*(progress-k);
      const angle=dx||dz?Math.atan2(dx,dz):yaw;
      const diff=Math.atan2(Math.sin(angle-yaw),Math.cos(angle-yaw));
      yaw+=diff*(1-Math.exp(-dt*30));
      truck.pivot.position.set(p.x,0,p.z); truck.pivot.rotation.y=yaw;
      if(modeBefore!==mode && (mode==='won'||mode==='lost')){
        truck.driver.gesture(mode==='won'?'happy':'sad',true);
        if(mode==='lost') truck.driver.setMood('sad');
      }
      let open=0;
      if(opening) {
        if(introAt===null) introAt=performance.now();
        open=1-ease(((performance.now()-introAt)/1200-.18)/.82);
      }
      if(opening || time-lastWave>(reduced?1:low ? .105 : .032) || modeBefore!==mode) {
        rink.wave(reduced?0:time,mode==='won'&&!reduced,low && !opening,open); lastWave=time;
      }
      modeBefore=mode;
      truck.animate(dt,time,delta,Math.sin(diff),open*introSide(l,p));
      fit(l,p,yaw,open);
      ice.update(st,mode,p.x,p.z,time,low,progress);
      chips(p.x,p.z,yaw,dt,reduced?0:delta/Math.max(.001,dt),low);
      return open>0;
    }
    function stop() {
      if(rink) rink.dispose();
      rink=null; current=null; layout=null;
    }
    return {scene,camera,draw,start,stop};
  };
})(window.PN);
