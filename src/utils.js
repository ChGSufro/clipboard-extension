/**
 * Pure utility functions for Clipboard & Notes extension.
 * Clean Architecture decoupled from GNOME Shell UI runtime for headless testing.
 */

const COMMAND_PREFIXES = /^(?:ssh|scp|rsync|git|cd|sudo|docker|docker-compose|kubectl|helm|npm|npx|pnpm|yarn|node|python|python3|pip|pip3|curl|wget|chmod|chown|systemctl|journalctl|grep|rg|find|ls|cat|head|tail|sed|awk|tar|unzip|zip|apt|apt-get|dnf|pacman|gjs|gnome-extensions|glib-compile-schemas|export|source|mkdir|rm|cp|mv|echo|env|make|cargo|go|pytest)\b/i;
const PATH_PREFIX = /^(?:~\/|\/[a-zA-Z0-9._-]+|\.\/|\.\.\/)/;
const SHELL_OPERATORS = /(?:\s&&\s|\s\|\|\s|\s\|\s)/;
const MARKDOWN_HEADING_RE = /^#{1,6}\s+\S/;
const ACCEL_TOKEN_RE = /<([^>]+)>/g;

export function filterHistoryItems(items, query) {
    if (!Array.isArray(items)) return [];
    if (!query || typeof query !== 'string' || query.trim().length === 0) return [...items];
    const q = query.trim().toLowerCase();
    return items.filter(i => i && typeof i.content === 'string' && i.content.toLowerCase().includes(q));
}
export const filterHistory = filterHistoryItems;

export function filterNotes(notes, query, folderId) {
    if (!Array.isArray(notes)) return [];
    let filtered = notes;
    if (folderId !== 'all' && folderId !== undefined) {
        filtered = filtered.filter(n => folderId === null ? (n.folderId === null || n.folderId === undefined) : n.folderId === folderId);
    }
    if (query && typeof query === 'string' && query.trim().length > 0) {
        const q = query.trim().toLowerCase();
        filtered = filtered.filter(n => (n.title?.toLowerCase().includes(q)) || (n.content?.toLowerCase().includes(q)));
    }
    return filtered;
}

export function truncateText(text, maxLines = 3, maxChars = 200) {
    if (!text || typeof text !== 'string') return '';
    const lines = text.split(/\r?\n/);
    const selected = lines.length > maxLines ? lines.slice(0, maxLines) : lines;
    let res = selected.join('\n');
    const isTruncated = lines.length > maxLines || res.length > maxChars;
    if (res.length > maxChars) res = res.slice(0, maxChars);
    return isTruncated ? `${res}...` : res;
}

export function deriveNoteTitleFromContent(content) {
    if (!content || typeof content !== 'string') return '';
    const firstLine = content.split('\n')[0].trim();
    if (!firstLine) return '';
    return firstLine.length > 40 ? `${firstLine.slice(0, 37)}...` : firstLine;
}

export function isAcceptableMimeType(mimetypes) {
    if (!Array.isArray(mimetypes) || mimetypes.length === 0) return false;
    for (const m of mimetypes) {
        if (typeof m !== 'string') continue;
        const l = m.toLowerCase();
        if (l.includes('text/uri-list') || l.startsWith('image/') || l.includes('application/octet-stream')) return false;
    }
    return mimetypes.some(m => typeof m === 'string' && (m.toLowerCase().includes('text/plain') || m.toLowerCase().includes('utf8_string') || m.toLowerCase() === 'string'));
}

/**
 * Heuristically detects whether text looks like a terminal command or shell snippet.
 * @param {string} text
 * @returns {boolean}
 */
export function isCommandLike(text) {
    if (!text || typeof text !== 'string') return false;
    const trimmed = text.trim();
    if (!trimmed) return false;
    const lines = trimmed.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (lines.length === 0) return false;
    const first = lines[0].replace(/^\$\s+/, '');
    if (COMMAND_PREFIXES.test(first) || PATH_PREFIX.test(first)) return true;
    return lines.length <= 4 && SHELL_OPERATORS.test(trimmed);
}

/**
 * Checks if the first non-empty line is a Markdown heading.
 * @param {string} text
 * @returns {boolean}
 */
export function isMarkdownHeading(text) {
    if (!text || typeof text !== 'string') return false;
    const first = text.split(/\r?\n/).map(l => l.trim()).find(Boolean);
    return Boolean(first && MARKDOWN_HEADING_RE.test(first));
}

/**
 * Formats an ISO timestamp as a concise relative string ('en' or 'es').
 * @param {string} isoDate
 * @param {string} [lang='en']
 * @param {number} [nowMs=Date.now()]
 * @returns {string}
 */
export function formatRelativeTime(isoDate, lang = 'en', nowMs = Date.now()) {
    if (!isoDate || typeof isoDate !== 'string') return '';
    const parsed = Date.parse(isoDate);
    if (Number.isNaN(parsed)) return '';
    const isEs = lang === 'es';
    const diffSec = Math.max(0, Math.floor((nowMs - parsed) / 1000));
    if (diffSec < 60) return isEs ? 'Ahora' : 'Now';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return isEs ? `Hace ${diffMin} min` : `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return isEs ? `Hace ${diffHr} h` : `${diffHr}h ago`;
    const diffDay = Math.floor(diffHr / 24);
    return isEs ? `Hace ${diffDay} d` : `${diffDay}d ago`;
}

/**
 * Converts GTK accelerator notation (e.g. '<Super>v', '<Control><Alt>v')
 * into a human-friendly badge label ('Super+V', 'Ctrl+Alt+V').
 * @param {string} accel
 * @returns {string}
 */
export function formatShortcutDisplay(accel) {
    if (!accel || typeof accel !== 'string') return '';
    const trimmed = accel.trim();
    if (!trimmed) return '';
    const mods = [];
    let key = trimmed.replace(ACCEL_TOKEN_RE, (_match, rawMod) => {
        const low = rawMod.toLowerCase();
        if (low === 'control' || low === 'primary' || low === 'ctrl') mods.push('Ctrl');
        else if (low === 'alt') mods.push('Alt');
        else if (low === 'shift') mods.push('Shift');
        else if (low === 'super' || low === 'meta' || low === 'win') mods.push('Super');
        else mods.push(rawMod);
        return '';
    }).trim();
    if (!key) return mods.join('+');
    key = key.length === 1 ? key.toUpperCase() : key;
    return [...mods, key].join('+');
}

/**
 * Returns a deterministic visual pill variant for a folder without altering storage.
 * @param {string|null|undefined} folderId
 * @param {string} [folderName='']
 * @returns {'neutral'|'secondary'|'tertiary'}
 */
export function getFolderBadgeVariant(folderId, folderName = '') {
    if (!folderId) return 'neutral';
    const seed = String(folderName || folderId);
    let hash = 0;
    for (let i = 0; i < seed.length; i++) {
        hash = ((hash << 5) - hash) + seed.charCodeAt(i);
        hash |= 0;
    }
    return Math.abs(hash) % 2 === 0 ? 'secondary' : 'tertiary';
}

/**
 * Returns line and character counts for editor status feedback.
 * @param {string} text
 * @returns {{ lines: number, chars: number }}
 */
export function getTextStats(text) {
    if (!text || typeof text !== 'string' || text.length === 0) {
        return { lines: 0, chars: 0 };
    }
    return {
        lines: text.split(/\r?\n/).length,
        chars: text.length,
    };
}
