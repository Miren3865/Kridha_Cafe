/** Materials and building blocks shared by the 3D models. Everything is made in code: no model files. */
import {
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  LatheGeometry,
  Material,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  SphereGeometry,
  SRGBColorSpace,
  Texture,
  TorusGeometry,
  Vector2,
} from 'three';

export const TAU = Math.PI * 2;

export const mat = (color: string, roughness = 0.5, metalness = 0) =>
  new MeshStandardMaterial({ color, roughness, metalness });
export const shell = (color: string, roughness = 0.3, metalness = 0) =>
  new MeshStandardMaterial({ color, roughness, metalness, side: DoubleSide });
/** Wet or glazed: chocolate sauce, cherries, ceramic. */
export const glossy = (color: string, roughness = 0.35) =>
  new MeshPhysicalMaterial({ color, roughness, clearcoat: 1, clearcoatRoughness: 0.06 });
export const gold = () => {
  const m = mat('#dfae45', 0.25, 0.9);
  m.emissive.set('#3a2705'); // never black, also where it reflects a dark corner
  return m;
};

/** Cream lets light through a little, so its shadows are warm, never grey. */
export const creamy = (color = '#fff3e0', roughness = 0.5) => {
  const m = new MeshPhysicalMaterial({ color, roughness, sheen: 0.4, sheenRoughness: 0.5, sheenColor: new Color('#ffe9c8') });
  m.emissive.set(color).multiplyScalar(0.12);
  return m;
};

/** Clear glass: you look through the middle, while the edges and reflections show. */
export const glass = (tint = '#f4fffb', body = 0.05, edge = 0.6, shine = 0.75) => {
  const m = new MeshPhysicalMaterial({
    color: tint,
    roughness: 0.03,
    transparent: true,
    depthWrite: false,
    envMapIntensity: 1.5,
  });
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `float rim = pow( 1.0 - abs( dot( normalize( normal ), normalize( vViewPosition ) ) ), 2.6 );
       float glare = max( outgoingLight.r, max( outgoingLight.g, outgoingLight.b ) );
       diffuseColor.a = clamp( ${body.toFixed(3)} + rim * ${edge.toFixed(3)} + smoothstep( 1.15, 2.4, glare ) * ${shine.toFixed(3)}, 0.0, 1.0 );
       #include <opaque_fragment>`
    );
  };
  m.customProgramCacheKey = () => `glass${body}/${edge}/${shine}`;
  return m;
};

export const add = (g: Object3D, geo: BufferGeometry, m: Material | Material[], x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
  const mesh = new Mesh(geo, m);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  const solid = !(m as Material).transparent;
  mesh.castShadow = solid;
  mesh.receiveShadow = solid;
  g.add(mesh);
  return mesh;
};

let grainMap: Texture | null = null;

/** A fine crumb for baked and frozen food: without it they look like plastic. */
export const grain = (m: MeshStandardMaterial, scale: number) => {
  grainMap ??= canvasTexture(256, 256, (c) => {
    const rnd = random(77);
    c.fillStyle = '#808080';
    c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) {
      const v = Math.round(rnd() * 255);
      c.fillStyle = `rgba(${v},${v},${v},0.4)`;
      c.beginPath();
      c.ellipse(rnd() * 256, rnd() * 256, 1 + rnd() * 5, 1 + rnd() * 3, rnd() * 3, 0, TAU);
      c.fill();
    }
  });
  m.bumpMap = grainMap;
  m.bumpScale = scale;
  return m;
};

export type Point = [number, number];

export const lathe = (points: Point[], start = 0, length = TAU, segments = 56) =>
  new LatheGeometry(points.map(([x, y]) => new Vector2(x, y)), segments, start, length);

/** A straight, evenly divided wall, so that a texture on it is not stretched. */
export const wall = (r0: number, y0: number, r1: number, y1: number, steps = 12): Point[] =>
  Array.from({ length: steps + 1 }, (_, i) => [r0 + ((r1 - r0) * i) / steps, y0 + ((y1 - y0) * i) / steps]);

/** The same "random" layout every time. */
export const random = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

export const canvasTexture = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d')!);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
};

/** Many small pieces (nuts, seeds, drops, confetti) drawn in one go. */
export const scatter = (
  g: Object3D,
  geo: BufferGeometry,
  colors: string[],
  count: number,
  place: (o: Object3D, i: number) => void,
  material: Material = mat('#ffffff', 0.5)
) => {
  const mesh = new InstancedMesh(geo, material, count);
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
  mesh.castShadow = mesh.receiveShadow = !material.transparent;
  g.add(mesh);
  return mesh;
};

/** Soft bumps in 3D, about -1 to 1. */
export const noise = (x: number, y: number, z: number) =>
  (Math.sin(x * 2.1 + Math.sin(y * 1.7 + z)) + Math.sin(y * 2.3 + Math.sin(z * 1.9 + x)) + Math.sin(z * 2.2 + Math.sin(x * 1.6 + y))) / 3;

/** Pushes every point in or out, to make a smooth shape look natural. */
export const roughen = (geo: BufferGeometry, amount: (x: number, y: number, z: number) => number) => {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 1 + amount(p.getX(i), p.getY(i), p.getZ(i));
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k);
  }
  geo.computeVertexNormals();
  return geo;
};

/** A surface from a function of u (around) and v (up), both 0 to 1. */
export const surface = (nu: number, nv: number, f: (u: number, v: number) => [number, number, number]) => {
  const geo = new PlaneGeometry(1, 1, nu, nv);
  const p = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ...f(uv.getX(i), uv.getY(i)));
  geo.computeVertexNormals();
  return geo;
};

/**
 * Piped cream or soft serve: one ribbon winding up to a tip.
 * `ridges` are the lines left by a star nozzle; `lift` makes a second skin on top, for sauce.
 */
export const swirl = (radius: number, height: number, turns: number, ridges = 0, lift = 0) =>
  surface(72, 76, (u, v) => {
    const a = u * TAU;
    const coil = v * turns - u + 1;
    const phase = coil - Math.floor(coil);
    const round = Math.sqrt(Math.max(0, 1 - (2 * phase - 1) ** 2));
    const size = radius * (1 - v ** 1.25) ** 0.8;
    const soft = Math.min(1, (1 - v) * 4);
    const groove = ridges ? Math.abs(Math.sin(a * ridges * 0.5 + v * 7)) * 0.07 : 0;
    const r = size * (0.74 + 0.27 * round * soft - groove * soft) + lift;
    return [Math.sin(a) * r, v * height + (round - 0.5) * 0.05 * soft + lift * v, Math.cos(a) * r];
  });

/** Sauce poured over cream: the lower edge runs down in drops of different lengths. */
export const pouredSauce = (color: string, reach: number, seed = 4) => {
  const rnd = random(seed);
  const mask = canvasTexture(512, 256, (c) => {
    c.fillStyle = '#000';
    c.fillRect(0, 0, 512, 256);
    c.fillStyle = '#fff';
    const base = 256 * reach;
    c.fillRect(0, 0, 512, base * 0.55);
    for (let i = 0; i < 11; i++) {
      const x = (i / 11) * 512 + rnd() * 14;
      const w = 22 + rnd() * 20;
      const len = base * (0.6 + rnd() * 0.6);
      for (const shift of [0, -512]) {
        c.beginPath();
        c.roundRect(x + shift, -20, w, len + 20, w / 2);
        c.fill();
      }
    }
  });
  const m = glossy(color, 0.2);
  m.alphaMap = mask;
  m.alphaTest = 0.5;
  return m;
};

/** The café's real logo (picture and name) in one colour, as if printed on the packaging. */
const inks = new Map<string, Texture>();
let logoPixels: ImageData | null = null;
const LOGO = { x: 98, y: 138, w: 316, h: 238 };

/** Reads the logo once. Without it the products are still shown, only unprinted. */
export const logoReady: Promise<void> = new Promise<void>((resolve) => {
  const img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas');
    c.width = LOGO.w;
    c.height = LOGO.h;
    const ctx = c.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(img, LOGO.x, LOGO.y, LOGO.w, LOGO.h, 0, 0, LOGO.w, LOGO.h);
    logoPixels = ctx.getImageData(0, 0, LOGO.w, LOGO.h);
    resolve();
  };
  img.onerror = () => resolve();
  img.src = '/logo-round.png';
});

const ink = (color: string) => {
  let texture = inks.get(color);
  if (!texture) {
    texture = canvasTexture(LOGO.w, LOGO.h, (c) => {
      if (!logoPixels) return;
      const { r, g, b } = new Color(color).convertLinearToSRGB();
      const out = new ImageData(new Uint8ClampedArray(logoPixels.data), LOGO.w, LOGO.h);
      for (let i = 0; i < out.data.length; i += 4) {
        // the logo is dark on white: the darker the dot, the more ink
        out.data[i + 3] = Math.min(255, ((255 - out.data[i + 1]) * out.data[i + 3]) / 225);
        out.data[i] = r * 255;
        out.data[i + 1] = g * 255;
        out.data[i + 2] = b * 255;
      }
      c.putImageData(out, 0, 0);
    });
    inks.set(color, texture);
  }
  return texture;
};

const print = (color: string) =>
  new MeshStandardMaterial({ map: ink(color), transparent: true, roughness: 0.45, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });

/** Prints the logo on the front and back of a round cup wall running from r0,y0 up to r1,y1. */
export const printRound = (g: Object3D, color: string, r0: number, y0: number, r1: number, y1: number) => {
  const m = print(color);
  const arc = ((y1 - y0) * (LOGO.w / LOGO.h)) / ((r0 + r1) / 2);
  for (const turn of [0, Math.PI]) {
    const mesh = add(g, lathe(wall(r0, y0, r1, y1), turn - arc / 2, arc, 24), m);
    mesh.renderOrder = 3;
  }
};

/** Prints the logo on a flat side. */
export const printFlat = (g: Object3D, color: string, width: number, x: number, y: number, z: number, rx = 0, ry = 0) => {
  const mesh = add(g, new PlaneGeometry(width, (width * LOGO.h) / LOGO.w), print(color), x, y, z, rx, ry);
  mesh.renderOrder = 3;
};

export const roundSlab = (r: number, h: number, edge: number, segments = 48) =>
  lathe(
    [
      [0, -h / 2], [r - edge, -h / 2], [r - edge * 0.3, -h / 2 + edge * 0.3], [r, -h / 2 + edge],
      [r, h / 2 - edge], [r - edge * 0.3, h / 2 - edge * 0.3], [r - edge, h / 2], [0, h / 2],
    ],
    0,
    TAU,
    segments
  );

/** A slice of lemon, lime or orange. */
export const citrus = (g: Object3D, rind: string, flesh: string, x: number, y: number, z: number, r: number, rx: number, rz: number) => {
  const rnd = random(13);
  const face = canvasTexture(256, 256, (c) => {
    c.fillStyle = rind;
    c.fillRect(0, 0, 256, 256);
    c.fillStyle = '#fff9e2';
    c.beginPath();
    c.arc(128, 128, 119, 0, TAU);
    c.fill();
    for (let i = 0; i < 9; i++) {
      const from = (i / 9) * TAU + 0.05;
      const to = ((i + 1) / 9) * TAU - 0.05;
      const mid = (from + to) / 2;
      c.save();
      c.beginPath();
      c.moveTo(128 + Math.cos(mid) * 12, 128 + Math.sin(mid) * 12);
      c.arc(128, 128, 106, from, to);
      c.closePath();
      c.clip();
      c.fillStyle = flesh;
      c.fillRect(0, 0, 256, 256);
      // the small juice cells
      for (let k = 0; k < 46; k++) {
        const a = from + rnd() * (to - from);
        const d = 20 + rnd() * 84;
        c.strokeStyle = k % 2 ? 'rgba(255,255,255,0.32)' : 'rgba(70,80,0,0.13)';
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(128 + Math.cos(a) * d, 128 + Math.sin(a) * d);
        c.lineTo(128 + Math.cos(a) * (d + 16), 128 + Math.sin(a) * (d + 16));
        c.stroke();
      }
      c.restore();
    }
  });
  const side = new MeshPhysicalMaterial({ map: face, roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.2 });
  side.emissive.set(flesh).multiplyScalar(0.12);
  const holder = new Group();
  add(holder, new CylinderGeometry(r, r, 0.07, 40), [glossy(rind, 0.5), side, side], 0, 0, 0, Math.PI / 2);
  holder.position.set(x, y, z);
  holder.rotation.set(rx, 0, rz);
  g.add(holder);
};

let leafMap: Texture | null = null;

/** A mint or basil leaf, folded along the middle and curling at the tip. */
export const leaf = (g: Object3D, x: number, y: number, z: number, ry: number, tilt: number, size = 0.5, color = '#57b23f') => {
  leafMap ??= canvasTexture(128, 128, (c) => {
    c.fillStyle = '#eaf6dd';
    c.fillRect(0, 0, 128, 128);
    c.strokeStyle = '#c6dfae';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(64, 0);
    c.lineTo(64, 128);
    for (let i = 0; i < 7; i++) {
      c.moveTo(64, 124 - i * 18);
      c.lineTo(0, 96 - i * 18);
      c.moveTo(64, 124 - i * 18);
      c.lineTo(128, 96 - i * 18);
    }
    c.stroke();
  });
  const geo = surface(10, 14, (u, v) => {
    const side = (u - 0.5) * 2;
    const w = Math.sin(Math.PI * Math.min(1, v * 0.93 + 0.07)) ** 0.7 * 0.3 * (1 + Math.sin(v * 46) * 0.04);
    return [side * w * size, (Math.abs(side) * 0.13 + Math.sin(v * 2.6) * 0.22 + 0.012 * Math.sin(v * 22)) * size, v * size];
  });
  const m = new MeshStandardMaterial({ color, map: leafMap, roughness: 0.45, side: DoubleSide });
  const mesh = add(g, geo, m, x, y, z);
  mesh.rotation.set(-tilt, ry, 0, 'YXZ');
};

/** Cold drops on the outside of a glass. */
export const droplets = (g: Object3D, r0: number, y0: number, r1: number, y1: number, count = 90, seed = 31) => {
  const rnd = random(seed);
  scatter(
    g,
    new SphereGeometry(0.022, 8, 6),
    ['#ffffff'],
    count,
    (o) => {
      const t = rnd();
      const a = rnd() * TAU;
      const r = r0 + (r1 - r0) * t;
      o.position.set(Math.sin(a) * r, y0 + (y1 - y0) * t, Math.cos(a) * r);
      const s = 0.45 + rnd() ** 3 * 1.1;
      o.rotation.y = a;
      o.scale.set(s, s * 1.2, s * 0.5);
    },
    glass('#ffffff', 0.16, 0.5)
  ).renderOrder = 4;
};

/** A shiny cherry with its stem. */
export const cherry = (g: Object3D, x: number, y: number, z: number, r = 0.14) => {
  const geo = surface(28, 20, (u, v) => {
    const a = u * TAU;
    const b = v * Math.PI;
    const dip = 1 - 0.28 * Math.exp(-((Math.PI - b) ** 2) * 7);
    const ring = Math.sin(b) * r;
    return [Math.sin(a) * ring, -Math.cos(b) * r * 0.95 * dip, Math.cos(a) * ring];
  });
  add(g, geo, glossy('#a50d1f', 0.2), x, y, z);
  const stem = mat('#7d8a3a', 0.6);
  add(g, new TorusGeometry(0.3, 0.011, 6, 14, 0.6), stem, x - 0.29, y + r * 0.6, z);
};

/** A straw in brushed gold. */
export const straw = (g: Object3D, x: number, y: number, z: number, length: number, tilt = -0.2) => {
  const m = shell('#dcae4a', 0.2, 1);
  const s = new Group();
  add(s, new CylinderGeometry(0.052, 0.052, length, 20, 1, true), m);
  add(s, new TorusGeometry(0.05, 0.009, 8, 24), m, 0, length / 2, 0, Math.PI / 2);
  s.position.set(x, y, z);
  s.rotation.set(-0.1, 0, tilt);
  g.add(s);
};

/** Gives each corner of a geometry its own colour, from its position. */
export const paint = (geo: BufferGeometry, pick: (x: number, y: number, z: number, out: Color) => void) => {
  const p = geo.attributes.position;
  const colors = new Float32Array(p.count * 3);
  const c = new Color();
  for (let i = 0; i < p.count; i++) {
    pick(p.getX(i), p.getY(i), p.getZ(i), c);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return geo;
};
