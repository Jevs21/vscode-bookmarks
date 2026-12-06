# vscode-bookmarks

Browser bookmarks in VS Code: import a bookmarks export, then click a bookmark
to open it in VS Code's integrated browser.

## Use

1. Export your bookmarks from the browser as HTML (Chrome: Bookmark manager →
   ⋮ → Export bookmarks). Any Netscape bookmark file works.
2. Open the **Bookmarks** view in the activity bar and click
   **Import Bookmarks File**.
3. Click a bookmark to open it. Folders show up as a tree.
4. To search instead, run **Bookmarks: Open Bookmark…** from the command
   palette, or click the search icon in the view. It matches titles, folder
   names and URLs.

The import is copied into VS Code's global storage, so it's available in every
window. After you re-export to the same file, click the refresh button
(**Re-import Bookmarks File**) to pick up the changes.

Bookmarks open in the integrated browser (`workbench.action.browser.open`).
On VS Code builds without it, they fall back to Simple Browser, which can't
show sites that refuse to be framed, and failing that, your system browser.

## Install

From a release, through mise:

```sh
mise install github:Jevs21/vscode-bookmarks@latest
code --install-extension "$(find "$(mise where github:Jevs21/vscode-bookmarks@latest)" -name '*.vsix' | head -1)"
```

From source:

```sh
npm install
npm run package
code --install-extension dist/vscode-bookmarks-*.vsix
```

## Release

Bump `version` in `package.json`, then push a matching tag (`v0.1.0`). The
release workflow tests, packages and attaches the `.vsix` to a GitHub release.
