import { describe, it, expect } from 'vitest';
import {
  classifySnippet,
  enhanceLessonHtml,
  isImageUrl,
  isVideoEmbedUrl,
  toEmbedUrl
} from '../src/lib/contentFormatter';
import { getTrack } from '../src/lib/curriculum';

describe('Content Media Renderer & Classifier Suite', () => {
  describe('Classification Engine (Code vs Video vs Pictures)', () => {
    it('accurately identifies and normalizes video embed URLs', () => {
      // YouTube embed with parameters
      expect(isVideoEmbedUrl('https://www.youtube.com/embed/dQw4w9WgXcQ?autoplay=1')).toBe(true);
      expect(toEmbedUrl('https://www.youtube.com/embed/dQw4w9WgXcQ?autoplay=1')).toBe(
        'https://www.youtube.com/embed/dQw4w9WgXcQ?autoplay=1'
      );

      // YouTube watch URL normalized to embed
      expect(isVideoEmbedUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe(true);
      expect(toEmbedUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe(
        'https://www.youtube.com/embed/dQw4w9WgXcQ'
      );

      // YouTube short URL normalized to embed
      expect(isVideoEmbedUrl('https://youtu.be/dQw4w9WgXcQ?t=10')).toBe(true);
      expect(toEmbedUrl('https://youtu.be/dQw4w9WgXcQ?t=10')).toBe(
        'https://www.youtube.com/embed/dQw4w9WgXcQ?t=10'
      );

      // Local offline embed shell
      expect(isVideoEmbedUrl('/embed/player.html?mute=1')).toBe(true);
      expect(toEmbedUrl('/embed/player.html?mute=1')).toBe('/embed/player.html?mute=1');
    });

    it('accurately identifies image and graphic asset URLs', () => {
      expect(isImageUrl('https://example.com/banner.png')).toBe(true);
      expect(isImageUrl('https://example.com/sunrise.jpg')).toBe(true);
      expect(isImageUrl('/icons/logo.svg')).toBe(true);
      expect(isImageUrl('/media/nature/sunrise.svg')).toBe(true);
      expect(isImageUrl('https://cdn.example.com/assets/img.webp')).toBe(true);

      // Non-images
      expect(isImageUrl('https://example.com/page.html')).toBe(false);
      expect(isImageUrl('const x = 10;')).toBe(false);
    });

    it('distinguishes between code snippets, video embeds, and pictures', () => {
      // 1. Video Embed snippet
      const videoResult = classifySnippet('https://www.youtube.com/embed/dQw4w9WgXcQ?mute=1&amp;autoplay=1');
      expect(videoResult.type).toBe('video');
      expect(videoResult.embedUrl).toBe('https://www.youtube.com/embed/dQw4w9WgXcQ?mute=1&autoplay=1');

      // 2. Picture / Image asset snippet
      const imgResult = classifySnippet('https://images.hdqwalls.com/download/firewatch-forest.jpg');
      expect(imgResult.type).toBe('image');
      expect(imgResult.url).toContain('firewatch-forest.jpg');

      const localImgResult = classifySnippet('/media/nature/sunrise.svg');
      expect(localImgResult.type).toBe('image');
      expect(localImgResult.url).toBe('/media/nature/sunrise.svg');

      // 3. Real code snippet (HTML tag)
      const htmlCodeResult = classifySnippet('<iframe width="560" height="315" src="https://www.youtube.com/embed/dQw4w9WgXcQ"></iframe>');
      expect(htmlCodeResult.type).toBe('code');

      // 4. Real code snippet (CSS rule)
      const cssCodeResult = classifySnippet('body { margin: 0; background: #000; }');
      expect(cssCodeResult.type).toBe('code');

      // 5. Real code snippet (JS code)
      const jsCodeResult = classifySnippet('console.log("Hello YouTube");');
      expect(jsCodeResult.type).toBe('code');
    });
  });

  describe('HTML Content Enhancement (enhanceLessonHtml)', () => {
    it('transforms video embed URLs into playable iframe players with copyable URLs', () => {
      const rawLessonHtml = `
        <p>Add <code>autoplay=1</code> to start playing:</p>
        <pre><code class="language-html">https://www.youtube.com/embed/dQw4w9WgXcQ?autoplay=1</code></pre>
        <p>Separate parameters with <code>&amp;</code>:</p>
        <pre><code class="language-html">https://www.youtube.com/embed/dQw4w9WgXcQ?mute=1&amp;autoplay=1</code></pre>
      `;

      const enhanced = enhanceLessonHtml(rawLessonHtml);

      // Should contain 2 embedded video cards
      expect(enhanced).toContain('class="embedded-video-card"');
      expect(enhanced).toContain('class="embedded-video-wrapper"');
      expect(enhanced).toContain('src="https://www.youtube.com/embed/dQw4w9WgXcQ?autoplay=1"');
      expect(enhanced).toContain('src="https://www.youtube.com/embed/dQw4w9WgXcQ?mute=1&autoplay=1"');
      expect(enhanced).toContain('allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"');
      expect(enhanced).toContain('data-copy-url="https://www.youtube.com/embed/dQw4w9WgXcQ?autoplay=1"');
    });

    it('transforms image asset URLs into picture cards with image preview and copy URL button', () => {
      const rawImageLessonHtml = `
        <p>Use this wallpaper:</p>
        <pre><code class="language-html">https://images.hdqwalls.com/download/sunrise-5k.jpg</code></pre>
      `;

      const enhanced = enhanceLessonHtml(rawImageLessonHtml);

      expect(enhanced).toContain('class="embedded-picture-card"');
      expect(enhanced).toContain('class="embedded-picture-preview"');
      expect(enhanced).toContain('<img');
      expect(enhanced).toContain('src="https://images.hdqwalls.com/download/sunrise-5k.jpg"');
      expect(enhanced).toContain('data-copy-url="https://images.hdqwalls.com/download/sunrise-5k.jpg"');
    });

    it('preserves code blocks containing actual code without converting them into embeds', () => {
      const rawCodeHtml = `
        <p>Embed an iframe:</p>
        <pre><code class="language-html">&lt;iframe width="560" height="315" src="https://www.youtube.com/embed/dQw4w9WgXcQ"&gt;&lt;/iframe&gt;</code></pre>
      `;

      const enhanced = enhanceLessonHtml(rawCodeHtml);

      // Real code remains a code block
      expect(enhanced).toContain('<pre><code class="language-html">');
      expect(enhanced).not.toContain('class="embedded-video-card"');
      expect(enhanced).not.toContain('class="embedded-picture-card"');
    });
  });

  describe('Curriculum Media Lessons Integration', () => {
    it('verifies video player project lessons are enhanced with video embed players', async () => {
      const track = await getTrack('video_player_project') || await getTrack('youtube_player_project');
      expect(track).toBeDefined();

      if (!track) return;

      const autoplayLesson = track.lessons.find((l) => l.id === 'autoplay_and_mute');
      expect(autoplayLesson).toBeDefined();

      if (autoplayLesson && autoplayLesson.body) {
        const enhancedBody = enhanceLessonHtml(autoplayLesson.body);
        expect(enhancedBody).toContain('embedded-video-card');
        expect(enhancedBody).toContain('/embed/player.html?autoplay=1');
        expect(enhancedBody).toContain('/embed/player.html?mute=1');
      }
    });

    it('verifies image accordion lessons are enhanced with picture cards', async () => {
      const track = await getTrack('image_accordion');
      expect(track).toBeDefined();

      if (!track) return;

      const bgLesson = track.lessons.find((l) => l.id === 'background_images');
      expect(bgLesson).toBeDefined();

      if (bgLesson && bgLesson.body) {
        const enhancedBg = enhanceLessonHtml(bgLesson.body);
        expect(enhancedBg).toContain('embedded-picture-card');
        expect(enhancedBg).toContain('embedded-picture-preview');
        expect(enhancedBg).toContain('/media/nature/');
      }
    });
  });
});
