import GLib from 'gi://GLib';
import Gio from 'gi://Gio';

/**
 * Manages atomic JSON file storage under $XDG_DATA_HOME/clipboard-notes@local/
 * Enforces 0700 directory permissions and 0600 file permissions.
 */
export class StorageManager {
    /**
     * @param {string|null} [customBasePath=null] - Base directory for data storage. If null, defaults to $XDG_DATA_HOME/clipboard-notes@local
     */
    constructor(customBasePath = null) {
        if (customBasePath) {
            this._basePath = customBasePath;
        } else {
            const dataDir = GLib.get_user_data_dir();
            this._basePath = GLib.build_filenamev([dataDir, 'clipboard-notes@local']);
        }

        this._historyFile = GLib.build_filenamev([this._basePath, 'history.json']);
        this._notesFile = GLib.build_filenamev([this._basePath, 'notes.json']);
        this._purgeTimeoutId = 0;

        this._historyData = { version: 1, items: [] };
        this._notesData = { version: 1, folders: [], notes: [] };
    }

    /**
     * Initializes storage directories, loads existing data, and optionally starts the purge timer.
     * @param {Object} [options={}]
     * @param {boolean} [options.startTimer=false]
     * @param {string} [options.retentionPeriod='daily']
     */
    initialize(options = {}) {
        const { startTimer = false, retentionPeriod = 'daily' } = options;

        this._ensureDirectories();
        this._loadAllData();

        // Ensure default physical files exist with strict 0600 POSIX permissions
        if (!Gio.File.new_for_path(this._historyFile).query_exists(null)) {
            this._saveHistory();
        }
        if (!Gio.File.new_for_path(this._notesFile).query_exists(null)) {
            this._saveNotes();
        }

        if (startTimer) {
            this._startPurgeTimer(retentionPeriod);
        }
    }

    /**
     * Stops GLib timers and releases resource references.
     */
    cleanup() {
        if (this._purgeTimeoutId) {
            GLib.Source.remove(this._purgeTimeoutId);
            this._purgeTimeoutId = 0;
        }
    }

    // --- Configuration Getters ---

    getBasePath() {
        return this._basePath;
    }

    getHistoryFilePath() {
        return this._historyFile;
    }

    getNotesFilePath() {
        return this._notesFile;
    }

    // --- History Operations ---

    getHistory() {
        return this._historyData.items;
    }

    getHistoryItemById(id) {
        return this._historyData.items.find(item => item.id === id) || null;
    }

    addHistoryItem(content) {
        if (typeof content !== 'string' || content.trim().length === 0) {
            return null;
        }

        const trimmed = content.trim();
        const now = new Date().toISOString();

        const existingIndex = this._historyData.items.findIndex(item => item.content === trimmed);
        if (existingIndex >= 0) {
            const [item] = this._historyData.items.splice(existingIndex, 1);
            item.updatedAt = now;
            this._historyData.items.unshift(item);
            this._saveHistory();
            return item;
        }

        const newItem = {
            id: GLib.uuid_string_random(),
            content: trimmed,
            createdAt: now,
            updatedAt: now,
        };
        this._historyData.items.unshift(newItem);
        this._saveHistory();
        return newItem;
    }

    updateHistoryItem(id, newContent) {
        if (typeof newContent !== 'string' || newContent.trim().length === 0) {
            throw new Error('History content cannot be empty');
        }

        const item = this.getHistoryItemById(id);
        if (!item) {
            return null;
        }

        item.content = newContent.trim();
        item.updatedAt = new Date().toISOString();
        this._saveHistory();
        return item;
    }

    deleteHistoryItem(id) {
        const beforeCount = this._historyData.items.length;
        this._historyData.items = this._historyData.items.filter(item => item.id !== id);
        if (this._historyData.items.length !== beforeCount) {
            this._saveHistory();
            return true;
        }
        return false;
    }

    clearHistory() {
        this._historyData.items = [];
        this._saveHistory();
    }

    purgeOldHistory(retentionPeriod = 'daily', nowMs = null) {
        const maxAgeMs = retentionPeriod === 'weekly' ? 604800000 : 86400000;
        const currentTime = nowMs !== null ? nowMs : Date.now();

        const beforeCount = this._historyData.items.length;
        this._historyData.items = this._historyData.items.filter(item => {
            const itemTime = Date.parse(item.updatedAt);
            return (currentTime - itemTime) <= maxAgeMs;
        });

        const purgedCount = beforeCount - this._historyData.items.length;
        if (purgedCount > 0) {
            this._saveHistory();
        }
        return purgedCount;
    }

    _ensureDirectories() {
        const dir = Gio.File.new_for_path(this._basePath);
        if (!dir.query_exists(null)) {
            dir.make_directory_with_parents(null);
        }
        GLib.chmod(this._basePath, 0o700);
    }

    _loadAllData() {
        this._historyData = this._readJsonFile(this._historyFile, { version: 1, items: [] });
        this._notesData = this._readJsonFile(this._notesFile, { version: 1, folders: [], notes: [] });
    }

    _readJsonFile(filePath, defaultValue) {
        try {
            const file = Gio.File.new_for_path(filePath);
            if (!file.query_exists(null)) {
                return defaultValue;
            }
            const [, contents] = file.load_contents(null);
            const decoder = new TextDecoder('utf-8');
            const parsed = JSON.parse(decoder.decode(contents));
            return (parsed && typeof parsed === 'object') ? parsed : defaultValue;
        } catch (e) {
            return defaultValue;
        }
    }

    _saveHistory() {
        this._writeJsonAtomic(this._historyFile, this._historyData);
    }

    _saveNotes() {
        this._writeJsonAtomic(this._notesFile, this._notesData);
    }

    _writeJsonAtomic(filePath, data) {
        try {
            const jsonStr = JSON.stringify(data, null, 2);
            GLib.file_set_contents(filePath, jsonStr);
            GLib.chmod(filePath, 0o600);
        } catch (e) {
            console.error(`Failed to write atomic file at ${filePath}:`, e);
        }
    }

    _startPurgeTimer(retentionPeriod = 'daily') {
        this.purgeOldHistory(retentionPeriod);
        this._purgeTimeoutId = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, 3600, () => {
            this.purgeOldHistory(retentionPeriod);
            return GLib.SOURCE_CONTINUE;
        });
    }
}
