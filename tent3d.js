// ฉาก 3D เต็นท์แม่หมอ (Three.js r128) โมเดลแม่หมอและโต๊ะอยู่ใน models/fortune_teller.glb.gz หน่วยเป็นเมตร พื้นอยู่ที่ y=0
// ถ้าเปิด WebGL ไม่ได้หรือโหลดโมเดลไม่สำเร็จ เว็บจะใช้ฉาก 2D เดิมต่อ
// window.tentReady จบเมื่อฉากพร้อม (หรือรู้แล้วว่าใช้ไม่ได้) และเรียก window.tentProgress(0..1) ระหว่างโหลด
window.tentReady = new Promise(ready => {
    const fail = e => { console.warn('3D ใช้ไม่ได้ ใช้ฉาก 2D แทน', e); ready(false) };
    try {
        const T = window.THREE; if (!T || !T.GLTFLoader) return fail('โหลด Three.js ไม่ครบ');
        const LO = innerWidth < 760 || (navigator.hardwareConcurrency || 8) <= 4;
        const cv = document.getElementById('gl'), r = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
        r.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 760 ? 1.5 : 2));
        r.outputEncoding = T.sRGBEncoding; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = .92;
        r.shadowMap.enabled = !LO; r.shadowMap.type = T.PCFSoftShadowMap;
        const sc = new T.Scene(); sc.background = new T.Color(0x05020c); sc.fog = new T.Fog(0x05020c, 3.6, 8.5);
        const cam = new T.PerspectiveCamera(32, 1, .1, 30), root = new T.Group(); sc.add(root);
        const lin = c => new T.Color(c).convertSRGBToLinear();
        const M = (c, o) => new T.MeshStandardMaterial(Object.assign({ color: lin(c), roughness: .8 }, o));
        const add = (g, m, x = 0, y = 0, z = 0, p = root) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); p.add(o); return o };
        const tex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; return t };
        const star = (g, x, y, R, n = 4, q = .3) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n - Math.PI / 2, k = i % 2 ? R * q : R; g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k) } g.fill() };
        const moon = (g, x, y, R) => { g.beginPath(); g.arc(x, y, R, .9, 5.4); g.arc(x + R * .42, y - R * .1, R * .78, 5.0, 1.25, true); g.fill() };
        // ผืนผ้าจากฟังก์ชัน f(u,v) -> [x,y,z]
        const surf = (nu, nv, f, m) => { const g = new T.PlaneGeometry(1, 1, nu, nv), P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setXYZ(i, ...f((i % (nu + 1)) / nu, 1 - (i / (nu + 1) | 0) / nv)); g.computeVertexNormals(); const o = add(g, m); o.receiveShadow = true; o.renderOrder = 1; return o };   // วาดหลังแม่หมอ พิกเซลที่ถูกบังจะได้ไม่ต้องลงแสง

        // แสงสะท้อนบนทองและลูกแก้ว: ห้องมืดมีแผงไฟม่วงกับส้ม
        const envS = new T.Scene(), panel = (c, k, x, y, z, w, h) => { const o = add(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: lin(c).multiplyScalar(k), side: T.DoubleSide }), x, y, z, envS); o.lookAt(0, 0, 0) };
        envS.background = lin(0x120a24);
        panel(0xffe2c0, 7, -4, 4, 5, 2.5, 2.5); panel(0xb080ff, 3, 5, 2, 3, 2, 4); panel(0x9060e0, 2.2, -5, 0, -2, 2, 5); panel(0xffa050, 6, 4, -1, 4, 1.5, 1); panel(0x3a1a70, 1.5, 0, 6, 0, 8, 8);
        const pmrem = new T.PMREMGenerator(r), ENV = pmrem.fromScene(envS, .03).texture; pmrem.dispose();
        // เฉพาะโลหะกับผิวมันที่คำนวณภาพสะท้อนจริง ผ้า ผิว ผม ใช้ค่าเฉลี่ยของห้องเดียวกันแทน (ROOM วัดจาก ENV) หน้าตาเท่าเดิมแต่เบากว่า
        const ROOM = new T.Color(.42, .24, .77), WALL = new T.Color(.2 - .42, .15 - .24, .36 - .77);

        // ผนังและเพดานผ้าม่วงสลับดำ ขอบทอง หย่อนเป็นลอนไปรวมกันที่ยอดเต็นท์ วาดเฉพาะด้านใน (BackSide) เพราะจอแนวตั้งกล้องถอยออกไปนอกผนังหน้า
        const G = 16, WR = 3.3, WH = 2.15, TOP = 3.5;
        const cloth = () => { const t = tex(512, 512, (g, w, h) => {
            [['#3a1656', '#1c0a30'], ['#140820', '#08030e']].forEach(([a, b], i) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(i * w / 2, 0, w / 2, h) });
            g.fillStyle = '#b98a3a'; [0, w / 2].forEach(x => { g.fillRect(x - 3, 0, 6, h); g.fillRect(x + 9, 0, 1.5, h) }); g.fillRect(w - 3, 0, 3, h);
            for (let i = 0; i < 26; i++) { const x = 24 + (i * 197 % 464), y = 16 + (i * 283 % 480); star(g, x, y, 3 + i % 4 * 2) }
            moon(g, w / 4, h * .42, 26); star(g, w * .75, h * .5, 26, 8, .4)
        }); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.x = G / 2; return new T.MeshLambertMaterial({ map: t, emissiveMap: t, emissive: WALL, side: T.BackSide }) };   // Lambert ลงแสงที่จุดยอด ผนังกินพื้นที่จอมากที่สุดจึงคุ้ม
        surf(G * 24, 10, (u, v) => { const a = u * 2 * Math.PI, R = WR + .05 * Math.sin(a * G * 4) + .05 * Math.sin(a * G) * (1 - v); return [Math.sin(a) * R, v * WH, Math.cos(a) * R] }, cloth());
        surf(G * 16, 16, (u, v) => { const a = u * 2 * Math.PI, R = .12 + (WR - .12) * (1 - v), sag = Math.abs(Math.sin(a * G / 2)); return [Math.sin(a) * R, WH + (TOP - WH) * Math.pow(v, 1.5) - .22 * sag * Math.sin(Math.PI * v), Math.cos(a) * R] }, cloth());
        surf(G * 24, 4, (u, v) => { const a = u * 2 * Math.PI, d = .16 + .2 * Math.abs(Math.sin(a * G / 2)), R = WR - .06; return [Math.sin(a) * R, WH + .03 - (1 - v) * d, Math.cos(a) * R] }, new T.MeshLambertMaterial({ color: lin(0x43196a), emissive: lin(0x43196a).multiply(WALL), side: T.BackSide }));
        const gold = M(0xe0b060, { metalness: 1, roughness: .3, envMap: ENV });
        const hem = []; for (let i = G * 2; i <= G * 10; i++) { const a = i / G / 12 * 2 * Math.PI; hem.push(new T.Vector3(Math.sin(a) * (WR - .07), WH + .03 - .16 - .2 * Math.abs(Math.sin(a * G / 2)), Math.cos(a) * (WR - .07))) }
        add(new T.TubeGeometry(new T.CatmullRomCurve3(hem), G * 10, .012, 5), gold);

        // พื้นและพรมลายจักรราศี
        const rug = add(new T.CircleGeometry(2.3, 64), new T.MeshStandardMaterial({ roughness: .95, emissive: new T.Color(-.33, -.19, -.62), map: tex(1024, 1024, (g, w) => {
            const c = w / 2, ring = (R, l) => { g.lineWidth = l; g.beginPath(); g.arc(c, c, R, 0, 7); g.stroke() };
            g.fillStyle = '#260d40'; g.fillRect(0, 0, w, w); g.strokeStyle = g.fillStyle = '#a87b34';
            [[505, 8], [488, 2], [400, 4], [390, 1.5], [250, 4]].forEach(q => ring(...q));
            for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12, C = Math.cos(a), S = Math.sin(a); g.lineWidth = 2; g.beginPath(); g.moveTo(c + C * 250, c + S * 250); g.lineTo(c + C * 390, c + S * 390); g.stroke(); (i % 2 ? star : moon)(g, c + C * 444, c + S * 444, 20) }
        }) }), 0, .004, .5); rug.rotation.x = -Math.PI / 2; rug.receiveShadow = true;
        rug.material.emissiveMap = rug.material.map;   // หักแสงห้องออกตามลายพรม
        const fl = add(new T.CircleGeometry(WR + .2, 48), M(0x120826, { emissive: lin(0x120826).multiply(new T.Color(-.33, -.19, -.62)) })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true;

        // ดาว พระจันทร์ และโคมแก้วม่วงห้อยจากเพดาน
        const dot = tex(64, 64, g => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#fff'); q.addColorStop(.25, 'rgba(255,255,255,.45)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64) });
        const halo = (c, s, k, x, y, z, p = root) => { const o = new T.Sprite(new T.SpriteMaterial({ map: dot, color: lin(c), opacity: k, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false })); o.scale.setScalar(s); o.position.set(x, y, z); p.add(o); return o };
        const shape = f => { const s = new T.Shape(); f(s); return new T.ExtrudeGeometry(s, { depth: .012, bevelSize: .004, bevelThickness: .004, bevelSegments: 1 }) };
        const starG = shape(s => { for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, q = i % 2 ? .032 : .075; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q) } });
        const moonG = shape(s => { s.absarc(0, 0, .085, .9, 5.4, false); s.absarc(.036, -.008, .066, 5.0, 1.25, true) });
        const glass = new T.MeshBasicMaterial({ color: lin(0xa468ff) }), hang = [];
        [[-1.5, 1.75, -.9, 1], [-1.02, 1.98, -1.5, 0], [-.55, 1.78, -1.9, 2], [.62, 1.86, -1.7, 0], [1.08, 1.68, -1.2, 1], [1.5, 1.9, -.6, 2], [-1.95, 1.62, -.2, 2], [1.95, 1.6, -.1, 0], [.05, 2.0, -2.2, 1], [-1.3, 1.45, -1.9, 2], [1.35, 1.42, -2.0, 1]].forEach(([x, y, z, k], i) => {
            const g = new T.Group(), L = 1.2; g.position.set(x, y + L, z); root.add(g); hang.push(g);
            add(new T.CylinderGeometry(.0025, .0025, L, 4), gold, 0, -L / 2, 0, g);
            if (k < 2) add(k ? moonG : starG, gold, 0, -L - .05, 0, g);
            else { add(new T.CylinderGeometry(.045, .055, .12, 6), glass, 0, -L - .08, 0, g); add(new T.ConeGeometry(.075, .06, 6), gold, 0, -L + .01, 0, g); add(new T.CylinderGeometry(.065, .04, .025, 6), gold, 0, -L - .15, 0, g); halo(0x8a48ff, .55, .5, 0, -L - .08, 0, g) }
        });

        // ไฟ
        root.add(new T.AmbientLight(ROOM), new T.HemisphereLight(lin(0xa890c0), lin(0x1a0c24), .4));
        const spot = (c, k, x, y, z, ty, ang) => { const l = new T.SpotLight(lin(c), k, 0, ang, .8, 1); l.position.set(x, y, z); l.target.position.set(0, ty, .2); root.add(l, l.target); return l };
        const key = spot(0xffe6d8, 1.15, -1.3, 2.05, 2.6, .95, .5); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0004; key.shadow.normalBias = .004; key.shadow.camera.near = .5; key.shadow.camera.far = 6; key.shadow.radius = 4;
        key.shadow.autoUpdate = false; key.shadow.needsUpdate = true;   // ท่าขยับน้อยมาก วาดเงาครั้งเดียวพอ ประหยัดการวาดโมเดลซ้ำทุกเฟรม
        spot(0xa868ff, 2.6, 1.5, 1.9, -1.9, 1.1, .6); spot(0x9058f0, 2, -1.7, 1.7, -1.6, 1.0, .6);
        const lamp = (c, k, d) => { const l = new T.PointLight(lin(c), k, d, 2); root.add(l); return l };
        const bl = lamp(0xa868ff, .8, 1.5), fire = lamp(0xff9440, .75, 1.7), ln = lamp(0xa868ff, .7, 1.8);

        // ฝุ่นประกาย
        const N = LO ? 70 : 150, pa = new Float32Array(N * 3); for (let i = 0; i < N; i++) { const a = Math.random() * 6.28, d = .7 + Math.random() * 1.9; pa.set([Math.cos(a) * d, .3 + Math.random() * 1.9, Math.sin(a) * d], i * 3) }
        const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(pa, 3));
        const pts = new T.Points(pg, new T.PointsMaterial({ map: dot, color: lin(0xffd890), size: .022, transparent: true, opacity: .7, depthWrite: false, blending: T.AdditiveBlending })); root.add(pts);

        // ค่าที่ .glb เก็บไม่ได้ในรุ่นนี้: ความแรงของแสงในตัว และชิ้นที่สีมาจาก vertex color ล้วน
        const GLOW = { Violet_Glow: 2.2, Crystal_Lightning: 2.4, Eye_Highlight: 1.5, Lantern_Glass: .7, Crystal_Shell: .25, Cat_Eye: .8, Eye_Iris: .5, Candle_Wax: .3 }, PAINT = { Candle_Flame: 1.5, Crystal_Glow: 1.35 };
        const pick = {}, q0 = {}, flames = [], smoke = [], faces = [];
        let glow, ballHalo, mood = 1;
        function setup(gl) {
            const at = n => gl.scene.getObjectByName(n).position;
            gl.scene.traverse(o => {
                if (!o.isMesh) return;
                let m = o.material; const n = m.name;
                if (n in PAINT) { m = o.material = new T.MeshBasicMaterial({ vertexColors: true, side: m.side }); m.name = n; m.color.setScalar(PAINT[n]); if (n == 'Crystal_Glow') glow = m }
                else if (n in GLOW) m.emissiveIntensity = GLOW[n];
                if (!/Sleeve_Sheer|Lantern_Glass/.test(n)) { m.side = T.FrontSide; m.shadowSide = T.DoubleSide }   // ผิวปิดทึบ มองไม่เห็นด้านใน ไม่ต้องลงแสงสองด้าน
                if (m.metalness > .3 || m.roughness < .45) { m.envMap = ENV }
                if (n == 'Hair_Scalp') m.vertexColors = false;   // ใช้ mesh ร่วมกับหน้าที่ลงสีไว้ แต่ไม่ใช้สีนั้น
                if (n == 'Eye_Iris') { m.emissive.setScalar(1); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance*=vColor.rgb;') } }
                if (o.morphTargetDictionary) faces.push(o);
                if (/Robe|Dress|Chiffon|Scalp/.test(n)) o.renderOrder = .5;   // ผ้าผืนใหญ่อยู่หลังสุด วาดทีหลังจะได้ข้ามส่วนที่ผม มือ และของบนโต๊ะบัง
                const see = m.transparent || n in PAINT;
                o.castShadow = !see && !/NoShadow/.test(o.name + o.parent.name); o.receiveShadow = !see; o.frustumCulled = !o.isSkinnedMesh
            });
            root.add(gl.scene);
            ['head', 'chest', 'handR'].forEach(n => { pick[n] = gl.scene.getObjectByName(n); q0[n] = pick[n].quaternion.clone() });
            const b = at('L_Crystal_Light'), c = [0, 1, 2].map(i => at(`L_Candle_${i}_Light`)), l = at('L_Lantern_Light');
            bl.position.copy(b); ln.position.copy(l); fire.position.copy(c[0]).add(c[1]).add(c[2]).divideScalar(3).add(new T.Vector3(0, .06, .06));
            ballHalo = halo(0x8a40ff, .52, .55, b.x, b.y, b.z - .1); halo(0x8a40ff, .75, .6, l.x, l.y, l.z);
            c.forEach(p => flames.push(halo(0xff9a40, .2, .75, p.x, p.y, p.z)));
            for (let i = 0; i < 9; i++) smoke.push(halo(0xb8a0e0, .1, 0, .38, .9, .56))   // ควันจากหม้อกำยาน
        }

        // กล้อง: จอกว้างให้แม่หมออยู่ขวา (กล่องข้อความอยู่ซ้าย) จอแนวตั้งให้อยู่ครึ่งบน
        let mx = 0, cx = 0, boost = 0, intro = -1, dist = 2.5;
        window.tentFx = () => { boost = 1 };
        window.tentMood = m => { mood = m };
        window.tentIntro = () => { intro = performance.now() };
        // รูปแม่หมอวงกลมเล็กในหน้าคำทำนาย วาดด้วยกล้องจ่อหน้าแล้วคัดลอกลง canvas เล็ก
        const ptc = document.getElementById('pt'), pt = ptc && ptc.getContext('2d'), pcam = new T.PerspectiveCamera(17, 1, .1, 20); pcam.position.set(-.06, 1.25, 1.25); pcam.lookAt(0, 1.25, .1);
        addEventListener('pointermove', e => { mx = e.clientX / innerWidth - .5 });
        addEventListener('deviceorientation', e => { if (e.gamma != null) mx = Math.max(-.5, Math.min(.5, e.gamma / 60)) });
        function fit() {
            const w = innerWidth, h = innerHeight, a = w / h, wide = matchMedia('(min-width:900px) and (min-aspect-ratio:5/4)').matches;
            r.setSize(w, h, false); cam.aspect = a; dist = Math.max(1.32, .95 / a) / 2 / Math.tan(16 * Math.PI / 180) + .25;
            cam.setViewOffset(w, h, wide ? -w * .17 : 0, wide ? 0 : h * .22, w, h);
            sc.fog.near = dist + 1.1; sc.fog.far = dist + 6
        }
        addEventListener('resize', fit); fit();
        // ความละเอียดลดเองทีละขั้นถ้าการ์ดจอวาดไม่ทัน (เฟรมเฉลี่ยเกิน 20ms ≈ ต่ำกว่า 50fps) ไม่ปรับกลับขึ้น กันภาพกระพริบไปมา
        let rp = r.getPixelRatio(), ft = 14, lt = 0, q = 1, shown = 1;
        // วาดแค่มุมล่างซ้ายของ canvas (q ส่วน) แล้วให้ CSS ขยายเต็มจอ ลดงานได้ทันทีโดยไม่ต้องสร้าง canvas ใหม่ซึ่งทำให้สะดุดราว 0.1 วินาที
        const paint = s => {
            const w = innerWidth * s, h = innerHeight * s; if (s != shown) { shown = s; cv.style.transform = s < 1 ? `scale(${1 / s})` : '' }
            r.setViewport(0, 0, w, h); r.setScissor(0, 0, w, h); r.setScissorTest(s < 1); r.render(sc, cam); r.setScissorTest(false)
        };
        const t0 = performance.now(), io = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
        const cur = document.getElementById('curtain');
        // ผู้ใช้ตั้งค่าลดการเคลื่อนไหว: ฉากนิ่งที่ t=1 ไม่บินกล้อง ไม่ขยับตามเมาส์/การเอียง ไม่สั่นไฟเทียน เหมือนที่ CSS ปิด animation
        const still = matchMedia('(prefers-reduced-motion:reduce)');
        // iOS 13+ ส่ง deviceorientation ก็ต่อเมื่อขอสิทธิ์ระหว่างที่ผู้ใช้แตะ จึงขอตอนกดเปิดม่าน ถ้าปฏิเสธก็แค่ไม่มีเอฟเฟกต์เอียง
        const go = document.getElementById('go'), DOE = window.DeviceOrientationEvent;
        if (go && DOE && typeof DOE.requestPermission == 'function') go.addEventListener('click', () => { if (!still.matches) DOE.requestPermission().catch(() => { }) }, { once: true });
        const E = new T.Euler(), Q = new T.Quaternion(), turn = (n, x, y, z) => pick[n].quaternion.copy(q0[n]).multiply(Q.setFromEuler(E.set(x, y, z)));
        // สีหน้าตามดวง: ดี = ยิ้ม, ต้องระวัง = กังวล ค่อย ๆ เปลี่ยน และกะพริบตาทุก 3 ถึง 6 วินาที
        const face = { blink: 0, squint: 0, smile: 0, worry: 0 }; let nextBlink = 2, last = 0;
        function express(t, rm) {
            const ease = rm ? 1 : 1 - Math.exp((last - t) * 3), to = (k, v) => { face[k] += (v - face[k]) * ease }; last = t;
            to('smile', mood == 0 ? 1 : 0); to('squint', mood == 0 ? .6 : 0); to('worry', mood == 2 ? 1 : 0);
            if (t > nextBlink + .26) nextBlink = t + 3 + Math.random() * 3;
            const b = (t - nextBlink) / .26; face.blink = rm || b < 0 ? 0 : Math.min(1, 1.5 * Math.sin(Math.PI * Math.min(1, b)));
            faces.forEach(o => { for (const k in face) { const i = o.morphTargetDictionary[k]; if (i != null) o.morphTargetInfluences[i] = k == 'squint' ? face[k] * (1 - face.blink) : face[k] } })
        }
        const HUE = [0xffb060, 0xa868ff, 0xff3a6a].map(lin);   // สีแสงลูกแก้วตามดวง: ดี, กลาง ๆ, ต้องระวัง
        function frame(now, dt = 14) {
            const rm = still.matches, t = rm ? 1 : (now - t0) / 1000, ease = s => 1 - Math.exp(-Math.min(dt, 100) * s); cx = rm ? 0 : cx + (mx - cx) * ease(.0029); boost *= 1 - ease(.00108);
            const k = rm || intro < 0 ? 0 : 1 - io(Math.min(1, (now - intro) / 3600));
            cam.position.set(cx * .5 + k * .5, 1.16 + k * .45, dist + k * 1.6); cam.lookAt(0, .98 + k * .2, 0);
            // มือซ้ายเท้าคางอยู่ หัวจึงหันได้แค่เล็กน้อย
            turn('chest', Math.sin(t * 1.1) * .006, 0, 0);
            turn('head', Math.sin(t * .7) * .012 + (mood == 2 ? .035 : mood ? 0 : -.025), cx * .16, Math.sin(t * .5) * .015);
            turn('handR', Math.sin(t * .9) * .05, Math.sin(t * .6) * .05, 0);
            express(t, rm);
            hang.forEach((g, i) => { g.rotation.z = Math.sin(t * .6 + i * 1.7) * .02; g.rotation.y = Math.sin(t * .3 + i) * .5 });
            const p = Math.sin(t * 2) * .12 + boost;
            bl.color.lerp(HUE[mood], ease(.0022)); ballHalo.material.color.copy(bl.color); bl.intensity = .8 + p; glow.color.setScalar(1.35 + p * .6); ballHalo.material.opacity = .5 + p * .3;
            flames.forEach((s, i) => { s.material.opacity = .7 + (rm ? 0 : Math.sin(t * 11 + i * 2) * .07 + Math.sin(t * 17 + i * 5) * .05) }); fire.intensity = .75 * flames[0].material.opacity / .7;
            smoke.forEach((s, i) => { const u = (t * .09 + i / smoke.length) % 1; s.position.set(.38 + Math.sin(u * 7 + t * .4) * .035 * u, .885 + u * .55, .56); s.scale.setScalar(.05 + u * .2); s.material.opacity = .16 * Math.sin(Math.PI * u) });
            pts.rotation.y = t * .02; pts.position.y = Math.sin(t * .4) * .05
        }
        function loop(now) {
            requestAnimationFrame(loop);
            // ม่านปิดทับเต็มจอจนกว่าจะกดเปิด ไม่ต้องวาดเต็นท์ที่มองไม่เห็น
            if (cur && !cur.classList.contains('open')) return;
            const dt = now - lt, cur3d = document.body.classList.contains('cur3d'); lt = now; frame(now, dt);
            if (!document.body.classList.contains('ovopen')) {
                // ม่านกำลังเคลื่อน วาดสองฉากพร้อมกัน จึงใช้ภาพหยาบลงชั่วคราว
                if (dt < 1000 && !cur3d) { ft += (Math.min(dt, 100) - ft) * .03; if (ft > 20 && q > .65) { q -= .1; ft = 14 } }
                paint(cur3d ? Math.min(q, .6) : q)
            } else if (pt && ptc.offsetParent) {
                const s = ptc.width / rp; r.setViewport(0, 0, s, s); r.setScissor(0, 0, s, s); r.setScissorTest(true); r.render(sc, pcam); r.setScissorTest(false);
                pt.drawImage(cv, 0, cv.height - ptc.height, ptc.width, ptc.height, 0, 0, ptc.width, ptc.height)
            }
        }
        // คอมไพล์ shader พร้อมกันเบื้องหลัง ปกติ three r128 คอมไพล์ทีละตัวและหยุดหน้าเว็บรอ (ราว 3.5 วินาทีบนการ์ดจอในตัว)
        // วิธี: ให้ three สั่งคอมไพล์ครบทุกตัวโดยยังไม่ถามผล รอการ์ดจอบอกว่าเสร็จ แล้วค่อยให้ three ผูกวัสดุใหม่กับโปรแกรมที่พร้อมแล้ว
        async function warm() {
            const g = r.getContext(), ext = g.getExtension('KHR_parallel_shader_compile'); if (!ext) return;
            r.debug.checkShaderErrors = false; g.getProgramParameter = () => 0;
            try { r.compile(sc, cam) } finally { delete g.getProgramParameter }
            const ps = r.info.programs.slice(), end = performance.now() + 15000; ps.forEach(p => p.usedTimes++);
            while (performance.now() < end && !ps.every(p => g.getProgramParameter(p.program, ext.COMPLETION_STATUS_KHR))) await new Promise(f => setTimeout(f, 30));
            ps.forEach(p => { const U = p.getUniforms().constructor, u = new U(g, p.program); p.getUniforms = () => u });
            sc.traverse(o => o.material && o.material.dispose())
        }
        // จับเวลาวาดจริงแล้วเลือกความละเอียดให้จบก่อนเปิดม่าน (readPixels บังคับให้รอการ์ดจอวาดเสร็จ)
        function tune() {
            const g = r.getContext(), px = new Uint8Array(4), cost = () => { const t = performance.now(); paint(1); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); return performance.now() - t };
            const best = () => { cost(); return Math.min(cost(), cost(), cost(), cost()) }; let ms = best();
            while (rp > 1 && ms > 10) { rp = Math.max(1, rp - .25); r.setPixelRatio(rp); ms = best() }
        }
        async function model() {
            const res = await fetch('models/fortune_teller.glb.gz'); if (!res.ok) throw new Error('โหลดโมเดลไม่ได้ ' + res.status);
            const all = +res.headers.get('content-length') || 2.5e6, rd = res.body.getReader(), parts = []; let got = 0;
            for (let c; !(c = await rd.read()).done;) { parts.push(c.value); got += c.value.length; window.tentProgress && tentProgress(Math.min(1, got / all)) }
            const b = new Blob(parts), zip = parts[0][0] == 0x1f && parts[0][1] == 0x8b;   // บางเซิร์ฟเวอร์คลาย gzip ให้แล้ว
            return zip ? new Response(b.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b.arrayBuffer()
        }
        model().then(b => new Promise((ok, no) => new T.GLTFLoader().parse(b, '', ok, no))).then(async gl => {
            try {
                setup(gl); await warm(); document.body.classList.add('g3');
                frame(t0); key.shadow.needsUpdate = true; tune(); lt = performance.now();   // ส่งโมเดลเข้าการ์ดจอไว้ก่อน ตอนเปิดม่านจะได้ไม่กระตุก
                requestAnimationFrame(loop); ready(true)
            } catch (e) { document.body.classList.remove('g3'); fail(e) }
        }).catch(fail)
    } catch (e) { fail(e) }
});
