/**
 * Content Formatter and Media Classifier
 *
 * Differentiates curriculum content into:
 * 1. Embedded Video Links (YouTube/Vimeo embeds rendered as interactive playable video players)
 * 2. Embedded Pictures (images and graphics rendered as thumbnail cards with copyable asset URLs)
 * 3. Code Blocks (actual HTML/CSS/JS syntax blocks preserved as code)
 */

export type MediaType = 'code' | 'video' | 'image';

export interface SnippetClassification {
  type: MediaType;
  url?: string;
  embedUrl?: string;
}

/**
 * Decodes standard HTML entities commonly found in serialized markup.
 */
export function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

/**
 * Tests whether a URL represents an embeddable video resource (YouTube, Vimeo, etc.).
 */
export function isVideoEmbedUrl(url: string): boolean {
  if (!url) return false;

  return /^(https?:\/\/)?(www\.)?(youtube\.com\/(?:embed|watch)|youtube-nocookie\.com\/embed|player\.vimeo\.com\/video|youtu\.be\/)/i.test(url.trim()) ||
         /^\/embed\/player\.html/i.test(url.trim());
}

/**
 * Normalizes video URLs to standardized iframe embed format.
 */
export function toEmbedUrl(url: string): string {
  const cleanUrl = decodeHtmlEntities(url.trim());

  if (/^\/embed\/player\.html/i.test(cleanUrl)) {
    return cleanUrl;
  }

  // YouTube watch format: https://www.youtube.com/watch?v=ID -> https://www.youtube.com/embed/ID
  const ytWatchMatch = cleanUrl.match(/^https?:\/\/(?:www\.)?youtube\.com\/watch\?v=([a-zA-Z0-9_-]+)(?:&(.*))?$/i);

  if (ytWatchMatch) {
    const [, videoId, queryParams] = ytWatchMatch;

    return `https://www.youtube.com/embed/${videoId}${queryParams ? `?${queryParams}` : ''}`;
  }

  // YouTube short format: https://youtu.be/ID -> https://www.youtube.com/embed/ID
  const ytShortMatch = cleanUrl.match(/^https?:\/\/youtu\.be\/([a-zA-Z0-9_-]+)(\?.*)?$/i);

  if (ytShortMatch) {
    const [, videoId, queryParams] = ytShortMatch;

    return `https://www.youtube.com/embed/${videoId}${queryParams || ''}`;
  }

  return cleanUrl;
}

/**
 * Tests whether a URL points to an image asset.
 */
export function isImageUrl(url: string): boolean {
  if (!url) return false;
  const cleanUrl = decodeHtmlEntities(url.trim());

  const imageExtensionPattern = /\.(png|jpe?g|gif|svg|webp|bmp|ico|avif)(\?[^"\s<]*)?$/i;
  const genericStoragePattern = /(?:storage|s3|blob|cdn)[^/]*\.[a-z0-9.-]+\/.*(?:\.(?:png|jpe?g|svg|webp))/i;

  return imageExtensionPattern.test(cleanUrl) ||
         genericStoragePattern.test(cleanUrl);
}

/**
 * Classifies a code snippet string to determine whether it is an embedded video,
 * a picture asset, or actual source code.
 */
export function classifySnippet(rawCode: string): SnippetClassification {
  const decoded = decodeHtmlEntities(rawCode.trim());

  // Must be a single unbroken URL or local media/icon asset path without code tokens or multi-line statements
  const isSingleUrl = /^(https?:\/\/[^\s<>"']+|\/(?:media|icons|assets|embed)\/[^\s<>"']+|\/[^\s<>"']+\.(?:png|jpe?g|gif|svg|webp|bmp|ico|avif)(\?[^"\s<]*)?)$/i.test(decoded);

  if (isSingleUrl) {
    if (isVideoEmbedUrl(decoded)) {
      return {
        type: 'video',
        url: decoded,
        embedUrl: toEmbedUrl(decoded),
      };
    }

    if (isImageUrl(decoded)) {
      return {
        type: 'image',
        url: decoded,
      };
    }
  }

  return { type: 'code' };
}

/**
 * Transforms lesson theory or task HTML, converting standalone video and image URLs
 * in <pre><code> into interactive embeds and visual cards, while preserving code snippets.
 */
export function enhanceLessonHtml(html: string): string {
  if (!html) return '';

  return html.replace(/<pre><code([^>]*)>([\s\S]*?)<\/code><\/pre>/gi, (match, attrs, code) => {
    const classification = classifySnippet(code);

    if (classification.type === 'video' && classification.embedUrl && classification.url) {
      const safeEmbed = classification.embedUrl.replace(/"/g, '&quot;');
      const safeRawUrl = classification.url.replace(/"/g, '&quot;');

      return `
<div class="embedded-video-card">
  <div class="embedded-video-wrapper">
    <iframe
      src="${safeEmbed}"
      title="Embedded Video Player"
      loading="lazy"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
      allowfullscreen
    ></iframe>
  </div>
  <div class="embedded-media-bar">
    <div class="embedded-media-info">
      <span class="w-2 h-2 rounded-full bg-red-500 shrink-0"></span>
      <span class="text-slate-300 font-bold shrink-0">Video Embed:</span>
      <code title="${safeRawUrl}">${safeRawUrl}</code>
    </div>
    <button
      type="button"
      class="copy-url-btn bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600"
      data-copy-url="${safeRawUrl}"
    >
      Copy URL
    </button>
  </div>
</div>`.trim();
    }

    if (classification.type === 'image' && classification.url) {
      const safeUrl = classification.url.replace(/"/g, '&quot;');

      return `
<div class="embedded-picture-card">
  <div class="embedded-picture-preview">
    <img
      src="${safeUrl}"
      alt="Lesson Resource Preview"
      loading="lazy"
      referrerpolicy="no-referrer"
    />
  </div>
  <div class="embedded-picture-bar">
    <div class="embedded-picture-info">
      <span class="w-2 h-2 rounded-full bg-emerald-500 shrink-0"></span>
      <span class="text-slate-700 font-bold shrink-0">Image Asset:</span>
      <code title="${safeUrl}">${safeUrl}</code>
    </div>
    <button
      type="button"
      class="copy-url-btn bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300"
      data-copy-url="${safeUrl}"
    >
      Copy URL
    </button>
  </div>
</div>`.trim();
    }

    return match;
  });
}
