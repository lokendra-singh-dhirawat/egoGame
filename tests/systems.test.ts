import { describe, expect, it, vi } from 'vitest';
import { LEVELS } from '../src/levels';
import { adBreak } from '../src/platforms/adbreak';
import { connectCrazyGames, type CrazySdk } from '../src/platforms/crazygames';
import { connectYouTube } from '../src/platforms/youtube';
import { connect } from '../src/platforms';
import { heldPads } from '../src/systems/Controls';
import { Follow } from '../src/systems/Follow';
import { Journey } from '../src/systems/Journey';
import { freshSave, MAPS_REV, mergeResult, parseSave, totals, type Result } from '../src/systems/save';
import { goalsOf, scoreFor, starsOf, timeLimit, type Run } from '../src/systems/scoring';
import { isUnlocked, SKINS } from '../src/systems/skins';
import { insetsFor } from '../src/ui/Hud';
import { makeView } from '../src/utils/view';

vi.mock('phaser', () => ({ default: {} }));
const old: Result = { stars: 2, score: 1500, ink: 200, time: 5, attempts: 2 }, now: Result = { rev: MAPS_REV, goals: 1, stars: 1, score: 1400, ink: 600, time: 30, attempts: 1 };

describe('saves', () => {
  it('survive missing, damaged and partial data', () => {
    for (const raw of [null, '', '{oops', '42', '{"version":9}']) expect(parseSave(raw)).toEqual(freshSave());
    const s = parseSave('{"version":1,"music":false,"soundVolume":7,"results":{"classic":{"farm-1":{"stars":3}}}}');
    expect(s.music).toBe(false); expect(s.soundVolume).toBe(freshSave().soundVolume); expect(s.results.perfect).toEqual({}); expect(totals(s).stars).toBe(3);
  });
  it('keep stars and scores from before the redesign, but not times from the old maps', () => {
    const { result, best } = mergeResult(old, now);
    expect(best).toBe(false); expect(result).toMatchObject({ stars: 2, score: 1500, time: 30, ink: 600, attempts: 3, rev: MAPS_REV });
  });
  it('add up aims met on different runs', () => {
    const a = mergeResult(now, { ...now, goals: 3, stars: 2, time: 40 }).result, b = mergeResult(a, { ...now, goals: 5, stars: 2, time: 9 }).result;
    expect(b.stars).toBe(3); expect(b.time).toBe(9);
  });
});

describe('scoring', () => {
  const level = LEVELS[0], run: Run = { seconds: timeLimit(level) + 5, gems: 0, coins: 10, ink: 900, damage: 0.2, deaths: 0 };
  it('gives a star each for home, gems and time', () => {
    expect(starsOf(goalsOf(level, run))).toBe(1); expect(starsOf(goalsOf(level, { ...run, gems: 3 }))).toBe(2); expect(starsOf(goalsOf(level, { ...run, gems: 3, seconds: 5 }))).toBe(3);
  });
  it('rewards finds, speed, thrift and care', () => { for (const better of [{ gems: 1 }, { coins: 40 }, { seconds: 5 }, { ink: 100 }, { damage: 0 }]) expect(scoreFor(level, { ...run, ...better })).toBeGreaterThan(scoreFor(level, run)); expect(scoreFor(level, { ...run, deaths: 1 })).toBeLessThan(scoreFor(level, run)); });
});
it('offers only outfits that can be earned', () => {
  expect(SKINS.filter((s) => isUnlocked(s, freshSave())).map((s) => s.id)).toEqual(['classic']);
  for (const s of SKINS) expect(s.need.count).toBeLessThanOrEqual({ stars: 120, medals: 80, daily: 366 }[s.need.kind]);
});

describe('hold buttons', () => {
  const pad = (x: number) => ({ covers: (p: { x: number; y: number }) => Math.abs(p.x - x) < 50 }), pads = [pad(100), pad(300)];
  it('follow a finger from one to the other and let go when it lifts', () => {
    const started = new Set([1]);
    expect([...heldPads(pads, [{ id: 1, x: 100, y: 0, isDown: true }], started)]).toEqual([pads[0]]);
    expect([...heldPads(pads, [{ id: 1, x: 300, y: 0, isDown: true }], started)]).toEqual([pads[1]]);
    expect(heldPads(pads, [{ id: 1, x: 300, y: 0, isDown: false }], started).size).toBe(0);
    expect(heldPads(pads, [{ id: 1, x: 300, y: 0, isDown: true }], started).size).toBe(0);
  });
  it('take several fingers, but not one that began by drawing', () => {
    const f = [{ id: 1, x: 100, y: 0, isDown: true }, { id: 2, x: 300, y: 0, isDown: true }];
    expect(heldPads(pads, f, new Set([1, 2])).size).toBe(2); expect(heldPads(pads, f, new Set([1])).size).toBe(1);
  });
});

describe('the camera', () => {
  const screens = [[844, 390], [390, 844], [320, 568], [1920, 1080], [2560, 1080], [768, 1024]];
  it.each(screens)('at %i x %i keeps the egg in the free part of the screen and stays inside every map', (w, h) => {
    const view = makeView(w, h);
    for (const level of LEVELS) for (const zoom of [0, 1, 2]) {
      const f = new Follow(level, view, insetsFor(view)); f.setZoom(zoom); f.jump(level.egg);
      for (const p of [level.egg, ...level.route]) {
        for (let i = 0; i < 30; i++) f.update(1 / 30, p, { x: 600, y: 300 });
        const s = f.toScreen(p), b = f.box;
        expect(s.x > 0 && s.x < view.w && s.y > 0 && s.y < view.h).toBe(true);
        expect(b.x1).toBeGreaterThan(-1); expect(b.x2).toBeLessThan(level.w + 1);
      }
    }
  });
  it('puts a finger on the same spot of the world wherever it looks', () => {
    const view = makeView(844, 390), f = new Follow(LEVELS[5], view, insetsFor(view)); f.jump({ x: 2000, y: 700 });
    const p = f.toWorld({ x: 500, y: 300 }), s = f.toScreen(p); expect(s.x).toBeCloseTo(500); expect(s.y).toBeCloseTo(300);
  });
  it('holds still under a drawing hand', () => {
    const view = makeView(844, 390), f = new Follow(LEVELS[5], view, insetsFor(view)); f.jump({ x: 2000, y: 700 }); const x = f.x; f.update(0.1, { x: 2100, y: 700 }, { x: 300, y: 0 }, { x: 590, y: 380 }); expect(f.x).toBe(x);
  });
  it('slides along when a line is drawn to the edge, keeping the egg in view, but not for a line begun there', () => {
    const view = makeView(390, 844), egg = { x: 2000, y: 700 }, still = { x: 0, y: 0 }, edge = { x: view.w - 20, y: 700 };
    const f = new Follow(LEVELS[5], view, insetsFor(view)); f.jump(egg); const x = f.x;
    for (let i = 0; i < 30; i++) f.update(1 / 60, egg, still, edge); expect(f.x).toBe(x);
    f.update(1 / 60, egg, still, { x: view.w / 2, y: 700 }); for (let i = 0; i < 300; i++) f.update(1 / 60, egg, still, edge);
    expect(f.x).toBeGreaterThan(x + 200); expect(f.sees(egg, 90)).toBe(true);
  });
});
it('progress runs from start to nest and never goes back', () => {
  const l = LEVELS[0], j = new Journey(l); expect(j.update(l.egg)).toBe(0); let last = 0;
  for (const p of l.route) { const s = j.update(p); expect(s).toBeGreaterThanOrEqual(last); last = s; } expect(last).toBeCloseTo(1); j.update(l.egg); expect(j.share).toBe(last);
});

describe('portals', () => {
  const quiet = () => ({ hold: vi.fn(), release: vi.fn() });
  it('hold the game during an advert and always give it back', async () => {
    const q = quiet(); await adBreak(q, ({ started, done }) => { started(); done(); done(); }); expect(q.hold).toHaveBeenCalledTimes(1); expect(q.release).toHaveBeenCalledTimes(1);
    const n = quiet(); await adBreak(n, () => undefined, 10); expect(n.hold).not.toHaveBeenCalled();
    await adBreak(quiet(), () => { throw new Error('blocked'); });
    // An advert that comes after the wait still stops the game, and gives it back.
    const l = quiet(); let ad: any; await adBreak(l, (on) => { ad = on; }, 5); ad.started(); expect(l.hold).toHaveBeenCalledTimes(1); ad.done(); expect(l.release).toHaveBeenCalledTimes(1);
  });
  it('carry on when the portal cannot be reached', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(await connect('poki', { quiet: quiet(), load: () => Promise.reject(new Error('offline')) })).toEqual({}); expect(warn).toHaveBeenCalled(); warn.mockRestore();
  });
  it('pass calls on to each portal', async () => {
    const calls: string[] = [], note = (n: string) => () => { calls.push(n); }, load = async () => undefined;
    const poki = await connect('poki', { quiet: quiet(), load, root: { PokiSDK: { init: async () => undefined, gameLoadingFinished: note('loaded'), commercialBreak: async (s: () => void) => { s(); calls.push('break'); } } } }); poki.ready!(); await poki.breakpoint!();
    const root: Record<string, any> = {}, q = quiet(); root.gdsdk = { showAd: async () => { root.GD_OPTIONS.onEvent({ name: 'SDK_GAME_PAUSE' }); calls.push('gd'); } };
    await (await connect('gamedistribution', { quiet: q, load, root, gameId: 'x' })).breakpoint!(); expect(q.hold).toHaveBeenCalled(); expect(q.release).toHaveBeenCalled();
    expect(calls).toEqual(['loaded', 'break', 'gd']);
  });
  describe('on CrazyGames', () => {
    const fake = (o: { environment?: string; keeps?: boolean } = {}) => {
      const box: Record<string, string> = { k: 'old' }, on: { settings?: (s: any) => void } = {}, need = () => { if (o.keeps === false) throw new Error('dataModuleDisabled'); };
      const sdk = { init: async () => undefined, environment: o.environment ?? 'crazygames', game: { settings: { muteAudio: true }, addSettingsChangeListener: (f: any) => { on.settings = f; }, gameplayStart: vi.fn(), gameplayStop: vi.fn(), loadingStart: vi.fn(), loadingStop: vi.fn(), reportGameCompletedPercentage: vi.fn() }, ad: { requestAd: vi.fn((_k: string, f: any) => f.adError({ code: 'adCooldown' })) }, data: { getItem: (k: string) => { need(); return box[k] ?? null; }, setItem: (k: string, v: string) => { need(); box[k] = v; } } } satisfies CrazySdk;
      return { sdk, box, on };
    };
    const join = (sdk: CrazySdk, mute = vi.fn(), q = quiet()) => connectCrazyGames({ quiet: q, mute, load: async () => undefined, sdk: () => sdk, patience: 50 });
    it('keeps progress there, obeys its mute switch and goes on when there is no advert', async () => {
      const { sdk, box, on } = fake(), mute = vi.fn(), q = quiet(), p = await join(sdk, mute, q);
      expect(p.read!('k')).toBe('old'); p.write!('k', 'new'); expect(box.k).toBe('new'); expect(mute).toHaveBeenLastCalledWith(true); on.settings!({ muteAudio: false }); expect(mute).toHaveBeenLastCalledWith(false);
      p.ready!(); p.gameplayStart!(); p.gameplayStop!(); p.progress!(50); expect(sdk.game.loadingStop).toHaveBeenCalled(); expect(sdk.game.gameplayStart).toHaveBeenCalled(); expect(sdk.game.reportGameCompletedPercentage).toHaveBeenCalledWith(50);
      await p.breakpoint!(); expect(q.hold).not.toHaveBeenCalled(); expect(p.sharing).toBe(false);
    });
    it('plays on elsewhere, when it never answers, and when it keeps no progress', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      expect(await join(fake({ environment: 'disabled' }).sdk)).toEqual({}); expect(await join({ ...fake().sdk, init: () => new Promise(() => undefined) })).toEqual({});
      const p = await join(fake({ keeps: false }).sdk); expect(p.read!('k')).toBeNull(); p.write!('k', 'x'); warn.mockRestore();
    });
  });
  describe('on YouTube', () => {
    const fake = (loadData: () => Promise<string>) => {
      const on: Record<string, any> = {}, saves: string[] = [];
      const yt = { game: { firstFrameReady: vi.fn(), gameReady: vi.fn(), loadData, saveData: vi.fn(async (d: string) => { saves.push(d); }) }, system: { isAudioEnabled: () => false, onAudioEnabledChange: (f: any) => { on.audio = f; }, onPause: (f: any) => { on.pause = f; }, onResume: (f: any) => { on.resume = f; } }, ads: { requestInterstitialAd: vi.fn(async () => undefined) }, health: { logError: vi.fn(), logWarning: vi.fn() } };
      return { yt, on, saves };
    };
    it('reads the old save first, then sends the newest one last', async () => {
      const { yt, saves } = fake(async () => '{"k":"old"}'), p = await connectYouTube({ quiet: quiet(), mute: vi.fn(), yt });
      expect(p.read!('k')).toBe('old'); expect(yt.game.gameReady).not.toHaveBeenCalled(); p.write!('k', 'a'); p.write!('k', 'b'); p.write!('k', 'c'); await new Promise((r) => setTimeout(r, 5));
      expect(JSON.parse(saves.at(-1)!).k).toBe('c'); expect(saves.length).toBeLessThan(3); p.ready!(); expect(yt.game.gameReady).toHaveBeenCalledTimes(1); await p.breakpoint!(); expect(yt.ads.requestInterstitialAd).toHaveBeenCalled(); expect(p.sharing).toBe(false);
    });
    it('never writes over a save it could not read', async () => {
      const { yt, saves } = fake(() => Promise.reject(new Error('offline'))), p = await connectYouTube({ quiet: quiet(), mute: vi.fn(), yt, patience: 8 }); p.write!('k', 'new'); await new Promise((r) => setTimeout(r, 5)); expect(saves).toHaveLength(0); expect(p.read!('k')).toBe('new');
    });
    it('obeys its pause, resume and mute', async () => {
      const q = quiet(), mute = vi.fn(), { yt, on } = fake(async () => ''); await connectYouTube({ quiet: q, mute, yt }); expect(mute).toHaveBeenLastCalledWith(true); on.audio(true); expect(mute).toHaveBeenLastCalledWith(false);
      on.pause(); on.pause(); expect(q.hold).toHaveBeenCalledTimes(1); on.resume(); on.resume(); expect(q.release).toHaveBeenCalledTimes(1);
    });
  });
});
