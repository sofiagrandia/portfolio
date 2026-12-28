/* The 3D room. To add a section: add a <section class="view" id="x"> in index.html,
   then call clickable("x", "Label", x, z, build) below. */
const canvas = $("#room");
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const scene = new THREE.Scene();
scene.background = new THREE.Color("#ded3c4");
const camera = new THREE.PerspectiveCamera(36, 1, .1, 200);
const objects = [];
const surprises = [];
const wallArt = [];
const lights = [];

/* ---------- drawing helpers ---------- */
function texture(width, height, draw) {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  draw(c.getContext("2d"), width, height);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const SERIF = '"Bodoni 72", Didot, Georgia, serif';
const SANS = '"Helvetica Neue", Helvetica, Arial, sans-serif';
const MONO = 'Consolas, "Inconsolata", monospace';
function write(g, text, x, y, size, color, family = MONO, style = "700") {
  g.fillStyle = color;
  g.font = `${style} ${size}px ${family}`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text, x, y);
}
// Illustrated shading: three flat tones, with printed dots wherever something is in shadow
const tones = new THREE.DataTexture(new Uint8Array([110, 110, 110, 255, 190, 190, 190, 255, 255, 255, 255, 255]), 3, 1);
tones.needsUpdate = true;
function material(color, extra = {}) {
  const m = new THREE.MeshToonMaterial({ color, gradientMap: tones, ...extra });
  m.flatShading = true;
  m.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <dithering_fragment>", `
      vec3 weights = vec3(.299, .587, .114);
      float lit = dot(outgoingLight, weights) / max(dot(diffuseColor.rgb, weights), .01);
      if (lit < .6) gl_FragColor.rgb *= vec3(.86, .84, 1.) * (length(mod(gl_FragCoord.xy, 5.) - 2.5) < 1.6 ? .86 : 1.);
      #include <dithering_fragment>`);
  };
  return m;
}
const INK = "#1c1e2c";
const inkHull = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
const inkLine = new THREE.LineBasicMaterial({ color: INK });

function roundedBox(w, h, d, r) {
  r *= .45;
  const shape = new THREE.Shape();
  const x = w / 2 - r, y = h / 2 - r;
  shape.absarc(x, y, r, 0, Math.PI / 2);
  shape.absarc(-x, y, r, Math.PI / 2, Math.PI);
  shape.absarc(-x, -y, r, Math.PI, Math.PI * 1.5);
  shape.absarc(x, -y, r, Math.PI * 1.5, Math.PI * 2);
  const bevel = Math.min(r, d / 4);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: d - bevel * 2, bevelThickness: bevel, bevelSize: bevel * .6, bevelOffset: -bevel * .6, bevelSegments: 1, curveSegments: 1 });
  geometry.center();
  return geometry;
}

// shape(t) returns the geometry grown by t, which draws the ink line and the clickable outlines
function add(parent, shape, color, position, options = {}) {
  const mesh = new THREE.Mesh(shape(0), color.isMaterial ? color : material(color));
  mesh.position.set(...position);
  if (options.rotate) mesh.rotation.set(...options.rotate);
  mesh.castShadow = options.shadow !== false;
  mesh.receiveShadow = true;
  parent.add(mesh);
  const hull = (t, style) => {
    const outline = new THREE.Mesh(shape(t), style);
    outline.raycast = () => {};
    mesh.add(outline);
  };
  if (options.ink !== false) {
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 40), inkLine);
    edges.raycast = () => {};
    mesh.add(edges);
  }
  let owner = parent;
  while (owner && !owner.userData.outline) owner = owner.parent;
  if (options.outline !== false) {
    if (options.ink !== false) hull(.012, inkHull);
    if (owner) {
      hull(.032, owner.userData.outline);
      hull(.07, owner.userData.glow);
    }
  }
  return mesh;
}
const box = (p, w, h, d, color, position, options) => add(p, t => new THREE.BoxGeometry(w + t * 2, h + t * 2, d + t * 2), color, position, options);
const soft = (p, w, h, d, color, position, options = {}) => add(p, t => roundedBox(w + t * 2, h + t * 2, d + t * 2, (options.radius || .1) + t), color, position, options);
const tube = (p, top, bottom, h, color, position, options = {}) => add(p, t => new THREE.CylinderGeometry(top + t, bottom + t, h + t * 2, options.sides || 10), color, position, options);
const ring = (p, radius, thick, color, position, options) => add(p, t => new THREE.TorusGeometry(radius, thick + t, 6, 24), color, position, options);
const ball = (p, radius, color, position, options) => add(p, t => new THREE.SphereGeometry(radius + t, 20, 14), color, position, options);
function picture(parent, w, h, map, position, rotate) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, toneMapped: false }));
  mesh.position.set(...position);
  if (rotate) mesh.rotation.set(...rotate);
  parent.add(mesh);
  return mesh;
}
function led(parent, color, position, speed) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(.045, 10, 8), new THREE.MeshBasicMaterial({ color }));
  mesh.position.set(...position);
  parent.add(mesh);
  lights.push({ mesh, speed });
}
function group(x, z, parent = scene) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  parent.add(g);
  return g;
}

function clickable(id, label, x, z, build, hitArea) {
  const g = new THREE.Group();
  g.userData = {
    id, label, lift: 0,
    outline: new THREE.MeshBasicMaterial({ color: "#fbf3dc", side: THREE.BackSide }),
    glow: new THREE.MeshBasicMaterial({ color: "#ff9d3b", side: THREE.BackSide, visible: false })
  };
  g.position.set(x, 0, z);
  scene.add(g);
  build(g);
  if (hitArea) {
    const [w, h, d] = hitArea;
    const hit = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.y = h / 2;
    g.add(hit);
  }
  objects.push(g);

  const link = document.createElement("li");
  link.innerHTML = `<a class="pill" href="#${id}">${label}</a>`;
  $("#shortcuts").append(link);
}

/* ---------- room and desk ---------- */
function room() {
  // Hand-painted pinstripes. The wobble repeats exactly once per tile, so there are no joins
  const stripes = texture(512, 1024, (g, w, h) => {
    g.fillStyle = "#fdf6e3";
    g.fillRect(0, 0, w, h);
    let seed = 5;
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let line = 0; line < 4; line++) {
      const waves = [[1, 3.2], [3, 2.2], [7, 1.2], [17, .6]].map(([turns, reach]) => [turns, reach, random() * Math.PI * 2]);
      const at = y => 64 + line * 128 + waves.reduce((sum, [turns, reach, start]) => sum + reach * Math.sin(y / h * Math.PI * 2 * turns + start), 0);
      // short overlapping strokes give an uneven brush width and colour
      for (let y = 0; y < h; y += 8) {
        g.strokeStyle = ["#7697dc", "#7b9bdd", "#86a3de"][Math.floor(random() * 3)];
        g.lineWidth = 7 + random() * 3.5;
        g.lineCap = "round";
        g.beginPath();
        g.moveTo(at(y), y);
        g.lineTo(at(y + 8), y + 8);
        g.stroke();
      }
    }
  });
  stripes.wrapS = stripes.wrapT = THREE.RepeatWrapping;
  stripes.repeat.set(11.5, 3.2);
  stripes.anisotropy = 8;
  // unlit so the paper stays pale; it joins wallArt so the lamp still dims it
  const paper = new THREE.MeshBasicMaterial({ map: stripes, color: "#ffffff", toneMapped: false });
  box(scene, 44, 24, .2, paper, [0, 6, -3.3], { shadow: false, ink: false, outline: false });
  wallArt.push({ material: paper });
  box(scene, 44, .2, 30, "#7d8f97", [0, -4.5, 8], { ink: false, outline: false });
  box(scene, 44, .12, .06, INK, [0, -4.36, -3.17], { ink: false, outline: false });

  const painting = (source, w, h, position) => {
    box(scene, w + .32, h + .32, .1, "#2f4a57", position);
    box(scene, w + .08, h + .08, .04, "#f7f0e3", [position[0], position[1], position[2] + .06], { outline: false });
    const map = new THREE.TextureLoader().load(source);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    wallArt.push(picture(scene, w, h, map, [position[0], position[1], position[2] + .09]));
  };
  painting(PAINTINGS.sorolla, 2.15, 2.18, [-2.85, 3.4, -3.15]);
  painting(PAINTINGS.kiss, 2.2, 2.75, [4.25, 4.1, -3.15]);

  const wood = texture(1024, 512, (g, w, h) => {
    g.fillStyle = "#b9825c";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#7c4f3a";
    g.lineWidth = 3;
    for (let i = 0; i < 26; i++) {
      const x = Math.random() * w, y = Math.random() * h, length = 80 + Math.random() * 260;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + length / 2, y + 10 - Math.random() * 20, x + length, y);
      g.stroke();
    }
  });
  const timber = material("#fff", { map: wood });
  soft(scene, 12.2, .32, 5.4, timber, [0, -.17, 0], { radius: .08 });
  box(scene, 3.1, 3.7, 4.6, timber, [-4.2, -2.18, -.1]);
  cupboard(timber);
  box(scene, 6.8, 1.6, .15, timber, [1.3, -1.1, -2.1]);
  for (const z of [2.2, -2.2]) tube(scene, .16, .08, 4.1, timber, [5.6, -2.35, z]);
  for (const x of [-5.4, -3]) tube(scene, .12, .06, .4, "#5b3617", [x, -4.2, 1.8]);
}

/* ---------- things on the desk ---------- */
const CASING = "#dccfae", PANEL = "#34666b", KEYCAP = "#c4553a", SCREEN = "#14393f";
let screenCanvas, screenMap, updateClock;

// A teal console screen with monospaced text, an amber status line and a green light
function paintConsole(g, lines, status) {
  const { width: w, height: h } = g.canvas;
  g.fillStyle = SCREEN;
  g.fillRect(0, 0, w, h);
  lines.forEach(([text, size], i) => write(g, text, w / 2, h * .2 + i * h * .21, size, "#e8f4ee", MONO, "800"));
  write(g, status, w * .4, h * .84, h * .1, "#ffb347");
  g.fillStyle = "#63e08a";
  g.fillRect(w * .87, h * .81, h * .06, h * .06);
  g.fillStyle = "#00000022";
  for (let y = 0; y < h; y += 5) g.fillRect(0, y, w, 2);
}
function drawScreen(cursor) {
  paintConsole(screenCanvas, [["Hello world!", 58], ["I'm Sofía", 76]], "> ABOUT ME" + (cursor ? "_" : " "));
  screenMap.needsUpdate = true;
}

function knob(parent, position) {
  const facing = { rotate: [Math.PI / 2, 0, 0], outline: false, sides: 6 };
  const [x, y, z] = position;
  tube(parent, .17, .19, .12, KEYCAP, position, facing);
  tube(parent, .1, .11, .08, "#e9e2cf", [x, y, z + .08], facing);
}

// The back of a tube monitor: a four-sided funnel
function funnel(t) {
  const geometry = new THREE.CylinderGeometry(1.25 + t, 2 + t, 1.25 + t * 2, 4);
  geometry.rotateY(Math.PI / 4);
  geometry.rotateX(-Math.PI / 2);
  geometry.scale(1, .82, 1);
  return geometry;
}

function computer(g) {
  soft(g, 3.7, .7, 2.7, CASING, [0, .36, 0], { radius: .14 });
  soft(g, 3.45, .46, .06, PANEL, [0, .36, 1.36], { radius: .06, outline: false });
  box(g, 1.1, .08, .05, "#151a24", [.45, .42, 1.41], { outline: false });
  for (let i = 0; i < 9; i++) box(g, .05, .3, .04, "#1c2c36", [-1.5 + i * .12, .36, 1.41], { outline: false });
  knob(g, [1.4, .36, 1.44]);
  box(g, 1.5, .14, 1.2, "#b9ab8a", [0, .76, .1]);
  soft(g, 3.2, 2.55, .95, CASING, [0, 2.08, .6], { radius: .2 });
  add(g, funnel, "#c2b492", [0, 2.08, -.5]);
  soft(g, 2.8, 2.16, .08, PANEL, [0, 2.14, 1.08], { radius: .16, outline: false });
  screenMap = texture(512, 384, context => screenCanvas = context);
  soft(g, 2.52, 1.9, .08, "#0e2429", [0, 2.14, 1.12], { radius: .1, outline: false });
  picture(g, 2.34, 1.75, screenMap, [0, 2.14, 1.165]);
  drawScreen(true);
  for (const x of [-.3, 0, .3]) box(g, .18, .06, .05, KEYCAP, [x + 1, .94, 1.09], { outline: false });
}

// A sculpted keycap: a block whose top is narrower than its base
function keycap(width, height, depth) {
  return t => {
    const geometry = new THREE.BoxGeometry(width + t * 2, height + t * 2, depth + t * 2);
    const p = geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      if (p.getY(i) < 0) continue;
      p.setX(i, p.getX(i) - Math.sign(p.getX(i)) * .028);
      p.setZ(i, p.getZ(i) * .8 - .012);
    }
    geometry.computeVertexNormals();
    return geometry;
  };
}

function keyboard(g) {
  const keys = [];
  const press = key => {
    key.position.y = -.075;
    clearTimeout(key.userData.release);
    key.userData.release = setTimeout(() => key.position.y = 0, 160);
  };
  g.userData.action = hit => {
    while (hit && hit.userData.key === undefined) hit = hit.parent;
    if (!hit) return;
    press(hit);
    clack(hit.userData.key);
  };
  surprises.push(g);
  // typing on a real keyboard presses the matching keys on the desk
  const names = { " ": "", escape: "esc", backspace: "delete", capslock: "caps", enter: "return", control: "ctrl" };
  addEventListener("keydown", e => {
    if (windowOpen) {
      // typing in the terminal sounds the same
      if (["command", "question"].includes(e.target.id) && !e.repeat) clack(e.key === " " ? "" : e.key.toLowerCase());
      return;
    }
    const typed = e.key.toLowerCase();
    const name = Object.hasOwn(names, typed) ? names[typed] : typed;
    const pressed = keys.filter(key => key.userData.key === name);
    pressed.forEach(press);
    if (pressed.length && !e.repeat) clack(name);
  });

  soft(g, 4, .2, 1.66, CASING, [0, .1, 0], { radius: .1 });
  box(g, 3.84, .03, 1.52, "#2b3038", [0, .215, .01], { outline: false });
  const rows = [
    ["esc", "1", "2", "3", "4", "5", "6", "7", "8", "9", "0", ["delete", 1.5]],
    [["tab", 1.5], ..."QWERTYUIOP", "\\"],
    [["caps", 1.75], ..."ASDFGHJKL", ["return", 1.75]],
    [["shift", 2.25], ..."ZXCVBNM", ",", ".", ["shift", 1.25]],
    [["ctrl", 1.5], ["alt", 1.25], ["", 7], ["alt", 1.25], ["ctrl", 1.5]]
  ];
  const unit = .3;
  rows.forEach((row, r) => {
    let x = -unit * 12.5 / 2;
    row.forEach(item => {
      const [label, width] = Array.isArray(item) ? item : [item, 1];
      const color = label === "esc" || label === "return" ? KEYCAP : label.length > 1 ? "#8c9698" : "#e9e3d0";
      const centre = x + width * unit / 2, z = -.58 + r * .29;
      const height = [.19, .16, .15, .16, .18][r];
      const key = group(0, 0, g);
      key.userData.key = label.toLowerCase();
      keys.push(key);
      add(key, keycap(width * unit - .03, height, .26), color, [centre, .23 + height / 2, z], { outline: false });
      if (label) {
        const w = Math.round(96 * width);
        picture(key, width * unit - .09, .16, texture(w, 80, (c, cw, ch) => {
          c.fillStyle = color;
          c.fillRect(0, 0, cw, ch);
          write(c, label, cw / 2, ch / 2, label.length > 1 ? 30 : 52, "#24201a", SANS);
        }), [centre, .232 + height, z - .012], [-Math.PI / 2, 0, 0]);
      }
      x += width * unit;
    });
  });
}

// Flat carpenter pencils, dropped on the desk
function pencilTip(t) {
  const shape = new THREE.Shape();
  shape.moveTo(-.11 - t, 0);
  shape.lineTo(.11 + t, 0);
  shape.lineTo(.045 + t, .32 + t);
  shape.lineTo(-.045 - t, .32 + t);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: .09 + t * 2, bevelEnabled: false });
  geometry.translate(0, 0, -.045 - t);
  return geometry;
}
function pencils(g) {
  tube(g, .58, .5, 1.1, "#3f7f86", [0, .56, 0]);
  tube(g, .6, .6, .14, "#f6f1e1", [0, 1.05, 0]);
  [
    ["#c99a6b", -.3, -.12, true, 1.9], ["#f1f0ec", -.08, -.28, false, 2.15], ["#1f7a35", .2, -.18, false, 1.95],
    ["#1d1d1f", .32, .1, true, 2], ["#1677c9", .02, .2, true, 1.75], ["#b8402c", -.26, .16, true, 1.65]
  ].forEach(([color, x, z, sharp, length], i) => {
    const pencil = new THREE.Group();
    pencil.position.set(x * .7, .5, z * .7);
    pencil.rotation.set(z * .7, (i % 3 - 1) * .4, -x * .8);
    g.add(pencil);
    box(pencil, .21, length, .09, color, [0, length / 2, 0]);
    if (!sharp) return;
    add(pencil, pencilTip, "#e3b583", [0, length, 0]);
    box(pencil, .09, .12, .07, "#55555a", [0, length + .37, 0]);
  });
}

function floppies(g) {
  [["#23803f", "weddings", -.43, -.43, .07], ["#efc92c", "jewellery", .43, -.43, -.08], ["#bd4a3c", "gatherings", -.43, .43, -.05], ["#c23a7c", "side quests", .43, .43, .09]]
    .forEach(([color, name, x, z, turn], i) => {
      const disk = new THREE.Group();
      disk.scale.setScalar(.68);
      disk.position.set(x, .05, z);
      disk.rotation.y = turn;
      g.add(disk);
      box(disk, 1.15, .07, 1.15, color, [0, 0, 0]);
      picture(disk, 1.15, 1.15, texture(320, 320, c => drawFloppy(c, color, name)), [0, .037, 0], [-Math.PI / 2, 0, 0])
        .material.transparent = true;
    });
}

// Outline of a cut key: a round bow with a hole, then a blade with teeth
function keyBlank() {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, .27, .36, Math.PI * 2 - .36, false);
  [[.34, -.1], [.34, -.14], [.4, -.14], [.4, -.075], [.55, -.075], [.6, -.15], [.67, -.085], [.74, -.17], [.8, -.09],
    [.86, -.14], [.94, -.07], [1.02, -.13], [1.1, -.07], [1.22, .005], [1.12, .075], [.4, .075], [.4, .14], [.34, .14], [.34, .1]]
    .forEach(point => shape.lineTo(...point));
  const hole = new THREE.Path();
  hole.absarc(-.09, 0, .085, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  return t => {
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: .05, curveSegments: 20, bevelSize: .008 + t, bevelThickness: .012 + t, bevelSegments: 1 });
    geometry.translate(.09, 0, -.025);
    geometry.rotateX(-Math.PI / 2);
    return geometry;
  };
}
function keys(g) {
  const flat = [-Math.PI / 2, 0, 0];
  for (const [y, z] of [[.05, -.3], [.09, -.28]]) ring(g, .3, .018, "#cfd4d6", [0, y, z], { rotate: flat });
  [["#c9a24f", -.62], ["#b9c0c4", .02], ["#a9744f", .66]].forEach(([color, angle], i) => {
    const key = new THREE.Group();
    key.position.set((i - 1) * .1, .06 + i * .065, -.02);
    key.rotation.y = -Math.PI / 2 + angle;
    g.add(key);
    add(key, keyBlank(), color, [0, 0, 0]);
    box(key, .68, .006, .022, "#6d5a3a", [.82, .039, -.012], { outline: false, ink: false });
  });
  const tag = new THREE.Group();
  tag.position.set(-.28, .06, -.3);
  tag.rotation.y = -1.4;
  g.add(tag);
  box(tag, .07, .03, .34, "#cfd4d6", [0, 0, .2]);
  soft(tag, .52, 1.15, .07, "#7a3140", [0, 0, .9], { rotate: flat, radius: .14 });
  picture(tag, .9, .34, texture(256, 96, (c, w, h) => {
    c.fillStyle = "#7a3140";
    c.fillRect(0, 0, w, h);
    write(c, "SKILLS", w / 2, h / 2, 56, "#f1dfb8", MONO, "800");
  }), [0, .051, .92], [-Math.PI / 2, 0, Math.PI / 2]);
}

function decorations() {
  const plant = group(-2.85, -1.75);
  tube(plant, .42, .3, .7, "#a85a48", [0, .36, 0], { sides: 6 });
  for (let i = 0; i < 9; i++) {
    const stem = new THREE.Group();
    stem.position.y = .65;
    stem.rotation.set(0, i * 2.4, .25 + (i % 3) * .24);
    plant.add(stem);
    add(stem, t => new THREE.ConeGeometry(.16 + t, 1.25 + (i % 4) * .18 + t * 2, 4), i % 2 ? "#3d7263" : "#2e5a55", [0, .62, 0]).scale.z = .25;
  }

  const clock = group(4.55, -1.6);
  clock.rotation.y = -.3;
  soft(clock, 1.1, .85, .5, "#34666b", [0, .45, 0], { radius: .14 });
  // shows the visitor's local time
  let shown;
  const face = texture(256, 196, c => {
    updateClock = () => {
      const now = new Date();
      const time = [now.getHours(), now.getMinutes()].map(n => String(n).padStart(2, "0")).join(":");
      if (time === shown) return;
      shown = time;
      c.fillStyle = "#2a1d12";
      c.fillRect(0, 0, 256, 196);
      write(c, time, 128, 98, 76, "#ffb03a", MONO, "800");
      face.needsUpdate = true;
    };
  });
  updateClock();
  picture(clock, .85, .65, face, [0, .45, .27]);

  mug();
}

// Each click is a gulp that lowers the coffee; three empty the mug
function mug() {
  const levels = [.77, .63, .49, .06];
  let sips = 0, coffee;
  const g = surprise(5.35, -.5, () => {
    if (sips === levels.length - 1) return;
    gulp();
    const from = coffee.position.y, to = levels[++sips], start = performance.now();
    const step = now => {
      const t = Math.min(1, Math.max(0, (now - start) / 450));
      coffee.position.y = from + (to - from) * t;
      if (t < 1) requestAnimationFrame(step);
      else coffee.visible = sips < levels.length - 1;
    };
    requestAnimationFrame(step);
  });
  // open at the top, so you can see inside
  add(g, t => new THREE.CylinderGeometry(.36 + t, .33 + t, .75 + t * 2, 10, 1, true), material("#efe6cb", { side: THREE.DoubleSide }), [0, .39, 0]);
  tube(g, .32, .32, .02, "#efe6cb", [0, .03, 0], { outline: false });
  ring(g, .355, .022, "#efe6cb", [0, .765, 0], { rotate: [Math.PI / 2, 0, 0] });
  coffee = tube(g, .325, .325, .02, "#4a2a17", [0, levels[0], 0], { outline: false });
  ring(g, .2, .06, "#efe6cb", [.42, .42, 0]);
}

// A slider phone with its keyboard out, stickers and beaded charms: it opens the AI agent
function mobile(g) {
  const WHITE = "#f4f6f4", TEAL = "#2cc3d0";
  const flat = [-Math.PI / 2, 0, 0];
  const phone = new THREE.Group();
  phone.rotation.y = -.14;
  g.add(phone);

  // slide-out keyboard
  soft(phone, .96, .62, .09, TEAL, [0, .06, .38], { rotate: flat, radius: .22 });
  picture(phone, .84, .34, texture(504, 204, (c, w, h) => {
    c.fillStyle = TEAL;
    c.fillRect(0, 0, w, h);
    ["qwertyuiop", "asdfghjkl?", "zxcvbnm,.⌫"].forEach((row, r) => [...row].forEach((letter, i) => {
      c.fillStyle = "#c9f4f6";
      c.fillRect(i * 50 + 5, r * 68 + 6, 44, 56);
      write(c, letter, i * 50 + 27, r * 68 + 36, 34, "#1c1e2c", SANS, "700");
    }));
  }), [0, .112, .46], flat);

  // screen half, raised a little as if propped on the keyboard
  const top = new THREE.Group();
  top.position.set(0, .15, .14);
  top.rotation.x = .28;
  phone.add(top);
  soft(top, 1.02, 1.04, .13, WHITE, [0, 0, -.52], { rotate: flat, radius: .3 });
  box(top, .82, .02, .68, "#1c1e2c", [0, .07, -.56], { outline: false });
  picture(top, .74, .6, texture(370, 300, (c, w, h) => {
    c.fillStyle = SCREEN;
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#0c2529";
    c.fillRect(0, 0, w, 40);
    write(c, "▂▄▆      ▰▰▰", w / 2, 21, 24, "#8fe0e6");
    write(c, "AI agent", w / 2, h * .46, 70, "#e8f4ee", MONO, "800");
    write(c, "> ask me_", w / 2, h * .76, 40, "#ffb347", MONO, "800");
  }), [0, .083, -.56], flat);
  for (const [x, color] of [[-.24, "#3f9c55"], [0, "#aab4b3"], [.24, "#c4553a"]]) box(top, .18, .03, .09, color, [x, .08, -.13], { outline: false });

  const sticker = (parent, emblem, color, size, position, turn) => {
    const mesh = picture(parent, size, size, texture(128, 128, c => {
      c.font = "96px sans-serif";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.lineJoin = "round";
      c.strokeStyle = "#fff";
      c.lineWidth = 16;
      c.strokeText(emblem, 64, 68);
      c.fillStyle = color;
      c.fillText(emblem, 64, 68);
    }), position, [-Math.PI / 2, 0, turn]);
    mesh.material.transparent = true;
  };
  sticker(top, "♥", "#ff5f98", .26, [-.43, .092, -.98], .35);
  sticker(top, "★", "#f2b705", .22, [.44, .092, -.3], -.3);
  sticker(top, "✿", "#e86fa8", .2, [.4, .092, -.96], .1);

  // a strap of beads trailing onto the desk, ending in a heart and a star
  ["#fff", "#ffb3cf", "#fff", "#8fe0e6", "#c9f06a", "#ffb3cf"].forEach((color, i) => {
    ball(phone, .055, color, [.54 + Math.sin(i * .8) * .12, .06, -.12 + i * .12], { outline: false });
  });
  sticker(phone, "♥", "#ff5f98", .34, [.58, .1, .66], -.2);
  sticker(phone, "★", "#f2b705", .3, [.74, .08, .46], .4);
}

function tower(drive) {
  for (const y of [.33, .99]) soft(drive, 1.75, .62, 1.5, CASING, [0, y, 0], { radius: .14 });
  box(drive, 1, .08, .05, "#151a24", [-.2, .33, .77], { outline: false });
  knob(drive, [.58, .33, .78]);
  soft(drive, 1.5, .5, .05, SCREEN, [0, .99, .76], { radius: .1, outline: false });
  picture(drive, 1.34, .42, texture(384, 120, (c, w, h) => {
    c.fillStyle = SCREEN;
    c.fillRect(0, 0, w, h);
    write(c, "say hello", w / 2, h * .4, 52, "#f6f4ec");
    write(c, "> help_", w / 2, h * .8, 34, "#ffb347", MONO);
  }), [0, .99, .79]);
}

/* ---------- surprises: small things to play with, deliberately not outlined ---------- */
let sky, sunlight, night = false, sound;
function surprise(x, z, action) {
  const g = group(x, z);
  g.userData.action = action;
  surprises.push(g);
  return g;
}

function lamp() {
  let bulb;
  const g = surprise(-5.1, -1.6, () => {
    night = !night;
    sky.intensity = night ? .35 : 1.7;
    sunlight.intensity = night ? .3 : 1.7;
    scene.background.set(night ? "#2a2a38" : "#ded3c4");
    wallArt.forEach(art => art.material.color.set(night ? "#4a4a63" : "#ffffff"));
    bulb.material.color.set(night ? "#55503f" : "#fff3bd");
    document.body.classList.toggle("night", night);
  });
  tube(g, .6, .68, .14, "#c4553a", [0, .08, 0]);
  tube(g, .05, .05, 2.5, "#c9ccd2", [0, 1.35, 0]);
  tube(g, .22, .7, .8, "#c4553a", [.3, 2.75, .15], { rotate: [-.25, 0, .4], sides: 6 });
  bulb = ball(g, .23, new THREE.MeshBasicMaterial({ color: "#fff3bd" }), [.45, 2.43, .24], { shadow: false });
}

// A mechanical key: a short burst of filtered noise, deeper for the big keys
let noise;
function clack(name) {
  sound ||= new AudioContext();
  sound.resume();
  if (!noise) {
    noise = sound.createBuffer(1, sound.sampleRate * .05, sound.sampleRate);
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sound.sampleRate * .006));
  }
  const source = sound.createBufferSource(), filter = sound.createBiquadFilter(), volume = sound.createGain();
  source.buffer = noise;
  filter.type = "bandpass";
  filter.frequency.value = (["", "enter", "return", "shift"].includes(name) ? 1100 : 2400) * (.9 + Math.random() * .2);
  filter.Q.value = 1.2;
  volume.gain.value = .5;
  source.connect(filter).connect(volume).connect(sound.destination);
  source.start();
}

// A tone that slides from one pitch to another
function slide(from, to, delay, length, loudness) {
  sound ||= new AudioContext();
  sound.resume();
  const tone = sound.createOscillator(), volume = sound.createGain(), start = sound.currentTime + delay;
  tone.frequency.setValueAtTime(from, start);
  tone.frequency.exponentialRampToValueAtTime(to, start + length);
  volume.gain.setValueAtTime(.001, start);
  volume.gain.exponentialRampToValueAtTime(loudness, start + .015);
  volume.gain.exponentialRampToValueAtTime(.001, start + length);
  tone.connect(volume).connect(sound.destination);
  tone.start(start);
  tone.stop(start + length);
}
function gulp() {
  slide(420, 110, 0, .13, .5);
  slide(130, 360, .15, .11, .45);
}

// The door opens on pitch black, then something in there stretches out and slams it
function cupboard(timber) {
  let busy = false;
  const g = surprise(0, 0, () => {
    if (busy) return;
    busy = true;
    const start = performance.now();
    const step = now => {
      const t = (now - start) / 1000;
      const open = t < .5 ? 1 - (1 - t / .5) ** 3 : t < 1.45 ? 1 : Math.max(0, 1 - ((t - 1.45) / .16) ** 2);
      door.rotation.y = -1.75 * open;
      const reach = Math.min(1, Math.max(0, (t - 1.05) / .35));
      arm.visible = hand.visible = reach > 0 && open > 0;
      // from deep inside to the free edge of the door
      const edge = new THREE.Vector3(2.6, .35, -.05).applyEuler(door.rotation).add(door.position);
      const tip = from.clone().lerp(edge, reach);
      const along = tip.clone().sub(from);
      arm.position.copy(from);
      arm.scale.y = along.length();
      arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.normalize());
      hand.position.copy(tip);
      if (t < 1.61) return requestAnimationFrame(step);
      busy = false;
      slide(140, 40, 0, .22, .8);
    };
    requestAnimationFrame(step);
    slide(190, 260, 0, .4, .08);
  });

  const black = new THREE.MeshBasicMaterial({ color: "#050406" });
  const inside = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.1), black);
  inside.position.set(-4.2, -2.15, 2.203);
  g.add(inside);
  const door = new THREE.Group();
  door.name = "door";
  door.position.set(-5.55, -2.15, 2.23);
  g.add(door);
  box(door, 2.7, 3.2, .06, timber, [1.35, 0, 0]);
  box(door, .1, .8, .12, "#d8d4c8", [2.45, .35, .09]);

  const from = new THREE.Vector3(-4.2, -2.2, 2.15);
  const shape = new THREE.CylinderGeometry(.09, .2, 1, 8).translate(0, .5, 0);
  const arm = new THREE.Mesh(shape, black);
  const hand = new THREE.Group();
  for (const [x, y, z, r] of [[0, 0, 0, .24], [.17, .17, 0, .1], [.24, 0, 0, .1], [.17, -.17, 0, .1]]) {
    const part = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), black);
    part.position.set(x, y, z);
    part.raycast = () => {};
    hand.add(part);
  }
  arm.raycast = () => {};
  arm.visible = hand.visible = false;
  g.add(arm, hand);
}

// Telephone tones: each key is a pair of frequencies
function dial(digit) {
  sound ||= new AudioContext();
  const index = "123456789*0#".indexOf(digit);
  for (const frequency of [[697, 770, 852, 941][Math.floor(index / 3)], [1209, 1336, 1477][index % 3]]) {
    const tone = sound.createOscillator(), volume = sound.createGain();
    tone.frequency.value = frequency;
    volume.gain.setValueAtTime(.09, sound.currentTime);
    volume.gain.exponentialRampToValueAtTime(.001, sound.currentTime + .25);
    tone.connect(volume).connect(sound.destination);
    tone.start();
    tone.stop(sound.currentTime + .25);
  }
}

function phone() {
  const g = surprise(-5, -.15, hit => {
    while (hit && !hit.userData.digit) hit = hit.parent;
    if (!hit) return;
    dial(hit.userData.digit);
    hit.position.y = .42;
    setTimeout(() => hit.position.y = .47, 140);
  });
  g.rotation.y = .3;
  soft(g, 1.5, .4, 1.35, "#56705a", [0, .22, 0], { radius: .16 });
  [..."123456789*0#"].forEach((digit, i) => {
    const key = box(g, .22, .09, .16, "#e9e3d0", [-.27 + (i % 3) * .27, .47, -.07 + Math.floor(i / 3) * .21], { outline: false });
    key.userData.digit = digit;
    picture(key, .17, .13, texture(64, 48, (c, w, h) => {
      c.fillStyle = "#e9e3d0";
      c.fillRect(0, 0, w, h);
      write(c, digit, w / 2, h / 2, 40, "#1c1e2c", MONO, "800");
    }), [0, .047, 0], [-Math.PI / 2, 0, 0]);
  });
  soft(g, 1.55, .22, .34, "#65806a", [0, .72, -.4]);
  for (const x of [-.65, .65]) soft(g, .45, .34, .48, "#65806a", [x, .59, -.4], { radius: .14 });
}

function headphones() {
  const music = $("#music"), audio = music.querySelector("audio");
  const toggle = () => audio.paused ? audio.play() : audio.pause();
  audio.addEventListener("play", () => music.hidden = false);
  for (const event of ["pause", "ended"]) audio.addEventListener(event, () => music.hidden = true);
  music.querySelector("button").addEventListener("click", toggle);

  const g = surprise(-5.15, 2.12, toggle);
  g.rotation.y = .22;
  const GREEN = "#9cc33b", SILVER = "#d3d8da", FOAM = "#26282e";
  const flat = [-Math.PI / 2, 0, 0];

  for (const side of [-1, 1]) {
    const x = side * .47;
    // foam pad underneath, then the green shell with its silver ring and vents
    tube(g, .33, .33, .15, FOAM, [x, .09, .14], { sides: 24 });
    tube(g, .29, .31, .11, GREEN, [x, .22, .14], { sides: 24 });
    ring(g, .205, .032, SILVER, [x, .285, .14], { rotate: flat });
    tube(g, .175, .175, .02, "#3a3d42", [x, .28, .14], { outline: false });
    tube(g, .115, .115, .05, SILVER, [x, .3, .14], { outline: false });
    picture(g, .15, .15, texture(96, 96, (c, w) => {
      c.fillStyle = SILVER;
      c.fillRect(0, 0, w, w);
      c.strokeStyle = c.fillStyle = "#1c1e2c";
      c.lineWidth = 7;
      c.beginPath();
      c.arc(48, 50, 24, Math.PI, 0);
      c.stroke();
      c.fillRect(19, 46, 13, 26);
      c.fillRect(64, 46, 13, 26);
    }), [x, .327, .14], flat);
    // yoke: an arm up to the band, a fork hugging the cup, the slider and the temple pad
    add(g, t => new THREE.TorusGeometry(.33, .045 + t, 6, 20, Math.PI * .85), GREEN, [x, .22, .14],
      { rotate: [-Math.PI / 2, 0, side > 0 ? -Math.PI * .2 : Math.PI * .35] });
    soft(g, .16, .09, .46, GREEN, [side * .53, .23, -.24], { radius: .04 });
    box(g, .09, .025, .2, "#1c1e2c", [side * .53, .29, -.25], { outline: false });
    box(g, .025, .02, .05, SILVER, [side * .53, .31, -.25], { outline: false, ink: false });
    soft(g, .14, .12, .24, FOAM, [side * .33, .15, -.34], { radius: .06 });
  }

  // two-part metal headband, lifted at the top
  const band = new THREE.Group();
  band.position.set(0, .23, -.42);
  band.rotation.x = .42;
  g.add(band);
  const strip = (inner, outer) => t => {
    const shape = new THREE.Shape();
    shape.absarc(0, 0, outer + t, 0, Math.PI);
    shape.absarc(0, 0, inner - t, Math.PI, 0, true);
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: .035 + t * 2, bevelEnabled: false, curveSegments: 32 });
    geometry.translate(0, 0, -.0175 - t);
    return geometry;
  };
  add(band, strip(.5, .57), SILVER, [0, 0, 0], { rotate: flat });
  for (const angle of [Math.PI * .28, Math.PI * .72]) {
    soft(band, .17, .08, .22, GREEN, [Math.cos(angle) * .535, .01, -Math.sin(angle) * .535], { rotate: [0, angle, 0], radius: .03 });
  }

  // cable from each cup, joining into one
  const cable = points => {
    const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
    add(g, t => new THREE.TubeGeometry(curve, 40, .016 + t, 6), "#1c1e2c", [0, 0, 0], { ink: false, outline: false });
  };
  cable([[-.47, .1, .45], [-.36, .025, .53], [-.1, .025, .43], [0, .025, .2]]);
  cable([[.47, .1, .45], [.36, .025, .53], [.1, .025, .43], [0, .025, .2]]);
  cable([[0, .025, .2], [-.06, .025, -.05], [.07, .025, -.3], [0, .025, -.5]]);

  // easier to click than the thin parts alone
  const hit = new THREE.Mesh(new THREE.BoxGeometry(1.6, .4, 1.3), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.set(0, .2, -.1);
  g.add(hit);
}

/* ---------- post-its: decoration only, so they never block a click ---------- */
function postits() {
  [
    ["ask why?", "#ffe27a", [.25, 4.55, -3.18], .07, .85],
    ["talk to\nusers!", "#ffb3c1", [1.35, 3.95, -3.18], -.1, .85],
    ["ship it", "#b9e3a0", [-5.05, 3.75, -3.18], -.08, .85],
    ["french\nclass 4pm", "#a9d8ee", [4.1, 1.95, -3.18], .1, .8],
    ["coffee\nfirst", "#ffe27a", [1.52, 2.75, .38], -.12, .58],
    ["stand-up\n9:30", "#a9d8ee", [-1.5, 1.45, .38], .1, .58],
    ["backlog!!", "#ffb3c1", [-4.55, -1.15, 2.29], .09, .8]
  ].forEach(([text, color, position, turn, size]) => {
    const map = texture(256, 256, g => {
      g.fillStyle = "#1c1e2c38";
      g.fillRect(26, 30, 216, 216);
      g.fillStyle = color;
      g.strokeStyle = "#1c1e2c";
      g.lineWidth = 4;
      g.beginPath();
      [[18, 18], [234, 18], [234, 196], [196, 234], [18, 234]].forEach(p => g.lineTo(...p));
      g.closePath();
      g.fill();
      g.stroke();
      g.fillStyle = "#00000022";
      g.beginPath();
      [[234, 196], [196, 234], [200, 198]].forEach(p => g.lineTo(...p));
      g.fill();
      g.fillStyle = "#f7f0e3bb";
      g.fillRect(88, 2, 76, 34);
      const lines = text.split("\n");
      lines.forEach((line, i) => write(g, line, 126, 134 + (i - (lines.length - 1) / 2) * 52, line.length > 8 ? 36 : 44, "#1d2a55", '"Marker", cursive', "400"));
    });
    const note = picture(scene, size, size, map, position, [0, 0, turn]);
    note.material.transparent = true;
    note.raycast = () => {};
    note.name = text;
    wallArt.push(note);
  });
}

/* ---------- camera: drag to orbit, right-drag or two fingers to move, scroll to zoom ---------- */
const home = { turn: innerWidth < innerHeight ? 0 : -.12, tilt: 1.14, zoom: 1, x: 0, y: 1 };
const view = { ...home };
const goal = { ...home };
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
function orbit(dx, dy) {
  goal.turn = clamp(goal.turn - dx * .006, -1.15, 1.15);
  goal.tilt = clamp(goal.tilt - dy * .005, .35, 1.47);
}
function pan(dx, dy) {
  goal.x = clamp(goal.x - dx * .012 * goal.zoom, -5, 5);
  goal.y = clamp(goal.y + dy * .012 * goal.zoom, -1.5, 3.5);
}
const zoom = factor => goal.zoom = clamp(goal.zoom * factor, .4, 1.5);
function placeCamera() {
  for (const key in view) view[key] += (goal[key] - view[key]) * (still ? 1 : .14);
  const fit = Math.max(1, camera.aspect < 1 ? 1.2 / camera.aspect : 1.5 / camera.aspect);
  const distance = 16.5 * fit * view.zoom;
  camera.position.set(
    view.x + distance * Math.sin(view.tilt) * Math.sin(view.turn),
    view.y + distance * Math.cos(view.tilt),
    distance * Math.sin(view.tilt) * Math.cos(view.turn));
  camera.lookAt(view.x, view.y, 0);
}

/* ---------- pointer ---------- */
const raycaster = new THREE.Raycaster();
const pointers = new Map();
let hovered, travelled = 0, windowOpen = false;

function objectAt(x, y) {
  raycaster.setFromCamera(new THREE.Vector2(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1), camera);
  const first = raycaster.intersectObjects(scene.children, true)[0]?.object;
  let owner = first;
  while (owner && !owner.userData.id && !owner.userData.action) owner = owner.parent;
  if (owner) owner.userData.hit = first;
  return owner;
}
function hover(object, x, y) {
  if (hovered && hovered !== object) hovered.userData.glow.visible = false;
  canvas.style.cursor = object ? "pointer" : "";
  hovered = object?.userData.id ? object : undefined;
  const tip = $("#tip");
  tip.hidden = !hovered;
  if (!hovered) return;
  object.userData.glow.visible = true;
  tip.textContent = object.userData.label;
  tip.style.left = x + "px";
  tip.style.top = y + "px";
}

canvas.addEventListener("contextmenu", e => e.preventDefault());
canvas.addEventListener("pointerdown", e => {
  if (!pointers.size) travelled = 0;
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener("pointermove", e => {
  const last = pointers.get(e.pointerId);
  if (!last) return hover(objectAt(e.clientX, e.clientY), e.clientX, e.clientY);
  const dx = e.clientX - last.x, dy = e.clientY - last.y;
  travelled += Math.abs(dx) + Math.abs(dy);
  if (pointers.size === 2) {
    const other = [...pointers].find(([id]) => id !== e.pointerId)[1];
    zoom(Math.hypot(last.x - other.x, last.y - other.y) / (Math.hypot(e.clientX - other.x, e.clientY - other.y) || 1));
    pan(dx / 2, dy / 2);
  } else if (e.buttons & 2 || e.shiftKey) pan(dx, dy);
  else orbit(dx, dy);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (travelled > 6) hover(null);
});
canvas.addEventListener("pointerup", e => {
  const single = pointers.size === 1;
  pointers.delete(e.pointerId);
  if (!single || travelled > 6 || e.button !== 0) return;
  const object = objectAt(e.clientX, e.clientY);
  if (object?.userData.action) object.userData.action(object.userData.hit);
  else if (object) {
    hover(null);
    location.hash = object.userData.id;
  }
});
canvas.addEventListener("pointercancel", e => pointers.delete(e.pointerId));
canvas.addEventListener("pointerleave", () => hover(null));
canvas.addEventListener("wheel", e => {
  e.preventDefault();
  zoom(Math.exp(e.deltaY * .001));
}, { passive: false });
addEventListener("keydown", e => {
  if (windowOpen) return;
  const moves = { ArrowLeft: [30, 0], ArrowRight: [-30, 0], ArrowUp: [0, 30], ArrowDown: [0, -30] };
  if (moves[e.key]) orbit(...moves[e.key]);
});
if (matchMedia("(pointer: coarse)").matches) $("#help span").textContent = "Swipe to look around · pinch to zoom · tap the objects";
$("#reset").addEventListener("click", () => Object.assign(goal, home));
document.addEventListener("windowchange", e => {
  windowOpen = e.detail;
  hover(null);
});

/* ---------- start ---------- */
async function start() {
  await Promise.all(['500 40px "Inconsolata"', '800 40px "Inconsolata"', '40px "Marker"'].map(font => document.fonts.load(font))).catch(() => {});
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.BasicShadowMap;

  sky = new THREE.HemisphereLight("#fff4dc", "#3a2c22", 1.7);
  scene.add(sky);
  const sun = sunlight = new THREE.DirectionalLight("#ffe7c2", 1.7);
  sun.position.set(5, 10, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -.0005;
  Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10 });
  scene.add(sun);

  room();
  decorations();
  lamp();
  phone();
  headphones();
  postits();
  scene.getObjectByName("door").attach(scene.getObjectByName("backlog!!"));
  clickable("about", "About me", 0, -.75, computer);
  keyboard(group(0, 1.65));
  clickable("next", "Where I'm going", 3, -1.55, tower);
  clickable("ask", "Ask my AI agent", 2.82, 1.72, mobile, [1.2, .7, 1.4]);
  clickable("work", "What I do", -3.25, -.45, pencils, [1.5, 2.8, 1.5]);
  clickable("projects", "Side quests", 4.75, 1.35, floppies);
  clickable("skills", "The keys I carry", -3.2, 1.15, keys, [1.8, .5, 2.2]);

  const resize = () => {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  };
  addEventListener("resize", resize);
  resize();

  let blink = true;
  renderer.setAnimationLoop(time => {
    if (windowOpen) return;
    const seconds = time / 1000;
    updateClock();
    if (!still) {
      for (const { mesh, speed } of lights) mesh.visible = !speed || Math.sin(seconds * speed * 3) > -.3;
      if (blink !== (time % 1000 < 500)) drawScreen(blink = !blink);
    }
    for (const object of objects) {
      const target = object === hovered ? .22 : 0;
      object.position.y += (target - object.position.y) * (still ? 1 : .18);
    }
    placeCamera();
    renderer.render(scene, camera);
  });
}

start().catch(error => {
  console.error(error);
  document.body.classList.add("no3d");
  $("#help").textContent = "3D isn't available in this browser. Use the buttons to open each section.";
});
