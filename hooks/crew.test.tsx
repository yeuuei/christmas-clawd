import type { AgentInfo, AgentSpawnInput } from 'claude-code';
import { expect, mock, test } from 'claude-code/testing';
const band = (isWorking: boolean) => ({ component: 'AbovePrompt' as const, props: { hasSurvey: false, isCollapsed: false, isWorking, maxRows: 20, bodyColumns: 100, scroll: { offset: 0, bodyRows: 20 }, view: {} } });
const SPAWN = { prompt: 'x', description: 'x', subagentType: 'general-purpose', tool_use_id: 't1' } as unknown as AgentSpawnInput;
const agent = (id: string, type: string, status: AgentInfo['status'] = 'running'): AgentInfo => ({ id, type, description: '', status });
const alt = async (ui: {
    findAll: (q: {
        type: 'Svg';
    }) => Promise<unknown[]>;
}) => (await ui.findAll({ type: 'Svg' })).map(n => (n as {
    props: {
        alt: string;
        source: string;
    };
}).props);
const onStage = (source: string) => (source.match(/<g class="k\dm cm">/g) ?? []).length;
const isSkiing = (source: string) => source.includes('class="k0W"');
test('没有 task：一只站着，不滑雪，也不消失', async ($, on) => {
    on('ui.render', ($, e) => { const { Box } = $.ui.resolve(e); return <Box />; });
    const ui = await $.ui.mount({ plugin: 'christmas-clawd', surface: 'desktop', ...band(false) });
    const [a] = await alt(ui);
    expect(a!.alt).toBe('🦀 小克在休息');
    expect(onStage(a!.source)).toBe(1);
    expect(isSkiing(a!.source)).toBe(false);
});
test('可以用鼠标抓：画面是互动的，每只小克都抓得到', async ($, on) => {
    on('ui.render', ($, e) => { const { Box } = $.ui.resolve(e); return <Box />; });
    const ui = await $.ui.mount({ plugin: 'christmas-clawd', surface: 'desktop', ...band(false) });
    const svg = (await ui.findAll({ type: 'Svg' }))[0] as unknown as { props: { isInteractive?: boolean; source: string } };
    expect(svg.props.isInteractive).toBe(true);
    expect(svg.props.source).toContain('cursor:grab');
    expect((svg.props.source.match(/class="hit"/g) ?? []).length).toBe(1);
    expect(svg.props.source).toContain('.mouseover');
});
for (const n of [1, 2, 3, 5]) {
    test(`其他 session 有 ${n} 个 task、这里没事：${n} 只在滑雪`, async ($, on) => {
        const clock = mock.clock(on, { now: Date.now() });
        mock.store(on, Object.fromEntries(Array.from({ length: n }, (_, i) => [`live:s${i}`, { at: Date.now(), states: ['run'] }])));
        on('session.id', () => ({ value: 'me' }));
        on('session.info', () => ({ value: {} as never }));
        on('agent.list', () => ({ value: [] }));
        on('command.register', () => ({ value: { command: 'x' } }));
        on('session.start', (_, e) => ({ cwd: e.cwd }));
        on('ui.render', ($, e) => { const { Box } = $.ui.resolve(e); return <Box />; });
        await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true });
        await clock.advance(1600);
        const ui = await $.ui.mount({ plugin: 'christmas-clawd', surface: 'desktop', ...band(false) });
        const [a] = await alt(ui);
        expect(onStage(a!.source)).toBe(n);
        expect(isSkiing(a!.source)).toBe(true);
    });
}
test('关掉很久的 session 不算 task', async ($, on) => {
    const clock = mock.clock(on, { now: Date.now() });
    mock.store(on, { 'live:old': { at: Date.now() - 60000, states: ['run'] } });
    on('session.id', () => ({ value: 'me' }));
    on('session.info', () => ({ value: {} as never }));
    on('agent.list', () => ({ value: [] }));
    on('command.register', () => ({ value: { command: 'x' } }));
    on('session.start', (_, e) => ({ cwd: e.cwd }));
    on('ui.render', ($, e) => { const { Box } = $.ui.resolve(e); return <Box />; });
    await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true });
    await clock.advance(1600);
    const ui = await $.ui.mount({ plugin: 'christmas-clawd', surface: 'desktop', ...band(false) });
    expect((await alt(ui))[0]!.alt).toBe('🦀 小克在休息');
});
test('主线在工作、还没用工具：在想', async ($, on) => {
    on('ui.render', ($, e) => { const { Box } = $.ui.resolve(e); return <Box />; });
    const ui = await $.ui.mount({ plugin: 'christmas-clawd', surface: 'desktop', ...band(true) });
    const a = await alt(ui);
    expect(a).toHaveLength(1);
    expect(a[0]!.alt).toBe('🦀 小克在想');
    expect(a[0]!.source.length).toBeLessThan(131072);
});
const CASES: [
    string,
    Record<string, unknown>,
    string
][] = [
    ['Read', { file_path: '/tmp/a' }, '🦀 小克在读档'],
    ['Grep', { pattern: 'x' }, '🦀 小克在读档'],
    ['Edit', { file_path: '/tmp/a', old_string: 'a', new_string: 'b' }, '🦀 小克在改档'],
    ['Write', { file_path: '/tmp/a', content: 'a' }, '🦀 小克在改档'],
    ['Bash', { command: 'ls' }, '🦀 小克在跑命令'],
    ['WebSearch', { query: 'x' }, '🦀 小克在上网查'],
    ['WebFetch', { url: 'https://example.com', prompt: 'x' }, '🦀 小克在上网查'],
    ['Agent', { description: 'x', prompt: 'x', subagent_type: 'general-purpose' }, '🦀 小克在派小帮手'],
    ['AskUserQuestion', { questions: [] }, '🦀 小克等你回'],
];
for (const [tool, input, want] of CASES) {
    test(`用 ${tool} 的时候：${want}`, async ($, on) => {
        on('ui.render', ($, e) => { const { Box } = $.ui.resolve(e); return <Box />; });
        const clock = mock.clock(on, { now: Date.now() });
        let during: string[] = [];
        on('tool.call', async () => {
            const ui = await $.ui.mount({ plugin: 'christmas-clawd', surface: 'desktop', ...band(true) });
            during = (await alt(ui)).map(x => x.alt);
            await ui.unmount();
            return { result: 'ok' } as never;
        });
        await $.tool.call({ tool, ...input } as never);
        expect(during).toEqual([want]);
        const held = await $.ui.mount({ plugin: 'christmas-clawd', surface: 'desktop', ...band(true) });
        expect((await alt(held)).map(x => x.alt)).toEqual([want]);
        await held.unmount();
        await clock.advance(1600);
        const ui = await $.ui.mount({ plugin: 'christmas-clawd', surface: 'desktop', ...band(true) });
        expect((await alt(ui)).map(x => x.alt)).toEqual(['🦀 小克在想']);
    });
}
test('工具出错：缩一下（出错了），停 4 秒才回去', async ($, on) => {
    on('ui.render', ($, e) => { const { Box } = $.ui.resolve(e); return <Box />; });
    on('tool.call', () => ({ result: 'boom', isError: true }) as never);
    await $.tool.call({ tool: 'Bash', command: 'false' } as never);
    const ui = await $.ui.mount({ plugin: 'christmas-clawd', surface: 'desktop', ...band(false) });
    expect((await alt(ui)).map(x => x.alt)).toEqual(['🦀 小克出错了']);
    await ui.unmount();
});
test('subagent 在跑：小克身边多一个小机器人，照它自己的状态', async ($, on) => {
    on('ui.render', ($, e) => { const { Box } = $.ui.resolve(e); return <Box />; });
    on('agent.list', () => ({ value: [agent('a1', 'Explore'), agent('a2', 'general-purpose'), agent('a3', 'x', 'completed')] }));
    on('agent.spawn', () => ({ agentId: 'a1', model: 'sonnet' }));
    const clock = mock.clock(on, { now: Date.now() });
    let during: string[] = [];
    on('tool.call', async () => {
        const ui = await $.ui.mount({ plugin: 'christmas-clawd', surface: 'desktop', ...band(true) });
        during = (await alt(ui)).map(x => x.alt);
        await ui.unmount();
        return { result: 'ok' } as never;
    });
    await $.agent.spawn(SPAWN);
    await $.tool.call({ tool: 'Read', file_path: '/tmp/a', agentId: 'a1' } as never);
    expect(during).toEqual(['🦀 小克在想 · 2 个小帮手：在读档、在想']);
    await clock.advance(1600);
    const term = await $.ui.mount({ plugin: 'christmas-clawd', surface: 'terminal', ...band(true) });
    expect((await term.find({ type: 'Text', text: /🦀/ }))?.text).toBe('🦀 小克在想 · 2 个小帮手：在想、在想');
});
test('/crew-demo：小克出来表演、带三个小机器人', async ($, on) => {
    on('ui.render', ($, e) => { const { Box } = $.ui.resolve(e); return <Box />; });
    on('command.run', () => ({ text: '' }));
    await $.command.run({ command: 'crew-demo', args: '' } as never);
    const ui = await $.ui.mount({ plugin: 'christmas-clawd', surface: 'desktop', ...band(false) });
    const a = await alt(ui);
    expect(a).toHaveLength(1);
    expect(a[0]!.alt).toContain('3 个小帮手');
});
test('/crew-off 这个窗口不显示，/crew-on 回来', async ($, on) => {
    on('ui.render', ($, e) => { const { Box } = $.ui.resolve(e); return <Box />; });
    on('command.run', () => ({ text: '' }));
    await $.command.run({ command: 'crew-off', args: '' } as never);
    let ui = await $.ui.mount({ plugin: 'christmas-clawd', surface: 'desktop', ...band(true) });
    expect(await ui.findAll({ type: 'Svg' })).toHaveLength(0);
    await ui.unmount();
    await $.command.run({ command: 'crew-on', args: '' } as never);
    ui = await $.ui.mount({ plugin: 'christmas-clawd', surface: 'desktop', ...band(true) });
    expect(await ui.findAll({ type: 'Svg' })).toHaveLength(1);
});

test('画面没变的时候不重画（不会一闪一闪）', async ($, on) => {
    on('ui.render', ($, e) => { const { Box } = $.ui.resolve(e); return <Box />; });
    const clock = mock.clock(on, { now: Date.now() });
    on('tool.call', () => ({ result: 'ok' }) as never);
    const source = async () => { const ui = await $.ui.mount({ plugin: 'christmas-clawd', surface: 'desktop', ...band(true) }); const [a] = await alt(ui); await ui.unmount(); return a!.source; };
    await $.tool.call({ tool: 'Read', file_path: '/tmp/a' } as never);
    const first = await source();
    await clock.advance(300);
    await $.tool.call({ tool: 'Grep', pattern: 'x' } as never);
    await clock.advance(700);
    const t = Date.now();
    while (Date.now() - t < 300) { }
    expect(await source()).toBe(first);
});
