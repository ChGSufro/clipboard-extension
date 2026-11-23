import system from 'system';
import Gtk from 'gi://Gtk?version=4.0';

/**
 * Pure helper functions for sidebar UI logic
 */

export function filterHistoryItems(items, query) {
    if (!Array.isArray(items)) return [];
    if (!query || typeof query !== 'string' || query.trim().length === 0) return [...items];
    const q = query.trim().toLowerCase();
    return items.filter(item => item && typeof item.content === 'string' && item.content.toLowerCase().includes(q));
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
        filtered = filtered.filter(n => {
            const tm = typeof n.title === 'string' && n.title.toLowerCase().includes(q);
            const cm = typeof n.content === 'string' && n.content.toLowerCase().includes(q);
            return tm || cm;
        });
    }
    return filtered;
}

export function truncateText(text, maxLines = 3, maxChars = 200) {
    if (!text || typeof text !== 'string') return '';
    const lines = text.split(/\r?\n/);
    let truncated = false;
    let selected = lines;
    if (lines.length > maxLines) {
        selected = lines.slice(0, maxLines);
        truncated = true;
    }
    let result = selected.join('\n');
    if (result.length > maxChars) {
        result = result.slice(0, maxChars);
        truncated = true;
    }
    return truncated ? `${result}...` : result;
}

export function validateNoteCollision(existingNotes, folderId, content, excludeId = null) {
    if (!Array.isArray(existingNotes) || !content || typeof content !== 'string') return false;
    const norm = content.trim();
    if (norm.length === 0) return false;
    const targetFolder = folderId || null;
    return existingNotes.some(n => {
        if (!n || typeof n.content !== 'string' || (excludeId && n.id === excludeId)) return false;
        return (n.folderId || null) === targetFolder && n.content.trim() === norm;
    });
}

export function isAcceptableMimeType(mimetypes) {
    if (!Array.isArray(mimetypes) || mimetypes.length === 0) return false;
    for (const mime of mimetypes) {
        if (typeof mime !== 'string') continue;
        const low = mime.toLowerCase();
        if (low.includes('text/uri-list') || low.startsWith('image/') ||
            low.includes('application/octet-stream') || low.includes('application/x-rootwindow-drop')) {
            return false;
        }
    }
    return mimetypes.some(m => typeof m === 'string' && (m.toLowerCase().includes('text/plain') || m.toLowerCase().includes('utf8_string') || m.toLowerCase() === 'string'));
}

export function normalizeAccelerator(str) {
    if (!str || typeof str !== 'string') return '';
    let formatted = str.trim();
    if (formatted.length === 0) return '';

    if (!formatted.includes('<')) {
        const parts = formatted.split('+').map(p => p.trim());
        const key = parts.pop();
        const mods = parts.map(m => {
            const low = m.toLowerCase();
            if (low === 'ctrl' || low === 'control') return '<Control>';
            if (low === 'alt') return '<Alt>';
            if (low === 'shift') return '<Shift>';
            if (low === 'super' || low === 'win' || low === 'meta') return '<Super>';
            return `<${m}>`;
        }).join('');
        formatted = mods + key;
    }

    const [ok, keyval, mods] = Gtk.accelerator_parse(formatted);
    return ok ? Gtk.accelerator_name(keyval, mods) : null;
}

export class TestRunner {
    constructor() { this.tests = []; this.passed = 0; this.failed = 0; }
    test(name, fn) { this.tests.push({ name, fn }); }
    async run() {
        console.log('=== Running Sidebar UI Logic Test Suite ===');
        const start = Date.now();
        for (const { name, fn } of this.tests) {
            try {
                await fn();
                this.passed++;
                console.log(`[PASS] ${name}`);
            } catch (err) {
                this.failed++;
                console.error(`[FAIL] ${name}: ${err.message}`);
            }
        }
        console.log('===========================================');
        console.log(`Results: ${this.passed} passed, ${this.failed} failed (${Date.now() - start} ms)`);
        system.exit(this.failed > 0 ? 1 : 0);
    }
}

export function assert(condition, msg = 'Assertion failed') {
    if (!condition) throw new Error(msg);
}

export function assertEqual(actual, expected, msg = '') {
    if (actual !== expected) {
        throw new Error(`${msg} (Expected: ${JSON.stringify(expected)}, Actual: ${JSON.stringify(actual)})`);
    }
}

const runner = new TestRunner();

runner.test('filterHistoryItems: Happy path partial and case-insensitive matching', () => {
    const items = [
        { id: '1', content: 'docker compose up -d' },
        { id: '2', content: 'git status --porcelain' },
        { id: '3', content: 'sudo systemctl restart gdm' },
    ];
    assertEqual(filterHistoryItems(items, 'docker').length, 1);
    assertEqual(filterHistoryItems(items, 'GIT')[0].id, '2');
    assertEqual(filterHistory(items, 'compose')[0].id, '1');
});

runner.test('filterHistoryItems: Edge cases with empty or whitespace query', () => {
    const items = [{ id: '1', content: 'alpha' }, { id: '2', content: 'beta' }];
    assertEqual(filterHistoryItems(items, '').length, 2);
    assertEqual(filterHistoryItems(items, '   ').length, 2);
    assertEqual(filterHistoryItems(items, null).length, 2);
    assertEqual(filterHistoryItems(items, 'missing').length, 0);
    assertEqual(filterHistoryItems(null, 'q').length, 0);
});

runner.test('filterNotes: Combined folder filtering and text query', () => {
    const notes = [
        { id: 'n1', folderId: 'f1', title: 'Deploy Script', content: 'docker compose -f prod.yml up -d' },
        { id: 'n2', folderId: 'f1', title: 'Logs View', content: 'docker logs -f my_app' },
        { id: 'n3', folderId: 'f2', title: 'Database URL', content: 'postgres://user:pass@localhost:5432' },
        { id: 'n4', folderId: null, title: 'Quick Note', content: 'Remember to commit changes' },
    ];
    assertEqual(filterNotes(notes, '', 'f1').length, 2);
    assertEqual(filterNotes(notes, 'prod', 'f1')[0].id, 'n1');
    assertEqual(filterNotes(notes, 'logs', 'f1')[0].id, 'n2');
    assertEqual(filterNotes(notes, 'docker', 'all').length, 2);
    assertEqual(filterNotes(notes, 'postgres', undefined)[0].id, 'n3');
    assertEqual(filterNotes(notes, '', null)[0].id, 'n4');
});

runner.test('truncateText: Truncation logic with maxLines and maxChars', () => {
    assertEqual(truncateText('ls -la'), 'ls -la');
    assertEqual(truncateText('l1\nl2\nl3', 3, 200), 'l1\nl2\nl3');
    assertEqual(truncateText('l1\nl2\nl3\nl4\nl5', 3, 200), 'l1\nl2\nl3...');
    assertEqual(truncateText('A'.repeat(250), 3, 200), `${'A'.repeat(200)}...`);
    assertEqual(truncateText(''), '');
    assertEqual(truncateText(null), '');
});

runner.test('validateNoteCollision: Intra-folder duplicate detection', () => {
    const notes = [
        { id: 'n1', folderId: 'f1', title: 'N1', content: 'ping -c 4 8.8.8.8' },
        { id: 'n2', folderId: 'f2', title: 'N2', content: 'ping -c 4 8.8.8.8' },
    ];
    assert(validateNoteCollision(notes, 'f1', 'ping -c 4 8.8.8.8'));
    assert(validateNoteCollision(notes, 'f1', '   ping -c 4 8.8.8.8   '));
    assert(!validateNoteCollision(notes, 'f3', 'ping -c 4 8.8.8.8'));
    assert(!validateNoteCollision(notes, null, 'ping -c 4 8.8.8.8'));
    assert(!validateNoteCollision(notes, 'f1', 'ping -c 4 8.8.8.8', 'n1'));
    assert(!validateNoteCollision(notes, 'f1', 'traceroute 8.8.8.8'));
});

runner.test('isAcceptableMimeType: Safe text filtering and binary/URI rejection', () => {
    assert(isAcceptableMimeType(['text/plain;charset=utf-8']));
    assert(isAcceptableMimeType(['text/plain']));
    assert(isAcceptableMimeType(['UTF8_STRING']));
    assert(!isAcceptableMimeType(['text/uri-list', 'text/plain']));
    assert(!isAcceptableMimeType(['image/png']));
    assert(!isAcceptableMimeType(['image/jpeg', 'text/plain']));
    assert(!isAcceptableMimeType(['application/octet-stream', 'text/plain']));
    assert(!isAcceptableMimeType([]));
    assert(!isAcceptableMimeType(null));
});

runner.test('normalizeAccelerator: Normalizes user key combinations to GTK accelerator format', () => {
    assertEqual(normalizeAccelerator('Ctrl+Alt+v'), '<Control><Alt>v');
    assertEqual(normalizeAccelerator('Super+v'), '<Super>v');
    assertEqual(normalizeAccelerator('Alt+Tab'), '<Alt>Tab');
    assertEqual(normalizeAccelerator('<Control><Alt>v'), '<Control><Alt>v');
    assertEqual(normalizeAccelerator(''), '');
    assertEqual(normalizeAccelerator(null), '');
});

runner.run();
