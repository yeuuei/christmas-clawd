import { ClawdMoves } from './vendor/clawd-lib.js';
import type { State } from './states';
export type Helper = {
    key: string;
    state: State;
};
export const BAND_W = 560, BAND_H = 50, MAX_CRABS = 5, FULL_CRABS = 3, MAX_HELPERS = 6, SVG_LIMIT = 126000;
const GROUND = BAND_H - 3, G = 2, FPS = 8;
const INK = '#3A332D';
const r1 = (n: number) => Math.round(n * 10) / 10;
// Rounds the sprite's numbers and writes its plain rectangles and fills short: the drawing has a size limit.
const tidy = (s: string) => s.replace(/-?\d+\.\d+e-\d+/g, '0').replace(/-?\d+\.\d+/g, m => String(Math.round(Number(m) * 2) / 2))
    .replace(/<rect x="(-?[\d.]+)" y="(-?[\d.]+)" width="([\d.]+)" height="([\d.]+)" fill="([^"]+)" *\/>/g, (_, x, y, w, h, fill) => `<path fill="${fill}" d="M${x} ${y}h${w}v${h}h-${w}z"/>`)
    .replace(/(<path fill="([^"]+)" d="[^"]*)"\/>(?:<path fill="\2" d="([^"]*)"\/>)+/g, m => `${m.slice(0, m.indexOf(' d="'))} d="${[...m.matchAll(/ d="([^"]*)"/g)].map(d => d[1]).join('')}"/>`)
    .replace(/ shape-rendering="auto"/g, '').replace(/<g transform="(?:translate\(0 -?0\)|rotate\(0\) scale\(1\)|scale\(1 1\))">/g, '<g>');
function rng(seed: number) { let s = (seed ^ 0x9e3779b9) >>> 0 || 1; const f = () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; f(); f(); f(); return f; }
export function hash(str: string) { let h = 2166136261; for (const ch of str) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619);
} return h >>> 0; }
const ACT: Record<State, {
    move: string;
    o?: Record<string, unknown>;
    walk: boolean;
}> = {
    think: { move: 'magic', walk: true },
    read: { move: 'search', walk: true },
    web: { move: 'scan', walk: true },
    edit: { move: 'work', walk: true },
    run: { move: 'cook', walk: true },
    dispatch: { move: 'assign', walk: true },
    wait: { move: 'point', o: { dir: -1 }, walk: false },
    error: { move: 'flinch', walk: true },
    done: { move: 'music', walk: false },
    compact: { move: 'sleepBook', walk: false },
    tool: { move: 'shrug', walk: true },
    idle: { move: 'idle', walk: false },
};
function robot(id: string, seed: number) {
    const R = rng(seed), css: string[] = [], RP = 6, n = RP * FPS;
    const pts: number[] = [];
    for (let k = 0; k < 4; k++)
        pts.push((R() < .5 ? -1 : 1) * (22 + R() * 42));
    const xs: {
        x: number;
        flip: boolean;
    }[] = [];
    for (let i = 0; i < n; i++) {
        const t = i / n * pts.length, k = Math.floor(t), f = Math.min(1, (t - k) * 1.6), a = pts[k % pts.length]!, b = pts[(k + 1) % pts.length]!;
        xs.push({ x: a + (b - a) * f, flip: b < a });
    }
    const pc = (j: number) => r1((j / n) * 100), ph = r1(-(R() * RP));
    let prev = '';
    const A: string[] = [], B: string[] = [];
    xs.forEach((p, j) => { const v = `transform:translate(${r1(p.x)}px,${j % 2 ? -1 : 0}px)`; if (v !== prev)
        A.push(`${pc(j)}%{${v}}`); prev = v; });
    prev = '';
    xs.forEach((p, j) => { const v = `transform:scaleX(${p.flip ? -1 : 1})`; if (v !== prev)
        B.push(`${pc(j)}%{${v}}`); prev = v; });
    css.push(`@keyframes ${id}m{${A.join('')}100%{transform:translate(${r1(xs[0]!.x)}px,0)}}.${id}m{animation:${id}m ${RP}s linear ${ph}s infinite}`, `@keyframes ${id}f{${B.join('')}}.${id}f{animation:${id}f ${RP}s step-end ${ph}s infinite}`, `.${id}l{animation:${id}l .22s step-end infinite}.${id}r{animation:${id}l .22s step-end -.11s infinite}@keyframes ${id}l{0%{transform:translateY(-1.2px)}50%{transform:translateY(0)}}`, `.${id}a{animation:${id}a .8s step-end infinite}@keyframes ${id}a{0%{fill:#FF6B5B}50%{fill:#FFD34D}}`);
    const body = `<path d="M0 -13 v-3" stroke="#8A919C" stroke-width=".9"/><circle class="${id}a" cx="0" cy="-17" r="1.3" fill="#FF6B5B"/>`
        + `<rect x="-5" y="-13" width="10" height="7.5" rx="2" fill="#E6E9EE" stroke="#8A919C" stroke-width=".7"/><rect x="-3.6" y="-11.8" width="7.2" height="5" rx="1.3" fill="#1F2430"/>`
        + `<rect x="-2.2" y="-10.3" width="1.4" height="1.9" rx=".4" fill="#5CE1E6"/><rect x=".8" y="-10.3" width="1.4" height="1.9" rx=".4" fill="#5CE1E6"/>`
        + `<rect x="-3.4" y="-5.6" width="6.8" height="3" rx=".8" fill="#C9CED6"/>`
        + `<g class="${id}l"><rect x="-2.7" y="-2.6" width="1.7" height="2.6" fill="#8A919C"/></g><g class="${id}r"><rect x="1" y="-2.6" width="1.7" height="2.6" fill="#8A919C"/></g>`;
    return { svg: `<g class="${id}m"><ellipse cx="0" cy="1" rx="5" ry="1" fill="rgba(0,0,0,.2)"/><g class="${id}f">${body}</g></g>`, css: css.join('') };
}
export type CrabIn = {
    key: string;
    state: State;
    x0?: number;
    since?: number;
};
export const homeX = (key: string) => { const R = rng(hash(key)); return 30 + R() * (BAND_W - 70); };
// One hill in the middle: every trip crosses it, so every trip has a jump off its crest.
const HILL_X = BAND_W / 2, HILL_W = 58, HILL_H = 11, FLIGHT = 100, AIR = 13;
const snowY = (x: number) => -HILL_H * Math.max(0, 1 - Math.abs(x - HILL_X) / HILL_W) ** 1.6;
const flightOf = (g: Seg) => Math.min(FLIGHT, Math.abs(g.x1 - HILL_X));
const isAir = (x: number, g: Seg) => { const d = (x - HILL_X) * Math.sign(g.x1 - g.x0), L = flightOf(g); return L > 30 && d > 0 && d < L; };
function skiY(x: number, g: Seg) {
    if (!isAir(x, g))
        return snowY(x);
    const L = flightOf(g), k = Math.abs(x - HILL_X) / L, end = snowY(HILL_X + Math.sign(g.x1 - g.x0) * L);
    return -HILL_H * (1 - k) + end * k - AIR * (L / FLIGHT) * 4 * k * (1 - k);
}
type Seg = {
    t0: number;
    t1: number;
    x0: number;
    x1: number;
    act: boolean;
};
export function plan(state: State, key: string, x0: number): {
    P: number;
    segs: Seg[];
    dur: number;
} {
    const seed = hash(key + state), R = rng(seed), xmin = 30, xmax = BAND_W - 40, a = ACT[state], dur = (ClawdMoves.moves[a.move]?.dur ?? 3) + .2;
    if (!a.walk)
        return { P: dur, segs: [{ t0: 0, t1: dur, x0, x1: x0, act: true }], dur };
    const past = FLIGHT + 25 + R() * (HILL_X - FLIGHT - 75), x1 = Math.min(xmax, Math.max(xmin, HILL_X + (x0 > HILL_X ? -past : past)));
    const speed = state === 'run' ? 125 : state === 'think' ? 95 : 110, w = Math.abs(x1 - x0) / speed;
    const segs: Seg[] = [{ t0: 0, t1: dur, x0, x1: x0, act: true }, { t0: dur, t1: dur + w, x0, x1, act: false },
        { t0: dur + w, t1: 2 * dur + w, x0: x1, x1, act: true }, { t0: 2 * dur + w, t1: 2 * dur + 2 * w, x0: x1, x1: x0, act: false }];
    return { P: 2 * w + 2 * dur, segs, dur };
}
export function posAt(c: CrabIn, nowMs: number) {
    const x0 = c.x0 ?? homeX(c.key), { P, segs } = plan(c.state, c.key, x0);
    const t = (((nowMs - (c.since ?? 0)) / 1000) % P + P) % P, g = segs.find(s => t >= s.t0 && t <= s.t1) ?? segs[segs.length - 1]!;
    return g.x0 + (g.x1 - g.x0) * (g.t1 > g.t0 ? (t - g.t0) / (g.t1 - g.t0) : 0);
}
// Between jobs Clawd skis: skis, poles and a puff of snow behind. It faces right; the crab's own flip turns it.
const BOARD = `<path d="M-16 -.6H15q4 0 4.5 -3.6" fill="none" stroke="#FFB52E" stroke-width="2.2" stroke-linecap="round"/>`;
const SKIS = `<path d="M12 -9L-4 -1M-11 -9L-23 -2" stroke="#6B7280" stroke-width="1.2"/><path d="M-16 -.6H15q4 0 4.5 -3.6" fill="none" stroke="#FFB52E" stroke-width="2.2" stroke-linecap="round"/>`;
const SPRAY = [[[-24, -4, 3, 3], [-30, -8, 2, 2], [-35, -3, 2, 2]], [[-26, -7, 2, 2], [-31, -3, 3, 3], [-38, -6, 2, 2]]].map(b => `<path fill="#9DBFE4" d="${b.map(([x, y, w, h]) => `M${x} ${y}h${w}v${h}h-${w}z`).join('')}"/>`);
// Picking a Clawd up. The drawing may hold no script, so CSS and SMIL do it:
// `:active` is the hold, a grid of zones under the crabs tells where the pointer
// is (a class on #P), and registered numbers blend the crab between the pointer
// (--qx, --qy) and where its own walk has it (--bx, --by). Let go, it drops (--v)
// and runs home (--h). With any of this unsupported, the crab just keeps walking.
const COLS = 35, ROWS = [-17, -9, -2], HOME_S = 1.7;
const num = (n: string) => `@property --${n}{syntax:"\\3c number>";inherits:true;initial-value:0}`;
const GRAB_CSS = ['bx', 'by', 'qx', 'qy', 'h', 'v'].map(num).join('')
    + Array.from({ length: COLS }, (_, i) => `.x${i}{--px:${(i + .5) * BAND_W / COLS}}`).join('') + ROWS.map((y, i) => `.y${i}{--py:${y}}`).join('')
    + `svg,svg *{user-select:none;-webkit-user-select:none;-webkit-user-drag:none}.z{pointer-events:all}.d{--qx:var(--px,var(--bx));--qy:var(--py,-9);--h:0;--v:0;cursor:grab;`
    + `transform:translate(calc((var(--qx) - var(--bx))*var(--h)*1px),calc((var(--qy) - var(--by))*var(--v)*1px));`
    + `transition:--h ${HOME_S}s cubic-bezier(.45,.05,.4,1) .3s,--v .3s cubic-bezier(.5,0,1,.6),--qx 0s 9999s,--qy 0s 9999s}`
    + `.d *{pointer-events:none}.d .hit{pointer-events:all}`
    + `.d:active{--h:1;--v:1;transition:--h .08s,--v .08s,--qx .12s linear,--qy .12s linear}.d:active .hit{pointer-events:none}`
    + `svg:has(.d:active){cursor:grabbing}.cm:has(.d:active),.cm:has(.d:active) *{animation-play-state:paused}`
    + `.L,.S{transition:opacity 0s ${HOME_S + .3}s}.d:active .L,.cm:has(.d:active) .S{opacity:0;transition:none}`
    + `.H{opacity:0}.d:active .H{opacity:1}.R{opacity:0;transition:opacity 0s ${HOME_S + .3}s}.d:active .R{opacity:1;transition:none}.d:active .Rw{visibility:hidden}`
    + `.d:active .H *{animation-play-state:running}.hang{animation:hang .35s ease-in-out infinite alternate}@keyframes hang{0%{transform:rotate(-9deg)}100%{transform:rotate(9deg)}}`
    + `.face{transform:scaleX(clamp(-1,(var(--bx) - var(--qx))*999,1))}.ra{animation:rf .2s step-end infinite}.rb{animation:rf .2s step-end -.1s infinite}@keyframes rf{0%{opacity:1}50%{opacity:0}100%{opacity:0}}`;
const ZONES = `<g fill="none">${ROWS.flatMap((_, r) => Array.from({ length: COLS }, (_, i) => `<rect id="z${r}_${i}" class="z" x="${i * BAND_W / COLS}" y="${[0, 17, 33][r]}" width="${BAND_W / COLS}" height="17"/>`)).join('')}</g>`;
const POINTER = ROWS.flatMap((_, r) => Array.from({ length: COLS }, (_, i) => `<set attributeName="class" to="x${i} y${r}" begin="z${r}_${i}.mouseover" fill="freeze"/>`)).join('');
const grabLayers = (() => {
    const base = ClawdMoves.at('idle', 0, 0, { g: G, seed: 1 });
    const pose = (p: Record<string, unknown>) => tidy(ClawdMoves.draw(0, 0, G, { ...base, x: 0, y: 0, ...p }, {}));
    const hang = pose({ eyes: 'wide', mouth: 'o', armL: 55, armR: 55, legLift: [-.4, .2, -.4, .2] });
    const run = [pose({ rot: 7, y: -.4, armL: 20, armR: -25, legLift: [.9, 0, .9, 0] }), pose({ rot: 7, armL: -25, armR: 20, legLift: [0, .9, 0, .9] })];
    return `<g class="H"><g transform="translate(0 -22)"><g class="hang"><g transform="translate(0 22)">${hang}</g></g></g></g>`
        + `<g class="Rw"><g class="R"><g class="face"><g class="ra">${run[0]}</g><g class="rb">${run[1]}</g></g></g></g><rect class="hit" fill="none" x="-17" y="-29" width="34" height="32"/>`;
})();
function crab(c: CrabIn, id: string, nowMs: number, afps: number, bots: Helper[]) {
    const main = c.state, key = c.key, css: string[] = [], seed = hash(key + main), a = ACT[main], acc = ClawdMoves.moves[a.move]?.crew as string | undefined;
    const { P, segs, dur } = plan(main, key, c.x0 ?? homeX(key));
    const phase = r1(-((((nowMs - (c.since ?? 0)) / 1000) % P + P) % P)), pc = (t: number) => r1((t / P) * 100);
    const xs: string[] = [], fs: string[] = [], lean: string[] = [], floor: string[] = [], under: string[] = [];
    const put = (t: number, x: number, y: number, deg: number) => {
        xs.push(`${pc(t)}%{transform:translate(${r1(x)}px,${r1(y)}px);--bx:${r1(x)};--by:${r1(y)}}`);
        lean.push(`${pc(t)}%{transform:rotate(${r1(deg)}deg)}`);
        floor.push(`${pc(t)}%{transform:translateY(${r1(-y)}px)}`);
        under.push(`${pc(t)}%{transform:translateY(${r1(snowY(x) - y)}px)}`);
    };
    let flip = false;
    segs.forEach(g => {
        if (!g.act && g.x1 !== g.x0)
            flip = g.x1 < g.x0;
        fs.push(`${pc(g.t0)}%{transform:scaleX(${flip ? -1 : 1})}`);
        if (g.act || g.x1 === g.x0) {
            put(g.t0, g.x0, snowY(g.x0), 0);
            return;
        }
        // Flat stretches need no samples: only the hill and the flight do.
        const n = Math.max(2, Math.round(Math.abs(g.x1 - g.x0) / 9)), dir = Math.sign(g.x1 - g.x0);
        let wasFlat = false;
        for (let i = 0; i < n; i++) {
            const x = g.x0 + (g.x1 - g.x0) * i / n, y = skiY(x, g), next = skiY(x + dir * 9, g);
            const isFlat = y === 0 && next === 0 && skiY(x - dir * 9, g) === 0;
            if (!isFlat || !wasFlat)
                put(g.t0 + (g.t1 - g.t0) * i / n, x, y, i === 0 ? 0 : Math.atan2(next - y, 9) * 180 / Math.PI * .8);
            wasFlat = isFlat;
        }
    });
    const endX = segs[segs.length - 1]!.x1;
    put(P, endX, snowY(endX), 0);
    css.push(...([['n', lean], ['o', floor], ['u', under]] as const).map(([c, k]) => `@keyframes ${id}${c}{${k.join('')}}.${id}${c}{animation:${id}${c} ${r1(P)}s linear ${phase}s infinite}`));
    css.push(`@keyframes ${id}m{${xs.join('')}}.${id}m{animation:${id}m ${r1(P)}s linear ${phase}s infinite}`, `@keyframes ${id}f{${fs.join('')}}.${id}f{animation:${id}f ${r1(P)}s step-end ${phase}s infinite}`);
    const layers: string[] = [];
    const show = (cls: string, wins: [
        number,
        number
    ][], byOpacity = false) => {
        const on = byOpacity ? 'opacity:1' : 'visibility:visible', off = byOpacity ? 'opacity:0' : 'visibility:hidden';
        const k: string[] = [`0%{${off}}`];
        wins.forEach(([s, e]) => { k.push(`${pc(s)}%{${on}}`, `${pc(e)}%{${off}}`); });
        css.push(`@keyframes ${cls}{${k.join('')}100%{${off}}}.${cls}{${off};animation:${cls} ${r1(P)}s step-end ${phase}s infinite}`);
    };
    const draw = (p: Record<string, unknown>) => tidy(ClawdMoves.draw(0, 0, G, p, acc ? { acc } : {}));
    const walkSegs = segs.filter(s => !s.act);
    if (walkSegs.length) {
        const base = ClawdMoves.at('idle', 0, 0, { g: G, seed });
        const glide = (y: number, arm: number, eyes = 'slit') => tidy(ClawdMoves.draw(0, 0, G, { ...base, eyes, x: 0, y, rot: 9, armL: arm, armR: arm }, {}));
        const fly = glide(-1.2, 35, 'happy') + BOARD;
        const span = (g: Seg) => { const at = (x: number) => g.t0 + (g.t1 - g.t0) * (x - g.x0) / (g.x1 - g.x0), L = flightOf(g); return L > 30 ? [at(HILL_X), at(HILL_X + Math.sign(g.x1 - g.x0) * L)] as const : [g.t1, g.t1] as const; };
        const wf = [glide(-1, -20) + SKIS + SPRAY[0], glide(-1.25, -28) + SKIS + SPRAY[1]];
        show(`${id}W`, walkSegs.flatMap(g => [[g.t0, span(g)[0]], [span(g)[1], g.t1]] as [number, number][]).filter(([a, b]) => b - a > .02), true);
        show(`${id}F`, walkSegs.map(g => [...span(g)] as [number, number]).filter(([a, b]) => b - a > .02), true, true);
        css.push(`.${id}w0{animation:${id}fw .3s step-end infinite}.${id}w1{animation:${id}fw .3s step-end -.15s infinite}@keyframes ${id}fw{0%{visibility:visible}50%{visibility:hidden}100%{visibility:hidden}}`);
        layers.push(`<g class="${id}n"><g class="${id}W">${wf.map((f, j) => `<g class="${id}w${j}">${f}</g>`).join('')}</g><g class="${id}F">${fly}</g></g>`);
    }
    const actSegs = segs.filter(s => s.act), steps = afps ? Math.max(5, Math.round(dur * afps)) : 1;
    const frames: {
        svg: string;
        wins: [
            number,
            number
        ][];
    }[] = [];
    for (let i = 0; i < steps; i++) {
        const tt = (dur * i) / steps;
        const p = ClawdMoves.at(a.move, tt, tt + (seed % 7), { g: G, seed, ...(a.o ?? {}) });
        const f = draw({ ...p, x: 0 }), last = frames[frames.length - 1];
        const wins = actSegs.map(s => [s.t0 + tt, s.t0 + tt + dur / steps] as [
            number,
            number
        ]);
        if (last && last.svg === f)
            last.wins.forEach((w, j) => { w[1] = wins[j]![1]; });
        else
            frames.push({ svg: f, wins });
    }
    frames.forEach((f, j) => { const cls = `${id}a${j}`; show(cls, f.wins); layers.push(`<g class="${cls}">${f.svg}</g>`); });
    const robots = bots.map((h, j) => { const b = robot(`${id}r${j}`, hash(h.key)); css.push(b.css); return b.svg; }).join('');
    const shadow = `<ellipse cx="0" cy="1" rx="13" ry="1.5" fill="rgba(0,0,0,.2)"/>`;
    return { css: css.join(''), svg: `<g class="${id}m cm"><g class="${id}o">${robots}</g><g class="${id}u"><g class="S">${shadow}</g></g><g class="d"><g class="L"><g class="${id}f">${layers.join('')}</g></g>${grabLayers}</g></g>` };
}
const px = (fill: string, boxes: number[][]) => `<path fill="${fill}" d="${boxes.map(([x, y, w, h]) => `M${x} ${y}h${w}v${h}h-${w}z`).join('')}"/>`;
const pine = (x: number) => `<g transform="translate(${x} ${GROUND})">${px('#7A4A2B', [[-1, -4, 2, 4]])}${px('#2F9E57', [[-2, -20, 4, 3], [-4, -17, 8, 3], [-6, -11, 12, 3], [-8, -6, 16, 3]])}${px('#1F7A42', [[-3, -14, 6, 3], [-5, -8, 10, 2]])}${px('#FFC23D', [[-1, -24, 2, 4], [-2, -23, 4, 2]])}<g class="tw">${px('#FF5A5F', [[-3, -16, 2, 2], [4, -5, 2, 2]])}${px('#7CC7FF', [[2, -10, 2, 2]])}</g><g class="tw tx">${px('#FFD24A', [[1, -14, 2, 2], [-5, -10, 2, 2]])}${px('#FF5A5F', [[-2, -6, 2, 2]])}</g></g>`;
const FLAKES = Array.from({ length: 12 }, (_, i) => {
    const s = 1.5 + (i % 2) * .5, d = 4 + (i * 7) % 5;
    return `<rect class="sn" x="${(i * 97 + 31) % BAND_W}" y="-3" width="${s}" height="${s}" style="animation-duration:${d}s;animation-delay:-${r1((i * 1.7) % d)}s"/>`;
}).join('');
const XMAS_CSS = `.sn{fill:#9DBFE4;animation:sn 5s linear infinite}@keyframes sn{to{transform:translate(9px,${BAND_H + 4}px)}}.tw{animation:tw 1.6s ease-in-out infinite}.tx{animation-delay:-.8s}@keyframes tw{50%{opacity:.2}}`;
const SNOW = (() => {
    const rise = Array.from({ length: 21 }, (_, i) => HILL_X - HILL_W + i * HILL_W / 10).map(x => `L${r1(x)} ${r1(GROUND + snowY(x))}`).join('');
    return `<path d="M0 ${GROUND}${rise}H${BAND_W}V${BAND_H}H0Z" fill="#CFE0F3"/><path d="M0 ${GROUND}${rise}H${BAND_W}" fill="none" stroke="#fff" stroke-width="1.5"/>`;
})();
const XMAS = SNOW + FLAKES + pine(12) + pine(BAND_W - 12);
export function bandSvg(crabs: CrabIn[], bots: Helper[] = [], nowMs = Date.now()) {
    if (!crabs.length)
        return `<svg xmlns="http://www.w3.org/2000/svg" width="${BAND_W}" height="${BAND_H}"/>`;
    crabs = crabs.slice(0, MAX_CRABS);
    bots = bots.slice(0, MAX_HELPERS);
    let svg = '';
    for (const [afps, side] of [[5, 5], [4, 4], [4, 2], [3, 2], [2, 2], [2, 1], [1, 1], [1, 0]] as const) {
        const parts = crabs.map((c, i) => crab(c, `k${i}`, nowMs, i === 0 ? afps : i < FULL_CRABS ? side : 0, i === 0 ? bots : []));
        svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${BAND_W}" height="${BAND_H}" viewBox="0 0 ${BAND_W} ${BAND_H}">${ClawdMoves.DEFS}<style>svg g{transform-box:view-box}${XMAS_CSS}${GRAB_CSS}${parts.map(p => p.css).join('')}</style>${XMAS}${ZONES}<g id="P" transform="translate(0 ${GROUND})">${POINTER}${parts.map(p => p.svg).join('')}</g></svg>`;
        if (svg.length <= SVG_LIMIT)
            break;
    }
    return svg;
}
