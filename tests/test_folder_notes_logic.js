import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import system from 'system';
import { StorageManager } from '../src/storageManager.js';
import { filterNotes } from '../src/utils.js';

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
        console.log('=== Running Folder Notes Logic Test Suite ===');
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
                if (err.stack) {
                    console.error(`       Stack: ${err.stack}`);
                }
            }
        }

        const elapsedMs = Date.now() - startTime;
        console.log('============================================');
        console.log(`Results: ${this.passed} passed, ${this.failed} failed (${elapsedMs} ms)`);

        if (this.failed > 0) {
            system.exit(1);
        } else {
            system.exit(0);
        }
    }
}

function assert(condition, message = 'Assertion failed') {
    if (!condition) {
        throw new Error(message);
    }
}

function assertEqual(actual, expected, message = '') {
    if (actual !== expected) {
        const detail = `Expected: ${JSON.stringify(expected)}, Actual: ${JSON.stringify(actual)}`;
        throw new Error(message ? `${message} (${detail})` : detail);
    }
}

function assertThrows(fn, expectedSub = null, message = '') {
    let threw = false;
    let thrown = null;
    try {
        fn();
    } catch (e) {
        threw = true;
        thrown = e;
    }
    if (!threw) {
        throw new Error(message || 'Expected function to throw');
    }
    if (expectedSub && !thrown.message.includes(expectedSub)) {
        throw new Error(`Expected error to contain "${expectedSub}", got "${thrown.message}"`);
    }
}

function createTempDir() {
    return GLib.dir_make_tmp('test-fnlogic-XXXXXX');
}

function removeDirRecursive(dirPath) {
    const dir = Gio.File.new_for_path(dirPath);
    try {
        const enumerator = dir.enumerate_children(
            'standard::name,standard::type',
            Gio.FileQueryInfoFlags.NOFOLLOW_SYMLINKS,
            null
        );
        let info;
        while ((info = enumerator.next_file(null)) !== null) {
            const child = dir.get_child(info.get_name());
            if (info.get_file_type() === Gio.FileType.DIRECTORY) {
                removeDirRecursive(child.get_path());
            } else {
                child.delete(null);
            }
        }
        dir.delete(null);
    } catch (_) {}
}

const runner = new TestRunner();

// Test 1: filterNotes with folderId 'all', null, and specific id
runner.test('filterNotes folderId criteria filtering', () => {
    const sampleNotes = [
        { id: '1', title: 'Note 1', content: 'alpha', folderId: null },
        { id: '2', title: 'Note 2', content: 'beta', folderId: 'fld-work' },
        { id: '3', title: 'Note 3', content: 'gamma', folderId: 'fld-personal' },
        { id: '4', title: 'Note 4', content: 'delta', folderId: undefined },
    ];

    // 'all' returns all 4 notes
    const all = filterNotes(sampleNotes, '', 'all');
    assertEqual(all.length, 4, 'All folders should return all notes');

    // null returns notes without folder (1 and 4)
    const noFolder = filterNotes(sampleNotes, '', null);
    assertEqual(noFolder.length, 2, 'null should return notes without folder');
    assert(noFolder.every(n => n.folderId === null || n.folderId === undefined));

    // 'fld-work' returns only note 2
    const workNotes = filterNotes(sampleNotes, '', 'fld-work');
    assertEqual(workNotes.length, 1);
    assertEqual(workNotes[0].id, '2');

    // 'fld-personal' returns only note 3
    const personalNotes = filterNotes(sampleNotes, '', 'fld-personal');
    assertEqual(personalNotes.length, 1);
    assertEqual(personalNotes[0].id, '3');
});

// Test 2: filterNotes text query matching in title and content
runner.test('filterNotes text search matching', () => {
    const sampleNotes = [
        { id: '1', title: 'Shopping List', content: 'milk, bread', folderId: 'f1' },
        { id: '2', title: 'Meeting Notes', content: 'discuss project alpha roadmap', folderId: 'f1' },
        { id: '3', title: 'Idea', content: 'shopping app for recipes', folderId: 'f2' },
    ];

    const matchTitle = filterNotes(sampleNotes, 'Meeting', 'all');
    assertEqual(matchTitle.length, 1);
    assertEqual(matchTitle[0].id, '2');

    const matchContent = filterNotes(sampleNotes, 'bread', 'all');
    assertEqual(matchContent.length, 1);
    assertEqual(matchContent[0].id, '1');

    const matchBoth = filterNotes(sampleNotes, 'shopping', 'all');
    assertEqual(matchBoth.length, 2);

    const matchWithFolderScope = filterNotes(sampleNotes, 'shopping', 'f2');
    assertEqual(matchWithFolderScope.length, 1);
    assertEqual(matchWithFolderScope[0].id, '3');
});

// Test 3: Reassigning notes across folders using StorageManager.updateNote
runner.test('StorageManager note folder reassignment and persistence', () => {
    const tmp = createTempDir();
    try {
        const sm = new StorageManager(tmp);
        sm.initialize();

        const fWork = sm.createFolder('Work');
        const fHome = sm.createFolder('Home');

        // Create orphan note
        const note1 = sm.addNote({ folderId: null, title: 'Draft', content: 'Initial idea' });
        assertEqual(note1.folderId, null);

        // Move orphan note to 'Work'
        const updated1 = sm.updateNote(note1.id, { folderId: fWork.id });
        assertEqual(updated1.folderId, fWork.id);
        assertEqual(sm.getNotes(fWork.id).length, 1);
        assertEqual(sm.getNotes(null).length, 0);

        // Move note from 'Work' to 'Home'
        const updated2 = sm.updateNote(note1.id, { folderId: fHome.id });
        assertEqual(updated2.folderId, fHome.id);
        assertEqual(sm.getNotes(fWork.id).length, 0);
        assertEqual(sm.getNotes(fHome.id).length, 1);

        // Move note from 'Home' back to orphan (null)
        const updated3 = sm.updateNote(note1.id, { folderId: null });
        assertEqual(updated3.folderId, null);
        assertEqual(sm.getNotes(null).length, 1);
        assertEqual(sm.getNotes(fHome.id).length, 0);
    } finally {
        removeDirRecursive(tmp);
    }
});

// Test 4: Collision and validation when moving notes between folders
runner.test('Intra-folder collision on reassignment and invalid folderId', () => {
    const tmp = createTempDir();
    try {
        const sm = new StorageManager(tmp);
        sm.initialize();

        const f1 = sm.createFolder('Folder 1');
        const f2 = sm.createFolder('Folder 2');

        sm.addNote({ folderId: f1.id, title: 'Note A', content: 'Exact same content' });
        const noteB = sm.addNote({ folderId: f2.id, title: 'Note B', content: 'Exact same content' });

        // Moving noteB to f1 should fail with DUPLICATE_NOTE_IN_FOLDER
        assertThrows(() => {
            sm.updateNote(noteB.id, { folderId: f1.id });
        }, 'DUPLICATE_NOTE_IN_FOLDER');

        // Moving to non-existent folder should fail with FOLDER_NOT_FOUND
        assertThrows(() => {
            sm.updateNote(noteB.id, { folderId: 'non-existent-folder-id' });
        }, 'FOLDER_NOT_FOUND');
    } finally {
        removeDirRecursive(tmp);
    }
});

await runner.run();
