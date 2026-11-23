import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import system from 'system';
import { StorageManager } from '../src/storageManager.js';
import { TRANSLATIONS, i18n, getTranslation } from '../src/i18n.js';
import { deriveNoteTitleFromContent, filterNotes } from '../src/utils.js';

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
        console.log('=== Running UI Refinements Test Suite ===');
        const startTime = Date.now();

        for (const { name, fn } of this.tests) {
            try {
                await fn();
                this.passed++;
                console.log(`[PASS] ${name}`);
            } catch (err) {
                this.failed++;
                console.error(`[FAIL] ${name}`);
                console.error(`       Error: ${err.message}`);
                if (err.stack) console.error(`       Stack: ${err.stack}`);
            }
        }

        const elapsedMs = Date.now() - startTime;
        console.log('========================================');
        console.log(`Results: ${this.passed} passed, ${this.failed} failed (${elapsedMs} ms)`);

        if (this.failed > 0) {
            system.exit(1);
        } else {
            system.exit(0);
        }
    }
}

function assert(condition, msg = 'Assertion failed') {
    if (!condition) throw new Error(msg);
}

function assertEqual(actual, expected, msg = '') {
    if (actual !== expected) {
        throw new Error(`${msg ? `${msg} - ` : ''}Expected: ${JSON.stringify(expected)}, Actual: ${JSON.stringify(actual)}`);
    }
}

function createTempDir(prefix = 'clipboard_refine_test_') {
    const tmp = GLib.get_tmp_dir();
    const nonce = Math.random().toString(36).substring(2, 10);
    const path = GLib.build_filenamev([tmp, `${prefix}${nonce}`]);
    const dir = Gio.File.new_for_path(path);
    dir.make_directory_with_parents(null);
    return path;
}

function cleanupTempDir(path) {
    try {
        const dir = Gio.File.new_for_path(path);
        const enumerator = dir.enumerate_children('standard::name', Gio.FileQueryInfoFlags.NOFOLLOW_SYMLINKS, null);
        let info;
        while ((info = enumerator.next_file(null)) !== null) {
            const child = dir.get_child(info.get_name());
            child.delete(null);
        }
        dir.delete(null);
    } catch (_) {}
}

const runner = new TestRunner();

runner.test('Scenario 1: deriveNoteTitleFromContent truncating and multiline rules', () => {
    // Empty or non-string
    assertEqual(deriveNoteTitleFromContent(''), '', 'Empty string returns empty');
    assertEqual(deriveNoteTitleFromContent(null), '', 'Null returns empty');
    assertEqual(deriveNoteTitleFromContent('   \n\n'), '', 'Whitespace-only returns empty');

    // First line extraction
    assertEqual(deriveNoteTitleFromContent('First line\nSecond line\nThird line'), 'First line', 'Extracts first line');

    // Trimming
    assertEqual(deriveNoteTitleFromContent('   Leading and trailing   \nOther'), 'Leading and trailing', 'Trims first line');

    // Exactly 40 characters
    const exact40 = '1234567890123456789012345678901234567890';
    assertEqual(deriveNoteTitleFromContent(exact40), exact40, 'Preserves exactly 40 chars');
    assertEqual(deriveNoteTitleFromContent(exact40).length, 40, 'Length is exactly 40');

    // 41 characters truncated to 37 + ...
    const chars41 = '12345678901234567890123456789012345678901';
    const expectedTruncated = `${chars41.slice(0, 37)}...`;
    assertEqual(deriveNoteTitleFromContent(chars41), expectedTruncated, 'Truncates 41 chars');
    assertEqual(deriveNoteTitleFromContent(chars41).length, 40, 'Truncated length is 40');

    // Long multiline paragraph
    const longText = 'This is a long header that clearly exceeds the forty character boundary limit\nAnd some body text';
    const expectedLong = `${longText.split('\n')[0].trim().slice(0, 37)}...`;
    assertEqual(deriveNoteTitleFromContent(longText), expectedLong, 'Truncates long header with elipsis');
    assertEqual(expectedLong.length, 40, 'Length of long title is 40');
});

runner.test('Scenario 2: Save history item as note into StorageManager', () => {
    const testDir = createTempDir('refine_storage_save_');
    try {
        const sm = new StorageManager(testDir);
        const historyItem = {
            id: 'hist-1',
            content: 'Meeting Notes for Sprint 42\nDiscussing architectural refinements and backlog priorities.',
            timestamp: Date.now(),
        };

        const title = deriveNoteTitleFromContent(historyItem.content);
        assertEqual(title, 'Meeting Notes for Sprint 42');

        const note = sm.addNote({
            folderId: null,
            title,
            content: historyItem.content,
        });

        assert(Boolean(note.id), 'Note must have an ID');
        assertEqual(note.folderId, null, 'Note folderId must be null');
        assertEqual(note.title, 'Meeting Notes for Sprint 42');
        assertEqual(note.content, historyItem.content);

        const notes = sm.getNotes();
        assertEqual(notes.length, 1, 'Total notes count must be 1');
        assertEqual(notes[0].id, note.id);
    } finally {
        cleanupTempDir(testDir);
    }
});

runner.test('Scenario 3: Duplicate note collision detection on history item save', () => {
    const testDir = createTempDir('refine_storage_dup_');
    try {
        const sm = new StorageManager(testDir);
        const content = 'Unique clipboard clip that should not be saved twice in the same folder';
        const title = deriveNoteTitleFromContent(content);

        sm.addNote({ folderId: null, title, content });

        let caughtError = null;
        try {
            sm.addNote({ folderId: null, title, content });
        } catch (err) {
            caughtError = err;
        }

        assert(caughtError !== null, 'Duplicate note save must throw');
        assertEqual(caughtError.message, 'DUPLICATE_NOTE_IN_FOLDER', 'Error code must match');
    } finally {
        cleanupTempDir(testDir);
    }
});

runner.test('Scenario 4: i18n Dictionary parity, new keys and emoji prohibition', () => {
    const requiredKeys = [
        'history.save_as_note_btn',
        'history.saved_as_note_label',
        'history.saved_as_note_osd',
        'history.note_already_exists_osd',
        'note_form.select_folder_prompt',
    ];

    const emojiRegex = /[\u{1F300}-\u{1F6FF}\u{1F900}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;

    for (const key of requiredKeys) {
        // English check
        assert(Boolean(TRANSLATIONS.en[key]), `English translation missing for key: ${key}`);
        assert(!emojiRegex.test(TRANSLATIONS.en[key]), `Emoji found in English translation for: ${key}`);

        // Spanish check
        assert(Boolean(TRANSLATIONS.es[key]), `Spanish translation missing for key: ${key}`);
        assert(!emojiRegex.test(TRANSLATIONS.es[key]), `Emoji found in Spanish translation for: ${key}`);

        // Manager method check
        const enVal = getTranslation(key, 'en');
        const esVal = getTranslation(key, 'es');
        assert(enVal.length > 0, `getTranslation(en) must return non-empty string for ${key}`);
        assert(esVal.length > 0, `getTranslation(es) must return non-empty string for ${key}`);
    }

    assertEqual(getTranslation('history.save_as_note_btn', 'en'), 'Add as Note');
    assertEqual(getTranslation('history.save_as_note_btn', 'es'), '+ Nota');
    assertEqual(getTranslation('history.saved_as_note_osd', 'en'), 'Saved as note');
    assertEqual(getTranslation('history.saved_as_note_osd', 'es'), 'Guardado como nota');
    assertEqual(getTranslation('history.note_already_exists_osd', 'en'), 'Note already exists');
    assertEqual(getTranslation('history.note_already_exists_osd', 'es'), 'La nota ya existe');
    assertEqual(getTranslation('note_form.select_folder_prompt', 'en'), 'Select folder');
    assertEqual(getTranslation('note_form.select_folder_prompt', 'es'), 'Seleccionar carpeta');
});

runner.test('Scenario 5: Note filtering with folder selection in note forms', () => {
    const notes = [
        { id: '1', folderId: null, title: 'No folder note', content: 'Alpha' },
        { id: '2', folderId: 'f-work', title: 'Work task', content: 'Beta' },
        { id: '3', folderId: 'f-work', title: 'Work meeting', content: 'Gamma' },
        { id: '4', folderId: 'f-personal', title: 'Personal item', content: 'Delta' },
    ];

    const allNotes = filterNotes(notes, '', 'all');
    assertEqual(allNotes.length, 4, 'All filter returns 4 notes');

    const rootNotes = filterNotes(notes, '', null);
    assertEqual(rootNotes.length, 1, 'Null folder filter returns 1 note');
    assertEqual(rootNotes[0].id, '1');

    const workNotes = filterNotes(notes, '', 'f-work');
    assertEqual(workNotes.length, 2, 'Work folder filter returns 2 notes');

    const searchWork = filterNotes(notes, 'meeting', 'f-work');
    assertEqual(searchWork.length, 1, 'Search within folder returns 1 note');
    assertEqual(searchWork[0].id, '3');
});

runner.run();
