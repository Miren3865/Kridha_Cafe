/** The 3D scenes of the customer website. The menu products are in products.ts. */
import {
  BoxGeometry,
  CircleGeometry,
  CylinderGeometry,
  Group,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  SphereGeometry,
  SRGBColorSpace,
  TextureLoader,
  TorusGeometry,
} from 'three';
import { TAU, add, canvasTexture, gold, mat, random, scatter } from './kit';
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
  const left = PRODUCTS.thickshake();
  const right = PRODUCTS.softy();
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
