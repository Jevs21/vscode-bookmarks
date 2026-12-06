'use strict';

const vscode = require('vscode');
const { parseBookmarks, countBookmarks, flattenBookmarks } = require('./parse');

const TREE_KEY = 'browserBookmarks.tree';
const SOURCE_KEY = 'browserBookmarks.sourcePath';

// The integrated browser (VS Code 1.10x+) renders any site; Simple Browser is
// the fallback for older builds, but it uses an iframe, so sites that forbid
// framing (GitHub, Google, most logins) show up blank there.
const INTEGRATED_BROWSER = 'workbench.action.browser.open';
const SIMPLE_BROWSER = 'simpleBrowser.show';

/** @param {vscode.ExtensionContext} context */
function activate(context) {
  const provider = new BookmarksProvider(context.globalState);

  context.subscriptions.push(
    vscode.window.registerTreeDataProvider('browserBookmarks.tree', provider),
    vscode.commands.registerCommand('browserBookmarks.import', () => importFile(context, provider)),
    vscode.commands.registerCommand('browserBookmarks.reimport', () => reimportFile(context, provider)),
    vscode.commands.registerCommand('browserBookmarks.open', openBookmark),
    vscode.commands.registerCommand('browserBookmarks.search', () => searchBookmarks(context, provider)),
  );
}

/**
 * @param {vscode.ExtensionContext} context
 * @param {BookmarksProvider} provider
 */
async function importFile(context, provider) {
  const lastPath = context.globalState.get(SOURCE_KEY);
  const picked = await vscode.window.showOpenDialog({
    title: 'Import Bookmarks',
    openLabel: 'Import',
    canSelectMany: false,
    defaultUri: lastPath ? vscode.Uri.file(lastPath) : undefined,
    filters: { 'Bookmarks HTML': ['html', 'htm'], 'All files': ['*'] },
  });
  if (!picked || picked.length === 0) return;
  await loadFrom(context, provider, picked[0]);
}

/**
 * @param {vscode.ExtensionContext} context
 * @param {BookmarksProvider} provider
 */
async function reimportFile(context, provider) {
  const lastPath = context.globalState.get(SOURCE_KEY);
  if (!lastPath) {
    await importFile(context, provider);
    return;
  }
  await loadFrom(context, provider, vscode.Uri.file(lastPath));
}

/**
 * @param {vscode.ExtensionContext} context
 * @param {BookmarksProvider} provider
 * @param {vscode.Uri} uri
 */
async function loadFrom(context, provider, uri) {
  let html;
  try {
    html = new TextDecoder().decode(await vscode.workspace.fs.readFile(uri));
  } catch (error) {
    vscode.window.showErrorMessage(`Could not read ${uri.fsPath}: ${error.message}`);
    return;
  }

  const tree = parseBookmarks(html);
  const count = countBookmarks(tree);
  if (count === 0) {
    vscode.window.showErrorMessage(
      `No bookmarks found in ${uri.fsPath}. Is it a browser bookmarks export (Netscape HTML)?`,
    );
    return;
  }

  await context.globalState.update(TREE_KEY, tree);
  await context.globalState.update(SOURCE_KEY, uri.fsPath);
  provider.refresh();
  vscode.window.showInformationMessage(`Imported ${count} bookmarks from ${uri.fsPath}.`);
}

/**
 * Fuzzy-searches every bookmark by title, folder path and URL, and opens the
 * one picked.
 * @param {vscode.ExtensionContext} context
 * @param {BookmarksProvider} provider
 */
async function searchBookmarks(context, provider) {
  const bookmarks = flattenBookmarks(context.globalState.get(TREE_KEY, []));
  if (bookmarks.length === 0) {
    const choice = await vscode.window.showInformationMessage(
      'No bookmarks imported yet.',
      'Import Bookmarks File',
    );
    if (choice) await importFile(context, provider);
    return;
  }

  const picked = await vscode.window.showQuickPick(
    bookmarks.map((bookmark) => ({
      label: `$(globe) ${bookmark.title}`,
      description: bookmark.path.join(' / '),
      detail: bookmark.url,
      url: bookmark.url,
    })),
    {
      title: 'Open Bookmark',
      placeHolder: 'Search bookmarks by title, folder or URL',
      matchOnDescription: true,
      matchOnDetail: true,
    },
  );
  if (picked) await openBookmark(picked.url);
}

/** @param {string} url */
async function openBookmark(url) {
  const commands = await vscode.commands.getCommands(true);
  if (commands.includes(INTEGRATED_BROWSER)) {
    await vscode.commands.executeCommand(INTEGRATED_BROWSER, url);
  } else if (commands.includes(SIMPLE_BROWSER)) {
    await vscode.commands.executeCommand(SIMPLE_BROWSER, url);
  } else {
    await vscode.env.openExternal(vscode.Uri.parse(url));
  }
}

/** @implements {vscode.TreeDataProvider<import('./parse').Node>} */
class BookmarksProvider {
  /** @param {vscode.Memento} state */
  constructor(state) {
    this.state = state;
    this.changed = new vscode.EventEmitter();
    this.onDidChangeTreeData = this.changed.event;
  }

  refresh() {
    this.changed.fire(undefined);
  }

  /** @param {import('./parse').Node} [node] */
  getChildren(node) {
    if (node) return node.type === 'folder' ? node.children : [];
    return this.state.get(TREE_KEY, []);
  }

  /** @param {import('./parse').Node} node */
  getTreeItem(node) {
    if (node.type === 'folder') {
      const item = new vscode.TreeItem(node.title || '(untitled)', vscode.TreeItemCollapsibleState.Collapsed);
      item.iconPath = vscode.ThemeIcon.Folder;
      return item;
    }

    const item = new vscode.TreeItem(node.title, vscode.TreeItemCollapsibleState.None);
    item.iconPath = new vscode.ThemeIcon('globe');
    item.tooltip = node.url;
    item.description = hostOf(node.url);
    item.command = { command: 'browserBookmarks.open', title: 'Open Bookmark', arguments: [node.url] };
    return item;
  }
}

/** @param {string} url */
function hostOf(url) {
  try {
    return new URL(url).host;
  } catch {
    return '';
  }
}

function deactivate() {}

module.exports = { activate, deactivate };
