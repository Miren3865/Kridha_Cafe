/** The 3D scenes of the customer website. The menu products are in products.ts. */
import {
  Box3,
  BoxGeometry,
  CircleGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  SphereGeometry,
  SRGBColorSpace,
  TextureLoader,
  TorusGeometry,
} from 'three';
import { TAU, add, canvasTexture, glossy, gold, mat, printRound, random, scatter } from './kit';
import { PRODUCTS } from './products';
import type { StageView } from './views';

/** `time` = seconds since the model appeared, `half` = half the visible width. */
export interface Model {
  object: Group;
  update?: (time: number, half: number) => void;
  /** Wide scenes do not spin as a whole when they appear. */
  wide?: boolean;
}

const coin = (symbol: string) => {
  const g = new Group();
  const face = canvasTexture(256, 256, (c) => {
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

/** Polished white marble with soft grey and gold veins. */
const marble = () => {
  const rnd = random(41);
  const map = canvasTexture(512, 512, (c) => {
    const base = c.createRadialGradient(256, 256, 40, 256, 256, 300);
    base.addColorStop(0, '#fbf8f2');
    base.addColorStop(1, '#ebe4d8');
    c.fillStyle = base;
    c.fillRect(0, 0, 512, 512);
    c.lineCap = 'round';
    for (let i = 0; i < 26; i++) {
      const goldVein = i % 5 === 0;
      c.strokeStyle = goldVein ? 'rgba(200,160,80,0.28)' : `rgba(150,140,125,${0.05 + rnd() * 0.08})`;
      c.lineWidth = goldVein ? 1.6 : 0.6 + rnd() * 2.2;
      c.filter = `blur(${goldVein ? 0.8 : 1 + rnd() * 2.5}px)`;
      let x = rnd() * 512;
      let y = rnd() * 512;
      c.beginPath();
      c.moveTo(x, y);
      for (let k = 0; k < 7; k++) {
        const nx = x + (rnd() - 0.3) * 120;
        const ny = y + (rnd() - 0.5) * 90;
        c.quadraticCurveTo(x + (rnd() - 0.5) * 60, y + (rnd() - 0.5) * 60, nx, ny);
        x = nx;
        y = ny;
      }
      c.stroke();
    }
  });
  return new MeshPhysicalMaterial({ map, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08 });
};

/** A soft round light, used for the warm glow behind the products. */
const glowTexture = (inner: string, outer: string) =>
  canvasTexture(256, 256, (c) => {
    const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, inner);
    g.addColorStop(0.45, outer);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);
  });

/** Stands a product on a surface at height `top`, whatever its size. */
const standOn = (product: Group, size: number, x: number, top: number, z: number) => {
  product.scale.setScalar(size);
  product.position.set(x, 0, z);
  const box = new Box3().setFromObject(product);
  product.position.y = top - box.min.y;
  return product;
};

/**
 * The first screen: three of Kridha's drinks on a marble and gold stand, like a shop window.
 * Real shadows fall on the marble, coffee beans lie around, and fine gold dust rises in a warm glow.
 */
const logoScene = (): Model => {
  const object = new Group();
  const TOP = -0.8;
  const R = 1.62;

  // the stand: polished marble top, gold edge, deep green lacquer body with the logo in gold
  const stand = new Group();
  add(stand, new CylinderGeometry(R, R, 0.14, 96), marble(), 0, TOP - 0.07);
  add(stand, new TorusGeometry(R, 0.035, 12, 120), gold(), 0, TOP - 0.005, 0, Math.PI / 2);
  add(stand, new TorusGeometry(R, 0.03, 12, 120), gold(), 0, TOP - 0.14, 0, Math.PI / 2);
  add(stand, new CylinderGeometry(R - 0.1, R - 0.16, 0.42, 96, 1, true), glossy('#173a2e', 0.32), 0, TOP - 0.35);
  add(stand, new TorusGeometry(R - 0.16, 0.03, 12, 120), gold(), 0, TOP - 0.56, 0, Math.PI / 2);
  printRound(stand, '#e6b955', R - 0.099, TOP - 0.49, R - 0.112, TOP - 0.2);
  object.add(stand);

  // the drinks: the signature thick shake in the middle, cold coffee and a softy at its sides
  const middle = standOn(PRODUCTS.thickshake(), 0.8, 0, TOP, -0.32);
  const left = standOn(PRODUCTS.coffee(), 0.68, -0.98, TOP, 0.2);
  const right = standOn(PRODUCTS.softy(), 0.68, 0.98, TOP, 0.2);
  const drinks = [middle, left, right];
  object.add(...drinks);

  // roasted beans lying on the marble
  const bean = glossy('#3b1b0c', 0.38);
  const crease = mat('#150803', 0.85);
  const rnd = random(7);
  const spots = [[-0.48, 0.92], [-0.3, 1.1], [0.4, 1.02], [0.6, 0.86], [-1.3, 0.62], [1.32, 0.66], [0.07, 1.22]];
  spots.forEach(([x, z], i) => {
    const b = new Group();
    add(b, new SphereGeometry(0.075, 16, 12), bean).scale.set(0.72, 0.5, 1);
    add(b, new BoxGeometry(0.012, 0.02, 0.13), crease, 0, 0.034, 0);
    b.position.set(x, TOP + 0.035, z);
    b.rotation.set(0, rnd() * TAU, (i % 2) * 0.25);
    object.add(b);
  });

  // warm light behind, always facing the camera
  const glow = new Mesh(
    new PlaneGeometry(4.6, 3),
    new MeshBasicMaterial({ map: glowTexture('rgba(255,222,160,0.42)', 'rgba(212,164,65,0.12)'), transparent: true, depthWrite: false })
  );
  glow.position.set(0, 0.05, -1.6);
  object.add(glow);

  // fine gold dust rising slowly
  const dustRnd = random(99);
  const dust = Array.from({ length: 34 }, () => ({ x: (dustRnd() - 0.5) * 5, z: -1.2 + dustRnd() * 1.6, speed: 0.08 + dustRnd() * 0.12, phase: dustRnd(), size: 0.5 + dustRnd() }));
  const dustMat = new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthWrite: false });
  const motes = scatter(object, new SphereGeometry(0.014, 6, 5), ['#ffe7ad', '#f3c35a', '#fff4d6'], dust.length, () => {}, dustMat);
  motes.castShadow = motes.receiveShadow = false;
  const o = new Object3D();

  return {
    object,
    update: (time) => {
      // each drink turns a little on its spot, so its printed logo keeps coming back to the front
      drinks.forEach((d, i) => (d.rotation.y = Math.sin(time * 0.55 + i * 2.1) * 0.6));
      glow.rotation.y = -(object.parent?.rotation.y ?? 0);
      glow.material.opacity = 0.85 + Math.sin(time * 1.3) * 0.15;
      dust.forEach((p, i) => {
        const t = (p.phase + time * p.speed) % 1;
        o.position.set(p.x + Math.sin(time * 0.7 + i) * 0.08, TOP + t * 2.4, p.z);
        o.scale.setScalar(p.size * Math.sin(t * Math.PI));
        o.updateMatrix();
        motes.setMatrixAt(i, o.matrix);
      });
      motes.instanceMatrix.needsUpdate = true;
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
  const object = PRODUCTS.cup();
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
  const c = PRODUCTS.cup();
  object.add(c);
  return {
    object,
    update: (time) => {
      c.rotation.z = -0.4 + Math.sin(time * 5) * 0.16 * Math.exp(-time * 0.9);
    },
  };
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
