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
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  WebGLRenderer,
} from 'three';
import { Model, buildModel } from './models';
import type { StageView } from './views';

/** Visible height in 3D units. Products are about 2.6 tall. */
const VIEW_HEIGHT: Partial<Record<StageView, number>> = { logo: 2.9, coins: 2.6, success: 2.3, sending: 2.8, failed: 2.5 };
const FOV = 28;
/** Seconds for one product to turn into the next. */
const SWAP = 0.45;

interface Shown {
  view: StageView;
  model: Model;
  holder: Group;
  since: number;
  leaving: number | null;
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
  const room = new Mesh(box, new MeshBasicMaterial({ color: '#8d8a80', side: BackSide }));
  room.scale.setScalar(20);
  scene.add(room);
  panel('#fff6e0', 7, [0, 9, 2], [10, 0.2, 8]);
  panel('#ffffff', 6, [-9, 2, 4], [0.2, 9, 4]);
  panel('#ffd98a', 4, [9, 1, 3], [0.2, 7, 4]);
  return scene;
};

export class Engine {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(FOV, 1, 0.1, 50);
  private host: HTMLElement | null = null;
  private shown: Shown[] = [];
  private models = new Map<StageView, Model>();
  private frame = 0;
  private last = 0;
  private clock = 0;
  private odd = false;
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
    const key = new DirectionalLight('#fff3da', 1.9);
    key.position.set(-2, 4, 5);
    this.scene.add(key);
    document.addEventListener('visibilitychange', () => this.wake());
  }

  /** Puts the canvas into a screen. Waits for the shaders, so the first frame does not freeze the page. */
  async mount(host: HTMLElement, view: StageView): Promise<boolean> {
    this.host = host;
    this.shown.forEach((s) => this.scene.remove(s.holder));
    this.shown = [];
    this.spin = this.spinSpeed = 0;
    this.dragX = null;
    this.show(view);
    this.resize();
    await this.renderer.compileAsync(this.scene, this.camera);
    if (this.host !== host) return false;
    host.appendChild(this.renderer.domElement);
    this.onScreen = true;
    this.sizeWatch.observe(host);
    this.seenWatch.observe(host);
    host.addEventListener('pointerdown', this.down);
    host.addEventListener('pointermove', this.move);
    host.addEventListener('pointerup', this.up);
    host.addEventListener('pointercancel', this.up);
    host.addEventListener('pointerleave', this.up);
    this.shown.forEach((s) => (s.since = this.clock));
    this.samples = this.slowFrames = 0;
    this.wake();
    return true;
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

  /** Swaps the product: the old one spins away while the new one spins in. */
  show(view: StageView) {
    const current = this.shown.find((s) => s.leaving === null);
    if (current?.view === view) return;
    // when tabs are tapped quickly only the latest two are kept, and never the same model twice
    this.shown = this.shown.filter((s) => {
      if (s === current) {
        s.leaving = this.clock;
        return true;
      }
      this.scene.remove(s.holder);
      return false;
    });
    let model = this.models.get(view);
    if (!model) this.models.set(view, (model = buildModel(view)));
    const holder = new Group();
    holder.add(model.object);
    this.scene.add(holder);
    this.shown.push({ view, model, holder, since: this.clock, leaving: null });
    this.frameCamera(view);
    this.wake();
  }

  private frameCamera(view: StageView) {
    const height = VIEW_HEIGHT[view] ?? 3.2;
    const distance = height / 2 / Math.tan((FOV * Math.PI) / 360);
    const straight = view === 'logo' || view === 'coins' || view === 'success';
    this.camera.position.set(0, straight ? 0 : distance * 0.26, distance);
    this.camera.lookAt(0, 0, 0);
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

    // idle floating needs only half the frames, which saves battery
    this.odd = !this.odd;
    if (busy || this.odd) this.draw(delta);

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
    }
    this.shown = this.shown.filter((s) => {
      const age = this.clock - s.since;
      const ease = 1 - (1 - Math.min(1, age / SWAP)) ** 3;
      let scale = 0.35 + 0.65 * ease;
      let turn = (1 - ease) * -3;
      let x = 0;
      if (s.leaving !== null) {
        const out = (this.clock - s.leaving) / (SWAP * 0.7);
        if (out >= 1) {
          this.scene.remove(s.holder);
          return false;
        }
        scale = 1 - out * 0.9;
        turn = out * 3;
        x = -out * this.half;
      }
      s.holder.scale.setScalar(scale);
      s.holder.position.x = x;
      if (s.model.update) {
        s.holder.rotation.y = s.model.wide ? 0 : turn + this.spin;
        s.model.update(age, this.half);
      } else {
        s.holder.rotation.y = turn + this.spin + this.clock * 0.55;
        s.holder.position.y = Math.sin(this.clock * 1.5) * 0.05;
      }
      return true;
    });
    this.renderer.render(this.scene, this.camera);
  }
}
