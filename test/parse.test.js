'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { parseBookmarks, countBookmarks, flattenBookmarks } = require('../src/parse');

const CHROME_EXPORT = `<!DOCTYPE NETSCAPE-Bookmark-file-1>
<!-- This is an automatically generated file.
     It will be read and overwritten.
     DO NOT EDIT! -->
<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">
<TITLE>Bookmarks</TITLE>
<H1>Bookmarks</H1>
<DL><p>
    <DT><H3 ADD_DATE="1700000000" LAST_MODIFIED="1700000001" PERSONAL_TOOLBAR_FOLDER="true">Bookmarks bar</H3>
    <DL><p>
        <DT><A HREF="https://github.com/" ADD_DATE="1700000000" ICON="data:image/png;base64,AAAA">GitHub</A>
        <DT><H3 ADD_DATE="1700000000">Work &amp; Stuff</H3>
        <DL><p>
            <DT><A HREF="https://example.com/?a=1&amp;b=2">Q&amp;A &lt;docs&gt; &#39;x&#39;</A>
        </DL><p>
    </DL><p>
    <DT><A HREF="https://loose.example/">Loose</A>
    <DT><H3>Empty</H3>
    <DL><p>
    </DL><p>
</DL><p>
`;

test('parses a Chrome export into a folder tree', () => {
  assert.deepEqual(parseBookmarks(CHROME_EXPORT), [
    {
      type: 'folder',
      title: 'Bookmarks bar',
      children: [
        { type: 'bookmark', title: 'GitHub', url: 'https://github.com/' },
        {
          type: 'folder',
          title: 'Work & Stuff',
          children: [
            { type: 'bookmark', title: "Q&A <docs> 'x'", url: 'https://example.com/?a=1&b=2' },
          ],
        },
      ],
    },
    { type: 'bookmark', title: 'Loose', url: 'https://loose.example/' },
    { type: 'folder', title: 'Empty', children: [] },
  ]);
});

test('counts bookmarks across nested folders', () => {
  assert.equal(countBookmarks(parseBookmarks(CHROME_EXPORT)), 3);
});

test('returns nothing for a file that is not a bookmarks export', () => {
  assert.deepEqual(parseBookmarks('<html><body>hello</body></html>'), []);
});

test('flattens bookmarks with the folder path each sits in', () => {
  assert.deepEqual(flattenBookmarks(parseBookmarks(CHROME_EXPORT)), [
    { title: 'GitHub', url: 'https://github.com/', path: ['Bookmarks bar'] },
    { title: "Q&A <docs> 'x'", url: 'https://example.com/?a=1&b=2', path: ['Bookmarks bar', 'Work & Stuff'] },
    { title: 'Loose', url: 'https://loose.example/', path: [] },
  ]);
});
