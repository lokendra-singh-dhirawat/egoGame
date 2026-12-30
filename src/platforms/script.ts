/** Adds a portal's script to the page. */
export const loadScript = (src: string) => new Promise<void>((done, fail) => {
  const s = document.createElement('script');
  s.src = src; s.onload = () => done(); s.onerror = () => fail(new Error(`Could not load ${src}`));
  document.head.append(s);
});
