/** What the game must do while an advert is on screen: hold still and keep quiet. */
export interface Quiet { hold(): void; release(): void }

/**
 * Runs one advert request and always gives the game back: when it ends, when it fails, or when the portal
 * never answers. Only the portal decides whether an advert is shown; the game never pretends one was.
 */
export function adBreak(quiet: Quiet, request: (on: { started(): void; done(): void }) => void, patience = 8000): Promise<void> {
  return new Promise((resolve) => {
    let over = false, held = false;
    const done = () => { if (over) return; over = true; clearTimeout(timer); if (held) quiet.release(); resolve(); };
    // The wait is only for an answer: once an advert has started it may take as long as it likes.
    const timer = setTimeout(done, patience);
    const started = () => { if (over || held) return; held = true; clearTimeout(timer); quiet.hold(); };
    try { request({ started, done }); } catch { done(); }
  });
}
