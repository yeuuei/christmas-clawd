import { atom, read, update } from 'claude-code';
import type { EngineInterface, Register } from 'claude-code';
import type { Other, Slot, Worker } from '../types';
import { BAND_H, BAND_W, MAX_CRABS, bandSvg, posAt, type CrabIn } from './crabs';
import { LINGER, LOOKS, stateOfTool, type State } from './states';
const workers = atom({ plugin: 'christmas-clawd', key: 'workers' } as const, [] as Worker[]);
const slots = atom({ plugin: 'christmas-clawd', key: 'slots' } as const, {} as Record<string, Slot>);
const off = atom({ plugin: 'christmas-clawd', key: 'off' } as const, false);
// Whether this session's own turn is running, and the tasks other sessions run.
const busy = atom({ plugin: 'christmas-clawd', key: 'busy' } as const, false);
const others = atom({ plugin: 'christmas-clawd', key: 'others' } as const, [] as Other[]);
const demo = atom({ plugin: 'christmas-clawd', key: 'demo' } as const, false);
const LIVE = new Set(['pending', 'running', 'waiting']);
const ORDER = (Object.keys(LOOKS) as State[]).filter(s => s !== 'idle');
const MAIN = 'main';
// Sessions share this mod's store: each running one keeps a note there, renewed
// every BEAT and ignored once STALE, so a closed session's note does not linger.
const NOTE = 'live:', BEAT = 5000, STALE = 16000;
// The drawing is a frame that starts over whenever its source changes, which shows
// as a flicker: the source is rebuilt only when what it shows changes, and a tool's
// look is held HOLD ms after the tool ends.
const HOLD = 1500;
let drawn = { key: '', svg: '' };
function drawing(crabs: CrabIn[], bots: { key: string; state: State }[]) {
    const key = JSON.stringify([crabs, bots]);
    if (key !== drawn.key)
        drawn = { key, svg: bandSvg(crabs, bots) };
    return drawn.svg;
}
type Note = { at: number; states: State[] };
let wrote = { at: 0, text: '' }, idleSeen = 0;
async function tell($: EngineInterface) {
    const map = await read($, slots), list = await read($, workers), now = Date.now();
    const stateOf = (key: string): State => { const s = map[key]?.s; return !s || s === 'gone' || s === 'done' || s === 'idle' ? 'think' : s; };
    const states = [...((await read($, busy)) ? [MAIN] : []), ...list.map(w => w.id)].map(stateOf);
    const text = JSON.stringify(states), key = NOTE + await $.session.id();
    if (states.length === 0) {
        if (wrote.text !== '[]')
            await $.store.delete(key);
        wrote = { at: now, text: '[]' };
    }
    else if (text !== wrote.text || now - wrote.at > BEAT) {
        await $.store.set(key, { at: now, states } satisfies Note);
        wrote = { at: now, text };
    }
}
async function listen($: EngineInterface) {
    const mine = NOTE + await $.session.id(), now = Date.now(), found: Other[] = [];
    for (const key of await $.store.keys()) {
        if (!key.startsWith(NOTE) || key === mine)
            continue;
        const note = await $.store.get(key) as Note | undefined;
        if (note && now - note.at < STALE)
            note.states.forEach((state, i) => found.push({ key: `${key}:${i}`, state: LOOKS[state] ? state : 'think' }));
        else if (note && now - note.at > STALE * 20)
            await $.store.delete(key);
    }
    const before = await read($, others);
    if (JSON.stringify(before) === JSON.stringify(found))
        return;
    for (const o of found)
        if (before.find(b => b.key === o.key)?.state !== o.state)
            await set($, o.key, o.state);
    for (const b of before)
        if (!found.some(o => o.key === b.key))
            await set($, b.key, undefined);
    await update($, others, () => found);
}
async function settle($: EngineInterface) {
    // A turn that ended without saying so: the session itself reports idle, twice.
    const isIdle = (await read($, busy)) && (await $.session.info()).state?.status === 'idle';
    idleSeen = isIdle ? idleSeen + 1 : 0;
    if (idleSeen > 1) {
        await update($, busy, () => false);
        await set($, MAIN, undefined);
    }
}
async function poll($: EngineInterface) {
    const list = await $.agent.list();
    const now: Worker[] = list.filter(a => LIVE.has(a.status)).map(a => ({ id: a.id, type: a.type, description: a.description ?? '' }));
    const before = await read($, workers);
    if (JSON.stringify(before) !== JSON.stringify(now))
        await update($, workers, () => now);
}
function whereNow(key: string, sl: Slot | undefined, now: number) {
    if (!sl)
        return posAt({ key, state: key === MAIN ? 'idle' : 'think', since: 0 }, now);
    return posAt({ key, state: sl.s === 'gone' ? 'idle' : sl.s, x0: sl.x0, since: sl.at }, now);
}
async function set($: EngineInterface, key: string, s: State | undefined) {
    const at = Date.now();
    await update($, slots, cur => {
        if (s && cur[key]?.s === s)
            return cur;
        const next = { ...cur }, x0 = whereNow(key, cur[key], at);
        if (s)
            next[key] = { s, at, x0 };
        else if (key === MAIN)
            next[key] = { s: 'gone', at, x0 };
        else
            delete next[key];
        return next;
    });
    const linger = s ? LINGER[s] : undefined;
    if (linger)
        $.clock.after(linger, () => {
            const t = Date.now();
            update($, slots, cur => {
                if (cur[key]?.at !== at)
                    return cur;
                const next = { ...cur }, x0 = whereNow(key, cur[key], t);
                if (key === MAIN)
                    next[key] = { s: 'gone', at: t, x0 };
                else
                    delete next[key];
                return next;
            }).catch(() => { });
        });
}
const keyOf = (e: {
    agentId?: string;
}) => e.agentId ?? MAIN;
export const register: Register = on => {
    on('session.start', async ($, e, next) => {
        const r = await next(e);
        await update($, slots, () => ({}));
        $.clock.every(1500, () => { (async () => { await poll($); await settle($); await tell($); await listen($); })().catch(() => { }); });
        await $.command.register({ name: 'crew-demo', description: '小克轮流换 11 种工作状态、带几个小机器人出来表演 20 秒' });
        await $.command.register({ name: 'crew-off', description: '这个窗口不显示小克（别的窗口不受影响）' });
        await $.command.register({ name: 'crew-on', description: '这个窗口重新显示小克' });
        return r;
    });
    on('turn.start', async ($, e, next) => { const r = await next(e); if (!e.agentId) {
        idleSeen = 0;
        await update($, busy, () => true).catch(() => { });
    } await set($, keyOf(e), 'think').catch(() => { }); return r; });
    on('tool.call', async ($, e, next) => {
        const key = keyOf(e);
        await set($, key, stateOfTool(String(e.tool))).catch(() => { });
        const r = await next(e);
        const failed = 'deny' in r ? true : !!r.isError;
        if (failed)
            await set($, key, 'error').catch(() => { });
        else {
            const at = (await read($, slots))[key]?.at;
            $.clock.after(HOLD, () => { read($, slots).then(m => m[key]?.at === at ? set($, key, 'think') : undefined).catch(() => { }); });
        }
        return r;
    });
    on('tool.check', async ($, e, next) => {
        const r = await next(e);
        if (r.decision === 'ask')
            await set($, keyOf(e), 'wait').catch(() => { });
        return r;
    });
    on('session.compact', async ($, e, next) => {
        await set($, MAIN, 'compact').catch(() => { });
        const r = await next(e);
        await set($, MAIN, undefined).catch(() => { });
        return r;
    });
    on('turn.complete', async ($, e, next) => {
        const r = await next(e);
        if (e.agentId) {
            await set($, e.agentId, undefined).catch(() => { });
            poll($).catch(() => { });
        }
        else {
            await update($, busy, () => false).catch(() => { });
            tell($).catch(() => { });
            await set($, MAIN, e.reason === 'answer' ? 'done' : e.reason === 'error' ? 'error' : undefined).catch(() => { });
            if (!(await read($, off))) {
                if (e.reason === 'answer')
                    $.ui.toast('🎄 小克做完了');
                else if (e.reason === 'error')
                    $.ui.toast('🦀 小克出错了，回来看一下');
            }
        }
        return r;
    });
    on('agent.spawn', async ($, e, next) => { const r = await next(e); await poll($).catch(() => { }); return r; });
    on('command.run', { command: 'crew-off' }, async ($) => {
        await update($, off, () => true);
        return { text: '这个窗口的小克收起来了；要再叫出来打 /crew-on。' };
    });
    on('command.run', { command: 'crew-on' }, async ($) => {
        await update($, off, () => false);
        return { text: '这个窗口的小克回来了。' };
    });
    on('command.run', { command: 'crew-demo' }, async ($) => {
        await update($, demo, () => true);
        $.clock.after(22000, () => { update($, demo, () => false).catch(() => { }); });
        ORDER.forEach((st, i) => $.clock.after(i * 2000, () => { set($, MAIN, st).catch(() => { }); }));
        $.clock.after(ORDER.length * 2000, () => { set($, MAIN, undefined).catch(() => { }); });
        return { text: `小克轮流表演 ${ORDER.length} 种状态（每种 2 秒），身边带三个小机器人：${ORDER.map(s => LOOKS[s].zh).join('、')}。` };
    });
    on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
        if (e.props.hasSurvey || (await read($, off)))
            return next(e);
        const isDemo = await read($, demo), map = await read($, slots), list = await read($, workers);
        const sl = map[MAIN], live = sl && sl.s !== 'gone' ? sl.s : undefined;
        const rest = await read($, others), isBusy = e.props.isWorking || (await read($, busy));
        const helpers = isDemo ? [{ key: 'demo-a', state: 'read' as State }, { key: 'demo-b', state: 'run' as State }, { key: 'demo-c', state: 'web' as State }]
            : list.map(w => ({ key: w.id, state: map[w.id]?.s === 'gone' ? 'think' as State : (map[w.id]?.s as State | undefined) ?? ('think' as State) })).concat(rest.map(o => ({ key: o.key, state: o.state })));
        // One Clawd for each running task; with none, a single one stands still.
        const main: State | undefined = isBusy || isDemo ? live ?? 'think' : helpers.length ? undefined : live ?? 'idle';
        if (main === 'idle' && e.surface === 'terminal')
            return next(e);
        const crabs: CrabIn[] = [
            ...(main ? [{ key: MAIN, state: main, x0: sl?.x0, since: sl?.at }] : []),
            ...helpers.slice(0, MAX_CRABS - (main ? 1 : 0)).map(h => ({ key: h.key, state: h.state, x0: map[h.key]?.x0, since: map[h.key]?.at })),
        ];
        const base = await next(e);
        const words = `🦀 小克${main ? LOOKS[main].zh : '在等其他任务'}${helpers.length ? ` · ${helpers.length} 个小帮手：${helpers.map(h => LOOKS[h.state].zh).join('、')}` : ''}`;
        if (e.surface === 'terminal') {
            const { Box, Text } = $.ui.resolve(e);
            return (<Box flexDirection="column">
          <Text dimColor>{words}</Text>
          {base}
        </Box>);
        }
        const { Box, Svg } = $.ui.resolve(e);
        return (<Box flexDirection="column">
        <Svg source={drawing(crabs, helpers.slice(MAX_CRABS - (main ? 1 : 0)))} alt={words} width={BAND_W} height={BAND_H} isInteractive/>
        {base}
      </Box>);
    });
};
