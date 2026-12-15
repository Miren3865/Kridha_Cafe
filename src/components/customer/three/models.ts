/** Every 3D model of the customer website, built in code: there are no model files to download. */
import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  LatheGeometry,
  Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  RepeatWrapping,
  SphereGeometry,
  SRGBColorSpace,
  TextureLoader,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three';
import type { ProductKind, StageView } from './views';

const TAU = Math.PI * 2;

/** `time` = seconds since the model appeared, `half` = half the visible width. */
export interface Model {
  object: Group;
  update?: (time: number, half: number) => void;
  /** Wide scenes do not spin as a whole when they appear. */
  wide?: boolean;
}

const mat = (color: string, roughness = 0.5, metalness = 0) => new MeshStandardMaterial({ color, roughness, metalness });
const shell = (color: string, roughness = 0.3, metalness = 0) =>
  new MeshStandardMaterial({ color, roughness, metalness, side: DoubleSide });
const glass = (color = '#ffffff', opacity = 0.26) =>
  new MeshStandardMaterial({
    color,
    roughness: 0.04,
    transparent: true,
    opacity,
    depthWrite: false,
    side: DoubleSide,
    envMapIntensity: 1.8,
  });

const gold = () => mat('#dba83c', 0.24, 0.9);
const cream = () => mat('#fff6e4', 0.55);

const add = (g: Object3D, geo: BufferGeometry, m: Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
  const mesh = new Mesh(geo, m);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  g.add(mesh);
  return mesh;
};

const lathe = (points: [number, number][]) => new LatheGeometry(points.map(([x, y]) => new Vector2(x, y)), 40);

/** The same "random" layout every time. */
const random = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const canvasTexture = (size: number, draw: (c: CanvasRenderingContext2D) => void) => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  draw(canvas.getContext('2d')!);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
};

/** Many small pieces (nuts, pearls, confetti) drawn in one go. */
const scatter = (
  g: Object3D,
  geo: BufferGeometry,
  colors: string[],
  count: number,
  place: (o: Object3D, i: number) => void,
  roughness = 0.5
) => {
  const mesh = new InstancedMesh(geo, mat('#ffffff', roughness), count);
  const o = new Object3D();
  const color = new Color();
  for (let i = 0; i < count; i++) {
    o.position.set(0, 0, 0);
    o.rotation.set(0, 0, 0);
    o.scale.setScalar(1);
    place(o, i);
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
    mesh.setColorAt(i, color.set(colors[i % colors.length]));
  }
  mesh.frustumCulled = false;
  g.add(mesh);
  return mesh;
};

/** Soft-serve or whipped cream: a tube winding up a cone. */
const swirl = (g: Object3D, m: Material, y: number, radius: number, height: number, turns = 3.2, thick = 0.17) => {
  const points: Vector3[] = [];
  for (let i = 0; i <= 60; i++) {
    const t = i / 60;
    const a = t * turns * TAU;
    const r = (radius - thick * 0.6) * (1 - t) ** 0.9;
    points.push(new Vector3(Math.cos(a) * r, y + t * height, Math.sin(a) * r));
  }
  add(g, new TubeGeometry(new CatmullRomCurve3(points), 110, thick, 10), m);
  add(g, new ConeGeometry(radius * 0.8, height, 20), m, 0, y + height / 2 - 0.04);
  add(g, new ConeGeometry(thick * 0.95, thick * 2.2, 14), m, 0, y + height + thick * 0.9);
};

const straw = (g: Object3D, color: string, x: number, y: number, length: number) => {
  const texture = canvasTexture(64, (c) => {
    c.fillStyle = '#fffaf0';
    c.fillRect(0, 0, 64, 64);
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(32, 0);
    c.lineTo(64, 64);
    c.lineTo(32, 64);
    c.fill();
  });
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(1, 7);
  const m = new MeshStandardMaterial({ map: texture, roughness: 0.4, side: DoubleSide });
  add(g, new CylinderGeometry(0.06, 0.06, length, 14, 1, true), m, x, y, -0.08, 0.08, 0, -0.2);
};

const citrus = (g: Object3D, rind: string, flesh: string, x: number, y: number, z: number, turn: number, r: number) => {
  const face = canvasTexture(128, (c) => {
    c.fillStyle = '#fff7df';
    c.fillRect(0, 0, 128, 128);
    c.fillStyle = flesh;
    for (let i = 0; i < 8; i++) {
      c.beginPath();
      c.moveTo(64, 64);
      c.arc(64, 64, 54, (i / 8) * TAU + 0.07, ((i + 1) / 8) * TAU - 0.07);
      c.fill();
    }
  });
  const side = new MeshStandardMaterial({ map: face, roughness: 0.35 });
  const mesh = new Mesh(new CylinderGeometry(r, r, 0.07, 28), [mat(rind, 0.4), side, side]);
  mesh.position.set(x, y, z);
  mesh.rotation.set(Math.PI / 2, 0, turn);
  g.add(mesh);
};

const leaf = (g: Object3D, x: number, y: number, z: number, ry: number, rz: number, s = 1, color = '#3f9b3a') => {
  add(g, new SphereGeometry(0.22, 14, 8), mat(color), x, y, z, 0, ry, rz).scale.set(s, 0.14 * s, 0.55 * s);
};

const sundae = (liquid: string, sauce: string, topping: string[], strawColor: string) => {
  const g = new Group();
  add(g, lathe([[0, -0.92], [0.31, -0.86], [0.45, -0.2], [0.575, 0.5], [0, 0.5]]), mat(liquid, 0.42));
  // sauce running down inside the glass
  const sauceMat = mat(sauce, 0.25);
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * TAU;
    const drop = 0.5 + (k % 3) * 0.28;
    const line = [0, 0.5, 1].map((t) => {
      const y = 0.5 - t * drop;
      const r = 0.457 + (y + 0.2) * 0.18;
      return new Vector3(Math.cos(a + t * 0.35) * r, y, Math.sin(a + t * 0.35) * r);
    });
    add(g, new TubeGeometry(new CatmullRomCurve3(line), 12, 0.05, 8), sauceMat);
  }
  add(
    g,
    lathe([[0, -1.2], [0.47, -1.2], [0.47, -1.14], [0.18, -1.07], [0.18, -0.99], [0.35, -0.9], [0.5, -0.2], [0.63, 0.56], [0.67, 0.6]]),
    glass()
  );
  swirl(g, cream(), 0.56, 0.56, 0.5);
  const rnd = random(7);
  scatter(g, new BoxGeometry(0.07, 0.05, 0.1), topping, 26, (o) => {
    const t = rnd() * 0.75;
    const a = rnd() * TAU;
    const r = 0.54 * (1 - t) + 0.07;
    o.position.set(Math.cos(a) * r, 0.68 + t * 0.5, Math.sin(a) * r);
    o.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
  });
  add(g, new SphereGeometry(0.14, 20, 16), mat('#c2182b', 0.18), 0.02, 1.34, 0.04);
  straw(g, strawColor, 0.38, 0.85, 1.5);
  return g;
};

const tumbler = (liquid: string, opts: { top?: string; ice?: boolean; clear?: boolean; straw: string }) => {
  const g = new Group();
  const body = mat(liquid, 0.2);
  if (opts.clear) {
    body.transparent = true;
    body.opacity = 0.72;
  }
  add(g, lathe([[0, -1.1], [0.46, -1.1], [0.52, 0], [0.555, 0.55], [0, 0.55]]), body);
  if (opts.top) add(g, lathe([[0.5, -0.1], [0.53, 0.2], [0.56, 0.58], [0, 0.6]]), mat(opts.top, 0.4));
  if (opts.ice) {
    const ice = glass('#f4fbff', 0.55);
    const cubes = [
      [-0.2, 0.6, 0.15, 0.4],
      [0.16, 0.62, 0.2, 1.1],
      [0.02, 0.58, -0.22, 0.2],
      [0.16, 0.2, 0.2, 0.7],
      [-0.18, -0.08, 0.2, 1.4],
    ];
    cubes.forEach(([x, y, z, r]) => add(g, new BoxGeometry(0.28, 0.28, 0.28), ice, x, y, z, r, r * 1.7, r));
  }
  add(g, lathe([[0, -1.2], [0.52, -1.2], [0.57, 0], [0.63, 0.88], [0.6, 0.9]]), glass());
  straw(g, opts.straw, 0.22, 0.65, 1.8);
  return g;
};

const bowl = (color: string, metalness = 0) => {
  const g = new Group();
  add(
    g,
    lathe([[0, -0.75], [0.45, -0.75], [0.5, -0.68], [0.9, -0.3], [1.1, 0.12], [1.05, 0.14], [0.85, -0.25], [0, -0.35]]),
    shell(color, 0.3, metalness)
  );
  return g;
};

/** Places one piece of a heap inside a bowl. */
const heap = (rnd: () => number, o: Object3D, top = 0.42) => {
  const r = Math.sqrt(rnd()) * 0.9;
  const a = rnd() * TAU;
  o.position.set(Math.cos(a) * r, 0.02 + (1 - (r / 0.9) ** 2) * top + rnd() * 0.06, Math.sin(a) * r);
  o.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
};

const cup = () => {
  const g = new Group();
  const china = shell('#fffaf0', 0.2);
  add(g, lathe([[0, -0.72], [0.95, -0.66], [1.15, -0.54], [1.15, -0.5], [0.5, -0.62], [0, -0.62]]), china);
  add(g, lathe([[0, -0.6], [0.38, -0.6], [0.62, -0.2], [0.72, 0.4], [0.68, 0.42], [0.58, -0.1], [0, -0.2]]), china);
  add(g, new TorusGeometry(0.7, 0.025, 10, 44), gold(), 0, 0.41, 0, Math.PI / 2);
  add(g, new TorusGeometry(0.25, 0.065, 12, 28), china, 0.83);
  const latte = canvasTexture(256, (c) => {
    c.fillStyle = '#8a5429';
    c.fillRect(0, 0, 256, 256);
    c.fillStyle = '#f7e3c1';
    c.beginPath();
    c.moveTo(128, 205);
    c.bezierCurveTo(20, 130, 50, 50, 128, 95);
    c.bezierCurveTo(206, 50, 236, 130, 128, 205);
    c.fill();
  });
  add(g, new CircleGeometry(0.67, 40), new MeshStandardMaterial({ map: latte, roughness: 0.35 }), 0, 0.31, 0, -Math.PI / 2);
  return g;
};

const softy = () => {
  const g = new Group();
  const waffle = canvasTexture(128, (c) => {
    c.fillStyle = '#d9994a';
    c.fillRect(0, 0, 128, 128);
    c.strokeStyle = '#a7672a';
    c.lineWidth = 9;
    for (let i = -128; i <= 256; i += 32) {
      c.beginPath();
      c.moveTo(i, 0);
      c.lineTo(i + 128, 128);
      c.moveTo(i + 128, 0);
      c.lineTo(i, 128);
      c.stroke();
    }
  });
  waffle.wrapS = waffle.wrapT = RepeatWrapping;
  waffle.repeat.set(4, 2);
  add(g, new CylinderGeometry(0.5, 0.06, 1.35, 32), new MeshStandardMaterial({ map: waffle, roughness: 0.65 }), 0, -0.55);
  add(g, new TorusGeometry(0.5, 0.07, 12, 36), mat('#c98840', 0.6), 0, 0.12, 0, Math.PI / 2);
  swirl(g, cream(), 0.24, 0.62, 0.75, 3.4, 0.2);
  return g;
};

const gelato = () => {
  const g = new Group();
  add(
    g,
    lathe([[0, -1], [0.5, -1], [0.5, -0.94], [0.13, -0.84], [0.13, -0.55], [0.55, -0.35], [0.85, 0.1], [0.88, 0.12]]),
    glass('#ffffff', 0.34)
  );
  const scoop = (color: string, x: number, y: number, z: number) => {
    const geo = new SphereGeometry(0.46, 36, 26);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const [a, b, c] = [p.getX(i), p.getY(i), p.getZ(i)];
      const bump = 1 + Math.sin(a * 13) * Math.sin(b * 15) * Math.sin(c * 14) * 0.05;
      p.setXYZ(i, a * bump, b * bump, c * bump);
    }
    geo.computeVertexNormals();
    add(g, geo, mat(color, 0.6), x, y, z);
  };
  scoop('#a8c979', -0.36, 0.06, 0.18);
  scoop('#c23b55', 0.38, 0.06, 0.14);
  scoop('#fff0d0', 0, 0.06, -0.34);
  scoop('#5a3220', 0, 0.56, 0.02);
  add(g, new BoxGeometry(0.24, 0.95, 0.05), mat('#dca257', 0.7), 0.42, 0.85, -0.2, 0.1, 0.3, -0.35);
  leaf(g, -0.02, 1.04, 0.1, 0.5, 0.4, 0.9);
  return g;
};

const burgerAndFries = () => {
  const g = new Group();
  const rnd = random(5);
  const bun = mat('#d98f3d', 0.45);
  const b = new Group();
  add(b, lathe([[0, -0.62], [0.62, -0.62], [0.7, -0.52], [0.68, -0.36], [0, -0.34]]), bun);
  add(b, new CylinderGeometry(0.73, 0.71, 0.17, 36), mat('#5b2f19', 0.85), 0, -0.25);
  add(b, new BoxGeometry(1.12, 0.045, 1.12), mat('#f9b928', 0.35), 0, -0.14, 0, 0, 0.6);
  add(b, new CylinderGeometry(0.64, 0.64, 0.09, 32), mat('#d93a2b', 0.3), 0, -0.07);
  const lettuce = new TorusGeometry(0.6, 0.17, 8, 60);
  const p = lettuce.attributes.position;
  for (let i = 0; i < p.count; i++) {
    p.setZ(i, p.getZ(i) * 0.3 + Math.sin(Math.atan2(p.getY(i), p.getX(i)) * 11) * 0.06);
  }
  lettuce.computeVertexNormals();
  add(b, lettuce, mat('#6fb63c', 0.55), 0, 0.03, 0, Math.PI / 2);
  // from the top down to the rim, so that the outside faces outwards
  add(b, new SphereGeometry(0.73, 36, 16, 0, TAU, 0, Math.PI / 2), bun, 0, 0.12).scale.y = 0.76;
  scatter(b, new SphereGeometry(0.035, 8, 6), ['#fff0cf'], 34, (o) => {
    const a = rnd() * TAU;
    const r = Math.sqrt(rnd()) * 0.52;
    o.position.set(Math.cos(a) * r, 0.12 + 0.77 * Math.sqrt(0.533 - r * r), Math.sin(a) * r);
    o.scale.set(1.5, 0.7, 1);
    o.rotation.y = rnd() * 3;
  });
  b.position.set(-0.4, -0.12, 0.2);
  b.scale.setScalar(1.1);
  g.add(b);
  const fries = new Group();
  add(fries, new CylinderGeometry(0.4, 0.28, 0.8, 4, 1), mat('#b3261e'), 0, -0.4, 0, 0, Math.PI / 4);
  scatter(fries, new BoxGeometry(0.09, 0.95, 0.09), ['#f7c64b', '#efb233', '#fbd56c'], 18, (o) => {
    o.position.set((rnd() - 0.5) * 0.45, 0.06 + rnd() * 0.24, (rnd() - 0.5) * 0.4);
    o.rotation.set((rnd() - 0.5) * 0.3, 0, -o.position.x * 0.7);
  });
  fries.position.set(0.78, 0, -0.3);
  g.add(fries);
  return g;
};

const brownie = () => {
  const g = new Group();
  const rnd = random(3);
  add(
    g,
    lathe([[0, -0.6], [0.95, -0.6], [1.2, -0.46], [1.2, -0.42], [0.9, -0.52], [0, -0.52]]),
    shell('#3a3330', 0.35, 0.5)
  );
  add(g, new BoxGeometry(1.1, 0.5, 0.85), mat('#4a2413', 0.75), 0, -0.26, 0, 0, 0.35);
  add(g, new SphereGeometry(0.42, 28, 20), cream(), 0, 0.26);
  const sauce = mat('#2a1209', 0.12);
  add(g, new SphereGeometry(0.435, 28, 14, 0, TAU, 0, 1), sauce, 0, 0.27);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU;
    add(g, new SphereGeometry(0.08, 12, 10), sauce, Math.cos(a) * 0.39, 0.4 - (i % 3) * 0.08, Math.sin(a) * 0.39).scale.y = 2;
  }
  scatter(g, new IcosahedronGeometry(0.06, 0), ['#d8a35d', '#b97a3a'], 22, (o) => {
    const a = rnd() * TAU;
    const r = 0.72 + rnd() * 0.25;
    o.position.set(Math.cos(a) * r, -0.47, Math.sin(a) * r);
  });
  add(g, new SphereGeometry(0.11, 18, 14), mat('#c2182b', 0.18), 0, 0.76);
  return g;
};

const sweets = () => {
  const g = new Group();
  add(g, lathe([[0, -0.5], [1, -0.5], [1.22, -0.36], [1.22, -0.32], [0.95, -0.42], [0, -0.42]]), shell('#dba83c', 0.25, 0.9));
  // kaju katri diamonds in three layers
  const layers = [
    { n: 8, r: 0.74 },
    { n: 4, r: 0.36 },
    { n: 1, r: 0 },
  ];
  const spots = layers.flatMap(({ n, r }, layer) => Array.from({ length: n }, (_, k) => ({ r, layer, a: (k / n) * TAU + layer * 0.4 })));
  scatter(
    g,
    new CylinderGeometry(0.3, 0.3, 0.13, 4),
    ['#f3e6cd', '#fbf3e2'],
    spots.length,
    (o, i) => {
      const { a, r, layer } = spots[i];
      o.position.set(Math.cos(a) * r, -0.32 + layer * 0.16, Math.sin(a) * r);
      o.rotation.y = -a;
      o.scale.set(1.15, 1, 0.75);
    },
    0.3
  );
  const peda = mat('#e5b25a', 0.6);
  const pista = mat('#7fa644');
  [[0.34, 0.5], [-0.42, 0.42], [0.05, -0.5]].forEach(([x, z]) => {
    add(g, new SphereGeometry(0.22, 20, 14), peda, x, 0, z).scale.y = 0.6;
    add(g, new SphereGeometry(0.06, 10, 8), pista, x, 0.13, z);
  });
  return g;
};

const salad = () => {
  const g = bowl('#f5ead2');
  const rnd = random(11);
  for (let i = 0; i < 22; i++) {
    const a = rnd() * TAU;
    const r = rnd() * 0.75;
    const green = ['#5fae3c', '#3f8f34', '#93c75a'][i % 3];
    leaf(g, Math.cos(a) * r, 0.1 + (1 - r) * 0.3, Math.sin(a) * r, rnd() * 6, rnd() * 1.2 - 0.6, 1.5, green);
  }
  scatter(g, new SphereGeometry(0.13, 14, 12), ['#e0392d', '#e0392d', '#3b2a4a'], 14, (o) => heap(rnd, o, 0.5), 0.2);
  scatter(g, new BoxGeometry(0.19, 0.19, 0.19), ['#fffaf0'], 9, (o) => heap(rnd, o, 0.55));
  return g;
};

const farali = () => {
  const g = bowl('#cf9c3b', 0.85);
  const rnd = random(19);
  add(g, new SphereGeometry(0.9, 28, 14, 0, TAU, 0, Math.PI / 2), mat('#f3e6c8', 0.7)).scale.y = 0.42;
  scatter(g, new SphereGeometry(0.075, 10, 8), ['#fffdf4', '#f8efd8', '#fffdf4'], 190, (o) => heap(rnd, o), 0.25);
  scatter(g, new SphereGeometry(0.09, 10, 8), ['#a85a24', '#8d4617'], 22, (o) => heap(rnd, o, 0.48), 0.4);
  scatter(g, new BoxGeometry(0.17, 0.17, 0.17), ['#f0c45c'], 14, (o) => heap(rnd, o, 0.48));
  for (let i = 0; i < 6; i++) leaf(g, rnd() - 0.5, 0.5, rnd() - 0.5, rnd() * 6, 0.3, 0.6);
  citrus(g, '#f2c318', '#ffe36b', 0.5, 0.5, 0.35, 0.2, 0.24);
  return g;
};

const juice = () => {
  const g = tumbler('#f59a23', { straw: '#2f7d5b' });
  citrus(g, '#f08a12', '#ffb03a', -0.52, 0.86, 0.16, 0.3, 0.36);
  leaf(g, 0.06, 0.66, 0.3, 0.6, 0.35);
  return g;
};

const mojito = () => {
  const g = tumbler('#b9e08a', { ice: true, clear: true, straw: '#2f7d5b' });
  citrus(g, '#5da130', '#b8e26a', -0.5, 0.86, 0.16, 0.3, 0.34);
  citrus(g, '#5da130', '#b8e26a', 0.1, -0.35, 0.4, 0.5, 0.26);
  leaf(g, -0.02, 0.92, 0.22, 0.3, 0.7, 1.2);
  leaf(g, 0.14, 0.86, 0.3, 2.2, 0.5, 1.1);
  leaf(g, -0.2, -0.7, 0.4, 1, 0.5);
  return g;
};

const iceTea = () => {
  const g = tumbler('#c5651b', { ice: true, clear: true, straw: '#d4a441' });
  citrus(g, '#f2c318', '#ffe36b', -0.5, 0.86, 0.16, 0.3, 0.34);
  leaf(g, 0.05, 0.9, 0.26, 0.5, 0.6, 1.1);
  return g;
};

const thickshake = () => sundae('#d9a566', '#6b3a1a', ['#8fae4a', '#c98d45', '#f2d9a6'], '#c0392b');

const coin = (symbol: string) => {
  const g = new Group();
  const face = canvasTexture(256, (c) => {
    c.fillStyle = '#e2b24a';
    c.fillRect(0, 0, 256, 256);
    c.strokeStyle = '#9c7020';
    c.lineWidth = 8;
    c.beginPath();
    c.arc(128, 128, 102, 0, TAU);
    c.stroke();
    c.fillStyle = '#8a5f16';
    c.font = 'bold 150px sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(symbol, 128, 138);
  });
  const faceMat = new MeshStandardMaterial({ map: face, roughness: 0.3, metalness: 0.6 });
  add(g, new CylinderGeometry(0.5, 0.5, 0.11, 44), gold(), 0, 0, 0, Math.PI / 2);
  add(g, new CircleGeometry(0.48, 44), faceMat, 0, 0, 0.06);
  add(g, new CircleGeometry(0.48, 44), faceMat, 0, 0, -0.06, 0, Math.PI);
  add(g, new TorusGeometry(0.49, 0.045, 10, 44), gold());
  return g;
};

/** The Kridha logo as a thick gold medal, with beans and treats floating around it. */
const logoScene = (): Model => {
  const object = new Group();
  const medal = new Group();
  const face = new TextureLoader().load('/logo-round.png');
  face.colorSpace = SRGBColorSpace;
  const faceMat = new MeshStandardMaterial({ map: face, roughness: 0.45 });
  add(medal, new CylinderGeometry(1, 1, 0.18, 64), gold(), 0, 0, 0, Math.PI / 2);
  add(medal, new CircleGeometry(0.96, 64), faceMat, 0, 0, 0.095);
  add(medal, new CircleGeometry(0.96, 64), faceMat, 0, 0, -0.095, 0, Math.PI);
  add(medal, new TorusGeometry(1, 0.075, 14, 72), gold());
  const brown = mat('#7a4526', 0.4);
  const crease = mat('#2c150b', 0.8);
  const beans = Array.from({ length: 9 }, () => {
    const b = new Group();
    add(b, new SphereGeometry(0.16, 16, 12), brown).scale.set(0.75, 1, 0.55);
    add(b, new BoxGeometry(0.02, 0.25, 0.03), crease, 0, 0, 0.083);
    return b;
  });
  const left = thickshake();
  const right = softy();
  left.scale.setScalar(0.62);
  right.scale.setScalar(0.62);
  object.add(medal, left, right, ...beans);
  return {
    object,
    update: (time, half) => {
      medal.rotation.y = Math.sin(time * 0.8) * 0.5;
      medal.position.y = Math.sin(time * 1.4) * 0.05;
      const side = Math.min(half - 0.45, 1.75);
      left.position.set(-side, -0.35 + Math.sin(time * 1.1) * 0.07, -0.4);
      right.position.set(side, -0.25 + Math.sin(time * 1.1 + 2) * 0.07, -0.4);
      left.rotation.set(0.1, time * 0.5, 0.14);
      right.rotation.set(0.1, -time * 0.5, -0.16);
      beans.forEach((b, i) => {
        const a = (i / beans.length) * TAU + time * 0.16;
        b.position.set(Math.cos(a) * Math.min(half * 0.85, 1.9), Math.sin(a) * 1.25, Math.sin(a * 2) * 0.5 - 0.5);
        b.rotation.set(time * 0.6 + i, time * 0.4 + i * 2, i);
      });
    },
  };
};

/** Gold rupee coins on both sides of the amount; the middle stays empty for the text. */
const coinsScene = (): Model => {
  const object = new Group();
  // x as a share of half the width, y, size
  const spots = [
    [-0.8, -0.1, 0.85],
    [0.8, 0.1, 0.75],
    [-0.62, -0.95, 0.45],
    [0.64, -0.85, 0.5],
    [-0.9, 0.62, 0.36],
    [0.88, 0.72, 0.32],
  ];
  const first = coin('₹');
  const coins = spots.map(([, , size], i) => {
    const c = i ? first.clone() : first;
    c.scale.setScalar(size);
    return c;
  });
  object.add(...coins);
  return {
    object,
    wide: true,
    update: (time, half) =>
      coins.forEach((c, i) => {
        const [x, y] = spots[i];
        c.position.set(x * half, y + Math.sin(time * 1.2 + i) * 0.07, 0);
        c.rotation.set(0.15, time * (0.8 + i * 0.12) * (i % 2 ? -1 : 1) + i, 0);
      }),
  };
};

const sendingScene = (): Model => {
  const object = cup();
  const puffs = Array.from({ length: 6 }, () => {
    const m = new MeshBasicMaterial({ color: '#b9a88a', transparent: true, opacity: 0, depthWrite: false });
    return { m, mesh: add(object, new SphereGeometry(0.15, 12, 10), m) };
  });
  return {
    object,
    update: (time) =>
      puffs.forEach(({ m, mesh }, i) => {
        const t = (time * 0.35 + i / puffs.length) % 1;
        mesh.position.set(Math.sin(t * 5 + i * 2) * 0.16, 0.45 + t * 0.6, 0);
        mesh.scale.setScalar(0.5 + t);
        m.opacity = Math.sin(t * Math.PI) * 0.13;
      }),
  };
};

const successScene = (): Model => {
  const object = new Group();
  const medal = new Group();
  const white = mat('#ffffff', 0.3);
  add(medal, new CylinderGeometry(0.82, 0.82, 0.22, 56), mat('#0a9a68', 0.25, 0.15), 0, 0, 0, Math.PI / 2);
  add(medal, new TorusGeometry(0.82, 0.08, 14, 60), gold());
  for (const side of [1, -1]) {
    const tick = new Group();
    add(tick, new BoxGeometry(0.17, 0.5, 0.12), white, -0.29, -0.13, 0, 0, 0, Math.PI / 4);
    add(tick, new BoxGeometry(0.17, 0.92, 0.12), white, 0.15, 0.02, 0, 0, 0, -Math.PI / 4);
    tick.position.z = side * 0.14;
    tick.rotation.y = side > 0 ? 0 : Math.PI;
    medal.add(tick);
  }
  object.add(medal);
  const rnd = random(23);
  const bits = Array.from({ length: 70 }, () => ({
    x: (rnd() - 0.5) * 3.4,
    up: 2.1 + rnd() * 2.2,
    z: (rnd() - 0.5) * 1.6,
    spin: 3 + rnd() * 7,
  }));
  const colors = ['#d4a441', '#10b981', '#f4d58d', '#fb7185'];
  const confetti = scatter(object, new BoxGeometry(0.1, 0.14, 0.015), colors, bits.length, () => {});
  const o = new Object3D();
  return {
    object,
    update: (time) => {
      const settle = Math.min(1, time / 1.1);
      medal.rotation.y = (1 - settle) ** 3 * -9 + Math.sin(time * 0.9) * 0.35 * settle;
      const t = time - 0.3;
      confetti.visible = t > 0 && t < 2.6;
      if (!confetti.visible) return;
      bits.forEach((b, i) => {
        o.position.set(b.x * Math.min(1, t * 1.4), b.up * t - 2.3 * t * t, b.z + 0.4);
        o.rotation.set(t * b.spin, t * b.spin * 0.7, i);
        o.updateMatrix();
        confetti.setMatrixAt(i, o.matrix);
      });
      confetti.instanceMatrix.needsUpdate = true;
    },
  };
};

const failedScene = (): Model => {
  const object = new Group();
  const c = cup();
  object.add(c);
  return {
    object,
    update: (time) => {
      c.rotation.z = -0.4 + Math.sin(time * 5) * 0.16 * Math.exp(-time * 0.9);
    },
  };
};

const PRODUCTS: Record<ProductKind, () => Group> = {
  thickshake,
  coco: () => sundae('#5b3220', '#2c150c', ['#3a1d10', '#8a5a36', '#fff0d8'], '#d4a441'),
  classic: () => sundae('#ef8fa3', '#b3203f', ['#ffffff', '#f7c948', '#7ac6a3'], '#b3203f'),
  milkshake: () => sundae('#f8c555', '#e58a1f', ['#f6a623', '#fff1c9', '#7fb04f'], '#2f7d5b'),
  softy,
  gelato,
  coffee: () => tumbler('#6a3c20', { top: '#f1ddba', ice: true, straw: '#c0392b' }),
  juice,
  mojito,
  tea: iceTea,
  salad,
  food: burgerAndFries,
  brownie,
  sweet: sweets,
  farali,
  cup,
};

export const buildModel = (view: StageView): Model => {
  switch (view) {
    case 'logo':
      return logoScene();
    case 'coins':
      return coinsScene();
    case 'sending':
      return sendingScene();
    case 'success':
      return successScene();
    case 'failed':
      return failedScene();
    default:
      return { object: PRODUCTS[view]() };
  }
};
