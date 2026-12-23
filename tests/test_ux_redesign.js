import system from 'system';
import {
    formatRelativeTime,
    formatShortcutDisplay,
    getFolderBadgeVariant,
    getTextStats,
    isCommandLike,
    isMarkdownHeading,
} from '../src/utils.js';
import { TRANSLATIONS } from '../src/i18n.js';

class TestRunner {
    constructor() {
        this.tests = [];
        this.passed = 0;
        this.failed = 0;
    }

    test(name, fn) {
        this.tests.push({ name, fn });
    }

    async run() {
        console.log('=== Running UX Redesign Test Suite ===');
        const startTime = Date.now();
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
        const elapsedMs = Date.now() - startTime;
        console.log('======================================');
        console.log(`Results: ${this.passed} passed, ${this.failed} failed (${elapsedMs} ms)`);
        system.exit(this.failed > 0 ? 1 : 0);
    }
}

function assert(cond, msg = 'Assertion failed') {
    if (!cond) throw new Error(msg);
}

function assertEqual(actual, expected, msg = '') {
    if (actual !== expected) {
        throw new Error(`${msg ? `${msg} - ` : ''}Expected: ${JSON.stringify(expected)}, Actual: ${JSON.stringify(actual)}`);
    }
}

const runner = new TestRunner();

runner.test('isCommandLike detects shell commands, paths, and pipelines', () => {
    assert(isCommandLike('ssh -i key.pem ubuntu@10.0.0.1'));
    assert(isCommandLike('cd ~/project && python3 run.py'));
    assert(isCommandLike('git status'));
    assert(isCommandLike('/usr/local/bin/script.sh'));
    assert(isCommandLike('$ sudo systemctl restart gdm'));
    assert(!isCommandLike('Reunión de planificación mañana a las 10:00'));
    assert(!isCommandLike(''));
    assert(!isCommandLike(null));
});

runner.test('isMarkdownHeading detects headings on first non-empty line', () => {
    assert(isMarkdownHeading('# Title\nBody text'));
    assert(isMarkdownHeading('\n  ### Section'));
    assert(!isMarkdownHeading('#hashtag without space'));
    assert(!isMarkdownHeading('Plain text\n# Later heading'));
    assert(!isMarkdownHeading(''));
});

runner.test('formatRelativeTime formats seconds, minutes, hours, and days in en/es', () => {
    const now = Date.parse('2026-12-23T18:00:00.000Z');
    assertEqual(formatRelativeTime('2026-12-23T17:59:40.000Z', 'en', now), 'Now');
    assertEqual(formatRelativeTime('2026-12-23T17:59:40.000Z', 'es', now), 'Ahora');
    assertEqual(formatRelativeTime('2026-12-23T17:56:00.000Z', 'en', now), '4m ago');
    assertEqual(formatRelativeTime('2026-12-23T17:56:00.000Z', 'es', now), 'Hace 4 min');
    assertEqual(formatRelativeTime('2026-12-23T15:00:00.000Z', 'en', now), '3h ago');
    assertEqual(formatRelativeTime('2026-12-23T15:00:00.000Z', 'es', now), 'Hace 3 h');
    assertEqual(formatRelativeTime('2026-12-21T18:00:00.000Z', 'en', now), '2d ago');
    assertEqual(formatRelativeTime('2026-12-21T18:00:00.000Z', 'es', now), 'Hace 2 d');
    assertEqual(formatRelativeTime('invalid-date', 'es', now), '');
});

runner.test('formatShortcutDisplay converts GTK accelerators to readable badges', () => {
    assertEqual(formatShortcutDisplay('<Super>v'), 'Super+V');
    assertEqual(formatShortcutDisplay('<Control><Alt>v'), 'Ctrl+Alt+V');
    assertEqual(formatShortcutDisplay('<Shift><Primary>Tab'), 'Shift+Ctrl+Tab');
    assertEqual(formatShortcutDisplay(''), '');
    assertEqual(formatShortcutDisplay(null), '');
});

runner.test('getFolderBadgeVariant is deterministic and neutral for null folder', () => {
    assertEqual(getFolderBadgeVariant(null, ''), 'neutral');
    const a = getFolderBadgeVariant('f-1', 'Servidores');
    const b = getFolderBadgeVariant('f-1', 'Servidores');
    assertEqual(a, b);
    assert(a === 'secondary' || a === 'tertiary');
});

runner.test('getTextStats returns line and character counts accurately', () => {
    const empty = getTextStats('');
    assertEqual(empty.lines, 0);
    assertEqual(empty.chars, 0);
    const single = getTextStats('hello');
    assertEqual(single.lines, 1);
    assertEqual(single.chars, 5);
    const multi = getTextStats('line1\nline2\r\nline3');
    assertEqual(multi.lines, 3);
    assertEqual(multi.chars, 18);
    assertEqual(getTextStats(null).lines, 0);
});

runner.test('All i18n keys have en/es parity and no emojis', () => {
    const enKeys = Object.keys(TRANSLATIONS.en).sort();
    const esKeys = Object.keys(TRANSLATIONS.es).sort();
    assertEqual(enKeys.join(','), esKeys.join(','), 'Key parity mismatch');

    const emojiRegex = /[\u{1F300}-\u{1F6FF}\u{1F900}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;
    for (const key of enKeys) {
        assert(!emojiRegex.test(TRANSLATIONS.en[key]), `Emoji in en.${key}`);
        assert(!emojiRegex.test(TRANSLATIONS.es[key]), `Emoji in es.${key}`);
    }
});

await runner.run();
