import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import system from 'system';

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

// Run all registered tests
runner.run();
