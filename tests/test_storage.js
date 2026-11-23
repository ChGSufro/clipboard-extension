import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import system from 'system';
import { StorageManager } from '../src/storageManager.js';

/**
 * Headless test harness for StorageManager
 */

export class TestRunner {
    constructor() {
        this.tests = [];
        this.passed = 0;
        this.failed = 0;
    }

    test(name, fn) {
        this.tests.push({ name, fn });
    }

    async run() {
        console.log('=== Running Storage Engine Test Suite ===');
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
        console.log('========================================');
        console.log(`Results: ${this.passed} passed, ${this.failed} failed (${elapsedMs} ms)`);

        if (this.failed > 0) {
            system.exit(1);
        } else {
            system.exit(0);
        }
    }
}

export function assert(condition, message = 'Assertion failed') {
    if (!condition) {
        throw new Error(message);
    }
}

export function assertEqual(actual, expected, message = '') {
    if (actual !== expected) {
        const detail = `Expected: ${JSON.stringify(expected)}, Actual: ${JSON.stringify(actual)}`;
        throw new Error(message ? `${message} (${detail})` : detail);
    }
}

export function assertDeepEqual(actual, expected, message = '') {
    const actualStr = JSON.stringify(actual);
    const expectedStr = JSON.stringify(expected);
    if (actualStr !== expectedStr) {
        const detail = `Expected: ${expectedStr}, Actual: ${actualStr}`;
        throw new Error(message ? `${message} (${detail})` : detail);
    }
}

export function assertThrows(fn, expectedErrorSubstring = null, message = '') {
    let threw = false;
    let thrownError = null;
    try {
        fn();
    } catch (err) {
        threw = true;
        thrownError = err;
    }

    if (!threw) {
        throw new Error(message || 'Expected function to throw an error, but it did not');
    }

    if (expectedErrorSubstring && !thrownError.message.includes(expectedErrorSubstring)) {
        throw new Error(
            `Expected error message to include "${expectedErrorSubstring}", but got "${thrownError.message}"`
        );
    }
}

export function createTempDir() {
    return GLib.dir_make_tmp('test-storage-XXXXXX');
}

export function removeDirRecursive(dirPath) {
    const dir = Gio.File.new_for_path(dirPath);
    if (!dir.query_exists(null)) {
        return;
    }

    const enumerator = dir.enumerate_children(
        'standard::name,standard::type',
        Gio.FileQueryInfoFlags.NOFOLLOW_SYMLINKS,
        null
    );

    let info;
    while ((info = enumerator.next_file(null)) !== null) {
        const childPath = GLib.build_filenamev([dirPath, info.get_name()]);
        if (info.get_file_type() === Gio.FileType.DIRECTORY) {
            removeDirRecursive(childPath);
        } else {
            Gio.File.new_for_path(childPath).delete(null);
        }
    }
    dir.delete(null);
}

export function getPosixMode(path) {
    const file = Gio.File.new_for_path(path);
    const info = file.query_info('unix::mode', Gio.FileQueryInfoFlags.NOFOLLOW_SYMLINKS, null);
    return info.get_attribute_uint32('unix::mode') & 0o777;
}

// Instantiate test suite runner
const runner = new TestRunner();

runner.test('Harness base verification and temp dir lifecycle', () => {
    const tempDir = createTempDir();
    assert(Gio.File.new_for_path(tempDir).query_exists(null), 'Temp dir should exist');
    removeDirRecursive(tempDir);
    assert(!Gio.File.new_for_path(tempDir).query_exists(null), 'Temp dir should be deleted');
});

runner.test('Custom base path, atomic write, and POSIX permissions (0700 dir, 0600 files)', () => {
    const tempDir = createTempDir();
    try {
        const storage = new StorageManager(tempDir);
        assertEqual(storage.getBasePath(), tempDir, 'Base path matches custom temp dir');
        assertEqual(
            storage.getHistoryFilePath(),
            GLib.build_filenamev([tempDir, 'history.json']),
            'History file path matches'
        );
        assertEqual(
            storage.getNotesFilePath(),
            GLib.build_filenamev([tempDir, 'notes.json']),
            'Notes file path matches'
        );

        storage.initialize();

        // Verify directory mode is 0700
        const dirMode = getPosixMode(tempDir);
        assertEqual(dirMode, 0o700, `Directory permissions must be 0700, got 0${dirMode.toString(8)}`);

        // Verify history.json exists and mode is 0600
        const historyFile = Gio.File.new_for_path(storage.getHistoryFilePath());
        assert(historyFile.query_exists(null), 'history.json must physically exist');
        const historyMode = getPosixMode(storage.getHistoryFilePath());
        assertEqual(historyMode, 0o600, `history.json permissions must be 0600, got 0${historyMode.toString(8)}`);

        // Verify notes.json exists and mode is 0600
        const notesFile = Gio.File.new_for_path(storage.getNotesFilePath());
        assert(notesFile.query_exists(null), 'notes.json must physically exist');
        const notesMode = getPosixMode(storage.getNotesFilePath());
        assertEqual(notesMode, 0o600, `notes.json permissions must be 0600, got 0${notesMode.toString(8)}`);

        storage.cleanup();
    } finally {
        removeDirRecursive(tempDir);
    }
});

runner.test('History CRUD operations and whitespace rejection', () => {
    const tempDir = createTempDir();
    try {
        const storage = new StorageManager(tempDir);
        storage.initialize();

        // Reject whitespace or empty strings
        assertEqual(storage.addHistoryItem(''), null, 'Empty string must return null');
        assertEqual(storage.addHistoryItem('   \n\t  '), null, 'Whitespace string must return null');
        assertEqual(storage.getHistory().length, 0, 'History should remain empty after invalid adds');

        // Add valid items
        const item1 = storage.addHistoryItem('first command');
        assert(item1 !== null, 'Valid item must be created');
        assert(typeof item1.id === 'string', 'Item must have an id');
        assertEqual(item1.content, 'first command');
        assertEqual(storage.getHistory().length, 1);

        const fetched = storage.getHistoryItemById(item1.id);
        assertEqual(fetched.id, item1.id, 'Fetched item ID matches');
        assertEqual(fetched.content, 'first command');

        // Update item
        const updated = storage.updateHistoryItem(item1.id, 'first command modified');
        assertEqual(updated.content, 'first command modified');
        assertEqual(storage.getHistoryItemById(item1.id).content, 'first command modified');

        // Update with empty content should throw
        assertThrows(
            () => storage.updateHistoryItem(item1.id, '   '),
            'History content cannot be empty',
            'Updating with empty content should throw'
        );

        // Delete item
        const deleted = storage.deleteHistoryItem(item1.id);
        assertEqual(deleted, true, 'deleteHistoryItem should return true');
        assertEqual(storage.getHistory().length, 0, 'History should be empty after deletion');
        assertEqual(storage.deleteHistoryItem('non-existent-id'), false, 'Deleting non-existent ID returns false');

        // Clear history
        storage.addHistoryItem('item to clear 1');
        storage.addHistoryItem('item to clear 2');
        assertEqual(storage.getHistory().length, 2);
        storage.clearHistory();
        assertEqual(storage.getHistory().length, 0, 'clearHistory should remove all items');

        storage.cleanup();
    } finally {
        removeDirRecursive(tempDir);
    }
});

runner.test('History deduplication with index 0 promotion and ID preservation', () => {
    const tempDir = createTempDir();
    try {
        const storage = new StorageManager(tempDir);
        storage.initialize();

        const itemA = storage.addHistoryItem('command alpha');
        const itemB = storage.addHistoryItem('command beta');
        const itemC = storage.addHistoryItem('command gamma');

        let history = storage.getHistory();
        assertEqual(history.length, 3, 'History contains 3 items');
        assertEqual(history[0].content, 'command gamma');
        assertEqual(history[1].content, 'command beta');
        assertEqual(history[2].content, 'command alpha');

        // Re-add "command alpha"
        const promoted = storage.addHistoryItem('command alpha');
        history = storage.getHistory();

        assertEqual(history.length, 3, 'Array length must not increase on duplicate');
        assertEqual(history[0].id, itemA.id, 'Original ID must be preserved');
        assertEqual(history[0].content, 'command alpha', 'Duplicate must be promoted to index 0');
        assertEqual(history[1].content, 'command gamma', 'Second item is gamma');
        assertEqual(history[2].content, 'command beta', 'Third item is beta');
        assert(promoted.updatedAt >= itemA.createdAt, 'updatedAt must be refreshed');

        storage.cleanup();
    } finally {
        removeDirRecursive(tempDir);
    }
});

runner.test('Deterministic history purge (daily 24h and weekly 7d) with simulated timestamps', () => {
    const tempDir = createTempDir();
    try {
        const storage = new StorageManager(tempDir);
        storage.initialize();

        const baseTime = Date.parse('2026-11-23T12:00:00.000Z');
        const oneHourMs = 3600 * 1000;
        const oneDayMs = 24 * 3600 * 1000;

        // Test Daily Purge (threshold 24h)
        const recentItem = storage.addHistoryItem('recent 2h ago');
        recentItem.updatedAt = new Date(baseTime - (2 * oneHourMs)).toISOString();

        const oldDailyItem = storage.addHistoryItem('old 26h ago');
        oldDailyItem.updatedAt = new Date(baseTime - (26 * oneHourMs)).toISOString();

        const veryOldItem = storage.addHistoryItem('old 8d ago');
        veryOldItem.updatedAt = new Date(baseTime - (8 * oneDayMs)).toISOString();

        // Save simulated timestamps to storage
        storage._saveHistory();

        assertEqual(storage.getHistory().length, 3, 'Initial count is 3 before daily purge');

        // Purge daily against baseTime
        const dailyPurged = storage.purgeOldHistory('daily', baseTime);
        assertEqual(dailyPurged, 2, 'Daily purge should remove 2 items (26h and 8d old)');
        assertEqual(storage.getHistory().length, 1, 'Only 1 item should remain');
        assertEqual(storage.getHistory()[0].content, 'recent 2h ago');

        // Test Weekly Purge (threshold 7d = 604,800,000 ms)
        storage.clearHistory();

        const weeklyRecent = storage.addHistoryItem('weekly recent 2d ago');
        weeklyRecent.updatedAt = new Date(baseTime - (2 * oneDayMs)).toISOString();

        const weeklyMedium = storage.addHistoryItem('weekly medium 5d ago');
        weeklyMedium.updatedAt = new Date(baseTime - (5 * oneDayMs)).toISOString();

        const weeklyOld = storage.addHistoryItem('weekly old 9d ago');
        weeklyOld.updatedAt = new Date(baseTime - (9 * oneDayMs)).toISOString();

        storage._saveHistory();
        assertEqual(storage.getHistory().length, 3, 'Initial count is 3 before weekly purge');

        const weeklyPurged = storage.purgeOldHistory('weekly', baseTime);
        assertEqual(weeklyPurged, 1, 'Weekly purge should remove only the item > 7d old');
        assertEqual(storage.getHistory().length, 2, '2 items should remain');

        const remainingContents = storage.getHistory().map(i => i.content);
        assert(remainingContents.includes('weekly recent 2d ago'));
        assert(remainingContents.includes('weekly medium 5d ago'));
        assert(!remainingContents.includes('weekly old 9d ago'));

        storage.cleanup();
    } finally {
        removeDirRecursive(tempDir);
    }
});

// Run all registered tests
runner.run();
