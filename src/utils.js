/**
 * Pure utility functions for Clipboard & Notes extension.
 * Clean Architecture decoupled from GNOME Shell UI runtime for headless testing.
 */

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
