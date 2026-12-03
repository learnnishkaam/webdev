export interface RawChapter {
  index?: number;
  title?: string;
  lessonCount?: number;
  lessonIds?: string[];
}

export interface RawLessonEntry {
  id?: string;
  title?: string;
}

export interface RawTrack {
  lessons?: RawLessonEntry[] | Record<string, RawLessonEntry>;
  chapters?: RawChapter[];
}

/**
 * Normalize a track's lessons (either an array or an ID-keyed map with optional
 * chapter ordering) into an ordered array of lesson objects with guaranteed `id`.
 */
export function normalizeTrackLessons<T extends { id: string }>(rawTrack: RawTrack): T[] {
  const rawLessons = rawTrack.lessons;

  if (Array.isArray(rawLessons)) {
    // SAFETY: Array-format tracks store full lesson entries matching T.
    return rawLessons as T[];
  }

  if (!rawLessons) {
    return [];
  }

  const lessonMap = rawLessons;
  const orderedIds: string[] = [];
  const seen = new Set<string>();

  if (Array.isArray(rawTrack.chapters)) {
    for (const ch of rawTrack.chapters) {
      if (!Array.isArray(ch.lessonIds)) continue;

      for (const id of ch.lessonIds) {
        if (!seen.has(id)) {
          seen.add(id);
          orderedIds.push(id);
        }
      }
    }
  }

  const result: T[] = [];

  for (const id of orderedIds) {
    const entry = lessonMap[id];

    if (entry) {
      // SAFETY: lessonMap entry comes from validated curriculum JSON keyed by lesson ID.
      result.push({ id, ...entry } as T);
    }
  }

  for (const [id, entry] of Object.entries(lessonMap)) {
    if (!seen.has(id) && entry) {
      // SAFETY: lessonMap entry comes from validated curriculum JSON keyed by lesson ID.
      result.push({ id, ...entry } as T);
    }
  }

  return result;
}

function extractMatches(text: string, regex: RegExp): string[] {
  if (!text) return [];

  const paths = new Set<string>();
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    paths.add(match[1]);
  }

  return Array.from(paths);
}

/** Extract `.svg` asset paths referenced in lesson HTML/code text. */
export function extractSvgAssets(text: string): string[] {
  return extractMatches(text, /["']([^"']+\.svg(?:\?[^"']*)?)["']/gi);
}

/** Extract raster image paths referenced in lesson HTML/code text. */
export function extractImages(text: string): string[] {
  return extractMatches(text, /["']([^"']+\.(?:png|jpg|jpeg|webp|gif|bmp)(?:\?[^"']*)?)["']/gi);
}

/** Extract `<iframe src="...">` URLs from lesson HTML text. */
export function extractIframes(text: string): string[] {
  if (!text) return [];

  const regex = /<iframe[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi;
  const srcs: string[] = [];
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    srcs.push(match[1]);
  }

  return srcs;
}

/** Extract inline `<svg>...</svg>` blocks from lesson HTML text. */
export function extractInlineSvgs(text: string): string[] {
  if (!text) return [];

  const matches = text.match(/<svg[\s\S]*?<\/svg>/gi);

  return matches ? Array.from(matches) : [];
}

/** Validate basic structural integrity of an inline SVG snippet. */
export function checkSvgSnippetHealth(svgStr: string) {
  if (!svgStr.includes('<svg')) {
    return { valid: false, issue: 'Missing opening <svg> tag' };
  }

  if (!svgStr.includes('</svg>')) {
    return { valid: false, issue: 'Missing closing </svg> tag' };
  }

  const openCount = (svgStr.match(/<[a-zA-Z]/g) || []).length;
  const closeCount = (svgStr.match(/>/g) || []).length;

  if (openCount === 0 || closeCount === 0) {
    return { valid: false, issue: 'Malformed tags inside SVG' };
  }

  return { valid: true };
}
