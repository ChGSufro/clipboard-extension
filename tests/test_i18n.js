import system from 'system';
import { TRANSLATIONS, getTranslation, I18nManager } from '../src/i18n.js';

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
        console.log('=== Running i18n Test Suite ===');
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
        console.log('================================');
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

const runner = new TestRunner();

// Test 1: Full symmetric key parity between English and Spanish dictionaries
runner.test('Dictionary key parity between en and es', () => {
    const enKeys = Object.keys(TRANSLATIONS.en).sort();
    const esKeys = Object.keys(TRANSLATIONS.es).sort();

    const missingInEs = enKeys.filter(k => !esKeys.includes(k));
    const extraInEs = esKeys.filter(k => !enKeys.includes(k));

    assert(
        missingInEs.length === 0,
        `Keys present in 'en' but missing in 'es': ${missingInEs.join(', ')}`
    );
    assert(
        extraInEs.length === 0,
        `Keys present in 'es' but missing in 'en': ${extraInEs.join(', ')}`
    );
    assertEqual(esKeys.length, enKeys.length, 'Total key count must match');
    assert(enKeys.length > 25, 'Glosary must have comprehensive coverage (> 25 keys)');
});

// Test 2: Accurate translation retrieval for both languages
runner.test('Accurate translation retrieval for en and es', () => {
    assertEqual(getTranslation('app.title', 'en'), 'Clipboard & Notes');
    assertEqual(getTranslation('app.title', 'es'), 'Portapapeles y Notas');
    assertEqual(getTranslation('dialog.cancel', 'en'), 'Cancel');
    assertEqual(getTranslation('dialog.cancel', 'es'), 'Cancelar');
    assertEqual(getTranslation('notes.all_folders', 'en'), 'All');
    assertEqual(getTranslation('notes.all_folders', 'es'), 'Todas');
});

// Test 3: Fallback behavior for missing language or key
runner.test('Fallback behavior for unsupported language and unknown keys', () => {
    // Unsupported language falls back to English
    assertEqual(getTranslation('app.title', 'fr'), 'Clipboard & Notes');
    assertEqual(getTranslation('app.tab_history', 'de'), 'History');

    // Unknown key returns the key itself
    assertEqual(getTranslation('nonexistent.key.test', 'en'), 'nonexistent.key.test');
    assertEqual(getTranslation('nonexistent.key.test', 'es'), 'nonexistent.key.test');

    // Empty or non-string key
    assertEqual(getTranslation('', 'en'), '');
    assertEqual(getTranslation(null, 'en'), '');
});

// Test 4: Parameter interpolation
runner.test('Parameter interpolation in translation strings', () => {
    assertEqual(
        getTranslation('notes.folder_prefix', 'en', { name: 'Work' }),
        'Folder: Work'
    );
    assertEqual(
        getTranslation('notes.folder_prefix', 'es', { name: 'Trabajo' }),
        'Carpeta: Trabajo'
    );
});

// Test 5: I18nManager instance reactivity and listeners
runner.test('I18nManager language switching and listener reactivity', () => {
    const mgr = new I18nManager('en');
    assertEqual(mgr.getLanguage(), 'en');
    assertEqual(mgr.t('app.tab_notes'), 'Notes');

    let notifiedLang = null;
    const listener = (lang) => {
        notifiedLang = lang;
    };
    mgr.addListener(listener);

    mgr.setLanguage('es');
    assertEqual(mgr.getLanguage(), 'es');
    assertEqual(mgr.t('app.tab_notes'), 'Notas');
    assertEqual(notifiedLang, 'es');

    // Changing to same language should not notify again
    notifiedLang = null;
    mgr.setLanguage('es');
    assertEqual(notifiedLang, null);

    // Remove listener
    mgr.removeListener(listener);
    mgr.setLanguage('en');
    assertEqual(mgr.getLanguage(), 'en');
    assertEqual(notifiedLang, null);
});

await runner.run();
