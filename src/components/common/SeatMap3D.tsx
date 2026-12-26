/**
 * The café floor in 3D: real tables and chairs where the 2D seat map puts them, the counter
 * along the front, and a camera that turns all the way round. Each table shows its number and
 * status above it and glows in its status colour on the floor; a click on it does what a click
 * on the 2D map does. Loaded only when shown (three.js is large).
 */
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { getLang, t as translated, useLang } from '../../i18n';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Eye, Map as MapIcon, RotateCcw } from 'lucide-react';
import { Table, TableStatus } from '../../types';
import { leaveMapPlace } from '../../utils/tableTransition';
import { COUNTER, FLOOR, LAYOUT, QR_LABEL, QR_LIVE, QrMark, Rect } from './SeatMap';

const STATUS: Record<TableStatus, { hex: string; label: string }> = {
  available: { hex: '#10b981', label: 'Available' },
  occupied: { hex: '#f59e0b', label: 'Order taken' },
  preparing: { hex: '#3b82f6', label: 'Preparing' },
  ready: { hex: '#0d9488', label: 'Ready' },
  served: { hex: '#a855f7', label: 'Served' },
};

/** Floor-plan units to metres: wide enough that chairs of tables side by side never touch. */
const S = 0.02;
const centre = (r: Rect) => ({ x: (r.x + r.w / 2 - FLOOR.w / 2) * S, z: (r.y + r.h / 2 - FLOOR.h / 2) * S });

/** The glass box: the café floor and the walls round it. */
const BOX_W = FLOOR.w * S + 1.2;
const BOX_D = FLOOR.h * S + 1.2;
const WALL_H = 1.35;
const TARGET = new THREE.Vector3(0, 0, 0);

type Props = { tables: Table[]; qr?: Map<string, QrMark>; onTableClick?: (t: Table) => void; interactive?: boolean };

/** The table whose screen was opened from here: when the map shows again, the camera flies back out of it. */
let returnFrom: { number: string; at: number } | null = null;

/**
 * The one 3D floor, kept (paused, off the page) while another screen is open. Building it takes
 * over half a second; putting the ready one back takes a moment, so Back never shows an empty map.
 */
let kept: Engine | null = null;
const takeEngine = () => {
  const ready = kept;
  kept = null;
  if (ready && !ready.lost) return ready;
  ready?.dispose();
  return new Engine();
};
const keepEngine = (engine: Engine) => {
  engine.detach();
  if (kept || engine.lost) engine.dispose();
  else kept = engine;
};

export default function SeatMap3D({ tables, qr, onTableClick, interactive = true }: Props) {
  const qrRef = useRef(qr);
  qrRef.current = qr;
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const clickRef = useRef(onTableClick);
  clickRef.current = interactive ? onTableClick : undefined;
  const lang = useLang(); // the status labels are drawn pictures
  const [failed, setFailed] = useState(false);
  /** 'in': going into a table, the map turns into the menu's green wall. */
  const [fade, setFade] = useState<'in' | 'out' | null>(null);
  const tablesRef = useRef(tables);
  tablesRef.current = tables;

  // Before the browser paints: the first picture is already drawn when the page appears.
  useLayoutEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    try {
      const engine = takeEngine();
      engine.attach(
        el,
        (n) => {
          const t = tablesRef.current.find((x) => x.number === n);
          if (t) clickRef.current?.(t);
        },
        (state) => setFade(state)
      );
      engineRef.current = engine;
      engine.setTables(tablesRef.current);
      engine.setQr(qrRef.current);
      // back from a table's screen (within a few minutes): fly out of that table
      if (returnFrom && Date.now() - returnFrom.at < 10 * 60_000) engine.leaveTable(returnFrom.number);
      else returnFrom = null;
      engine.drawNow();
      // Kept until the flight has ended: in development React mounts twice, and the second
      // mount (the one on screen) must still know which table to fly out of.
      return () => {
        keepEngine(engine);
        engineRef.current = null;
      };
    } catch (err) {
      console.warn('3D seat map could not start:', err);
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    engineRef.current?.setTables(tables);
  }, [tables, lang]);

  useEffect(() => {
    engineRef.current?.setQr(qr);
  }, [qr, lang]);

  if (failed) throw new Error('webgl'); // the 2D map takes over

  return (
    <div className="relative w-full overflow-hidden rounded-2xl bg-[radial-gradient(ellipse_at_top,#fffaf0_0%,#efe6d2_55%,#e3d7bd_100%)]">
      <div ref={mountRef} className="w-full touch-none" style={{ height: 'min(72vh, max(380px, 54vw))' }} />
      {fade === 'in' && <div className="table-enter-fade pointer-events-none absolute inset-0" />}

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-end gap-2 p-3 sm:justify-between">
        <span className="hidden rounded-full sm:inline bg-white/80 px-3 py-1.5 text-[11px] font-semibold text-stone-600 shadow-sm ring-1 ring-stone-200 backdrop-blur">
          Drag to turn · Scroll or pinch to zoom{interactive ? ' · Tap a table' : ''}
        </span>
        <div className="pointer-events-auto flex gap-1.5">
          <button
            type="button"
            onClick={() => engineRef.current?.fly('top')}
            className="flex items-center gap-1.5 rounded-full min-h-10 bg-white/85 px-3 py-1.5 text-xs font-bold text-stone-700 shadow-sm ring-1 ring-stone-200 backdrop-blur hover:bg-white"
          >
            <MapIcon className="h-3.5 w-3.5 text-amber-700" /> Top
          </button>
          <button
            type="button"
            onClick={() => engineRef.current?.fly('home')}
            className="flex items-center gap-1.5 rounded-full min-h-10 bg-white/85 px-3 py-1.5 text-xs font-bold text-stone-700 shadow-sm ring-1 ring-stone-200 backdrop-blur hover:bg-white"
          >
            <Eye className="h-3.5 w-3.5 text-amber-700" /> 3D
          </button>
          <button
            type="button"
            onClick={() => engineRef.current?.spin()}
            title="Turn round once"
            className="flex items-center gap-1.5 rounded-full min-h-10 bg-white/85 px-3 py-1.5 text-xs font-bold text-stone-700 shadow-sm ring-1 ring-stone-200 backdrop-blur hover:bg-white"
          >
            <RotateCcw className="h-3.5 w-3.5 text-amber-700" /> 360°
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────── the scene ─────────────────────────── */

type TableParts = {
  group: THREE.Group;
  top: THREE.Object3D;
  halo: THREE.Mesh;
  label: THREE.Sprite;
  status?: TableStatus;
  seats?: number;
  /** QR order: a gold ring on the floor that pulses, and a badge over the table's label. */
  qrRing: THREE.Mesh;
  qrBadge: THREE.Sprite;
  qr?: QrMark;
  /** The badge with the status written, and the small one (number and status dot) for a far view. */
  labelFull?: THREE.Texture;
  labelSmall?: THREE.Texture;
};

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
  private ro?: ResizeObserver;
  private down: { x: number; y: number } | null = null;
  private ray = new THREE.Raycaster();
  private mats: Record<string, THREE.Material> = {};
  /** Where the camera sits for the 3D and the top view: set from the screen size, so the box always fits. */
  private home = new THREE.Vector3(0, 20, 20);
  private top = new THREE.Vector3(0, 30, 0.01);
  /** Something changed: draw the next frame. Nothing is drawn while the picture stands still. */
  private dirty = true;
  private visible = true;
  private io?: IntersectionObserver;
  private el: HTMLElement | null = null;
  private onPick: (number: string) => void = () => {};
  private onEnter: (state: 'in' | 'out' | null) => void = () => {};
  private size = '';
  private lastTables: Table[] = [];
  private lastMove: PointerEvent | null = null;
  /** How far the user zoomed: 1 = the whole box just fits. Kept while the view turns round. */
  private zoom = 1;
  private lastDist = 0;

  /** Going into a table: the camera moves from where it was to just above the table. */
  private dive: {
    number: string;
    /** Time flown so far. Counted from drawn frames, so a slow first frame skips nothing. */
    elapsed: number;
    last?: number;
    frames?: number;
    fromPos: THREE.Vector3;
    fromTarget: THREE.Vector3;
    toPos: THREE.Vector3;
    toTarget: THREE.Vector3;
    done?: boolean;
    /** Coming back out of the table instead of going in. */
    out?: boolean;
    ms: number;
  } | null = null;

  constructor() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    MAX_ANISO = this.renderer.capabilities.getMaxAnisotropy();
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    // neutral: true colours and contrast (ACES washed the cream and wood out)
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false; // the room stands still: shadows are drawn when tables change

    this.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 200);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.copy(TARGET);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = false;
    this.controls.maxPolarAngle = Math.PI * 0.42;
    this.controls.addEventListener('start', () => {
      this.flyTo = null;
      this.spinLeft = 0;
    });
    this.controls.addEventListener('change', () => (this.dirty = true));

    this.buildMaterials();
    this.buildRoom();
    this.buildCounter();
    this.buildGlass();
    for (const pos of LAYOUT) this.buildTable(pos);

    const c = this.renderer.domElement;
    c.addEventListener('pointerdown', this.onDown);
    c.addEventListener('pointerup', this.onUp);
    c.addEventListener('pointermove', this.onMove);
    c.addEventListener('pointerleave', this.onLeave);

    // the badges are drawn text: draw them again once the brand font has arrived
    document.fonts
      ?.load('800 40px Outfit')
      .then((got) => {
        if (!got.length) return;
        for (const p of this.parts.values()) p.status = undefined;
        this.setTables(this.lastTables);
      })
      .catch(() => {});
  }

  /** The graphics card dropped this picture (sleep, driver restart): a new one is needed. */
  get lost() {
    return this.renderer.getContext().isContextLost();
  }

  /** Puts the floor on a page, in its starting view. */
  attach(el: HTMLElement, onPick: (number: string) => void, onEnter: (state: 'in' | 'out' | null) => void) {
    this.el = el;
    this.onPick = onPick;
    this.onEnter = onEnter;
    el.appendChild(this.renderer.domElement);
    this.ro = new ResizeObserver(() => {
      if (this.resize()) this.drawNow(); // a new size empties the picture: fill it in the same frame
    });
    this.ro.observe(el);
    // nothing is drawn while the map is scrolled out of sight
    this.io = new IntersectionObserver(([e]) => {
      this.visible = e.isIntersecting;
      this.dirty = true;
    });
    this.io.observe(el);
    this.visible = true;
    this.zoom = 1;
    this.lastDist = 0;
    this.size = '';
    this.resize();
    // stop any turn left over from last time
    this.controls.enableDamping = false;
    this.controls.update();
    this.controls.enableDamping = true;
    this.controls.target.copy(TARGET);
    this.camera.position.copy(this.home);
    this.controls.update();
    this.raf = requestAnimationFrame(this.loop);
  }

  /** Takes the floor off the page, ready to be put back. */
  detach() {
    cancelAnimationFrame(this.raf);
    this.ro?.disconnect();
    this.io?.disconnect();
    this.dive = null;
    this.flyTo = null;
    this.spinLeft = 0;
    this.hovered = null;
    this.down = null;
    this.lastMove = null;
    for (const p of this.parts.values()) p.top.position.y = 0;
    this.renderer.domElement.remove();
    this.renderer.domElement.style.cursor = 'grab';
    this.el = null;
    this.onPick = () => {};
    this.onEnter = () => {};
  }

  /** Draws the present view at once, without waiting for the next frame. */
  drawNow() {
    if (this.dive) {
      this.stepDive();
      return;
    }
    this.keepInFrame();
    this.updateLabelSize();
    this.dirty = false;
    this.renderer.render(this.scene, this.camera);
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
    this.mats.glass = keep(new THREE.MeshStandardMaterial({ color: '#e8f6ff', transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.2, side: THREE.DoubleSide, depthWrite: false }));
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
    this.scene.add(new THREE.HemisphereLight('#fff7e6', '#4a3b2a', 0.95));
    const sun = new THREE.DirectionalLight('#fff1d6', 2.6);
    sun.position.set(-8, 18, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -BOX_W / 2 - 1;
    sun.shadow.camera.right = BOX_W / 2 + 1;
    sun.shadow.camera.top = BOX_D / 2 + 1;
    sun.shadow.camera.bottom = -BOX_D / 2 - 1;
    sun.shadow.camera.far = 60;
    sun.shadow.bias = -0.0004;
    sun.shadow.radius = 4;
    this.scene.add(sun);
    const fill = new THREE.DirectionalLight('#ffe2b0', 0.5);
    fill.position.set(8, 6, -6);
    this.scene.add(fill);

    const W = BOX_W;
    const D = BOX_D;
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
    this.scene.add(g);
  }

  /** Glass walls round the floor, open at the top, in a thin gold frame, with the café's name on the front. */
  private buildGlass() {
    const W = BOX_W;
    const D = BOX_D;
    const t = 0.03;
    // the gate sits halfway between tables 2 and 11
    const t2 = LAYOUT.find((p) => p.number === '2')!;
    const t11 = LAYOUT.find((p) => p.number === '11')!;
    const gx = (centre(t2).x + centre(t11).x) / 2;
    const G = 2.6; // gate width
    const gL = gx - G / 2;
    const gR = gx + G / 2;
    const glass = (w: number, x: number, z: number, rotY: number) => {
      const m = new THREE.Mesh(this.geo(new THREE.PlaneGeometry(w, WALL_H)), this.mats.glass);
      m.position.set(x, WALL_H / 2, z);
      m.rotation.y = rotY;
      m.renderOrder = 2;
      this.scene.add(m);
    };
    // back wall in two parts with the gate between
    glass(gL + W / 2, (-W / 2 + gL) / 2, -D / 2, 0);
    glass(W / 2 - gR, (gR + W / 2) / 2, -D / 2, 0);
    glass(W, 0, D / 2, 0);
    glass(D, -W / 2, 0, Math.PI / 2);
    glass(D, W / 2, 0, Math.PI / 2);

    const bar = (sx: number, sy: number, sz: number, x: number, y: number, z: number) => {
      const b = this.mesh(this.geo(new THREE.BoxGeometry(sx, sy, sz)), this.mats.metal, false);
      b.position.set(x, y, z);
      this.scene.add(b);
    };
    // top and bottom rails
    for (const y of [WALL_H, 0.02]) {
      bar(gL + W / 2, t, t, (-W / 2 + gL) / 2, y, -D / 2);
      bar(W / 2 - gR, t, t, (gR + W / 2) / 2, y, -D / 2);
      bar(W + t, t, t, 0, y, D / 2);
      bar(t, t, D + t, -W / 2, y, 0);
      bar(t, t, D + t, W / 2, y, 0);
    }
    // posts: the corners and every few metres
    const posts = (len: number, n: number) => Array.from({ length: n + 1 }, (_, i) => -len / 2 + (i * len) / n);
    for (const x of posts(W, 6)) {
      if (x < gL - 0.2 || x > gR + 0.2) bar(t, WALL_H, t, x, WALL_H / 2, -D / 2);
      bar(t, WALL_H, t, x, WALL_H / 2, D / 2);
    }
    this.buildGate(gx, G, -D / 2);
    for (const z of posts(D, 3)) {
      bar(t, WALL_H, t, -W / 2, WALL_H / 2, z);
      bar(t, WALL_H, t, W / 2, WALL_H / 2, z);
    }

    // the name plate on the front glass
    const tex = textTexture('KRIDHA CAFE', { bg: '#14231c', fg: '#e6bd5e', w: 1024, h: 160, font: '800 84px Outfit, sans-serif', spacing: 22 });
    this.disposables.push(tex);
    const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
    this.disposables.push(mat);
    const plate = new THREE.Mesh(this.geo(new THREE.PlaneGeometry(4.2, 0.66)), mat);
    plate.position.set(0, WALL_H - 0.4, D / 2 + 0.01);
    // the same plate facing in, so it reads the right way round from the far side too
    const inner = plate.clone();
    inner.position.z = D / 2 - 0.01;
    inner.rotation.y = Math.PI;
    this.scene.add(plate, inner);
  }

  /** A tall gold door frame with two glass doors standing open inwards, an ENTRANCE sign and a mat. */
  private buildGate(gx: number, G: number, z: number) {
    const H = 2.2;
    const f = 0.07;
    const g = new THREE.Group();
    g.position.set(gx, 0, z);
    const bar = (sx: number, sy: number, sz: number, x: number, y: number, zz: number) => {
      const b = this.mesh(this.geo(new THREE.BoxGeometry(sx, sy, sz)), this.mats.metal);
      b.position.set(x, y, zz);
      g.add(b);
    };
    // frame: two posts and the header
    bar(f, H, f, -G / 2, H / 2, 0);
    bar(f, H, f, G / 2, H / 2, 0);
    bar(G + f, f, f * 1.4, 0, H, 0);

    // the sign above the doors, readable from outside and inside
    const tex = textTexture('ENTRANCE', { bg: '#14231c', fg: '#e6bd5e', w: 1024, h: 160, font: '800 84px Outfit, sans-serif', spacing: 26 });
    this.disposables.push(tex);
    const signMat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
    this.disposables.push(signMat);
    const sign = new THREE.Mesh(this.geo(new THREE.PlaneGeometry(G * 0.92, G * 0.92 * 0.156)), signMat);
    sign.position.set(0, H + 0.3, -0.04);
    sign.rotation.y = Math.PI;
    const signIn = sign.clone();
    signIn.position.z = 0.04;
    signIn.rotation.y = 0;
    const board = this.mesh(this.geo(new THREE.BoxGeometry(G * 0.96, G * 0.96 * 0.17, 0.06)), this.mats.base);
    board.position.set(0, H + 0.3, 0);
    g.add(board, sign, signIn);

    // two doors, hinged on the posts, standing open into the café
    const leafW = G / 2 - 0.05;
    const leafH = H - 0.1;
    const leafGlass = this.geo(new THREE.PlaneGeometry(leafW - 0.08, leafH - 0.1));
    for (const side of [-1, 1]) {
      const hinge = new THREE.Group();
      hinge.position.set(side * (G / 2 - 0.04), 0, 0);
      hinge.rotation.y = side * 0.75; // swing inwards
      const dir = -side; // the leaf reaches towards the middle
      const leaf = new THREE.Group();
      leaf.position.x = (dir * leafW) / 2;
      const pane = new THREE.Mesh(leafGlass, this.mats.glass);
      pane.position.y = leafH / 2 + 0.05;
      pane.renderOrder = 2;
      leaf.add(pane);
      const edge = (sx: number, sy: number, x: number, y: number) => {
        const b = this.mesh(this.geo(new THREE.BoxGeometry(sx, sy, 0.04)), this.mats.metal);
        b.position.set(x, y, 0);
        leaf.add(b);
      };
      edge(leafW, 0.05, 0, 0.05);
      edge(leafW, 0.05, 0, leafH);
      edge(0.05, leafH, -leafW / 2, leafH / 2 + 0.025);
      edge(0.05, leafH, leafW / 2, leafH / 2 + 0.025);
      // a long pull handle near the meeting edge
      const handle = this.mesh(this.geo(new THREE.CylinderGeometry(0.018, 0.018, 0.7, 10)), this.mats.metal);
      handle.position.set((dir * leafW) / 2 - dir * 0.14, 1.05, 0.06);
      leaf.add(handle);
      hinge.add(leaf);
      g.add(hinge);
    }

    // a welcome mat just inside
    const mat = this.mesh(this.geo(new RoundedBoxGeometry(G * 0.85, 0.02, 0.95, 2, 0.01)), this.mats.seat, false);
    mat.position.set(0, 0.012, 0.75);
    g.add(mat);

    this.scene.add(g);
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
    const L = round ? 0.84 : long * 0.54;
    const D = round ? 0.84 : short * 0.56;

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

    // the same size on screen however far away, so it always reads clearly (sized in resize())
    const label = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, sizeAttenuation: false }));
    label.position.set(0, 1.5, 0);
    label.renderOrder = 10;
    g.add(label);

    this.scene.add(g);
    const ringMat = new THREE.MeshBasicMaterial({ color: '#f2b62c', transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide });
    this.disposables.push(ringMat);
    const r = Math.max(L, D) / 2 + 0.55;
    const qrRing = new THREE.Mesh(this.geo(new THREE.RingGeometry(r, r + 0.12, 64)), ringMat);
    qrRing.rotation.x = -Math.PI / 2;
    qrRing.position.y = 0.012;
    qrRing.visible = false;
    g.add(qrRing);
    // sits just above the label on screen
    const qrBadge = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, sizeAttenuation: false }));
    qrBadge.position.set(0, 1.5, 0);
    qrBadge.center.set(0.5, -0.78);
    qrBadge.renderOrder = 11;
    qrBadge.visible = false;
    g.add(qrBadge);
    this.parts.set(pos.number, { group: g, top, halo, label, qrRing, qrBadge });
  }

  /** Chairs follow the table's number of seats, half on each long side. */
  private placeChairs(p: TableParts, seats: number, pos: Rect) {
    p.group.children.filter((o) => o.userData.chair).forEach((o) => p.group.remove(o));
    const round = Math.abs(pos.w - pos.h) < 1;
    const long = Math.max(pos.w, pos.h) * S;
    const short = Math.min(pos.w, pos.h) * S;
    const L = round ? 0.84 : long * 0.54;
    const D = round ? 0.84 : short * 0.56;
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

  private pulsing = false;
  private qrTextures = new Map<string, THREE.Texture>();
  private labelLang = getLang();

  /** Shows which tables have a QR order. */
  setQr(qr: Map<string, QrMark> | undefined) {
    this.pulsing = false;
    for (const [n, p] of this.parts) {
      const mark = qr?.get(n);
      p.qr = mark;
      p.qrRing.visible = !!mark;
      p.qrBadge.visible = !!mark;
      if (!mark) continue;
      const text = translated(QR_LABEL[mark]);
      if (!this.qrTextures.has(text)) this.qrTextures.set(text, qrBadgeTexture(text, true));
      const m = p.qrBadge.material as THREE.SpriteMaterial;
      m.map = this.qrTextures.get(text)!;
      m.needsUpdate = true;
      if (QR_LIVE(mark)) this.pulsing = true;
      else {
        p.qrRing.scale.set(1, 1, 1);
        (p.qrRing.material as THREE.MeshBasicMaterial).opacity = 0.7;
      }
    }
    this.dirty = true;
  }

  private badge = 0.05;
  /** Far view (zoomed out, or a small screen): badges show only the number and a status dot. */
  private small = false;

  private showLabel(p: TableParts) {
    const m = p.label.material as THREE.SpriteMaterial;
    const tex = (this.small ? p.labelSmall : p.labelFull) ?? p.labelFull ?? null;
    if (m.map !== tex) {
      m.map = tex;
      m.needsUpdate = true;
    }
    p.label.scale.set(this.small ? this.badge : this.badge * 3, this.badge, 1);
  }

  /** Switches to the small badges when the café is drawn small, back when it is big again. */
  private updateLabelSize() {
    // how big the café is on screen: the box width in pixels, from the camera distance
    const dist = this.camera.position.distanceTo(this.controls.target);
    const h = this.el?.clientHeight || 1;
    const pxPerMetre = h / (2 * dist * Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2));
    const boxPx = BOX_W * pxPerMetre;
    // the closest tables (5 and 6) are about 13% of the box apart; the full badge is 3 badges wide.
    // Small badges once full ones would touch (a little gap between the two so it does not flicker)
    const badgePx = Math.min(54, Math.max(38, h / 14));
    const need = badgePx * 22;
    const small = this.small ? boxPx < need * 1.05 : boxPx < need * 0.95;
    if (small === this.small) return;
    this.small = small;
    for (const p of this.parts.values()) this.showLabel(p);
    this.dirty = true;
  }

  /** Status colours, labels and chairs from the live tables. */
  setTables(tables: Table[]) {
    this.lastTables = tables;
    if (this.labelLang !== getLang()) {
      this.labelLang = getLang();
      for (const p of this.parts.values()) p.status = undefined; // draw every label again
    }
    const byNumber = new Map(tables.map((t) => [t.number, t]));
    this.dirty = true;
    this.renderer.shadowMap.needsUpdate = true; // chairs may have changed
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
        p.labelFull?.dispose();
        p.labelSmall?.dispose();
        p.labelFull = labelTexture(t.number, translated(STATUS[status].label), STATUS[status].hex);
        p.labelSmall = smallLabelTexture(t.number, STATUS[status].hex);
        this.showLabel(p);
      }
    }
  }

  /** Moves the camera smoothly to a place. */
  fly(view: 'home' | 'top') {
    this.spinLeft = 0;
    this.zoom = 1;
    this.flyTo = (view === 'top' ? this.top : this.home).clone();
  }

  /** One full turn round the café. */
  spin() {
    this.flyTo = null;
    if (this.camera.position.distanceTo(this.top) < 1) this.camera.position.copy(this.home);
    this.spinLeft = Math.PI * 2;
  }

  /** Fits the picture to its place on the page; true when the size changed. */
  private resize() {
    const w = this.el?.clientWidth ?? 0;
    const h = this.el?.clientHeight ?? 0;
    const size = `${w}x${h}@${window.devicePixelRatio}`;
    if (!w || !h || size === this.size) return false;
    this.size = size;
    // Drawn at least 1.75× the screen's pixels and shrunk to fit: sharp, clean edges even on a
    // plain 1080p screen or TV; checked again on every resize (browser zoom changes it too)
    this.renderer.setPixelRatio(Math.min(2, Math.max(1.75, window.devicePixelRatio)));
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    // table badges about 40px tall on any screen
    const badge = (Math.min(54, Math.max(38, h / 14)) / h) * 2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2);
    this.badge = badge;
    for (const p of this.parts.values()) {
      this.showLabel(p);
      p.qrBadge.scale.set(badge * 2.4, badge * 0.8, 1);
    }

    const homeDir = new THREE.Vector3(0, 0.74, 0.67).normalize();
    this.home.copy(TARGET).addScaledVector(homeDir, this.fitDistance(homeDir));
    const topDir = new THREE.Vector3(0, 1, 0.0005).normalize();
    this.top.copy(TARGET).addScaledVector(topDir, this.fitDistance(topDir));
    this.controls.minDistance = 0.1;
    this.controls.maxDistance = 500;
    this.lastDist = 0; // fit again at the new size
    this.dirty = true;
    return true;
  }

  /** The box corners: floor and wall tops. */
  private corners = [-1, 1].flatMap((sx) =>
    [0, 2.75].flatMap((y) => [-1, 1].map((sz) => new THREE.Vector3((sx * BOX_W) / 2, y, (sz * BOX_D) / 2)))
  );

  /** The nearest distance, looking from this side, at which every corner of the box is on screen. */
  private fitDistance(dir: THREE.Vector3) {
    const forward = dir.clone().negate();
    const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0));
    if (right.lengthSq() < 1e-6) right.set(1, 0, 0);
    right.normalize();
    const up = new THREE.Vector3().crossVectors(right, forward);
    const tanV = Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2) * 0.96;
    const tanH = tanV * this.camera.aspect;
    let need = 0;
    for (const c of this.corners) {
      const q = c.clone().sub(TARGET);
      const depthOff = q.dot(forward);
      need = Math.max(need, Math.abs(q.dot(right)) / tanH - depthOff, Math.abs(q.dot(up)) / tanV - depthOff);
    }
    return need;
  }

  /**
   * Keeps the box on screen while the view turns: the distance follows what this side needs,
   * times the user's own zoom (pinch or wheel), which may go in to half and out a little.
   */
  private keepInFrame() {
    const off = this.camera.position.clone().sub(this.controls.target);
    const dist = off.length();
    const dir = off.clone().normalize();
    const need = this.fitDistance(dir);
    if (this.lastDist && !this.flyTo && Math.abs(dist - this.lastDist) > 1e-3) {
      // the distance changed without a turn: that was the user zooming
      this.zoom = THREE.MathUtils.clamp(dist / need, 0.42, 1.3);
    }
    if (this.flyTo) {
      this.lastDist = dist;
      return;
    }
    const want = need * this.zoom;
    if (Math.abs(want - dist) > 1e-3) {
      this.camera.position.copy(this.controls.target).addScaledVector(dir, want);
      this.camera.lookAt(this.controls.target);
    }
    this.lastDist = want;
  }

  /** Where the camera stands close to a table, looking from the side of `from`. */
  private closeTo(n: string, from: THREE.Vector3) {
    const p = this.parts.get(n)!;
    const target = p.group.position.clone().setY(0.75);
    const off = from.clone().sub(target);
    const dir = new THREE.Vector3(off.x, 0, off.z);
    if (dir.lengthSq() < 1e-4) dir.set(0, 0, 1);
    dir.normalize().multiplyScalar(0.8).setY(0.62).normalize();
    return { pos: target.clone().addScaledVector(dir, 2.4), target };
  }

  /** Flies into a table, then opens it. */
  private enterTable(n: string) {
    if (!this.parts.has(n)) return this.onPick(n);
    const close = this.closeTo(n, this.camera.position);
    this.flyTo = null;
    this.spinLeft = 0;
    this.hovered = n;
    this.dive = {
      number: n,
      elapsed: 0,
      fromPos: this.camera.position.clone(),
      fromTarget: this.controls.target.clone(),
      toPos: close.pos,
      toTarget: close.target,
      ms: 750,
    };
    this.onEnter('in');
  }

  /** Starts inside a table and flies back out to the whole café (after Back on the table's screen). */
  leaveTable(n: string) {
    if (!this.parts.has(n)) return;
    const close = this.closeTo(n, this.home);
    this.camera.position.copy(close.pos);
    this.controls.target.copy(close.target);
    this.camera.lookAt(close.target);
    this.dive = {
      number: n,
      elapsed: -80, // a moment to show the table before moving
      fromPos: close.pos,
      fromTarget: close.target,
      toPos: this.home.clone(),
      toTarget: TARGET.clone(),
      out: true,
      ms: 1000,
    };
    this.onEnter('out');
  }

  private stepDive() {
    const d = this.dive!;
    this.updateLabelSize();
    const now = performance.now();
    // only the first frames may be slow (the scene is being prepared); after that it keeps real
    // time, so a slow computer drops frames instead of taking longer
    d.frames = (d.frames ?? 0) + 1;
    if (d.last !== undefined) d.elapsed += Math.min(now - d.last, d.frames <= 4 ? 50 : 250);
    d.last = now;
    if (d.out) d.toPos.copy(this.home); // follows a resize on the way
    const t = THREE.MathUtils.clamp(d.elapsed / d.ms, 0, 1);
    const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; // ease in and out
    this.camera.position.lerpVectors(d.fromPos, d.toPos, e);
    this.controls.target.lerpVectors(d.fromTarget, d.toTarget, e);
    this.camera.lookAt(this.controls.target);
    this.renderer.render(this.scene, this.camera);
    if (t < 1 || d.done) return;
    d.done = true;
    if (d.out) {
      // back to the normal view, free to turn
      returnFrom = null;
      this.dive = null;
      this.lastDist = 0;
      this.dirty = true;
      this.onEnter(null);
      return;
    }
    returnFrom = { number: d.number, at: Date.now() };
    leaveMapPlace(this.el);
    this.onPick(d.number);
    // if this view is still on screen (a dialog opened over it), step back out to where it was
    setTimeout(() => {
      if (this.dive !== d) return;
      returnFrom = null; // still here: a dialog opened over the map, nothing to fly back from
      leaveMapPlace(null);
      this.camera.position.copy(d.fromPos);
      this.controls.target.copy(d.fromTarget);
      this.camera.lookAt(this.controls.target);
      this.dive = null;
      this.lastDist = 0;
      this.dirty = true;
      this.onEnter(null);
    }, 450);
  }

  private loop = () => {
    this.raf = requestAnimationFrame(this.loop);
    if (!this.visible) return;
    if (this.dive) {
      if (!this.dive.done) this.stepDive();
      return;
    }
    let moving = false;
    if (this.lastMove) {
      const e = this.lastMove;
      this.lastMove = null;
      const n = this.pick(e);
      if (n !== this.hovered) {
        this.hovered = n;
        this.renderer.domElement.style.cursor = n ? 'pointer' : 'grab';
      }
    }
    if (this.flyTo) {
      moving = true;
      this.camera.position.lerp(this.flyTo, 0.1);
      if (this.camera.position.distanceTo(this.flyTo) < 0.03) this.flyTo = null;
    }
    if (this.spinLeft > 0) {
      moving = true;
      const step = Math.min(this.spinLeft, 0.022);
      this.spinLeft -= step;
      const off = this.camera.position.clone().sub(this.controls.target);
      off.applyAxisAngle(new THREE.Vector3(0, 1, 0), step);
      this.camera.position.copy(this.controls.target).add(off);
    }
    // QR tables: the gold ring pulses while the customer is ordering
    if (this.pulsing) {
      const k = (performance.now() % 1400) / 1400;
      for (const p of this.parts.values()) {
        if (!p.qrRing.visible) continue;
        const live = QR_LIVE(p.qr);
        const s = live ? 1 + k * 0.35 : 1;
        p.qrRing.scale.set(s, s, 1);
        (p.qrRing.material as THREE.MeshBasicMaterial).opacity = live ? 0.95 * (1 - k) + 0.15 : 0.7;
      }
      moving = true;
    }
    // the hovered table rises a little
    for (const [n, p] of this.parts) {
      const goal = n === this.hovered ? 0.06 : 0;
      const gap = goal - p.top.position.y;
      if (Math.abs(gap) > 0.001) {
        p.top.position.y += gap * 0.25;
        moving = true;
      } else p.top.position.y = goal;
    }
    const changed = this.controls.update();
    if (changed || moving || this.dirty) {
      this.keepInFrame();
      this.updateLabelSize();
    }
    if (!changed && !moving && !this.dirty) return;
    this.dirty = false;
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
    if (this.dive) return;
    const n = this.pick(e);
    if (n) this.enterTable(n);
  };
  // the table under the mouse is looked up once a frame, not on every move
  private onMove = (e: PointerEvent) => {
    if (!e.buttons) this.lastMove = e;
  };
  private onLeave = () => {
    this.hovered = null;
    this.dirty = true;
  };

  dispose() {
    this.detach();
    const c = this.renderer.domElement;
    c.removeEventListener('pointerdown', this.onDown);
    c.removeEventListener('pointerup', this.onUp);
    c.removeEventListener('pointermove', this.onMove);
    c.removeEventListener('pointerleave', this.onLeave);
    this.controls.dispose();
    for (const p of this.parts.values()) {
      const m = p.label.material as THREE.SpriteMaterial;
      p.labelFull?.dispose();
      p.labelSmall?.dispose();
      m.dispose();
      (p.qrBadge.material as THREE.SpriteMaterial).dispose();
    }
    this.qrTextures.forEach((t) => t.dispose());
    this.disposables.forEach((d) => d.dispose());
    this.renderer.dispose();
  }
}

/* ─────────────────────────── drawn textures ─────────────────────────── */

const canvas = (w: number, h: number) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!] as const;
};

const finish = (c: HTMLCanvasElement, crisp = false) => {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = MAX_ANISO;
  if (crisp) {
    // labels are shown about their own size: plain smoothing keeps letters sharp
    t.generateMipmaps = false;
    t.minFilter = THREE.LinearFilter;
  }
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

/** The QR badge: a gold pill (dark when the order is only being served). */
function qrBadgeTexture(text: string, live: boolean) {
  const [c, x] = canvas(768, 256);
  x.scale(2, 2); // drawn at twice the size for sharp letters
  x.fillStyle = live ? '#f2b62c' : '#14231c';
  x.beginPath();
  x.roundRect(6, 6, 372, 116, 58);
  x.fill();
  x.strokeStyle = live ? '#946a1f' : '#e6bd5e';
  x.lineWidth = 5;
  x.stroke();
  // a small QR square
  const ink = live ? '#14231c' : '#e6bd5e';
  x.fillStyle = ink;
  const q = 44;
  const qx = 40;
  const qy = 64 - q / 2;
  x.fillRect(qx, qy, q, q);
  x.fillStyle = live ? '#f2b62c' : '#14231c';
  x.fillRect(qx + 6, qy + 6, q - 12, q - 12);
  x.fillStyle = ink;
  x.fillRect(qx + 14, qy + 14, q - 28, q - 28);
  // the text fits the pill: a smaller size for a longer word
  let size = 46;
  x.font = `800 ${size}px Outfit, sans-serif`;
  while (size > 26 && x.measureText(text).width > 384 - 100 - 26) {
    size -= 2;
    x.font = `800 ${size}px Outfit, sans-serif`;
  }
  x.textBaseline = 'middle';
  x.fillText(text, 100, 68);
  return finish(c, true);
}

/** Set by the engine before the first texture is drawn. */
let MAX_ANISO = 4;

/** The small badge for a far view: the number in its dark disc, the status as a coloured dot. */
function smallLabelTexture(number: string, hex: string) {
  const [c, x] = canvas(320, 320);
  x.scale(2, 2); // drawn at twice the size for sharp letters
  x.shadowColor = 'rgba(20,35,28,0.35)';
  x.shadowBlur = 10;
  x.shadowOffsetY = 4;
  x.fillStyle = '#14231c';
  x.beginPath();
  x.arc(80, 82, 62, 0, Math.PI * 2);
  x.fill();
  x.shadowColor = 'transparent';
  x.strokeStyle = '#e6bd5e';
  x.lineWidth = 4;
  x.stroke();
  x.fillStyle = '#e6bd5e';
  x.font = `800 ${number.length > 1 ? 58 : 66}px Outfit, sans-serif`;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(number, 80, 86);
  // status dot, top right, with a white ring
  x.fillStyle = '#ffffff';
  x.beginPath();
  x.arc(128, 34, 22, 0, Math.PI * 2);
  x.fill();
  x.fillStyle = hex;
  x.beginPath();
  x.arc(128, 34, 15, 0, Math.PI * 2);
  x.fill();
  return finish(c, true);
}

/** The badge above a table: its number and status. */
function labelTexture(number: string, status: string, hex: string) {
  const [c, x] = canvas(960, 320);
  x.scale(2, 2); // drawn at twice the size for sharp letters
  const r = 70;
  x.shadowColor = 'rgba(20,35,28,0.35)';
  x.shadowBlur = 16;
  x.shadowOffsetY = 6;
  x.fillStyle = '#ffffff';
  x.beginPath();
  x.roundRect(14, 12, 452, 124, r);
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
  x.font = '800 40px Outfit, sans-serif';
  x.fillText(status, 182, 78, 270);
  return finish(c, true);
}
