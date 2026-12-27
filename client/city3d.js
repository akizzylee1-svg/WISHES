// Vault City 3D — Three.js scene: buildings, road, walking Sims.
// window.initCity3D(container, me, players, onBuilding, onPerson)
window.initCity3D = function(container, me, players, onBuilding, onPerson){
  if(!window.THREE || !container) return false;
  if(container._city3d) { container._city3d.dispose(); }
  const W = container.clientWidth || 360, H = 340;
  const renderer = new THREE.WebGLRenderer({antialias:true});
  renderer.setSize(W,H); renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  renderer.shadowMap.enabled = true;
  container.innerHTML=''; container.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1e1b4b);
  scene.fog = new THREE.Fog(0x1e1b4b, 30, 70);
  const camera = new THREE.PerspectiveCamera(50, W/H, .1, 100);
  let camAngle = 0, camDist = 26;
  const camPos = ()=>{ camera.position.set(Math.sin(camAngle)*camDist, 13, Math.cos(camAngle)*camDist); camera.lookAt(0,2,0); };
  camPos();
  scene.add(new THREE.AmbientLight(0xffffff,.65));
  const sun = new THREE.DirectionalLight(0xfde68a,1.1);
  sun.position.set(12,20,8); sun.castShadow=true; scene.add(sun);
  const glow = new THREE.PointLight(0xf59e0b,.8,40); glow.position.set(0,8,6); scene.add(glow);

  // Ground + road
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(70,44),
    new THREE.MeshStandardMaterial({color:0x14532d}));
  ground.rotation.x=-Math.PI/2; ground.receiveShadow=true; scene.add(ground);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(70,7),
    new THREE.MeshStandardMaterial({color:0x1f2937}));
  road.rotation.x=-Math.PI/2; road.position.set(0,.02,4); road.receiveShadow=true; scene.add(road);
  for(let x=-32;x<=32;x+=4){
    const dash=new THREE.Mesh(new THREE.PlaneGeometry(2,.35),
      new THREE.MeshBasicMaterial({color:0xfcd34d}));
    dash.rotation.x=-Math.PI/2; dash.position.set(x,.04,4); scene.add(dash);
  }
  // Stars
  const starGeo=new THREE.BufferGeometry(), pts=[];
  for(let i=0;i<300;i++) pts.push((Math.random()-.5)*90, 12+Math.random()*22, -20-Math.random()*25);
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts,3));
  scene.add(new THREE.Points(starGeo,new THREE.PointsMaterial({color:0xffffff,size:.14})));
  // Moon
  const moon=new THREE.Mesh(new THREE.SphereGeometry(2.2,24,24),
    new THREE.MeshBasicMaterial({color:0xfde68a}));
  moon.position.set(-20,17,-26); scene.add(moon);

  function sign(text,color){
    const c=document.createElement('canvas'); c.width=512; c.height=128;
    const g=c.getContext('2d');
    g.fillStyle='#111827'; g.fillRect(0,0,512,128);
    g.strokeStyle=color; g.lineWidth=10; g.strokeRect(6,6,500,116);
    g.fillStyle=color; g.font='bold 52px sans-serif';
    g.textAlign='center'; g.textBaseline='middle'; g.fillText(text,256,68);
    const tex=new THREE.CanvasTexture(c);
    return new THREE.Mesh(new THREE.PlaneGeometry(6.4,1.6),
      new THREE.MeshBasicMaterial({map:tex}));
  }
  const clickables=[];
  function building(x,z,w,h,d,color,label,action){
    const grp=new THREE.Group();
    const body=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),
      new THREE.MeshStandardMaterial({color,roughness:.7}));
    body.position.y=h/2; body.castShadow=true; body.receiveShadow=true;
    body.userData.action=action; grp.add(body); clickables.push(body);
    // windows
    const winMat=new THREE.MeshBasicMaterial({color:0xfde68a});
    for(let fy=1.4;fy<h-.8;fy+=1.7) for(let fx=-w/2+1;fx<w/2;fx+=1.6){
      if(Math.random()<.35) continue;
      const win=new THREE.Mesh(new THREE.PlaneGeometry(.8,1),winMat);
      win.position.set(fx,fy,d/2+.03); grp.add(win);
    }
    const roof=new THREE.Mesh(new THREE.BoxGeometry(w+.6,.5,d+.6),
      new THREE.MeshStandardMaterial({color:0x111827}));
    roof.position.y=h+.25; grp.add(roof);
    const s=sign(label,'#fcd34d'); s.position.set(0,h+1.5,d/2); grp.add(s);
    grp.position.set(x,0,z); scene.add(grp);
    return grp;
  }
  building(-16,-6,7,10,6,0x7c3aed,'GIFT SHOP','shop');
  building(-8,-7,6,7,6,0xdb2777,'PARTY','party');
  building(0,-8,9,6,7,0x16a34a,'STADIUM','games');
  building(9,-7,6,13,6,0x2563eb,'WORK','work');
  building(17,-6,7,8,6,0xb45309,'CROSSOVER','crossover');
  // background towers
  for(let i=0;i<14;i++){
    const h=6+Math.random()*14;
    const t=new THREE.Mesh(new THREE.BoxGeometry(3.4,h,3.4),
      new THREE.MeshStandardMaterial({color:[0x312e81,0x1f2937,0x4a044e][i%3]}));
    t.position.set(-30+i*4.6+Math.random()*2,h/2,-17-Math.random()*6);
    scene.add(t);
  }
  // trees + lamps
  for(let x=-22;x<=22;x+=5.5){
    const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.18,.24,1.4),
      new THREE.MeshStandardMaterial({color:0x78350f}));
    trunk.position.set(x,.7,8.6); scene.add(trunk);
    const top=new THREE.Mesh(new THREE.SphereGeometry(1.15,14,14),
      new THREE.MeshStandardMaterial({color:0x15803d}));
    top.position.set(x,2.2,8.6); top.castShadow=true; scene.add(top);
    const lamp=new THREE.Mesh(new THREE.SphereGeometry(.32,12,12),
      new THREE.MeshBasicMaterial({color:0xfde68a}));
    lamp.position.set(x+2.7,3.4,0.4); scene.add(lamp);
    const pole=new THREE.Mesh(new THREE.CylinderGeometry(.07,.07,3.4),
      new THREE.MeshStandardMaterial({color:0x374151}));
    pole.position.set(x+2.7,1.7,0.4); scene.add(pole);
  }
  // fireworks
  const bursts=[];
  function firework(){
    const geo=new THREE.BufferGeometry(), p=[], col=new THREE.Color().setHSL(Math.random(),1,.65);
    const cx=(Math.random()-.5)*36, cy=14+Math.random()*6, cz=-14;
    for(let i=0;i<70;i++){
      const a=Math.random()*Math.PI*2, r=Math.random()*3.4;
      p.push(cx+Math.cos(a)*r, cy+Math.sin(a)*r, cz+(Math.random()-.5)*2);
    }
    geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    const m=new THREE.PointsMaterial({color:col,size:.3,transparent:true});
    const points=new THREE.Points(geo,m); scene.add(points);
    bursts.push({points,m,life:0});
  }
  setInterval(()=>{ if(!document.hidden) firework(); },1600); firework();

  function person(design, username, isMe, id){
    const d = window.avbParse ? window.avbParse(design) : [1,0,0,1,1,0];
    const skin = new THREE.Color(window.AVB ? window.AVB.skins[d[0]%6] : '#c68642');
    const outfit = new THREE.Color(window.AVB ? window.AVB.outfits[d[3]%8] : '#f59e0b');
    const hairC = new THREE.Color(window.AVB ? window.AVB.hairColors[d[2]%8] : '#111111');
    const grp=new THREE.Group();
    const legs=new THREE.Group();
    [-0.22,0.22].forEach(x=>{
      const leg=new THREE.Mesh(new THREE.CylinderGeometry(.17,.2,1.1),
        new THREE.MeshStandardMaterial({color:0x1f2937}));
      leg.position.set(x,.55,0); leg.castShadow=true; legs.add(leg);
    }); grp.add(legs);
    const torso=new THREE.Mesh(new THREE.CylinderGeometry(.52,.62,1.25,16),
      new THREE.MeshStandardMaterial({color:outfit}));
    torso.position.y=1.72; torso.castShadow=true; grp.add(torso);
    const arms=[];
    [-0.72,0.72].forEach(x=>{
      const arm=new THREE.Mesh(new THREE.CylinderGeometry(.15,.17,1.1),
        new THREE.MeshStandardMaterial({color:skin}));
      arm.position.set(x,1.85,0); arm.castShadow=true; grp.add(arm); arms.push(arm);
    });
    const head=new THREE.Mesh(new THREE.SphereGeometry(.55,20,20),
      new THREE.MeshStandardMaterial({color:skin}));
    head.position.y=2.85; head.castShadow=true; grp.add(head);
    if(d[1]!==5){
      const hair=new THREE.Mesh(new THREE.SphereGeometry(.58,20,14,0,Math.PI*2,0,Math.PI/2.1),
        new THREE.MeshStandardMaterial({color:hairC}));
      hair.position.y=2.92; grp.add(hair);
    }
    if(isMe){
      const ring=new THREE.Mesh(new THREE.TorusGeometry(.95,.09,10,32),
        new THREE.MeshBasicMaterial({color:0xfcd34d}));
      ring.rotation.x=Math.PI/2; ring.position.y=.08; grp.add(ring);
    }
    const label=sign('@'+username, isMe?'#fcd34d':'#ffffff');
    label.scale.set(.55,.55,.55); label.position.y=4.1; grp.add(label);
    grp.traverse(o=>{ o.userData.personId=id; if(o.isMesh) clickables.push(o); });
    scene.add(grp);
    return {grp,arms,legs:legs.children,speed:.9+Math.random()*.9,
      x:(Math.random()-.5)*30, z:2.2+Math.random()*4.5,
      dir:Math.random()<.5?-1:1, phase:Math.random()*10};
  }
  const walkers=[person(me.avatar, me.username, true, null)];
  (players||[]).filter(p=>p.id!==me.id).slice(0,6)
    .forEach(p=>walkers.push(person(p.avatar,p.username,false,p.id)));

  // drag to rotate, tap to interact
  let dragging=false,lastX=0,moved=0;
  const el=renderer.domElement;
  el.style.touchAction='pan-y';
  el.addEventListener('pointerdown',e=>{dragging=true;lastX=e.clientX;moved=0});
  el.addEventListener('pointermove',e=>{
    if(!dragging) return;
    const dx=e.clientX-lastX; lastX=e.clientX; moved+=Math.abs(dx);
    camAngle=Math.max(-.9,Math.min(.9,camAngle-dx*.005)); camPos();
  });
  el.addEventListener('pointerup',e=>{
    dragging=false;
    if(moved>8) return;
    const r=el.getBoundingClientRect();
    const mouse=new THREE.Vector2(((e.clientX-r.left)/r.width)*2-1,
      -((e.clientY-r.top)/r.height)*2+1);
    const ray=new THREE.Raycaster(); ray.setFromCamera(mouse,camera);
    const hit=ray.intersectObjects(clickables,false)[0];
    if(!hit) return;
    if(hit.object.userData.action) onBuilding(hit.object.userData.action);
    else if(hit.object.userData.personId) onPerson(hit.object.userData.personId);
  });

  let raf, t0=performance.now();
  function animate(now){
    raf=requestAnimationFrame(animate);
    const t=(now-t0)/1000;
    walkers.forEach(w=>{
      w.x+=w.dir*w.speed*.016;
      if(w.x>19){w.x=19;w.dir=-1} if(w.x<-19){w.x=-19;w.dir=1}
      w.grp.position.set(w.x,Math.abs(Math.sin(t*6+w.phase))*.14,w.z);
      w.grp.rotation.y=w.dir>0?Math.PI/2:-Math.PI/2;
      w.arms[0].rotation.x=Math.sin(t*6+w.phase)*.8;
      w.arms[1].rotation.x=-Math.sin(t*6+w.phase)*.8;
      w.legs[0].rotation.x=-Math.sin(t*6+w.phase)*.7;
      w.legs[1].rotation.x=Math.sin(t*6+w.phase)*.7;
    });
    for(let i=bursts.length-1;i>=0;i--){
      const b=bursts[i]; b.life+=.016; b.m.opacity=1-b.life/1.4;
      b.points.position.y-=b.life*.012;
      if(b.life>1.4){scene.remove(b.points);bursts.splice(i,1)}
    }
    renderer.render(scene,camera);
  }
  raf=requestAnimationFrame(animate);
  container._city3d={dispose(){cancelAnimationFrame(raf);renderer.dispose();}};
  return true;
};
