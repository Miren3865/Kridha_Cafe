/** The 3D product of every menu category, each in Kridha's own printed packaging. */
import {
  BoxGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Object3D,
  RepeatWrapping,
  SphereGeometry,
  TorusGeometry,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  TAU,
  add,
  canvasTexture,
  cherry,
  citrus,
  creamy,
  droplets,
  glass,
  grain,
  glossy,
  gold,
  lathe,
  leaf,
  mat,
  noise,
  paint,
  pouredSauce,
  printFlat,
  printRound,
  random,
  roughen,
  roundSlab,
  scatter,
  shell,
  straw,
  surface,
  swirl,
  wall,
} from './kit';
import type { ProductKind } from './views';

const BROWN = '#4a1a0b';
const CREAM = '#fff4dc';
const PAPER = '#f3e4cb';

/** Thick shake seen through the glass: marbled, with sauce clinging to the wall. */
const shakeTexture = (base: string, light: string, sauce: string, seed: number) => {
  const rnd = random(seed);
  return canvasTexture(512, 256, (c) => {
    c.scale(0.5, 0.5);
    const shade = c.createLinearGradient(0, 0, 0, 512);
    shade.addColorStop(0, light);
    shade.addColorStop(0.35, base);
    shade.addColorStop(1, base);
    c.fillStyle = shade;
    c.fillRect(0, 0, 1024, 512);
    c.filter = 'blur(4.5px)';
    for (let i = 0; i < 26; i++) {
      const x = rnd() * 1024;
      const y = rnd() * 512;
      c.strokeStyle = i % 2 ? light : sauce;
      c.globalAlpha = i % 2 ? 0.5 : 0.22;
      c.lineWidth = 10 + rnd() * 22;
      c.beginPath();
      c.moveTo(x - 130, y);
      c.bezierCurveTo(x - 40, y - 70, x + 40, y + 70, x + 130, y - 10);
      c.stroke();
    }
    c.filter = 'blur(0.8px)';
    c.globalAlpha = 0.95;
    c.fillStyle = sauce;
    c.fillRect(0, 0, 1024, 12);
    for (let i = 0; i < 13; i++) {
      const x = (i / 13) * 1024 + rnd() * 36;
      const w = 14 + rnd() * 24;
      // short in front and behind, where the logo is printed
      const behindLogo = Math.abs(((x / 1024 + 0.25) % 0.5) - 0.25) < 0.14;
      const len = behindLogo ? 40 + rnd() * 40 : 90 + rnd() * 250;
      c.beginPath();
      c.roundRect(x, -20, w, len, w / 2);
      c.fill();
      c.beginPath();
      c.ellipse(x + w / 2, len - 26, w * 0.66, w, 0, 0, TAU);
      c.fill();
    }
  });
};

const toppings = (g: Object3D, colors: string[], y: number, radius: number, height: number, count = 30) => {
  const rnd = random(7);
  scatter(
    g,
    roughen(new SphereGeometry(0.052, 8, 6), (x, b, z) => noise(x * 60, b * 60, z * 60) * 0.22),
    colors,
    count,
    (o) => {
      const t = rnd() * 0.55;
      const a = rnd() * TAU;
      const r = radius * (1 - t ** 1.25) ** 0.8 * 0.98;
      o.position.set(Math.sin(a) * r, y + t * height + 0.03, Math.cos(a) * r);
      o.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
      o.scale.set(0.7 + rnd() * 0.5, 0.6 + rnd() * 0.3, 0.9 + rnd() * 0.7);
    },
    mat('#ffffff', 0.6)
  );
};

/** Crisp rolled wafer. */
const wafer = (g: Object3D, x: number, y: number, z: number, tilt: number, length = 1) => {
  const map = canvasTexture(64, 64, (c) => {
    c.fillStyle = '#dca057';
    c.fillRect(0, 0, 64, 64);
    c.fillStyle = '#9c5b22';
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(20, 0);
    c.lineTo(64, 64);
    c.lineTo(44, 64);
    c.fill();
  });
  map.wrapS = map.wrapT = RepeatWrapping;
  map.repeat.set(1, 6);
  add(g, new CylinderGeometry(0.075, 0.075, length, 18, 1, true), new MeshStandardMaterial({ map, roughness: 0.65, side: DoubleSide }), x, y, z, -0.15, 0, tilt);
};

interface Shake {
  base: string;
  light: string;
  sauce: string;
  topping: string[];
  ink: string;
  cream?: string;
}

/** A tall glass of thick shake under piped cream. */
const shakeGlass = ({ base, light, sauce, topping, ink, cream }: Shake) => {
  const g = new Group();
  const body = new MeshPhysicalMaterial({ map: shakeTexture(base, light, sauce, 17), roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.15 });
  add(g, lathe([[0, -1.07], [0.36, -1.07], ...wall(0.395, -1.04, 0.575, 0.5), [0, 0.5]]), body, 0, 0, 0, 0, Math.PI); // seam at the back
  add(g, lathe([[0, -1.2], [0.4, -1.2], [0.435, -1.17], ...wall(0.44, -1.1, 0.62, 0.6), [0.632, 0.62], [0.615, 0.635]]), glass());
  add(g, new TorusGeometry(0.622, 0.014, 10, 64), glass('#ffffff', 0.35, 0.6), 0, 0.625, 0, Math.PI / 2);
  printRound(g, ink, 0.489, -0.66, 0.566, 0.06);
  droplets(g, 0.445, -1.05, 0.62, 0.56, 70);
  add(g, swirl(0.6, 0.78, 2.6, 9), creamy(cream), 0, 0.47);
  add(g, swirl(0.6, 0.78, 2.6, 9, 0.014), pouredSauce(sauce, 0.6), 0, 0.47);
  toppings(g, topping, 0.5, 0.6, 0.78);
  return g;
};

const thickshake = () => {
  const g = shakeGlass({ base: '#c99862', light: '#efd3a6', sauce: '#6b3512', topping: ['#8fae4a', '#d6a363', '#f0d6a4', '#b9783a'], ink: BROWN });
  straw(g, 0.32, 0.84, -0.22, 1.25);
  // almonds leaning on the cream
  const almond = mat('#a8662f', 0.6);
  [[-0.36, 0.8, 0.3, 0.5], [-0.14, 0.92, 0.36, -0.4], [0.28, 0.78, 0.42, 0.9]].forEach(([x, y, z, r]) =>
    add(g, new SphereGeometry(0.11, 16, 12), almond, x, y, z, 0.4, 0, r).scale.set(0.62, 1.1, 0.4)
  );
  return g;
};

const coco = () => {
  const g = shakeGlass({ base: '#4b2413', light: '#7d4a2c', sauce: '#1e0b04', topping: ['#2c1409', '#6f3f20', '#3a1c0d'], ink: CREAM });
  wafer(g, 0.32, 0.92, -0.2, -0.28, 1);
  wafer(g, 0.16, 0.95, -0.3, -0.14, 1);
  // a broken piece of chocolate bar
  const bar = new Group();
  const choco = glossy('#3b1a0c', 0.4);
  for (let i = 0; i < 2; i++)
    for (let k = 0; k < 3; k++) add(bar, new RoundedBoxGeometry(0.17, 0.17, 0.08, 2, 0.02), choco, i * 0.175, k * 0.175, 0);
  bar.position.set(-0.5, 0.72, 0.12);
  bar.rotation.set(-0.15, 0.25, 0.32);
  g.add(bar);
  return g;
};

const milkshake = () => {
  const g = shakeGlass({ base: '#f08fa0', light: '#ffc9cf', sauce: '#b3142f', topping: ['#e8486a', '#ffffff', '#ffd9de'], ink: '#ffffff' });
  straw(g, 0.32, 0.84, -0.22, 1.25);
  strawberry(g, -0.42, 0.78, 0.36, 0.17, 0.5);
  cherry(g, 0.02, 1.27, 0.02, 0.13);
  return g;
};

const strawberry = (g: Object3D, x: number, y: number, z: number, r: number, tilt: number) => {
  const s = new Group();
  const geo = surface(28, 22, (u, v) => {
    const a = u * TAU;
    const w = Math.sin(Math.PI * v ** 0.72) ** 0.75 * r * (0.94 + Math.sin(a * 14 + v * 40) * 0.015);
    return [Math.sin(a) * w, (v - 0.5) * r * 2.3, Math.cos(a) * w];
  });
  add(s, geo, glossy('#d3142b', 0.3));
  const rnd = random(9);
  scatter(s, new SphereGeometry(0.011, 6, 5), ['#f3d27a'], 46, (o) => {
    const v = 0.16 + rnd() * 0.72;
    const a = rnd() * TAU;
    const w = Math.sin(Math.PI * v ** 0.72) ** 0.75 * r * 0.97;
    o.position.set(Math.sin(a) * w, (v - 0.5) * r * 2.3, Math.cos(a) * w);
    o.scale.y = 1.6;
  });
  for (let i = 0; i < 6; i++) leaf(s, 0, r * 1.02, 0, (i / 6) * TAU, 0.1, r * 1.1, '#4a9a38');
  s.position.set(x, y, z);
  s.rotation.set(0.35, 0, tilt);
  g.add(s);
};

/** Kridha's own paper cup. */
const paperCup = (g: Object3D) => {
  const paper = new MeshStandardMaterial({ color: PAPER, roughness: 0.62, side: DoubleSide });
  add(g, lathe([[0, -1.14], [0.4, -1.14], [0.405, -1.2], [0.43, -1.2], ...wall(0.435, -1.17, 0.64, 0.42)]), paper);
  add(g, new TorusGeometry(0.645, 0.032, 12, 64), mat('#f8ecd6', 0.5), 0, 0.43, 0, Math.PI / 2);
  // printed band with a gold line
  add(g, lathe(wall(0.439, -1.17, 0.462, -0.99)), mat('#4a1a0b', 0.5));
  add(g, lathe(wall(0.464, -0.985, 0.468, -0.955)), gold());
  printRound(g, BROWN, 0.515, -0.66, 0.6, 0.1);
};

const classic = () => {
  const g = new Group();
  paperCup(g);
  add(g, swirl(0.63, 0.85, 2.7, 9), creamy('#fff0dc'), 0, 0.36);
  add(g, swirl(0.63, 0.85, 2.7, 9, 0.014), pouredSauce('#b8651b', 0.68, 12), 0, 0.36);
  toppings(g, ['#c98a3e', '#8d5220', '#e3b571'], 0.4, 0.63, 0.85, 44);
  // caramel biscuit
  const biscuit = new Group();
  add(biscuit, new RoundedBoxGeometry(0.42, 0.72, 0.075, 3, 0.03), mat('#b06a2a', 0.75));
  scatter(biscuit, new SphereGeometry(0.018, 6, 5), ['#8a4c19'], 15, (o, i) => {
    o.position.set(((i % 3) - 1) * 0.12, (Math.floor(i / 3) - 2) * 0.12, 0.034);
    o.scale.z = 0.5;
  });
  biscuit.position.set(-0.34, 0.98, -0.12);
  biscuit.rotation.set(-0.12, 0.2, 0.24);
  g.add(biscuit);
  straw(g, 0.32, 0.84, -0.22, 1.25);
  return g;
};

/** Ice cubes floating at the top and leaning on the glass. */
const ice = (g: Object3D, spots: number[][], tint = '#e8f6ff') => {
  const m = glass(tint, 0.13, 0.75, 0.3);
  m.flatShading = false;
  spots.forEach(([x, y, z, r]) => {
    add(g, new RoundedBoxGeometry(0.3, 0.3, 0.3, 3, 0.05), m, x, y, z, r, r * 1.7, r * 0.6).renderOrder = 2;
  });
};

const TOP_ICE = [[-0.22, 0.56, 0.2, 0.4], [0.17, 0.6, 0.2, 1.1], [0.02, 0.56, -0.24, 0.2], [0.3, 0.5, -0.1, 0.8]];

/** A tall tumbler of a clear, cold drink. `stops` are its colours from the bottom to the top. */
const tumbler = (stops: string[], opacity: number, ink: string) => {
  const g = new Group();
  const map = canvasTexture(8, 256, (c) => {
    const shade = c.createLinearGradient(0, 256, 0, 0);
    stops.forEach((s, i) => shade.addColorStop(i / (stops.length - 1), s));
    c.fillStyle = shade;
    c.fillRect(0, 0, 8, 256);
  });
  const liquid = new MeshPhysicalMaterial({ map, roughness: 0.12, clearcoat: 0.4, transparent: opacity < 1, opacity });
  liquid.emissive.set('#ffffff');
  liquid.emissiveMap = map;
  liquid.emissiveIntensity = 0.22; // light shining through the drink
  add(g, lathe([[0, -1.04], [0.44, -1.04], ...wall(0.455, -1.02, 0.55, 0.55)]), liquid).renderOrder = 1;
  const top = new MeshPhysicalMaterial({ color: stops[stops.length - 1], roughness: 0.08, transparent: opacity < 1, opacity });
  add(g, new CircleGeometry(0.55, 48), top, 0, 0.55, 0, -Math.PI / 2).renderOrder = 1;
  add(g, lathe([[0, -1.2], [0.46, -1.2], [0.49, -1.17], ...wall(0.492, -1.12, 0.612, 0.86), [0.618, 0.88], [0.6, 0.89]]), glass()).renderOrder = 2;
  add(g, new TorusGeometry(0.608, 0.015, 10, 64), glass('#ffffff', 0.35, 0.6), 0, 0.88, 0, Math.PI / 2).renderOrder = 2;
  printRound(g, ink, 0.522, -0.64, 0.569, 0.1);
  droplets(g, 0.5, -1.08, 0.61, 0.8, 130);
  return g;
};

const coffee = () => {
  const g = tumbler(['#2e1307', '#4a2410', '#6b3a1c', '#a8713f', '#f0dcb8', '#f6e6c9'], 1, CREAM);
  ice(g, TOP_ICE, '#fff3df');
  add(g, swirl(0.5, 0.62, 2.4, 9), creamy(), 0, 0.6);
  add(g, swirl(0.5, 0.62, 2.4, 9, 0.013), pouredSauce('#8a4a16', 0.55, 21), 0, 0.6);
  const bean = glossy('#3a1a0c', 0.4);
  const crease = mat('#140703', 0.8);
  [[-0.2, 0.93, 0.36, 0.5], [0.06, 1.04, 0.3, -0.5], [0.3, 0.88, 0.32, 0.2]].forEach(([x, y, z, r]) => {
    const b = new Group();
    add(b, new SphereGeometry(0.085, 16, 12), bean).scale.set(0.75, 1.05, 0.5);
    add(b, new BoxGeometry(0.012, 0.15, 0.02), crease, 0, 0, 0.038);
    b.position.set(x, y, z);
    b.rotation.set(-0.5, 0, r);
    g.add(b);
  });
  straw(g, 0.24, 0.72, -0.2, 1.4);
  return g;
};

const juice = () => {
  const g = tumbler(['#f07c05', '#fb9a12', '#ffb52e', '#ffc94f'], 1, '#ffffff');
  ice(g, TOP_ICE, '#fff4d6');
  citrus(g, '#f28a08', '#ffa621', -0.56, 0.88, 0.16, 0.37, 0.05, 0.3);
  leaf(g, 0.05, 0.68, 0.25, 0.4, 0.9, 0.5);
  leaf(g, 0.12, 0.68, 0.2, 1.6, 0.6, 0.45);
  straw(g, 0.24, 0.62, -0.2, 1.6);
  return g;
};

const mojito = () => {
  const g = tumbler(['#7fb52c', '#a8d356', '#d6edA0', '#eef8d0'], 0.62, '#ffffff');
  ice(g, [...TOP_ICE, [0.2, 0.22, 0.1, 0.7], [-0.2, 0.05, 0.05, 1.4], [0.1, -0.3, -0.1, 0.3]]);
  citrus(g, '#4f9a22', '#b5dc5c', -0.56, 0.88, 0.16, 0.36, 0.05, 0.3);
  citrus(g, '#4f9a22', '#b5dc5c', 0.2, -0.82, 0.16, 0.24, 0.1, 0.5);
  citrus(g, '#4f9a22', '#b5dc5c', -0.2, 0.36, 0.12, 0.26, 0.15, 0.1);
  for (let i = 0; i < 6; i++) leaf(g, 0.06, 0.72, 0.18, i * 1.05, 0.5 + (i % 2) * 0.6, 0.48);
  leaf(g, -0.28, -0.75, 0.2, 1.2, 0.8, 0.4);
  straw(g, 0.24, 0.62, -0.22, 1.6);
  return g;
};

const tea = () => {
  const g = tumbler(['#8a2f06', '#b8500e', '#d97a22', '#eda446'], 0.78, '#ffffff');
  ice(g, [...TOP_ICE, [0.2, 0.2, 0.1, 0.7], [-0.2, 0, 0.05, 1.4]], '#fff0d8');
  citrus(g, '#f4c20f', '#ffe05c', -0.56, 0.88, 0.16, 0.36, 0.05, 0.3);
  citrus(g, '#f4c20f', '#ffe05c', -0.16, 0.38, 0.14, 0.26, 0.15, 0.1);
  for (let i = 0; i < 4; i++) leaf(g, 0.08, 0.7, 0.2, i * 1.5, 0.6, 0.45);
  straw(g, 0.24, 0.62, -0.22, 1.6);
  return g;
};

const softy = () => {
  const g = new Group();
  const waffle = canvasTexture(256, 256, (c) => {
    c.fillStyle = '#d58f3e';
    c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4; i++)
      for (let k = 0; k < 4; k++) {
        const shade = c.createLinearGradient(i * 64, k * 64, i * 64 + 64, k * 64 + 64);
        shade.addColorStop(0, '#a5611f');
        shade.addColorStop(1, '#e0a558');
        c.fillStyle = shade;
        c.fillRect(i * 64 + 7, k * 64 + 7, 50, 50);
      }
  });
  waffle.wrapS = waffle.wrapT = RepeatWrapping;
  waffle.repeat.set(5, 3);
  waffle.rotation = Math.PI / 4;
  const cone = new MeshStandardMaterial({ map: waffle, bumpMap: waffle, bumpScale: 2, roughness: 0.6 });
  add(g, lathe(wall(0.05, -1.25, 0.5, 0.12, 20)), cone);
  add(g, new TorusGeometry(0.5, 0.055, 12, 48), cone, 0, 0.12, 0, Math.PI / 2);
  // paper sleeve around the cone
  add(g, lathe(wall(0.075, -1.24, 0.455, -0.06)), shell(PAPER, 0.6));
  add(g, lathe(wall(0.458, -0.065, 0.474, -0.02)), gold());
  printRound(g, BROWN, 0.31, -0.54, 0.425, -0.17);
  add(g, swirl(0.62, 1.3, 3.6), creamy('#fff2dc', 0.42), 0, 0.1);
  return g;
};

const gelato = () => {
  const g = new Group();
  const paper = new MeshStandardMaterial({ color: PAPER, roughness: 0.6, side: DoubleSide });
  add(g, lathe([[0, -1], [0.56, -1], [0.58, -1.03], ...wall(0.6, -1, 0.84, -0.02)]), paper);
  add(g, new TorusGeometry(0.845, 0.032, 12, 64), mat('#f8ecd6', 0.5), 0, -0.02, 0, Math.PI / 2);
  add(g, lathe(wall(0.604, -1, 0.626, -0.91)), mat(BROWN, 0.5));
  add(g, lathe(wall(0.628, -0.905, 0.634, -0.88)), gold());
  printRound(g, BROWN, 0.665, -0.76, 0.82, -0.1);
  const scoop = (color: string, deep: string, x: number, y: number, z: number, seed: number) => {
    const a = new Color(color);
    const b = new Color(deep);
    const geo = new SphereGeometry(0.46, 44, 32);
    roughen(geo, (px, py, pz) => {
      const skirt = py < -0.1 ? noise(px * 9 + seed, 1, pz * 9) * 0.04 + 0.03 : 0;
      return noise(px * 7 + seed, py * 11, pz * 7) * 0.03 + noise(px * 26, py * 34 + seed, pz * 26) * 0.018 + skirt;
    });
    paint(geo, (px, py, pz, out) => out.lerpColors(b, a, 0.6 + noise(px * 12 + seed, py * 26, pz * 12) * 0.4));
    const m = grain(creamy('#ffffff', 0.6), 1.6) as MeshPhysicalMaterial;
    m.vertexColors = true;
    m.emissive.set(color).multiplyScalar(0.07);
    add(g, geo, m, x, y, z);
  };
  scoop('#b5cf83', '#8fae58', -0.36, 0.12, 0.22, 1);
  scoop('#c4284b', '#8f1230', 0.38, 0.12, 0.2, 2);
  scoop('#fff0d2', '#f0d7a8', 0, 0.12, -0.36, 3);
  scoop('#5b2d18', '#34160a', 0, 0.62, 0.05, 4);
  wafer(g, 0.4, 0.88, -0.22, -0.32, 0.95);
  wafer(g, 0.26, 0.92, -0.3, -0.18, 0.95);
  leaf(g, -0.04, 1.04, 0.1, -0.7, 0.5, 0.42);
  leaf(g, -0.04, 1.04, 0.1, 0.9, 0.6, 0.4);
  return g;
};

const food = () => {
  const g = new Group();
  const rnd = random(5);
  const b = new Group();
  const crust = new Color('#8a4312');
  const gold1 = new Color('#cf9148');
  const pale = new Color('#f2dcb2');
  const baked = new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.4 });
  grain(baked, 0.5);
  const base = roundSlab(0.71, 0.26, 0.09);
  paint(base, (_x, y, _z, out) => out.lerpColors(gold1, pale, y > 0.1 ? 1 : 0.1));
  add(b, base, baked, 0, -0.5);
  add(b, roughen(roundSlab(0.74, 0.19, 0.07, 72), (x, y, z) => noise(x * 14, y * 14, z * 14) * 0.035), grain(mat('#3f1e10', 0.75), 5), 0, -0.28);
  // melted cheese: the corners hang down over the patty
  const cheese = surface(18, 18, (u, v) => {
    const x = (u - 0.5) * 1.32;
    const z = (v - 0.5) * 1.32;
    const out = Math.max(0, Math.hypot(x, z) - 0.68);
    return [x * (1 - out * 0.25), -out * 1.15, z * (1 - out * 0.25)];
  });
  const melted = glossy('#f9b208', 0.4);
  melted.side = DoubleSide;
  add(b, cheese, melted, 0, -0.17, 0, 0, 0.5);
  [[-0.24, 0.18], [0.26, 0.2], [0, -0.28]].forEach(([x, z]) => add(b, roundSlab(0.4, 0.09, 0.03), glossy('#d42c1c', 0.25), x, -0.1, z));
  const lettuce = surface(220, 8, (u, v) => {
    const a = u * TAU;
    const r = 0.42 + v * (0.36 + Math.sin(a * 5) * 0.03 + Math.sin(a * 23) * 0.012);
    const wave = Math.sin(a * 14 + Math.sin(a * 3)) * 0.05 + Math.sin(a * 29 + 1) * 0.018;
    return [Math.sin(a) * r, wave * v - v * v * 0.04, Math.cos(a) * r];
  });
  const greens = mat('#5fa832', 0.5);
  greens.side = DoubleSide;
  add(b, lettuce, greens, 0, 0.02);
  const crown = lathe([[0, 0], [0.66, 0], [0.73, 0.04], [0.755, 0.12], [0.735, 0.24], [0.66, 0.38], [0.52, 0.5], [0.34, 0.575], [0.15, 0.61], [0, 0.615]], 0, TAU, 64);
  paint(crown, (_x, y, _z, out) => out.lerpColors(gold1, crust, Math.min(1, y * 1.5)));
  add(b, crown, baked, 0, 0.06);
  scatter(b, new SphereGeometry(0.03, 10, 8), ['#fff1cf', '#f7deb0'], 58, (o) => {
    const a = rnd() * TAU;
    const r = Math.sqrt(rnd()) * 0.66;
    o.position.set(Math.cos(a) * r, 0.06 + 0.615 * (1 - (r / 0.765) ** 3) ** 0.62, Math.sin(a) * r);
    o.scale.set(1.5, 0.6, 0.85);
    o.rotation.y = rnd() * 3;
  });
  b.position.set(-0.38, -0.28, 0.32);
  b.scale.setScalar(1.08);
  g.add(b);

  const box = new Group();
  const card = new MeshStandardMaterial({ color: PAPER, roughness: 0.6, side: DoubleSide });
  // carton: front, back and sides, with the curved opening
  const side = (z0: number, z1: number, dip: number) =>
    surface(16, 8, (u, v) => {
      const x = (u - 0.5) * 2;
      const top = 0.12 - dip * (1 - x * x);
      const y = -0.95 + v * (top + 0.95);
      const w = 0.34 + ((y + 0.95) / 1.1) * 0.14;
      return [x * w, y, z0 + ((z1 - z0) * (y + 0.95)) / 1.1];
    });
  add(box, side(0.13, 0.2, 0.24), card);
  add(box, side(-0.13, -0.2, -0.16), card);
  for (const s of [-1, 1])
    add(
      box,
      surface(4, 6, (u, v) => [s * (0.34 + v * 0.136), -0.95 + v * 1.07, (u - 0.5) * 2 * (0.13 + v * 0.068)]),
      card
    );
  printFlat(box, BROWN, 0.6, 0, -0.5, 0.176, -0.06);
  scatter(box, new RoundedBoxGeometry(0.085, 1, 0.085, 2, 0.015), ['#f6c34a', '#eeb03a', '#fbd471', '#e7a02e'], 24, (o) => {
    o.position.set((rnd() - 0.5) * 0.72, 0 + rnd() * 0.26, (rnd() - 0.5) * 0.26);
    o.rotation.set((rnd() - 0.5) * 0.25, rnd(), -o.position.x * 0.55 + (rnd() - 0.5) * 0.16);
  }, mat('#ffffff', 0.5));
  box.position.set(0.72, 0.02, -0.3);
  box.rotation.y = -0.16;
  g.add(box);
  return g;
};

/** A low printed paper tray; the logo is on its front side. */
const tray = (g: Object3D, w: number, d: number, h: number, y: number, color: string, ink: string, rim = false) => {
  const card = shell(color, 0.58);
  const lean = 0.14;
  for (const turn of [0, 1, 2, 3]) {
    const half = turn % 2 ? d / 2 : w / 2;
    const out = turn % 2 ? w / 2 : d / 2;
    const geo = surface(1, 4, (u, v) => [(u - 0.5) * 2 * (half + v * lean), v * h, out + v * lean]);
    add(g, geo, card, 0, y, 0, 0, (turn * Math.PI) / 2);
    if (rim) add(g, new BoxGeometry((half + lean) * 2, 0.025, 0.025), gold(), ...edge(turn, out + lean, y + h), 0, (turn * Math.PI) / 2);
  }
  add(g, new BoxGeometry(w, 0.03, d), card, 0, y, 0);
  printFlat(g, ink, h * 1.16, 0, y + h * 0.48, d / 2 + lean * 0.5 + 0.012, Math.atan(lean / h));
};

const edge = (turn: number, out: number, y: number): [number, number, number] => {
  const a = (turn * Math.PI) / 2;
  return [Math.sin(a) * out, y, Math.cos(a) * out];
};

const brownie = () => {
  const g = new Group();
  const rnd = random(3);
  tray(g, 1.7, 1.15, 0.52, -0.92, PAPER, BROWN, true);
  const crumb = (w: number, h: number, d: number) =>
    roughen(new RoundedBoxGeometry(w, h, d, 5, 0.05), (x, y, z) => noise(x * 17, y * 17, z * 17) * 0.03 + noise(x * 41, y * 41, z * 41) * 0.012);
  const cake = grain(mat('#33180c', 0.9), 7);
  const crackle = grain(glossy('#4a2614', 0.5), 4) as MeshPhysicalMaterial;
  crackle.clearcoat = 0.35;
  const block = (x: number, y: number, z: number, turn: number) => {
    const b = new Group();
    add(b, crumb(0.98, 0.42, 0.78), cake);
    add(b, roughen(new RoundedBoxGeometry(1, 0.06, 0.8, 4, 0.025), (px, py, pz) => noise(px * 20, py, pz * 20) * 0.03), crackle, 0, 0.21);
    b.position.set(x, y, z);
    b.rotation.y = turn;
    g.add(b);
  };
  block(-0.3, -0.56, 0.02, 0.15);
  block(0.42, -0.5, -0.06, -0.3);
  block(0.02, -0.12, -0.02, 0.5);
  const scoop = roughen(new SphereGeometry(0.4, 40, 30), (x, y, z) => noise(x * 8, y * 12, z * 8) * 0.035 + noise(x * 28, y * 34, z * 28) * 0.015);
  add(g, scoop, creamy('#fff1d8'), 0, 0.42);
  // warm chocolate running over the ice cream
  const sauce = surface(90, 30, (u, v) => {
    const a = u * TAU;
    const reach = 1.05 + Math.sin(a * 3 + 1) * 0.25 + Math.sin(a * 7) * 0.28;
    const t = (1 - v) * reach;
    const r = 0.425 + Math.sin(Math.min(1, (1 - v) * 1.02) * Math.PI) * 0.012;
    return [Math.sin(a) * Math.sin(t) * r, Math.cos(t) * r, Math.cos(a) * Math.sin(t) * r];
  });
  add(g, sauce, glossy('#210c04', 0.15), 0, 0.42);
  scatter(g, new SphereGeometry(0.075, 10, 8), ['#d9a15b', '#c48642', '#eccb93'], 20, (o, i) => {
    const a = rnd() * TAU;
    if (i < 8) {
      const t = 0.3 + rnd() * 0.6;
      o.position.set(Math.sin(a) * Math.sin(t) * 0.44, 0.42 + Math.cos(t) * 0.44, Math.cos(a) * Math.sin(t) * 0.44);
    } else o.position.set(Math.sin(a) * 0.42, 0.13, Math.cos(a) * 0.3);
    o.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
    o.scale.set(0.7, 1.1, 0.25);
  });
  cherry(g, 0, 0.94, 0, 0.13);
  return g;
};

const sweet = () => {
  const g = new Group();
  tray(g, 1.8, 1.2, 0.54, -0.86, BROWN, '#f0c766', true);
  const rnd = random(8);
  // kaju katri: diamonds with silver leaf
  const silver = canvasTexture(128, 128, (c) => {
    c.fillStyle = '#f1e2c4';
    c.fillRect(0, 0, 128, 128);
    c.filter = 'blur(2px)';
    for (let i = 0; i < 70; i++) {
      c.fillStyle = `rgba(${i % 2 ? '255,255,255' : '190,196,204'},${0.35 + rnd() * 0.4})`;
      c.fillRect(rnd() * 120, rnd() * 120, 8 + rnd() * 26, 5 + rnd() * 18);
    }
  });
  const top = new MeshPhysicalMaterial({ map: silver, roughness: 0.25, metalness: 0.45 });
  const body = creamy('#f4e4c4', 0.5);
  const diamond = new CylinderGeometry(0.3, 0.3, 0.12, 4);
  const katri = (x: number, y: number, z: number, turn: number, tilt = 0) => {
    const holder = new Group();
    add(holder, diamond, [body, top, body]).scale.set(1.25, 1, 0.82);
    holder.position.set(x, y, z);
    holder.rotation.set(tilt, turn, 0);
    g.add(holder);
  };
  for (let layer = 0; layer < 2; layer++)
    for (let i = 0; i < 5 - layer; i++) katri(-0.66 + (i + layer / 2) * 0.33, -0.28 + layer * 0.17, 0.34 - layer * 0.17, 0, 0.75);
  // penda, pressed in the middle, with pistachio
  const penda = grain(creamy('#c99a5b', 0.75), 2.5);
  const pista = mat('#7aa63c', 0.6);
  [[-0.6, 0.06, -0.3], [-0.15, 0.08, -0.34], [0.3, 0.06, -0.32], [0.72, 0.02, -0.26], [0.08, 0.34, -0.36], [-0.37, 0.32, -0.34], [0.52, 0.3, -0.34]].forEach(([x, y, z], n) => {
    const geo = surface(40, 18, (u, v) => {
      const a = u * TAU;
      const r = Math.sin(v * Math.PI) ** 0.6 * 0.245 * (1 + Math.abs(Math.sin(a * 6)) * 0.03);
      return [Math.sin(a) * r, -Math.cos(v * Math.PI) * 0.145 - Math.exp(-((1 - v) ** 2) * 30) * 0.06, Math.cos(a) * r];
    });
    add(g, geo, penda, x, y, z, 0.25, n);
    for (let k = 0; k < 3; k++) add(g, new SphereGeometry(0.034, 8, 6), pista, x + Math.cos(k * 2 + n) * 0.05, y + 0.13, z + 0.03 + Math.sin(k * 2 + n) * 0.05).scale.set(1.5, 0.7, 0.8);
  });
  return g;
};

/** Glazed bowl with a gold rim and the logo in front. */
const bowl = (color: string, ink: string) => {
  const g = new Group();
  const glaze = glossy(color, 0.3);
  glaze.side = DoubleSide;
  add(
    g,
    lathe([[0, -0.92], [0.46, -0.92], [0.5, -0.9], [0.5, -0.84], ...wall(0.62, -0.78, 1.02, 0.0, 10), [1.06, 0.1], [1.03, 0.12], [0.96, 0], [0.6, -0.4], [0, -0.45]]),
    glaze
  );
  add(g, new TorusGeometry(1.045, 0.022, 10, 80), gold(), 0, 0.115, 0, Math.PI / 2);
  printRound(g, ink, 0.69, -0.69, 1.01, -0.06);
  return g;
};

/** Places one piece of a heap inside a bowl. */
const heap = (rnd: () => number, o: Object3D, top: number, spread = 0.92) => {
  const r = Math.sqrt(rnd()) * spread;
  const a = rnd() * TAU;
  o.position.set(Math.cos(a) * r, 0.04 + (1 - (r / 0.95) ** 2) * top, Math.sin(a) * r);
  o.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
};

const salad = () => {
  const g = bowl('#1f4a3a', '#f3cf7a');
  const rnd = random(11);
  const o = new Object3D();
  add(g, new SphereGeometry(0.9, 32, 14, 0, TAU, 0, Math.PI / 2), mat('#4f9a34', 0.7), 0, 0).scale.y = 0.4;
  for (let i = 0; i < 54; i++) {
    heap(rnd, o, 0.36);
    // from the middle outwards, like leaves thrown on a heap
    const out = Math.atan2(o.position.x, o.position.z) + (rnd() - 0.5);
    leaf(g, o.position.x * 0.72, o.position.y, o.position.z * 0.72, out, rnd() * 0.45 - 0.1, 0.52 + rnd() * 0.2, ['#86cf4e', '#57ad3c', '#b9e070', '#6fbf46'][i % 4]);
  }
  [[0.08, 0.44, 0.6], [-0.42, 0.5, 0.38], [0.55, 0.42, 0.42], [-0.02, 0.68, 0.05], [-0.62, 0.42, -0.1], [0.42, 0.58, -0.2]].forEach(([x, y, z]) =>
    add(g, new SphereGeometry(0.155, 24, 18), glossy('#d8231b', 0.2), x, y, z).scale.y = 0.92
  );
  const olive = glossy('#2b2030', 0.25);
  [[0.32, 0.5, 0.56], [-0.16, 0.6, 0.4], [-0.3, 0.64, 0]].forEach(([x, y, z], i) => add(g, new TorusGeometry(0.075, 0.042, 10, 22), olive, x, y, z, 1.1, i, 0));
  const feta = creamy('#fffaf0', 0.75);
  [[-0.2, 0.46, 0.64], [0.28, 0.66, 0.22], [-0.4, 0.62, 0.1], [0.72, 0.42, 0.1], [0.08, 0.7, -0.26]].forEach(([x, y, z], i) =>
    add(g, roughen(new RoundedBoxGeometry(0.21, 0.19, 0.2, 4, 0.03), (a, b, c) => noise(a * 30, b * 30, c * 30) * 0.05), feta, x, y, z, i, i * 2, i)
  );
  const cucumber = canvasTexture(128, 128, (c) => {
    c.fillStyle = '#2f7a33';
    c.fillRect(0, 0, 128, 128);
    c.fillStyle = '#d9efb4';
    c.beginPath();
    c.arc(64, 64, 57, 0, TAU);
    c.fill();
    c.fillStyle = '#f3fbdc';
    for (let i = 0; i < 9; i++) {
      c.beginPath();
      c.ellipse(64 + Math.cos((i / 9) * TAU) * 26, 64 + Math.sin((i / 9) * TAU) * 26, 11, 5, (i / 9) * TAU, 0, TAU);
      c.fill();
    }
  });
  const face = new MeshPhysicalMaterial({ map: cucumber, roughness: 0.3, clearcoat: 0.5 });
  [[-0.66, 0.36, 0.5, 0.9, 0.3], [-0.5, 0.42, 0.62, 1.1, 0.1], [0.62, 0.38, 0.58, 1, -0.4]].forEach(([x, y, z, rx, rz]) =>
    add(g, new CylinderGeometry(0.2, 0.2, 0.05, 30), [mat('#2f7a33'), face, face], x, y, z, rx, 0, rz)
  );
  return g;
};

const farali = () => {
  const g = bowl('#fbf1de', BROWN);
  const rnd = random(19);
  add(g, new SphereGeometry(0.93, 36, 16, 0, TAU, 0, Math.PI / 2), creamy('#f1e0bb', 0.6), 0, 0.02).scale.y = 0.42;
  // sago pearls: wet and half clear
  const pearl = new MeshPhysicalMaterial({ roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.1 });
  pearl.emissive.set('#2b2415');
  scatter(g, new SphereGeometry(0.068, 9, 7), ['#fffaf0', '#f9edd2', '#fff6e4', '#f3e2b8'], 420, (o) => heap(rnd, o, 0.42), pearl);
  scatter(g, new SphereGeometry(0.088, 12, 9), ['#b5682b', '#8f4a1a', '#c9803d'], 34, (o) => {
    heap(rnd, o, 0.47);
    o.scale.set(0.8, 1.1, 0.8);
  }, mat('#ffffff', 0.45));
  scatter(g, new RoundedBoxGeometry(0.2, 0.2, 0.2, 3, 0.04), ['#f3c44c', '#e8ac34'], 13, (o) => heap(rnd, o, 0.48, 0.75), mat('#ffffff', 0.5));
  for (let i = 0; i < 9; i++) leaf(g, Math.sin(i * 2.2) * 0.4, 0.42, Math.cos(i * 2.2) * 0.4, i * 2.4, 0.5, 0.3, '#4da63b');
  citrus(g, '#f4c20f', '#ffe05c', 0.55, 0.46, 0.34, 0.26, -0.5, 0.2);
  return g;
};

/** A coffee cup on its saucer. */
const cup = () => {
  const g = new Group();
  const china = glossy('#fffaf0', 0.25);
  china.side = DoubleSide;
  add(g, lathe([[0, -0.72], [0.5, -0.74], [0.95, -0.66], [1.15, -0.54], [1.16, -0.51], [1.13, -0.5], [0.5, -0.62], [0, -0.62]]), china);
  add(g, new TorusGeometry(1.15, 0.016, 8, 72), gold(), 0, -0.51, 0, Math.PI / 2);
  add(g, lathe([[0, -0.6], [0.38, -0.6], [0.4, -0.55], [0.54, -0.36], ...wall(0.62, -0.2, 0.72, 0.4), [0.69, 0.42], [0.58, -0.1], [0, -0.2]]), china);
  add(g, new TorusGeometry(0.706, 0.02, 10, 64), gold(), 0, 0.415, 0, Math.PI / 2);
  add(g, new TorusGeometry(0.24, 0.058, 14, 36), china, 0.86, 0.06).scale.y = 1.15;
  printRound(g, BROWN, 0.615, -0.22, 0.712, 0.33);
  const latte = canvasTexture(256, 256, (c) => {
    const shade = c.createRadialGradient(128, 128, 40, 128, 128, 128);
    shade.addColorStop(0, '#9a5f30');
    shade.addColorStop(1, '#6b3716');
    c.fillStyle = shade;
    c.fillRect(0, 0, 256, 256);
    c.filter = 'blur(1.5px)';
    for (let i = 0; i < 5; i++) {
      const s = 1 - i * 0.19;
      c.fillStyle = i % 2 ? '#8a5228' : '#fbebcf';
      c.beginPath();
      c.moveTo(128, 128 + 82 * s);
      c.bezierCurveTo(128 - 112 * s, 128 + 6 * s, 128 - 78 * s, 128 - 84 * s, 128, 128 - 34 * s);
      c.bezierCurveTo(128 + 78 * s, 128 - 84 * s, 128 + 112 * s, 128 + 6 * s, 128, 128 + 82 * s);
      c.fill();
    }
  });
  add(g, new CircleGeometry(0.675, 48), new MeshPhysicalMaterial({ map: latte, roughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.2 }), 0, 0.31, 0, -Math.PI / 2);
  return g;
};

export const PRODUCTS: Record<ProductKind, () => Group> = {
  thickshake,
  coco,
  classic,
  milkshake,
  softy,
  gelato,
  coffee,
  juice,
  mojito,
  tea,
  salad,
  food,
  brownie,
  sweet,
  farali,
  cup,
};
