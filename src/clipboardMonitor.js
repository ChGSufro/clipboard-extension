import Meta from 'gi://Meta';
import St from 'gi://St';

/**
 * Validates whether the given selection MIME types represent acceptable plain text UTF-8,
 * rejecting file lists (URI lists), images, and binaries.
 *
 * @param {string[]} mimetypes
 * @returns {boolean}
 */
export function isAcceptableMimeType(mimetypes) {
    if (!Array.isArray(mimetypes) || mimetypes.length === 0) {
        return false;
    }

    for (const mime of mimetypes) {
        if (typeof mime !== 'string') {
            continue;
        }
        const lower = mime.toLowerCase();
        if (lower.includes('text/uri-list') ||
            lower.startsWith('image/') ||
            lower.includes('application/octet-stream') ||
            lower.includes('application/x-rootwindow-drop')) {
            return false;
        }
    }

    return mimetypes.some(mime => {
        if (typeof mime !== 'string') {
            return false;
        }
        const lower = mime.toLowerCase();
        return lower.includes('text/plain') ||
               lower.includes('utf8_string') ||
               lower === 'string';
    });
}

/**
 * Monitors clipboard selections and captures text contents.
 * Includes loop-prevention flag to avoid self-capturing internal copies.
 */
export class ClipboardMonitor {
    constructor({ storageManager, onItemCaptured = null }) {
        this._storageManager = storageManager;
        this._onItemCaptured = onItemCaptured;
        this._selection = global.display ? global.display.get_selection() : null;
        this._ownerChangedId = 0;
        this._ignoreNextChange = false;
    }

    start() {
        if (!this._selection) {
            return;
        }

        this._ownerChangedId = this._selection.connect('owner-changed', (selection, selectionType) => {
            if (selectionType !== Meta.SelectionType.SELECTION_CLIPBOARD) {
                return;
            }

            if (this._ignoreNextChange) {
                this._ignoreNextChange = false;
                return;
            }

            if (selection && typeof selection.get_mimetypes === 'function') {
                const mimetypes = selection.get_mimetypes(Meta.SelectionType.SELECTION_CLIPBOARD);
                if (mimetypes && mimetypes.length > 0 && !isAcceptableMimeType(mimetypes)) {
                    return;
                }
            }

            this._handleClipboardChange();
        });
    }

    stop() {
        if (this._selection && this._ownerChangedId) {
            this._selection.disconnect(this._ownerChangedId);
            this._ownerChangedId = 0;
        }
    }

    copyText(text) {
        if (!text || typeof text !== 'string') {
            return;
        }
        this._ignoreNextChange = true;
        const clipboard = St.Clipboard.get_default();
        clipboard.set_text(St.ClipboardType.CLIPBOARD, text);
    }

    _handleClipboardChange() {
        const clipboard = St.Clipboard.get_default();
        clipboard.get_text(St.ClipboardType.CLIPBOARD, (clip, text) => {
            if (!text || typeof text !== 'string' || text.trim().length === 0) {
                return;
            }

            if (this._storageManager) {
                const saved = this._storageManager.addHistoryItem(text.trim());
                if (saved && typeof this._onItemCaptured === 'function') {
                    this._onItemCaptured(saved);
                }
            }
        });
    }
}
