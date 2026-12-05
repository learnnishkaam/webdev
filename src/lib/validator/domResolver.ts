function queryXpath(
  root: ParentNode,
  doc: Document | null,
  byValue: string
): Element | null {
  const indexedMatch = byValue.match(/^\(?\/\/([a-zA-Z0-9_-]+)\)?\[(\d+)\]$/);

  if (indexedMatch) {
    const [, tag, idxStr] = indexedMatch;
    const matched = root.querySelectorAll(tag);

    if (matched[parseInt(idxStr, 10) - 1]) {
      return matched[parseInt(idxStr, 10) - 1];
    }
  }

  const simpleDescendant = byValue.match(/^\/\/(?:body\/\/)?([a-zA-Z0-9_-]+)$/);

  if (simpleDescendant) {
    const el = root.querySelector(simpleDescendant[1]);

    if (el) return el;
  }

  if (!doc) return null;

  const isDocRoot = root === doc;

  // Never run unscoped `/...` or `//...` XPaths against a sub-container in a live
  // document: XPath `//` starts at document root and would match host app UI elements.
  if (!isDocRoot && byValue.startsWith('/') && !byValue.startsWith('//')) {
    return null;
  }

  if (!isDocRoot && byValue === '//body') {
    return root instanceof Element ? root : null;
  }

  const normalizedXpath = !isDocRoot && byValue.startsWith('//body')
    ? byValue.replace(/^\/\/body(?=\/|$)/, '') || '/'
    : byValue;

  const scopedXpath = normalizedXpath.startsWith('(//')
    ? '(.' + normalizedXpath.slice(1)
    : normalizedXpath.startsWith('//')
      ? '.' + normalizedXpath
      : !isDocRoot && normalizedXpath.startsWith('/')
        ? '.' + normalizedXpath
        : normalizedXpath;

  const attempts: ReadonlyArray<readonly [string, number]> = isDocRoot
    ? [
        [byValue, 7],
        [scopedXpath, 9],
        [byValue, 9]
      ]
    : [
        [scopedXpath, 7],
        [scopedXpath, 9]
      ];

  for (const [xpath, resultType] of attempts) {
    try {
      const res = doc.evaluate(xpath, root, null, resultType, null);

      if (resultType === 7 && res.snapshotLength > 0) {
        const node = res.snapshotItem(0);

        if (node instanceof Element) return node;
      }

      if (resultType === 9 && res.singleNodeValue instanceof Element) {
        return res.singleNodeValue;
      }
    } catch {
      // try next XPath strategy
    }
  }

  return null;
}

function queryRoot(
  root: ParentNode,
  doc: Document | null,
  by: string,
  byValue: string
): Element | null {
  try {
    if (by === 'tag') return root.querySelector(byValue);

    if (by === 'class') return root.querySelector(`.${byValue.replace(/^\./, '')}`);

    if (by === 'id') return root.querySelector(`#${byValue.replace(/^#/, '')}`);

    if (by === 'xpath') return queryXpath(root, doc, byValue);

    return root.querySelector(byValue);
  } catch {
    return null;
  }
}

/**
 * Resolves a DOM element from a container using tags, classes, IDs, selectors, or XPath.
 */
export function resolveElement(
  container: HTMLElement | null,
  by: string,
  byValue: string,
  parsedDoc?: Document | null
): Element | null {
  if ((!container && !parsedDoc) || !byValue) return null;

  const isDocRoot = ['body', 'html', 'head', 'title'].includes(byValue.toLowerCase());

  if (isDocRoot && parsedDoc) {
    const docEl = queryRoot(parsedDoc, parsedDoc, by, byValue);

    if (docEl) return docEl;
  }

  if (container) {
    const doc = container.ownerDocument || (typeof document !== 'undefined' ? document : null);
    const el = queryRoot(container, doc, by, byValue);

    if (el) return el;
  }

  if (parsedDoc) {
    return queryRoot(parsedDoc, parsedDoc, by, byValue);
  }

  return null;
}
