import type { Platform } from '../systems/platform';
import { adBreak, type Quiet } from './adbreak';

/**
 * Adapters for game portals. Each is a thin wrapper round the portal's own script and is used only in a build
 * made for it: `VITE_PORTAL=poki npm run build`. YouTube has rules of its own and is in youtube.ts. They have been tested against stand-ins, not the live services:
 * a portal account, its game id and its review are still needed, and its current documents should be checked first.
 */
export type Portal = 'crazygames' | 'poki' | 'gamedistribution';
export interface PortalOptions { quiet: Quiet; gameId?: string; load?: (src: string) => Promise<void>; root?: Record<string, any> }

const loadScript = (src: string) => new Promise<void>((done, fail) => {
  const s = document.createElement('script');
  s.src = src; s.onload = () => done(); s.onerror = () => fail(new Error(`Could not load ${src}`));
  document.head.append(s);
});

type Adapter = (o: Required<Omit<PortalOptions, 'gameId'>> & { gameId: string }) => Promise<Partial<Platform>>;

const ADAPTERS: Record<Portal, Adapter> = {
  async crazygames({ quiet, load, root }) {
    await load('https://sdk.crazygames.com/crazygames-sdk-v3.js');
    const sdk = root.CrazyGames.SDK;
    await sdk.init();
    return {
      ready: () => sdk.game.loadingStop?.(), gameplayStart: () => sdk.game.gameplayStart(), gameplayStop: () => sdk.game.gameplayStop(),
      breakpoint: () => adBreak(quiet, ({ started, done }) => sdk.ad.requestAd('midgame', { adStarted: started, adFinished: done, adError: done })),
    };
  },
  async poki({ quiet, load, root }) {
    await load('https://game-cdn.poki.com/scripts/v2/poki-sdk.js');
    const sdk = root.PokiSDK;
    // Fails when an ad blocker is in use; the game carries on regardless.
    await sdk.init().catch(() => undefined);
    return {
      ready: () => sdk.gameLoadingFinished(), gameplayStart: () => sdk.gameplayStart(), gameplayStop: () => sdk.gameplayStop(),
      breakpoint: () => adBreak(quiet, ({ started, done }) => { sdk.commercialBreak(started).then(done, done); }),
    };
  },
  async gamedistribution({ quiet, load, root, gameId }) {
    if (!gameId) throw new Error('GameDistribution needs VITE_PORTAL_GAME_ID');
    // This portal tells the game when to stop and go on through events.
    let now: { started(): void; done(): void } | null = null;
    root.GD_OPTIONS = { gameId, onEvent: (e: { name: string }) => { if (e.name === 'SDK_GAME_PAUSE') now?.started(); if (e.name === 'SDK_GAME_START') now?.done(); } };
    await load('https://html5.api.gamedistribution.com/main.min.js');
    return { breakpoint: () => adBreak(quiet, (on) => { now = on; root.gdsdk?.showAd?.().then(on.done, on.done) ?? on.done(); }) };
  },
};

/** Connects to a portal. If its script cannot be reached the game still runs, as it would on any web page. */
export async function connect(portal: Portal, o: PortalOptions): Promise<Partial<Platform>> {
  try { return await ADAPTERS[portal]({ load: loadScript, root: globalThis as Record<string, any>, gameId: '', ...o }); }
  catch (e) { console.warn(`Playing without ${portal}: ${(e as Error).message}`); return {}; }
}
