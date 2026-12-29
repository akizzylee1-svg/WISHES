// New Year Vault 3D hero scene: gift box, Golden New Year tree, falling gold coins, snow.
// Pure decoration; fails silently if WebGL/Three.js is unavailable.
(function () {
  function init() {
    var host = document.getElementById('scene3d');
    if (!host || !window.THREE) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch (e) { return; }
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 3));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.appendChild(renderer.domElement);

    var scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x062b22, 9, 18);
    var camera = new THREE.PerspectiveCamera(42, 2, 0.1, 100);
    camera.position.set(0, 2.4, 8.2);
    camera.lookAt(0, 0.9, 0);

    scene.add(new THREE.AmbientLight(0xfff2cc, 0.55));
    var key = new THREE.DirectionalLight(0xffe9a8, 1.5);
    key.position.set(4, 7, 5);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    scene.add(key);
    var rim = new THREE.PointLight(0x34d399, 1.1, 14);
    rim.position.set(-5, 3, -2);
    scene.add(rim);
    var warm = new THREE.PointLight(0xf59e0b, 0.9, 12);
    warm.position.set(3.5, 1.6, 3);
    scene.add(warm);

    function mat(color, rough, metal) {
      return new THREE.MeshStandardMaterial({ color: color, roughness: rough, metalness: metal });
    }

    // Ground disc with soft shadow
    var ground = new THREE.Mesh(
      new THREE.CircleGeometry(5.4, 48),
      new THREE.ShadowMaterial({ opacity: 0.35 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -1.25;
    ground.receiveShadow = true;
    scene.add(ground);
    var floor = new THREE.Mesh(
      new THREE.CircleGeometry(5.4, 48),
      mat(0x0a3d2e, 0.35, 0.25)
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.27;
    scene.add(floor);

    // ---- Gift box (centre) ----
    var gift = new THREE.Group();
    var boxMat = mat(0xb91c1c, 0.32, 0.15);
    var goldMat = mat(0xf5c542, 0.22, 0.9);
    var body = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.35, 1.7), boxMat);
    body.castShadow = true;
    gift.add(body);
    var lid = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.34, 1.86), mat(0x991b1b, 0.28, 0.15));
    lid.position.y = 0.84;
    lid.castShadow = true;
    gift.add(lid);
    [[0, 0, 0], [0, 0, Math.PI / 2]].forEach(function (r) {
      var ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.78, 1.9), goldMat);
      ribbon.position.y = 0.12;
      ribbon.rotation.y = r[2];
      ribbon.castShadow = true;
      gift.add(ribbon);
    });
    [-0.34, 0.34].forEach(function (x) {
      var bow = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.11, 12, 24), goldMat);
      bow.position.set(x, 1.18, 0);
      bow.rotation.set(0.5, x > 0 ? 0.7 : -0.7, x > 0 ? -0.5 : 0.5);
      bow.castShadow = true;
      gift.add(bow);
    });
    gift.position.set(-0.4, -0.35, 0);
    scene.add(gift);

    // ---- Golden New Year tree (right) ----
    var tree = new THREE.Group();
    var trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.6, 10), mat(0x5b3412, 0.8, 0));
    trunk.position.y = -0.95;
    trunk.castShadow = true;
    tree.add(trunk);
    [[1.15, 1.5, -0.25], [0.9, 1.3, 0.55], [0.62, 1.1, 1.25]].forEach(function (t) {
      var cone = new THREE.Mesh(new THREE.ConeGeometry(t[0], t[1], 24), mat(0xb8860b, 0.35, 0.75));
      cone.position.y = t[2];
      cone.castShadow = true;
      tree.add(cone);
    });
    var star = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24),
      new THREE.MeshStandardMaterial({ color: 0xffd95e, emissive: 0xf59e0b, emissiveIntensity: 0.9, roughness: 0.2, metalness: 0.6 })
    );
    star.position.y = 2.05;
    tree.add(star);
    var bulbColors = [0xef4444, 0xfcd34d, 0x38bdf8, 0xf472b6, 0xa7f3d0];
    for (var i = 0; i < 26; i++) {
      var a = Math.random() * Math.PI * 2;
      var h = -0.7 + Math.random() * 2.3;
      var rad = 1.15 * (1 - (h + 0.7) / 3.2) + 0.05;
      var bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 10, 10),
        new THREE.MeshStandardMaterial({ color: bulbColors[i % 5], emissive: bulbColors[i % 5], emissiveIntensity: 0.85, roughness: 0.3 })
      );
      bulb.position.set(Math.cos(a) * rad, h, Math.sin(a) * rad);
      tree.add(bulb);
    }
    tree.position.set(2.35, -0.1, -0.7);
    tree.scale.setScalar(0.92);
    scene.add(tree);

    // Small gift (left)
    var small = gift.clone();
    small.scale.setScalar(0.45);
    small.position.set(-2.5, -0.85, 0.6);
    small.rotation.y = 0.6;
    scene.add(small);

    // ---- Gold coins ----
    var coins = [];
    var coinGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.045, 24);
    for (var c = 0; c < 34; c++) {
      var coin = new THREE.Mesh(coinGeo, goldMat);
      coin.position.set((Math.random() - 0.5) * 8, Math.random() * 5 - 1, (Math.random() - 0.5) * 3.5);
      coin.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      coin.castShadow = true;
      coin.userData = { speed: 0.25 + Math.random() * 0.55, spin: 1 + Math.random() * 2.4 };
      scene.add(coin);
      coins.push(coin);
    }

    // ---- Snow points ----
    var snowCount = 420;
    var pos = new Float32Array(snowCount * 3);
    for (var sIdx = 0; sIdx < snowCount; sIdx++) {
      pos[sIdx * 3] = (Math.random() - 0.5) * 13;
      pos[sIdx * 3 + 1] = Math.random() * 6 - 1.4;
      pos[sIdx * 3 + 2] = (Math.random() - 0.5) * 6;
    }
    var snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    var snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.045, transparent: true, opacity: 0.85 }));
    scene.add(snow);


    // ---- Gold name plate (canvas texture, layered for depth) ----
    var nameCanvas = document.createElement('canvas');
    nameCanvas.width = 1024; nameCanvas.height = 220;
    var nameTex = new THREE.CanvasTexture(nameCanvas);
    function drawName(text) {
      var ctx = nameCanvas.getContext('2d');
      ctx.clearRect(0, 0, 1024, 220);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '900 118px Georgia, serif';
      var grad = ctx.createLinearGradient(0, 30, 0, 190);
      grad.addColorStop(0, '#fff7cc'); grad.addColorStop(0.45, '#fcd34d');
      grad.addColorStop(0.75, '#d97706'); grad.addColorStop(1, '#92400e');
      ctx.shadowColor = 'rgba(0,0,0,.65)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 8;
      ctx.fillStyle = '#7c4a03';
      for (var d = 7; d > 0; d--) ctx.fillText(text, 512, 110 + d);
      ctx.shadowOffsetY = 0;
      ctx.fillStyle = grad;
      ctx.fillText(text, 512, 110);
      ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,240,180,.85)';
      ctx.strokeText(text, 512, 110);
      nameTex.needsUpdate = true;
    }
    drawName("NEW YEAR VAULT");
    var namePlate = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 1.2),
      new THREE.MeshBasicMaterial({ map: nameTex, transparent: true })
    );
    namePlate.position.set(0, 2.85, -1.6);
    scene.add(namePlate);
    var shownName = '';
    setInterval(function () {
      var n = (window.__vaultName || '').toUpperCase();
      if (n && n !== shownName) { shownName = n; drawName(n); }
    }, 800);

    // ---- Fireworks ----
    var bursts = [];
    var fwColors = [0xfcd34d, 0xef4444, 0x38bdf8, 0xf472b6, 0xa7f3d0, 0xc084fc];
    function launchFirework() {
      var count = 90;
      var pos = new Float32Array(count * 3);
      var vel = [];
      var origin = new THREE.Vector3((Math.random() - 0.5) * 7, 2.6 + Math.random() * 1.6, -2.4 - Math.random());
      for (var i = 0; i < count; i++) {
        pos[i * 3] = origin.x; pos[i * 3 + 1] = origin.y; pos[i * 3 + 2] = origin.z;
        var th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
        var sp = 0.9 + Math.random() * 1.1;
        vel.push(new THREE.Vector3(
          Math.sin(ph) * Math.cos(th) * sp,
          Math.cos(ph) * sp,
          Math.sin(ph) * Math.sin(th) * sp * 0.4));
      }
      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      var pts = new THREE.Points(geo, new THREE.PointsMaterial({
        color: fwColors[Math.floor(Math.random() * fwColors.length)],
        size: 0.07, transparent: true, opacity: 1, depthWrite: false
      }));
      scene.add(pts);
      bursts.push({ pts: pts, vel: vel, life: 0 });
    }
    launchFirework();
    setInterval(launchFirework, 1200);

    var mx = 0, my = 0;
    addEventListener('pointermove', function (e) {
      mx = e.clientX / innerWidth - 0.5;
      my = e.clientY / innerHeight - 0.5;
    }, { passive: true });

    function resize() {
      var w = host.clientWidth || 320;
      var h = host.clientHeight || 230;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    resize();
    addEventListener('resize', resize);

    var clock = new THREE.Clock();
    var running = true;
    document.addEventListener('visibilitychange', function () {
      running = !document.hidden;
      if (running) { clock.getDelta(); requestAnimationFrame(frame); }
    });

    function frame() {
      if (!running) return;
      var dt = Math.min(clock.getDelta(), 0.05);
      var t = clock.elapsedTime;
      gift.rotation.y += dt * 0.55;
      gift.position.y = -0.35 + Math.sin(t * 1.6) * 0.13;
      small.rotation.y -= dt * 0.4;
      tree.rotation.y += dt * 0.18;
      star.rotation.y += dt * 2.2;
      star.scale.setScalar(1 + Math.sin(t * 3) * 0.12);
      coins.forEach(function (coin) {
        coin.position.y -= coin.userData.speed * dt;
        coin.rotation.x += coin.userData.spin * dt;
        coin.rotation.z += coin.userData.spin * 0.6 * dt;
        if (coin.position.y < -1.35) {
          coin.position.y = 4.2;
          coin.position.x = (Math.random() - 0.5) * 8;
        }
      });
      var arr = snowGeo.attributes.position.array;
      for (var i = 0; i < snowCount; i++) {
        arr[i * 3 + 1] -= dt * 0.35;
        arr[i * 3] += Math.sin(t + i) * dt * 0.05;
        if (arr[i * 3 + 1] < -1.4) arr[i * 3 + 1] = 4.6;
      }
      snowGeo.attributes.position.needsUpdate = true;

      namePlate.position.y = 2.85 + Math.sin(t * 1.2) * 0.07;
      for (var b = bursts.length - 1; b >= 0; b--) {
        var burst = bursts[b];
        burst.life += dt;
        var arr2 = burst.pts.geometry.attributes.position.array;
        for (var j = 0; j < burst.vel.length; j++) {
          var v = burst.vel[j];
          v.y -= dt * 0.55;
          arr2[j * 3] += v.x * dt;
          arr2[j * 3 + 1] += v.y * dt;
          arr2[j * 3 + 2] += v.z * dt;
        }
        burst.pts.geometry.attributes.position.needsUpdate = true;
        burst.pts.material.opacity = Math.max(0, 1 - burst.life / 1.7);
        if (burst.life > 1.7) {
          scene.remove(burst.pts);
          burst.pts.geometry.dispose();
          burst.pts.material.dispose();
          bursts.splice(b, 1);
        }
      }
      camera.position.x += (mx * 1.6 - camera.position.x) * 0.04;
      camera.position.y += (2.4 - my * 0.9 - camera.position.y) * 0.04;
      camera.lookAt(0, 0.9, 0);
      renderer.render(scene, camera);
      requestAnimationFrame(frame);
    }
    frame();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
