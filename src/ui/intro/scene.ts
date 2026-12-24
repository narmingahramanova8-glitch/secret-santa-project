/**
 * Draws the intro scene (feature 007) with WebGL: each painted picture is a small mesh that motion.ts
 * bends, so ears, tails, scarves and legs move without being separate drawings.
 */
import bells from "../../assets/intro-scene/bells.webp";
import bunny from "../../assets/intro-scene/bunny.webp";
import fox from "../../assets/intro-scene/fox.webp";
import garland from "../../assets/intro-scene/garland.webp";
import hedgehog from "../../assets/intro-scene/hedgehog.webp";
import mouse from "../../assets/intro-scene/mouse.webp";
import robin from "../../assets/intro-scene/robin.webp";
import sled from "../../assets/intro-scene/sled.webp";
import snow from "../../assets/intro-scene/snow.webp";
import sprig from "../../assets/intro-scene/sprig.webp";
import star from "../../assets/intro-scene/star.webp";
import tree from "../../assets/intro-scene/tree.webp";
import {
  bend, footAt, GROUND, LAYERS, lerp, LIGHTS, onTree, PICTURES, pose, SHADOWS, sledX, smooth, SPARKLES, STAGE, STAR_AT, TREE_TIP, treePoint, turn, wave,
  type CutName, type PictureName, type Point, type Sprite,
} from "./motion";

const FILES: Record<PictureName, string> = { garland, bells, tree, star, mouse, bunny, hedgehog, sled, fox, sprig, robin, snow };

/** Cells along each side of a bent picture's mesh; a plain box needs one. */
const GRID = 26;
/** Phones have 3 pixels to a point, but the drawings carry about 2, and fewer pixels keep it smooth. */
const MAX_DENSITY = 2;

// ── Cut-outs: the fox and the hedgehog without legs, and the parts of a leg ─────────────────────────────

type Outline = readonly Point[];
const FOX_LEGS: Outline[] = [
  [[242, 420.5], [270, 439.5], [303, 459], [305, 466], [243, 494], [215, 505], [192, 510], [170, 556], [138, 552], [140, 478], [186, 456], [206, 453], [216, 444], [230, 431]],
  [[352, 470], [360, 470.5], [395, 469.5], [429, 464], [441, 465], [441, 495], [454, 540], [454, 576], [366, 576], [362, 510], [350, 476]],
];
const FOX_BOOT: Outline = [[367, 511], [380, 510], [410, 506], [411, 520], [450, 535], [450, 572], [366, 572]];
const HOG_LEGS: Outline = [[560, 316], [582, 312], [592, 322], [612, 331], [640, 336], [672, 338], [705, 336], [735, 330], [756, 320], [766, 308], [775, 304], [830, 316], [830, 400], [550, 400]];
const HOG_FOOT: Outline = [[735, 367], [738, 361], [745, 358], [757, 352], [767, 345], [771, 352], [785, 346], [803, 340], [814, 343], [814, 360], [785, 378], [757, 392], [746, 389]];

function sheet(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width);
  canvas.height = Math.round(height);
  const g = canvas.getContext("2d");
  if (!g) throw new Error("no 2d canvas");
  return [canvas, g];
}
function trace(g: CanvasRenderingContext2D, outline: Outline) {
  outline.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
}
/** A copy of the picture with only these outlines kept, or with them removed. */
function cut(img: HTMLImageElement, [width, height]: Point, outlines: Outline[], what: "keep" | "remove"): HTMLCanvasElement {
  const [canvas, g] = sheet(img.naturalWidth, img.naturalHeight);
  g.drawImage(img, 0, 0);
  g.scale(canvas.width / width, canvas.height / height);
  g.beginPath();
  for (const outline of outlines) trace(g, outline);
  g.globalCompositeOperation = what === "keep" ? "destination-in" : "destination-out";
  g.fill();
  return canvas;
}
/** A leg of fur: a patch of the painted fur, mirrored for length, tapering, with a hairy edge. */
function fur(img: HTMLImageElement, [pw, ph]: Point, [x, y, w, h]: readonly [number, number, number, number], height: number, top: number, bottom: number): HTMLCanvasElement {
  const width = 84;
  const [canvas, g] = sheet(width, height);
  const kx = img.naturalWidth / pw;
  const ky = img.naturalHeight / ph;
  for (let end = height, i = 0; end > 0; end -= h, i++) {
    g.save();
    g.translate(0, end);
    if (i % 2) g.translate(0, -h);
    else g.scale(1, -1);
    g.drawImage(img, x * kx, y * ky, w * kx, h * ky, 0, 0, width, h);
    g.restore();
  }
  const hairs = 26;
  const side = (d: number): Point[] =>
    Array.from({ length: hairs + 1 }, (_, i) => [width / 2 + d * (lerp(top, bottom, i / hairs) / 2 + (i % 2 ? 1.6 : -1.2)), (i / hairs) * height]);
  g.globalCompositeOperation = "destination-in";
  g.beginPath();
  trace(g, [...side(-1), ...side(1).reverse()]);
  g.fill();
  return canvas;
}

/** A round spot that fades out. */
function spot(stops: readonly (readonly [number, string])[]): HTMLCanvasElement {
  const [canvas, g] = sheet(64, 64);
  const fade = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [at, colour] of stops) fade.addColorStop(at, colour);
  g.fillStyle = fade;
  g.fillRect(0, 0, 64, 64);
  return canvas;
}
function sparkle(): HTMLCanvasElement {
  const [canvas, g] = sheet(64, 64);
  g.fillStyle = "#d9a23c";
  g.beginPath();
  trace(g, Array.from({ length: 8 }, (_, i) => [32 + (i % 2 ? 5 : 30) * Math.sin((i * Math.PI) / 4), 32 - (i % 2 ? 5 : 30) * Math.cos((i * Math.PI) / 4)] as const));
  g.fill();
  return canvas;
}

function load(src: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.src = src;
  return img.decode().then(() => img);
}

// ── WebGL ───────────────────────────────────────────────────────────────────────────────────────────────

const VERTEX = `#version 300 es
in vec2 pos; in vec2 uv; uniform vec4 view; out vec2 at;
void main() { at = uv; vec2 p = pos * view.x + view.yz; gl_Position = vec4(p.x * 2. - 1., 1. - p.y * 2. * view.w, 0, 1); }`;
/** \`glow\` moves from covering what is below (0) to adding light to it (1). */
const FRAGMENT = `#version 300 es
precision mediump float; in vec2 at; uniform sampler2D tex; uniform float alpha, glow, shade; out vec4 colour;
void main() { colour = texture(tex, at) * alpha; colour.rgb *= shade; colour.a *= 1. - glow; }`;

/** A picture on the graphics card, with the size its points are given in. */
interface Texture {
  tex: WebGLTexture;
  w: number;
  h: number;
}
interface Paint {
  crop?: readonly [number, number, number, number];
  alpha?: number;
  glow?: number;
  shade?: number;
}
/** Where a point of the picture goes on the stage. */
type Place = (x: number, y: number, out: [number, number]) => void;

function program(gl: WebGL2RenderingContext) {
  const made = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type);
    if (!shader) throw new Error("no shader");
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(made, shader);
  }
  gl.linkProgram(made);
  if (!gl.getProgramParameter(made, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(made) ?? "link failed");
  return made;
}

function painter(gl: WebGL2RenderingContext) {
  const prog = program(gl);
  gl.useProgram(prog);
  const uniform = (name: string) => gl.getUniformLocation(prog, name);
  const u = { view: uniform("view"), alpha: uniform("alpha"), glow: uniform("glow"), shade: uniform("shade") };

  const verts = new Float32Array((GRID + 1) ** 2 * 4);
  const triangles = (cells: number) =>
    Array.from({ length: cells * cells }, (_, n) => {
      const a = Math.floor(n / cells) * (cells + 1) + (n % cells);
      const b = a + cells + 1;
      return [a, a + 1, b, b, a + 1, b + 1];
    }).flat();
  const mesh = triangles(GRID);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, verts.byteLength, gl.DYNAMIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([...mesh, ...triangles(1)]), gl.STATIC_DRAW);
  for (const [name, offset] of [["pos", 0], ["uv", 8]] as const) {
    const at = gl.getAttribLocation(prog, name);
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 16, offset);
  }
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);

  const out: [number, number] = [0, 0];
  function paint(t: Texture, place: Place, cells: number, { crop, alpha = 1, glow = 0, shade = 1 }: Paint) {
    const [x0, y0, x1, y1] = crop ?? [0, 0, t.w, t.h];
    let n = 0;
    for (let j = 0; j <= cells; j++) {
      for (let i = 0; i <= cells; i++) {
        const x = lerp(x0, x1, i / cells);
        const y = lerp(y0, y1, j / cells);
        place(x, y, out);
        verts[n++] = out[0];
        verts[n++] = out[1];
        verts[n++] = x / t.w;
        verts[n++] = y / t.h;
      }
    }
    gl.bindTexture(gl.TEXTURE_2D, t.tex);
    gl.uniform1f(u.alpha, alpha);
    gl.uniform1f(u.glow, glow);
    gl.uniform1f(u.shade, shade);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, verts, 0, n);
    gl.drawElements(gl.TRIANGLES, cells * cells * 6, gl.UNSIGNED_SHORT, cells === 1 ? mesh.length * 2 : 0);
  }

  return {
    texture(source: HTMLImageElement | HTMLCanvasElement, [w, h]: Point = [source.width, source.height]): Texture {
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return { tex, w, h };
    },
    view: (scale: number, left: number, top: number, aspect: number) => gl.uniform4f(u.view, scale, left, top, aspect),
    bent: (t: Texture, place: Place, options: Paint = {}) => paint(t, place, GRID, options),
    /** A picture that keeps its shape. */
    flat: (t: Texture, place: Place, options: Paint = {}) => paint(t, place, 1, options),
    /** An upright box around a middle point; a negative width mirrors it. */
    box(t: Texture, cx: number, cy: number, w: number, h: number, options: Paint = {}) {
      paint(t, (x, y, to) => { to[0] = cx + (x / t.w - 0.5) * w; to[1] = cy + (y / t.h - 0.5) * h; }, 1, options);
    },
  };
}

type Extra = "shadow" | "glow" | "spark";

async function pictures(brush: ReturnType<typeof painter>): Promise<Record<PictureName | CutName | Extra, Texture>> {
  const names = Object.keys(FILES) as PictureName[];
  const images = Object.fromEntries(await Promise.all(names.map(async (n) => [n, await load(FILES[n])] as const))) as Record<PictureName, HTMLImageElement>;
  const whole = Object.fromEntries(names.map((n) => [n, brush.texture(images[n], PICTURES[n])])) as Record<PictureName, Texture>;
  const part = (n: PictureName, outlines: Outline[], what: "keep" | "remove") => brush.texture(cut(images[n], PICTURES[n], outlines, what), PICTURES[n]);
  return {
    ...whole,
    foxBody: part("fox", FOX_LEGS, "remove"),
    foxFoot: part("fox", [FOX_BOOT], "keep"),
    foxFur: brush.texture(fur(images.fox, PICTURES.fox, [366, 472, 56, 36], 110, 74, 43)),
    hogBody: part("hedgehog", [HOG_LEGS], "remove"),
    hogFoot: part("hedgehog", [HOG_FOOT], "keep"),
    hogFur: brush.texture(fur(images.hedgehog, PICTURES.hedgehog, [596, 304, 56, 30], 70, 72, 36)),
    shadow: brush.texture(spot([[0, "rgba(92,68,48,.42)"], [0.5, "rgba(92,68,48,.2)"], [1, "rgba(92,68,48,0)"]])),
    glow: brush.texture(spot([[0, "rgba(255,206,122,1)"], [0.3, "rgba(255,190,104,.5)"], [1, "rgba(255,176,90,0)"]])),
    spark: brush.texture(sparkle()),
  };
}

/**
 * Runs the scene in `host`, laid out around `frame` (the 540 × 960 box the title and button sit in).
 * `onFail` is called once if it can't be drawn. Returns a function that stops it and frees everything.
 */
export function startScene(host: HTMLElement, frame: HTMLElement, onFail: () => void): () => void {
  // Made here rather than rendered: a stopped canvas can't be drawn on again (React mounts twice in dev).
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", { antialias: false });
  let stopped = false;
  let frameId = 0;
  let observer: ResizeObserver | undefined;

  const stop = () => {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(frameId);
    observer?.disconnect();
    canvas.remove();
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  };
  const fail = () => {
    if (stopped) return;
    stop();
    onFail();
  };
  canvas.addEventListener("webglcontextlost", fail);

  async function run(context: WebGL2RenderingContext) {
    const brush = painter(context);
    const T = await pictures(brush);
    if (stopped) return;

    let left = 0;
    let right: number = STAGE.width;
    const resize = () => {
      const area = host.getBoundingClientRect();
      const box = frame.getBoundingClientRect();
      if (!area.width || !box.width) return;
      const density = Math.min(window.devicePixelRatio || 1, MAX_DENSITY);
      canvas.width = Math.round(area.width * density);
      canvas.height = Math.round(area.height * density);
      context.viewport(0, 0, canvas.width, canvas.height);
      const unit = box.width / STAGE.width;
      brush.view(unit / area.width, (box.left - area.left) / area.width, (box.top - area.top) / area.width, area.width / area.height);
      left = (area.left - box.left) / unit;
      right = (area.right - box.left) / unit;
    };

    function sprite(l: Sprite, t: number) {
      const angle = ((l.rot?.(t) ?? 0) * Math.PI) / 180;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const [atX, atY] = l.onTree ? onTree(l.at, t) : l.at;
      const ox = atX + (l.dx?.(t) ?? 0);
      const oy = atY + (l.dy?.(t) ?? 0);
      if (l.walker) legs(l, l.walker, t, ox, oy, angle);

      const bones = l.bones && pose(l.bones, t);
      const side = l.flip ? -l.s : l.s;
      const place: Place = (x, y, out) => {
        if (bones) bend(x, y, bones, out);
        else [out[0], out[1]] = [x, y];
        const dx = (out[0] - l.pivot[0]) * side;
        const dy = (out[1] - l.pivot[1]) * l.s;
        out[0] = ox + dx * cos - dy * sin;
        out[1] = oy + dx * sin + dy * cos;
      };
      (bones ? brush.bent : brush.flat)(T[l.img], place, { crop: l.crop });
    }

    /** Both legs, from the hip inside the clothes to a foot placed on the ground. The body covers their tops. */
    function legs(l: Sprite, w: NonNullable<Sprite["walker"]>, t: number, ox: number, oy: number, angle: number) {
      const [hipX, hipY] = turn((w.hip[0] - l.pivot[0]) * w.s, (w.hip[1] - l.pivot[1]) * w.s, angle);
      const hair = T[w.fur];
      for (const leg of w.legs) {
        const foot = footAt(w, leg, t);
        const hx = ox + hipX + leg.dx;
        const hy = oy + hipY;
        const length = Math.hypot(foot.x - hx, foot.y - hy) || 1;
        // The knee points forward; the leg is a curve through it.
        const kx = (hx + foot.x) / 2 + ((foot.y - hy) / length) * foot.knee * 2;
        const ky = (hy + foot.y) / 2 - ((foot.x - hx) / length) * foot.knee * 2;
        brush.bent(hair, (x, y, out) => {
          const v = (y / hair.h) * 1.06; // a little past the joint, into the boot
          const q = 1 - v;
          const across = (x - hair.w / 2) * w.s;
          const tx = 2 * q * (kx - hx) + 2 * v * (foot.x - kx);
          const ty = 2 * q * (ky - hy) + 2 * v * (foot.y - ky);
          const m = Math.hypot(tx, ty) || 1;
          out[0] = q * q * hx + 2 * q * v * kx + v * v * foot.x + (ty / m) * across;
          out[1] = q * q * hy + 2 * q * v * ky + v * v * foot.y - (tx / m) * across;
        }, { shade: leg.shade });
        brush.flat(T[w.foot.img], (x, y, out) => {
          const [dx, dy] = turn((x - w.foot.joint[0]) * w.s, (y - w.foot.joint[1]) * w.s, foot.a);
          out[0] = foot.x + dx;
          out[1] = foot.y + dy;
        }, { crop: w.foot.crop, shade: leg.shade });
      }
    }

    const others: Record<Exclude<(typeof LAYERS)[number]["kind"], "sprite">, (t: number) => void> = {
      ground() { // the drift, repeated and mirrored to the sides on wide windows
        const [width, pitch, height, start] = [640, 575, 172, -18];
        for (let i = Math.floor((left - start) / pitch) - 1; start + (i - 0.5) * pitch < right; i++) {
          brush.box(T.snow, start + (i + 0.5) * pitch, GROUND - 118 + height / 2, i % 2 ? -width : width, height);
        }
      },
      shadows(t) {
        for (const [x, half] of SHADOWS) brush.box(T.shadow, x + sledX(t), GROUND + 1, half * 2.3, 17);
      },
      lights(t) {
        const on = smooth(STAR_AT, STAR_AT + 1.2, t);
        if (!on) return;
        LIGHTS.forEach(([x, y], i) => {
          const [sx, sy] = treePoint(x, y, t);
          brush.box(T.glow, sx, sy, 26, 26, { alpha: Math.max(0, on * (0.38 + 0.34 * wave(t, 2.6 + (i % 5) * 0.35, (i * 0.37) % 1))), glow: 1 });
        });
      },
      star(t) {
        const u = t - STAR_AT;
        if (u < 0) return;
        const [sx, sy] = treePoint(TREE_TIP[0], TREE_TIP[1], t);
        const pop = u < 0.7 ? 1 + 0.35 * Math.sin(u * 9) * Math.exp(-u * 4) - Math.exp(-u * 14) : 1;
        const size = (54 / T.star.w) * pop;
        const angle = ((12 + 4 * wave(t, 4.2)) * Math.PI) / 180;
        brush.box(T.glow, sx, sy, 150, 150, { alpha: smooth(0, 0.5, u) * (0.42 + 0.16 * wave(t, 3.2)) + 0.45 * Math.exp(-u * 2.2) });
        brush.flat(T.star, (x, y, out) => {
          const [dx, dy] = turn((x - T.star.w / 2) * size, (y - T.star.h / 2) * size, angle);
          out[0] = sx + dx;
          out[1] = sy + dy;
        });
      },
      sparkles(t) {
        SPARKLES.forEach(([x, y, r], i) => {
          const alpha = 0.62 + 0.38 * wave(t, 3 + (i % 4) * 0.7, i * 0.29);
          const size = r * (1.5 + 0.6 * alpha);
          brush.box(T.spark, x, y, size, size, { alpha });
        });
      },
    };

    const draw = (t: number) => {
      context.clearColor(0, 0, 0, 0);
      context.clear(context.COLOR_BUFFER_BIT);
      for (const l of LAYERS) {
        if (l.kind === "sprite") sprite(l, t);
        else others[l.kind](t);
      }
    };

    // Time only passes while frames are drawn, so a tab opened in the background still plays the way in.
    let t = 0;
    let last = 0;
    const tick = (now: number) => {
      if (last) t += Math.min((now - last) / 1000, 0.1);
      last = now;
      draw(t);
      frameId = requestAnimationFrame(tick);
    };
    resize();
    observer = new ResizeObserver(() => {
      resize();
      draw(t); // resizing clears the canvas
    });
    observer.observe(host);
    observer.observe(frame);
    host.append(canvas);
    frameId = requestAnimationFrame(tick);
  }

  if (gl) run(gl).catch(fail);
  else queueMicrotask(fail);
  return stop;
}
