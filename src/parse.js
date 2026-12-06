'use strict';

/**
 * Parses a Netscape Bookmark File (the HTML that Chrome, Firefox, Edge and
 * Safari export) into a tree.
 *
 * @typedef {{ type: 'folder', title: string, children: Node[] }} Folder
 * @typedef {{ type: 'bookmark', title: string, url: string }} Bookmark
 * @typedef {Folder | Bookmark} Node
 */

// The format is not well-formed HTML (unclosed <DT> and <p>), so rather than
// build a DOM we walk the only tags that carry structure: <DL> opens a folder's
// contents, </DL> closes them, <H3> names the next folder and <A> is a bookmark.
const TOKEN = /<(\/?)(dl|h3|a)\b([^>]*)>|<\/(h3|a)>/gi;

/**
 * @param {string} html
 * @returns {Node[]} the top-level bookmarks and folders
 */
function parseBookmarks(html) {
  /** @type {Folder} */
  const root = { type: 'folder', title: '', children: [] };
  /** @type {Folder[]} */
  const stack = [root];
  /** @type {Folder | null} a folder named by <H3> whose <DL> has not opened yet */
  let pendingFolder = null;
  let sawList = false;

  TOKEN.lastIndex = 0;
  let match;
  while ((match = TOKEN.exec(html)) !== null) {
    const [, closing, tagName, attrs] = match;
    if (!tagName) continue; // a stray </H3> or </A>, consumed below
    const tag = tagName.toLowerCase();
    const parent = stack[stack.length - 1];

    if (tag === 'dl') {
      if (closing) {
        if (stack.length > 1) stack.pop();
      } else if (!sawList) {
        // The outermost <DL> is the file's own list, which maps onto root.
        sawList = true;
      } else {
        const folder = pendingFolder ?? { type: 'folder', title: '', children: [] };
        if (!pendingFolder) parent.children.push(folder);
        stack.push(folder);
      }
      pendingFolder = null;
    } else if (tag === 'h3' && !closing) {
      const title = readText(html, TOKEN, 'h3');
      pendingFolder = { type: 'folder', title, children: [] };
      parent.children.push(pendingFolder);
    } else if (tag === 'a' && !closing) {
      const href = readAttribute(attrs, 'href');
      const title = readText(html, TOKEN, 'a');
      if (href) {
        parent.children.push({ type: 'bookmark', title: title || href, url: href });
      }
    }
  }

  return root.children;
}

/**
 * Reads the text up to the closing tag and advances the regex past it.
 * @param {string} html
 * @param {RegExp} regex
 * @param {string} tag
 */
function readText(html, regex, tag) {
  const start = regex.lastIndex;
  const close = new RegExp(`</${tag}\\s*>`, 'ig');
  close.lastIndex = start;
  const end = close.exec(html);
  if (!end) return '';
  regex.lastIndex = close.lastIndex;
  return decodeEntities(html.slice(start, end.index).replace(/<[^>]*>/g, '')).trim();
}

/**
 * @param {string} attrs
 * @param {string} name
 */
function readAttribute(attrs, name) {
  const match = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i').exec(attrs);
  if (!match) return '';
  return decodeEntities(match[1] ?? match[2] ?? match[3] ?? '').trim();
}

const NAMED_ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

/** @param {string} text */
function decodeEntities(text) {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (entity, body) => {
    if (body[0] === '#') {
      const code = body[1] === 'x' || body[1] === 'X'
        ? parseInt(body.slice(2), 16)
        : parseInt(body.slice(1), 10);
      return Number.isFinite(code) && code <= 0x10ffff ? String.fromCodePoint(code) : entity;
    }
    return NAMED_ENTITIES[body.toLowerCase()] ?? entity;
  });
}

/** @param {Node[]} nodes */
function countBookmarks(nodes) {
  return nodes.reduce(
    (total, node) => total + (node.type === 'bookmark' ? 1 : countBookmarks(node.children)),
    0,
  );
}

/**
 * Lists every bookmark in tree order, each with the titles of the folders it
 * sits in.
 * @param {Node[]} nodes
 * @param {string[]} [path]
 * @returns {{ title: string, url: string, path: string[] }[]}
 */
function flattenBookmarks(nodes, path = []) {
  return nodes.flatMap((node) =>
    node.type === 'bookmark'
      ? [{ title: node.title, url: node.url, path }]
      : flattenBookmarks(node.children, [...path, node.title]),
  );
}

module.exports = { parseBookmarks, countBookmarks, flattenBookmarks };
