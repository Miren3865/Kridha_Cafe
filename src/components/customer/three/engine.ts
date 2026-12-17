/**
 * One small 3D renderer shared by every customer screen (phones allow only a few, and each costs
 * memory). It draws only while it is visible, and lowers its own quality when the phone is slow.
 */
import {
  BackSide,
  BoxGeometry,
  DirectionalLight,
  Group,
  Mesh,
  MeshBasicMaterial,
  NeutralToneMapping,
  Object3D,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  Texture,
  WebGLRenderer,
} from 'three';
import { logoReady } from './kit';
import { Model, buildModel } from './models';
import { PRODUCTS } from './products';
import type { StageView } from './views';

/** Visible height in 3D units. Products are about 2.6 tall. */
const VIEW_HEIGHT: Partial<Record<StageView, number>> = { logo: 3.35, coins: 2.6, success: 2.3, sending: 2.8, failed: 2.5 };
const FOV = 28;
/** Seconds for one product to turn into the next. */
const SWAP = 0.5;
const TURN = Math.PI * 2;
/** Views whose page shows a still picture of this very scene while the 3D loads: they start standing, so the change is not seen. */
const HAS_STILL = new Set<StageView>(['logo']);

/** Runs when the phone has nothing to do. */
const whenIdle = () =>
  new Promise<void>((resolve) => {
    if (window.requestIdleCallback) window.requestIdleCallback(() => resolve(), { timeout: 4000 });
    else setTimeout(resolve, 350);
  });

interface Shown {
  view: StageView;
  model: Model;
  holder: Group;
  since: number;
  /** The side it comes in from: 1 = right, -1 = left, 0 = grows in place. */
  from: number;
  leaving: number | null;
  /** The side it goes out to. */
  to: number;
}

/** Soft studio light for reflections in glass and gold. */
const studio = () => {
  const scene = new Scene();
  const box = new BoxGeometry();
  const panel = (color: string, strength: number, position: [number, number, number], size: [number, number, number]) => {
    const m = new MeshBasicMaterial({ color });
    m.color.multiplyScalar(strength);
    const mesh = new Mesh(box, m);
    mesh.position.set(...position);
    mesh.scale.set(...size);
    scene.add(mesh);
  };
  const room = new Mesh(box, new MeshBasicMaterial({ color: '#6f6b62', side: BackSide }));
  room.scale.setScalar(20);
  scene.add(room);
  panel('#fff6e0', 7, [0, 9, 2], [10, 0.2, 8]);
  panel('#ffffff', 6, [-9, 2, 4], [0.2, 9, 4]);
  panel('#ffd98a', 4, [9, 1, 3], [0.2, 7, 4]);
  // two strips behind the product draw a bright line along its edges
  panel('#ffffff', 9, [-6, 2, -7], [1.2, 9, 0.2]);
  panel('#ffe2a8', 9, [6, 2, -7], [1.2, 9, 0.2]);
  return scene;
};

export class Engine {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(FOV, 1, 0.1, 50);
  private host: HTMLElement | null = null;
  private shown: Shown[] = [];
  /** Models that are built and ready to draw without a pause. */
  private models = new Map<StageView, Model>();
  private preparing = new Map<StageView, Promise<void>>();
  private wanted: StageView | null = null;
  private warming = false;
  private frame = 0;
  private last = 0;
  private clock = 0;
  private lastDraw = 0;
  private draws = 0;
  private onScreen = true;
  /** Half the visible width in 3D units. */
  private half = 1;
  private spin = 0;
  private spinSpeed = 0;
  private dragX: number | null = null;
  /** 0 = full, 1 = fewer pixels, 2 = still picture that moves only when something changes */
  private level = 0;
  private slowFrames = 0;
  private samples = 0;
  private sizeWatch = new ResizeObserver(() => this.resize());
  private seenWatch = new IntersectionObserver((entries) => {
    this.onScreen = entries[entries.length - 1].isIntersecting;
    this.wake();
  });
  onLost: () => void = () => {};

  constructor() {
    this.renderer = new WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: 'low-power',
      // no graphics chip: the flat pictures are better than a slow page
      failIfMajorPerformanceCaveat: true,
    });
    this.renderer.toneMapping = NeutralToneMapping;
    const canvas = this.renderer.domElement;
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      cancelAnimationFrame(this.frame);
      this.onLost();
    });
    const pmrem = new PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(studio(), 0.03).texture;
    pmrem.dispose();
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.autoUpdate = false; // see draw()
    const key = new DirectionalLight('#fff8ec', 2.1);
    key.position.set(-2.4, 4.5, 4);
    key.castShadow = true;
    key.shadow.mapSize.set(768, 768);
    key.shadow.camera.left = key.shadow.camera.bottom = -2.4;
    key.shadow.camera.right = key.shadow.camera.top = 2.4;
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.025;
    key.shadow.radius = 5;
    this.scene.add(key);
    document.addEventListener('visibilitychange', () => this.wake());
  }

  /** Puts the canvas into a screen. Waits for the shaders, so the first frame does not freeze the page. */
  async mount(host: HTMLElement, view: StageView): Promise<boolean> {
    this.host = host;
    this.wanted = view;
    await logoReady; // the logo is printed on the products
    await this.prepare(view);
    if (this.host !== host) return false;
    this.shown.forEach((s) => this.scene.remove(s.holder));
    this.shown = [];
    this.spin = this.spinSpeed = 0;
    this.dragX = null;
    this.show(view);
    this.resize();
    host.appendChild(this.renderer.domElement);
    this.onScreen = true;
    this.sizeWatch.observe(host);
    this.seenWatch.observe(host);
    host.addEventListener('pointerdown', this.down);
    host.addEventListener('pointermove', this.move);
    host.addEventListener('pointerup', this.up);
    host.addEventListener('pointercancel', this.up);
    host.addEventListener('pointerleave', this.up);
    this.shown.forEach((s) => (s.since = this.clock - (HAS_STILL.has(s.view) ? SWAP : 0)));
    this.samples = this.slowFrames = 0;
    this.wake();
    if (view in PRODUCTS) void this.prepareMenu();
    return true;
  }

  /** Builds a model and lets the graphics chip get it ready in the background, so that showing it never freezes the page. */
  private prepare(view: StageView): Promise<void> {
    let job = this.preparing.get(view);
    if (!job) {
      const model = buildModel(view);
      job = this.renderer.compileAsync(model.object, this.camera, this.scene).then(() => {
        model.object.traverse((o: Object3D) => {
          for (const m of [(o as Mesh).material ?? []].flat())
            for (const value of Object.values(m)) if (value instanceof Texture && !value.isRenderTargetTexture) this.renderer.initTexture(value);
        });
        this.models.set(view, model);
      });
      this.preparing.set(view, job);
    }
    return job;
  }

  /** Gets the other products of the menu ready, one at a time, while the customer is reading. */
  private async prepareMenu() {
    if (this.warming) return;
    this.warming = true;
    for (const view of Object.keys(PRODUCTS) as StageView[]) {
      if (this.preparing.has(view)) continue;
      await whenIdle();
      if (!this.host || this.level) break; // left the screen, or a slow phone: then only on demand
      await this.prepare(view);
    }
    this.warming = false;
  }

  unmount(host: HTMLElement) {
    this.sizeWatch.unobserve(host);
    this.seenWatch.unobserve(host);
    host.removeEventListener('pointerdown', this.down);
    host.removeEventListener('pointermove', this.move);
    host.removeEventListener('pointerup', this.up);
    host.removeEventListener('pointercancel', this.up);
    host.removeEventListener('pointerleave', this.up);
    if (this.host !== host) return;
    this.host = null;
    this.renderer.domElement.remove();
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  /** Swaps the product. `from` is the side the new one comes in from; the old one leaves on the other side. */
  show(view: StageView, from = 0) {
    this.wanted = view;
    const model = this.models.get(view);
    if (!model) {
      void this.prepare(view).then(() => {
        if (this.wanted === view) this.show(view, from);
      });
      return;
    }
    const current = this.shown.find((s) => s.leaving === null);
    if (current?.view === view) return;
    // when tabs are tapped quickly only the latest two are kept, and never the same model twice
    this.shown = this.shown.filter((s) => {
      if (s === current) {
        s.leaving = this.clock;
        s.to = -from;
        return true;
      }
      this.scene.remove(s.holder);
      return false;
    });
    const holder = new Group();
    holder.add(model.object);
    this.scene.add(holder);
    this.shown.push({ view, model, holder, since: this.clock, from, leaving: null, to: 0 });
    this.spin = this.spinSpeed = 0;
    this.frameCamera(view);
    this.wake();
  }

  private frameCamera(view: StageView) {
    const height = VIEW_HEIGHT[view] ?? 3.3;
    const distance = height / 2 / Math.tan((FOV * Math.PI) / 360);
    const straight = view === 'coins' || view === 'success';
    // the shop window of the first screen is looked at a little lower, so its stand is seen whole
    const lower = view === 'logo' ? -0.34 : 0;
    this.camera.position.set(0, (straight ? 0 : distance * 0.2) + lower, distance);
    this.camera.lookAt(0, lower, 0);
    this.half = (height / 2) * this.camera.aspect;
  }

  private resize() {
    if (!this.host) return;
    const { clientWidth: w, clientHeight: h } = this.host;
    if (!w || !h) return;
    this.renderer.setPixelRatio(this.level ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const current = this.shown.find((s) => s.leaving === null);
    if (current) this.frameCamera(current.view);
    if (this.host.contains(this.renderer.domElement)) this.draw(0); // setSize clears the picture
    this.wake();
  }

  private down = (e: PointerEvent) => {
    this.dragX = e.clientX;
    this.wake();
  };

  private move = (e: PointerEvent) => {
    if (this.dragX === null) return;
    const turn = (e.clientX - this.dragX) * 0.014;
    this.dragX = e.clientX;
    this.spin += turn;
    this.spinSpeed = turn * 45;
    this.wake();
  };

  private up = () => {
    this.dragX = null;
  };

  private wake() {
    if (this.frame || !this.host?.contains(this.renderer.domElement) || !this.onScreen || document.hidden) return;
    this.last = 0;
    this.frame = requestAnimationFrame(this.tick);
  }

  private tick = (now: number) => {
    this.frame = 0;
    if (!this.host || !this.onScreen || document.hidden) return;
    const delta = this.last ? (now - this.last) / 1000 : 0.016;
    this.last = now;
    this.clock += Math.min(delta, 0.05);

    const current = this.shown.find((s) => s.leaving === null);
    const age = current ? this.clock - current.since : 9;
    const busy = age < 3 || this.dragX !== null || Math.abs(this.spinSpeed) > 0.05 || this.shown.length > 1;

    // idle floating needs only about 30 pictures a second, which saves battery and keeps scrolling smooth
    const since = this.lastDraw ? (now - this.lastDraw) / 1000 : delta;
    if (busy || since > 0.03) {
      this.lastDraw = now;
      this.draw(since);
    }

    this.watchSpeed(delta);
    if (this.level < 2 || busy) this.frame = requestAnimationFrame(this.tick);
  };

  /** Drops the quality when a third of the recent frames were slow (under about 24 per second). */
  private watchSpeed(delta: number) {
    if (this.level >= 2) return;
    this.samples++;
    if (this.samples > 15 && delta > 0.042) this.slowFrames++;
    if (this.samples < 75) return;
    if (this.slowFrames > 20) {
      this.level++;
      this.resize();
    }
    this.samples = this.slowFrames = 0;
  }

  private draw(delta: number) {
    const step = Math.min(delta, 0.05);
    if (this.dragX === null) {
      this.spin += this.spinSpeed * step;
      this.spinSpeed *= Math.exp(-step * 2.4);
      // after a turn with the finger it comes back to show the logo
      const front = Math.round(this.spin / TURN) * TURN;
      if (Math.abs(this.spinSpeed) < 1.5) this.spin += (front - this.spin) * Math.min(1, step * 2.5);
    }
    this.shown = this.shown.filter((s) => {
      const age = this.clock - s.since;
      const ease = 1 - (1 - Math.min(1, age / SWAP)) ** 3;
      // slides in from its side, or grows in place when a screen opens
      let scale = s.from ? 0.7 + 0.3 * ease : 0.35 + 0.65 * ease;
      let turn = (1 - ease) * (s.from ? s.from * 1.6 : -3);
      let x = (1 - ease) * s.from * (this.half + 1);
      if (s.leaving !== null) {
        const out = (this.clock - s.leaving) / (SWAP * 0.7);
        if (out >= 1) {
          this.scene.remove(s.holder);
          return false;
        }
        scale = 1 - out * (s.to ? 0.3 : 0.9);
        turn = out * (s.to ? s.to * 1.6 : 3);
        x = out * out * s.to * (this.half + 1);
      }
      s.holder.scale.setScalar(scale);
      s.holder.position.x = x;
      if (s.model.update) {
        s.holder.rotation.y = s.model.wide ? 0 : turn + this.spin;
        s.model.update(age, this.half);
      } else {
        s.holder.rotation.y = turn + this.spin + Math.sin(this.clock * 0.7) * 0.24;
        s.holder.position.y = Math.sin(this.clock * 1.5) * 0.04 - 0.08;
      }
      return true;
    });
    // shadows change so slowly that every fourth picture is enough, except while products are swapped
    this.renderer.shadowMap.needsUpdate = this.shown.length > 1 || !delta || this.draws++ % 4 === 0;
    this.renderer.render(this.scene, this.camera);
  }
}
