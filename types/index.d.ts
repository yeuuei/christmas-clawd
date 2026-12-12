export type Worker = {
    id: string;
    type: string;
    description: string;
};
export type Slot = {
    s: 'think' | 'read' | 'web' | 'edit' | 'run' | 'dispatch' | 'wait' | 'error' | 'done' | 'compact' | 'tool' | 'idle' | 'gone';
    at: number;
    x0?: number;
};
/** One task running in another session: which one, and what it is doing. */
export type Other = { key: string; state: Exclude<Slot['s'], 'gone'> };
declare module 'claude-code' {
    interface PluginState {
        'christmas-clawd': {
            workers: Worker[];
            slots: Record<string, Slot>;
            busy: boolean;
            others: Other[];
            demo: boolean;
            off: boolean;
        };
    }
}
