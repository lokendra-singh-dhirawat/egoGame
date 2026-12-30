import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/**
 * What a YouTube Playable needs: their script ahead of the game's, and no watching of whether the page is
 * hidden, which Phaser does by itself and offers no setting for.
 */
const youtube = (): Plugin => {
  let patched = false;
  return {
    name: 'youtube-playable', enforce: 'pre', apply: 'build',
    transform(code, id) {
      if (!/phaser[\\/]dist[\\/]phaser/.test(id)) return;
      const head = /var VisibilityHandler = function \(game\)\s*\{/;
      if (!head.test(code)) throw new Error('Phaser has changed: its VisibilityHandler was not found');
      patched = true;
      return { code: code.replace(head, (h) => `${h} return;`), map: null };
    },
    buildEnd(error) { if (!error && !patched) throw new Error('Phaser was not patched'); },
    transformIndexHtml: () => [{ tag: 'script', attrs: { src: 'https://www.youtube.com/game_api/v1' }, injectTo: 'head-prepend' }],
  };
};

export default defineConfig({
  // Relative paths, so the build runs from any folder a portal puts it in.
  base: './',
  plugins: process.env.VITE_PORTAL === 'youtube' ? [youtube()] : [],
  build: { target: 'es2020', chunkSizeWarningLimit: 2000 },
  test: { include: ['tests/**/*.test.ts'], testTimeout: 30000 },
});
