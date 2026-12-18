/**
 * The café floor in 3D: real tables and chairs where the 2D seat map puts them, the counter
 * along the front, and a camera that turns all the way round. Each table shows its number and
 * status above it and glows in its status colour on the floor; a click on it does what a click
 * on the 2D map does. Loaded only when shown (three.js is large).
 */
import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Eye, Map as MapIcon, RotateCcw } from 'lucide-react';
import { Table, TableStatus } from '../../types';
import { COUNTER, FLOOR, LAYOUT, Rect } from './SeatMap';

const STATUS: Record<TableStatus, { hex: string; label: string }> = {
  available: { hex: '#10b981', label: 'Available' },
  occupied: { hex: '#f59e0b', label: 'Order taken' },
  preparing: { hex: '#3b82f6', label: 'Preparing' },
  ready: { hex: '#0d9488', label: 'Ready' },
  served: { hex: '#a855f7', label: 'Served' },
};

/** Floor-plan units to metres. */
const S = 0.016;
const centre = (r: Rect) => ({ x: (r.x + r.w / 2 - FLOOR.w / 2) * S, z: (r.y + r.h / 2 - FLOOR.h / 2) * S });

const HOME = new THREE.Vector3(0, 13.5, 14.5);
const TOP = new THREE.Vector3(0, 21, 0.01);
const TARGET = new THREE.Vector3(0, 0, -0.3);

type Props = { tables: Table[]; onTableClick?: (t: Table) => void; interactive?: boolean };

export default function SeatMap3D({ tables, onTableClick, interactive = true }: Props) {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const clickRef = useRef(onTableClick);
  clickRef.current = interactive ? onTableClick : undefined;
  const [failed, setFailed] = useState(false);
  const tablesRef = useRef(tables);
  tablesRef.current = tables;

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    try {
      const engine = new Engine(el, (n) => {
        const t = tablesRef.current.find((x) => x.number === n);
        if (t) clickRef.current?.(t);
      });
      engineRef.current = engine;
      engine.setTables(tablesRef.current);
      return () => {
        engine.dispose();
        engineRef.current = null;
      };
    } catch (err) {
      console.warn('3D seat map could not start:', err);
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    engineRef.current?.setTables(tables);
  }, [tables]);

  if (failed) throw new Error('webgl'); // the 2D map takes over

  return (
    <div className="relative w-full overflow-hidden rounded-2xl bg-[radial-gradient(ellipse_at_top,#fffaf0_0%,#efe6d2_55%,#e3d7bd_100%)]">
      <div ref={mountRef} className="w-full touch-none" style={{ height: 'min(72vh, max(380px, 54vw))' }} />

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3">
        <span className="rounded-full bg-white/80 px-3 py-1.5 text-[11px] font-semibold text-stone-600 shadow-sm ring-1 ring-stone-200 backdrop-blur">
          Drag to turn · Scroll or pinch to zoom{interactive ? ' · Tap a table' : ''}
        </span>
        <div className="pointer-events-auto flex gap-1.5">
          <button
            type="button"
            onClick={() => engineRef.current?.fly(TOP)}
            className="flex items-center gap-1.5 rounded-full bg-white/85 px-3 py-1.5 text-[11px] font-bold text-stone-700 shadow-sm ring-1 ring-stone-200 backdrop-blur hover:bg-white"
          >
            <MapIcon className="h-3.5 w-3.5 text-amber-700" /> Top
          </button>
          <button
            type="button"
            onClick={() => engineRef.current?.fly(HOME)}
            className="flex items-center gap-1.5 rounded-full bg-white/85 px-3 py-1.5 text-[11px] font-bold text-stone-700 shadow-sm ring-1 ring-stone-200 backdrop-blur hover:bg-white"
          >
            <Eye className="h-3.5 w-3.5 text-amber-700" /> 3D
          </button>
          <button
            type="button"
            onClick={() => engineRef.current?.spin()}
            title="Turn round once"
            className="flex items-center gap-1.5 rounded-full bg-white/85 px-3 py-1.5 text-[11px] font-bold text-stone-700 shadow-sm ring-1 ring-stone-200 backdrop-blur hover:bg-white"
          >
            <RotateCcw className="h-3.5 w-3.5 text-amber-700" /> 360°
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────── the scene ─────────────────────────── */

type TableParts = { group: THREE.Group; top: THREE.Object3D; halo: THREE.Mesh; label: THREE.Sprite; status?: TableStatus; seats?: number };

class Engine {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private raf = 0;
  private parts = new Map<string, TableParts>();
  private hits: THREE.Mesh[] = [];
  private hovered: string | null = null;
  private flyTo: THREE.Vector3 | null = null;
  private spinLeft = 0;
  private disposables: { dispose: () => void }[] = [];
  private ro: ResizeObserver;
  private down: { x: number; y: number } | null = null;
  private ray = new THREE.Raycaster();
  private mats: Record<string, THREE.Material> = {};

  constructor(private el: HTMLElement, private onPick: (number: string) => void) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    el.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
    this.camera.position.copy(HOME);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.copy(TARGET);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = false;
    this.controls.minDistance = 6;
    this.controls.maxDistance = 26;
    this.controls.maxPolarAngle = Math.PI * 0.46;
    this.controls.addEventListener('start', () => {
      this.flyTo = null;
      this.spinLeft = 0;
    });

    this.buildMaterials();
    this.buildRoom();
    this.buildCounter();
    this.buildPlants();
    for (const pos of LAYOUT) this.buildTable(pos);

    const c = this.renderer.domElement;
    c.addEventListener('pointerdown', this.onDown);
    c.addEventListener('pointerup', this.onUp);
    c.addEventListener('pointermove', this.onMove);
    c.addEventListener('pointerleave', this.onLeave);

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(el);
    this.resize();
    this.loop();
  }

  /* materials and textures */
  private buildMaterials() {
    const keep = <T extends { dispose: () => void }>(x: T) => (this.disposables.push(x), x);
    const plank = keep(planksTexture());
    plank.wrapS = plank.wrapT = THREE.RepeatWrapping;
    plank.repeat.set(3, 2);
    this.mats.floor = keep(new THREE.MeshStandardMaterial({ map: plank, roughness: 0.78 }));
    this.mats.base = keep(new THREE.MeshStandardMaterial({ color: '#14231c', roughness: 0.6 }));
    this.mats.top = keep(new THREE.MeshStandardMaterial({ color: '#c08a52', roughness: 0.45 }));
    this.mats.wood = keep(new THREE.MeshStandardMaterial({ color: '#4a2f1c', roughness: 0.6 }));
    this.mats.seat = keep(new THREE.MeshStandardMaterial({ color: '#1f4a35', roughness: 0.85 }));
    this.mats.metal = keep(new THREE.MeshStandardMaterial({ color: '#c9a24a', metalness: 0.85, roughness: 0.3 }));
    this.mats.marble = keep(new THREE.MeshStandardMaterial({ color: '#f4efe6', roughness: 0.25 }));
    this.mats.pot = keep(new THREE.MeshStandardMaterial({ color: '#e8dcc4', roughness: 0.7 }));
    this.mats.leaf = keep(new THREE.MeshStandardMaterial({ color: '#2f6b45', roughness: 0.8, flatShading: true }));
    this.mats.hit = keep(new THREE.MeshBasicMaterial({ visible: false }));
  }

  private geo<T extends THREE.BufferGeometry>(g: T): T {
    this.disposables.push(g);
    return g;
  }

  private mesh(g: THREE.BufferGeometry, m: THREE.Material, shadow = true) {
    const x = new THREE.Mesh(g, m);
    x.castShadow = shadow;
    x.receiveShadow = true;
    return x;
  }

  /* light, the floor platform */
  private buildRoom() {
    this.scene.add(new THREE.HemisphereLight('#fff7e6', '#5b4a35', 1.15));
    const sun = new THREE.DirectionalLight('#fff1d6', 2.2);
    sun.position.set(-6, 14, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -13;
    sun.shadow.camera.right = 13;
    sun.shadow.camera.top = 9;
    sun.shadow.camera.bottom = -9;
    sun.shadow.bias = -0.0004;
    sun.shadow.radius = 4;
    this.scene.add(sun);
    const fill = new THREE.DirectionalLight('#ffe2b0', 0.5);
    fill.position.set(8, 6, -6);
    this.scene.add(fill);

    const W = FLOOR.w * S + 1.4;
    const D = FLOOR.h * S + 1.4;
    const floor = this.mesh(this.geo(new RoundedBoxGeometry(W, 0.3, D, 4, 0.12)), this.mats.floor, false);
    floor.position.y = -0.15;
    this.scene.add(floor);
    const base = this.mesh(this.geo(new RoundedBoxGeometry(W + 0.3, 0.32, D + 0.3, 4, 0.16)), this.mats.base, false);
    base.position.y = -0.33;
    this.scene.add(base);
  }

  /* the counter along the front, with its name on the front */
  private buildCounter() {
    const c = centre(COUNTER);
    const w = COUNTER.w * S * 0.96;
    const d = 0.9;
    const g = new THREE.Group();
    g.position.set(c.x, 0, c.z + 0.2);
    const body = this.mesh(this.geo(new RoundedBoxGeometry(w, 1.0, d, 3, 0.06)), this.mats.wood);
    body.position.y = 0.5;
    const top = this.mesh(this.geo(new RoundedBoxGeometry(w + 0.16, 0.08, d + 0.18, 3, 0.03)), this.mats.marble);
    top.position.y = 1.04;
    const rail = this.mesh(this.geo(new THREE.BoxGeometry(w * 0.98, 0.04, 0.04)), this.mats.metal);
    rail.position.set(0, 0.15, -d / 2 - 0.05);
    const signTex = textTexture('COUNTER', { bg: '#14231c', fg: '#e6bd5e', w: 1024, h: 128, font: '800 70px Outfit, sans-serif', spacing: 28 });
    this.disposables.push(signTex);
    const signMat = new THREE.MeshBasicMaterial({ map: signTex, toneMapped: false });
    this.disposables.push(signMat);
    const sign = new THREE.Mesh(this.geo(new THREE.PlaneGeometry(Math.min(6, w * 0.4), 0.75)), signMat);
    sign.position.set(0, 0.55, -d / 2 - 0.004);
    sign.rotation.y = Math.PI;
    // the name also on the side the customers see
    const sign2 = sign.clone();
    sign2.position.z = d / 2 + 0.004;
    sign2.rotation.y = 0;
    g.add(body, top, rail, sign, sign2);
    // a coffee machine and a cake stand on top
    const machine = this.mesh(this.geo(new RoundedBoxGeometry(0.7, 0.5, 0.45, 2, 0.05)), this.mats.metal);
    machine.position.set(w / 2 - 1.2, 1.33, 0);
    const dome = this.mesh(this.geo(new THREE.SphereGeometry(0.28, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2)), this.mats.marble);
    dome.position.set(-w / 2 + 1.2, 1.08, 0);
    g.add(machine, dome);
    this.scene.add(g);
  }

  private buildPlants() {
    const W = (FLOOR.w * S) / 2 + 0.25;
    const D = (FLOOR.h * S) / 2 + 0.25;
    const pot = this.geo(new THREE.CylinderGeometry(0.26, 0.2, 0.5, 18));
    const bush = this.geo(new THREE.IcosahedronGeometry(0.48, 1));
    for (const [x, z] of [[-W, -D], [W, -D], [-W, D - 1.2], [W, D - 1.2]]) {
      const g = new THREE.Group();
      const p = this.mesh(pot, this.mats.pot);
      p.position.y = 0.25;
      const b = this.mesh(bush, this.mats.leaf);
      b.position.y = 0.85;
      b.scale.set(1, 1.25, 1);
      g.add(p, b);
      g.position.set(x, 0, z);
      this.scene.add(g);
    }
  }

  /* one table with its chairs, glow and label */
  private buildTable(pos: Rect & { number: string }) {
    const g = new THREE.Group();
    const c = centre(pos);
    g.position.set(c.x, 0, c.z);
    const upright = pos.h > pos.w;
    if (upright) g.rotation.y = Math.PI / 2;
    const long = Math.max(pos.w, pos.h) * S;
    const short = Math.min(pos.w, pos.h) * S;
    const round = Math.abs(pos.w - pos.h) < 1;
    const L = round ? 0.84 : long * 0.82;
    const D = round ? 0.84 : short * 0.7;

    const top = new THREE.Group();
    if (round) {
      const t = this.mesh(this.geo(new THREE.CylinderGeometry(0.44, 0.44, 0.06, 40)), this.mats.top);
      t.position.y = 0.75;
      const stem = this.mesh(this.geo(new THREE.CylinderGeometry(0.04, 0.04, 0.72, 12)), this.mats.metal);
      stem.position.y = 0.36;
      const foot = this.mesh(this.geo(new THREE.CylinderGeometry(0.24, 0.26, 0.03, 28)), this.mats.metal);
      foot.position.y = 0.015;
      top.add(t, stem, foot);
    } else {
      const t = this.mesh(this.geo(new RoundedBoxGeometry(L, 0.06, D, 2, 0.025)), this.mats.top);
      t.position.y = 0.75;
      top.add(t);
      const leg = this.geo(new THREE.BoxGeometry(0.06, 0.72, 0.06));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const l = this.mesh(leg, this.mats.wood);
        l.position.set(sx * (L / 2 - 0.1), 0.36, sz * (D / 2 - 0.08));
        top.add(l);
      }
    }
    g.add(top);

    // the glow on the floor, in the status colour
    const haloTex = glowTexture();
    this.disposables.push(haloTex);
    const haloMat = new THREE.MeshBasicMaterial({ map: haloTex, color: STATUS.available.hex, transparent: true, opacity: 0.75, depthWrite: false });
    this.disposables.push(haloMat);
    const halo = new THREE.Mesh(this.geo(new THREE.PlaneGeometry(L + 1.5, D + 1.6)), haloMat);
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.006;
    g.add(halo);

    // a box round table and chairs that takes the clicks
    const hit = new THREE.Mesh(this.geo(new THREE.BoxGeometry(L + 0.9, 1.3, D + 1.1)), this.mats.hit);
    hit.position.y = 0.65;
    hit.userData.number = pos.number;
    g.add(hit);
    this.hits.push(hit);

    const label = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false }));
    label.position.set(0, 1.7, 0);
    label.scale.set(2.1, 0.84, 1);
    label.renderOrder = 10;
    g.add(label);

    this.scene.add(g);
    this.parts.set(pos.number, { group: g, top, halo, label });
  }

  /** Chairs follow the table's number of seats, half on each long side. */
  private placeChairs(p: TableParts, seats: number, pos: Rect) {
    p.group.children.filter((o) => o.userData.chair).forEach((o) => p.group.remove(o));
    const round = Math.abs(pos.w - pos.h) < 1;
    const long = Math.max(pos.w, pos.h) * S;
    const short = Math.min(pos.w, pos.h) * S;
    const L = round ? 0.84 : long * 0.82;
    const D = round ? 0.84 : short * 0.7;
    const n = Math.max(1, Math.min(10, seats || 4));
    const spots: { x: number; z: number; face: number }[] = [];
    if (round) {
      for (let i = 0; i < Math.min(n, 4); i++) {
        const a = (i / Math.min(n, 4)) * Math.PI * 2;
        // facing the middle of the table
        spots.push({ x: Math.cos(a) * 0.62, z: Math.sin(a) * 0.62, face: Math.atan2(-Math.cos(a), -Math.sin(a)) });
      }
    } else {
      const a = Math.ceil(n / 2);
      const b = n - a;
      for (const [count, side] of [[a, -1], [b, 1]] as [number, number][]) {
        for (let i = 0; i < count; i++) {
          const x = ((i + 0.5) / count - 0.5) * L;
          spots.push({ x, z: side * (D / 2 + 0.2), face: side < 0 ? 0 : Math.PI });
        }
      }
    }
    for (const s of spots) {
      const ch = this.chair();
      ch.position.set(s.x, 0, s.z);
      ch.rotation.y = s.face;
      ch.userData.chair = true;
      p.group.add(ch);
    }
  }

  private chairGeo?: { seat: THREE.BufferGeometry; back: THREE.BufferGeometry; leg: THREE.BufferGeometry };
  /** A chair facing +z (towards the table when placed on the -z side). */
  private chair() {
    this.chairGeo ??= {
      seat: this.geo(new RoundedBoxGeometry(0.44, 0.07, 0.42, 2, 0.03)),
      back: this.geo(new RoundedBoxGeometry(0.44, 0.42, 0.06, 2, 0.025)),
      leg: this.geo(new THREE.CylinderGeometry(0.018, 0.018, 0.45, 8)),
    };
    const g = new THREE.Group();
    const seat = this.mesh(this.chairGeo.seat, this.mats.seat);
    seat.position.y = 0.47;
    const back = this.mesh(this.chairGeo.back, this.mats.wood);
    back.position.set(0, 0.74, -0.19);
    g.add(seat, back);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const l = this.mesh(this.chairGeo.leg, this.mats.wood);
      l.position.set(sx * 0.18, 0.225, sz * 0.17);
      g.add(l);
    }
    return g;
  }

  /** Status colours, labels and chairs from the live tables. */
  setTables(tables: Table[]) {
    const byNumber = new Map(tables.map((t) => [t.number, t]));
    for (const pos of LAYOUT) {
      const p = this.parts.get(pos.number);
      if (!p) continue;
      const t = byNumber.get(pos.number);
      p.group.visible = !!t;
      if (!t) continue;
      const status = STATUS[t.status] ? t.status : 'available';
      if (p.seats !== t.seats) {
        p.seats = t.seats;
        this.placeChairs(p, t.seats, pos);
      }
      if (p.status !== status) {
        p.status = status;
        (p.halo.material as THREE.MeshBasicMaterial).color.set(STATUS[status].hex);
        const old = (p.label.material as THREE.SpriteMaterial).map;
        const tex = labelTexture(t.number, STATUS[status].label, STATUS[status].hex);
        (p.label.material as THREE.SpriteMaterial).map = tex;
        (p.label.material as THREE.SpriteMaterial).needsUpdate = true;
        old?.dispose();
      }
    }
  }

  /** Moves the camera smoothly to a place. */
  fly(to: THREE.Vector3) {
    this.spinLeft = 0;
    this.flyTo = to.clone();
  }

  /** One full turn round the café. */
  spin() {
    this.flyTo = null;
    if (this.camera.position.y > 18) this.camera.position.copy(HOME);
    this.spinLeft = Math.PI * 2;
  }

  private resize() {
    const w = this.el.clientWidth;
    const h = this.el.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.camera.aspect = w / h;
    // narrow screens: step back so the whole floor fits
    this.camera.fov = w / h < 1.1 ? 52 : 38;
    this.camera.updateProjectionMatrix();
  }

  private loop = () => {
    this.raf = requestAnimationFrame(this.loop);
    if (this.flyTo) {
      this.camera.position.lerp(this.flyTo, 0.08);
      if (this.camera.position.distanceTo(this.flyTo) < 0.02) this.flyTo = null;
    }
    if (this.spinLeft > 0) {
      const step = Math.min(this.spinLeft, 0.022);
      this.spinLeft -= step;
      const off = this.camera.position.clone().sub(this.controls.target);
      off.applyAxisAngle(new THREE.Vector3(0, 1, 0), step);
      this.camera.position.copy(this.controls.target).add(off);
    }
    // the hovered table rises a little
    for (const [n, p] of this.parts) {
      const goal = n === this.hovered ? 0.06 : 0;
      p.top.position.y += (goal - p.top.position.y) * 0.2;
    }
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  };

  private pick(e: PointerEvent): string | null {
    const r = this.renderer.domElement.getBoundingClientRect();
    const v = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(v, this.camera);
    const hit = this.ray.intersectObjects(this.hits.filter((h) => h.parent?.visible), false)[0];
    return (hit?.object.userData.number as string) ?? null;
  }

  private onDown = (e: PointerEvent) => {
    this.down = { x: e.clientX, y: e.clientY };
  };
  private onUp = (e: PointerEvent) => {
    if (!this.down) return;
    const moved = Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y);
    this.down = null;
    if (moved > 6) return; // that was a drag to turn the view
    const n = this.pick(e);
    if (n) this.onPick(n);
  };
  private onMove = (e: PointerEvent) => {
    if (e.buttons) return;
    this.hovered = this.pick(e);
    this.renderer.domElement.style.cursor = this.hovered ? 'pointer' : 'grab';
  };
  private onLeave = () => {
    this.hovered = null;
  };

  dispose() {
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    const c = this.renderer.domElement;
    c.removeEventListener('pointerdown', this.onDown);
    c.removeEventListener('pointerup', this.onUp);
    c.removeEventListener('pointermove', this.onMove);
    c.removeEventListener('pointerleave', this.onLeave);
    this.controls.dispose();
    for (const p of this.parts.values()) {
      const m = p.label.material as THREE.SpriteMaterial;
      m.map?.dispose();
      m.dispose();
    }
    this.disposables.forEach((d) => d.dispose());
    this.renderer.dispose();
    c.remove();
  }
}

/* ─────────────────────────── drawn textures ─────────────────────────── */

const canvas = (w: number, h: number) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!] as const;
};

const finish = (c: HTMLCanvasElement) => {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};

/** Warm oak planks. */
function planksTexture() {
  const [c, x] = canvas(1024, 1024);
  const rows = 8;
  const rh = c.height / rows;
  for (let r = 0; r < rows; r++) {
    let left = -((r * 197) % 380);
    while (left < c.width) {
      const len = 300 + ((r * 131 + left) % 220);
      const shade = 0.9 + (((r * 7 + Math.floor(left / 50)) % 10) / 10) * 0.14;
      x.fillStyle = `rgb(${Math.round(214 * shade)},${Math.round(176 * shade)},${Math.round(128 * shade)})`;
      x.fillRect(left, r * rh, len, rh);
      // grain
      x.strokeStyle = 'rgba(120,80,40,0.10)';
      x.lineWidth = 2;
      for (let g = 0; g < 5; g++) {
        x.beginPath();
        const y = r * rh + 10 + g * (rh / 5);
        x.moveTo(left, y);
        x.bezierCurveTo(left + len * 0.3, y + 6, left + len * 0.6, y - 6, left + len, y + 2);
        x.stroke();
      }
      x.fillStyle = 'rgba(80,50,25,0.35)';
      x.fillRect(left, r * rh, 3, rh);
      left += len;
    }
    x.fillStyle = 'rgba(80,50,25,0.4)';
    x.fillRect(0, r * rh, c.width, 3);
  }
  return finish(c);
}

/** A soft rounded glow, coloured by the material. */
function glowTexture() {
  const [c, x] = canvas(256, 256);
  const g = x.createRadialGradient(128, 128, 20, 128, 128, 128);
  g.addColorStop(0, 'rgba(255,255,255,0.9)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 256, 256);
  return finish(c);
}

function textTexture(text: string, o: { bg: string; fg: string; w: number; h: number; font: string; spacing: number }) {
  const [c, x] = canvas(o.w, o.h);
  x.fillStyle = o.bg;
  x.fillRect(0, 0, o.w, o.h);
  x.fillStyle = o.fg;
  x.font = o.font;
  x.textBaseline = 'middle';
  const letters = [...text];
  const widths = letters.map((l) => x.measureText(l).width);
  const total = widths.reduce((a, b) => a + b, 0) + o.spacing * (letters.length - 1);
  let left = (o.w - total) / 2;
  letters.forEach((l, i) => {
    x.fillText(l, left, o.h / 2 + 4);
    left += widths[i] + o.spacing;
  });
  return finish(c);
}

/** The badge above a table: its number and status. */
function labelTexture(number: string, status: string, hex: string) {
  const [c, x] = canvas(400, 160);
  const r = 70;
  x.shadowColor = 'rgba(20,35,28,0.35)';
  x.shadowBlur = 16;
  x.shadowOffsetY = 6;
  x.fillStyle = '#ffffff';
  x.beginPath();
  x.roundRect(14, 12, 372, 124, r);
  x.fill();
  x.shadowColor = 'transparent';
  // number disc
  x.fillStyle = '#14231c';
  x.beginPath();
  x.arc(84, 74, 50, 0, Math.PI * 2);
  x.fill();
  x.fillStyle = '#e6bd5e';
  x.font = '800 54px Outfit, sans-serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(number, 84, 78);
  // status
  x.fillStyle = hex;
  x.beginPath();
  x.arc(160, 74, 11, 0, Math.PI * 2);
  x.fill();
  x.fillStyle = '#14231c';
  x.textAlign = 'left';
  x.font = '700 34px Outfit, sans-serif';
  x.fillText(status, 182, 78);
  return finish(c);
}
