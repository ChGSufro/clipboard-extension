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

    // --- Folder Operations ---

    getFolders() {
        return this._notesData.folders;
    }

    getFolderById(id) {
        return this._notesData.folders.find(folder => folder.id === id) || null;
    }

    createFolder(name) {
        if (typeof name !== 'string' || name.trim().length === 0) {
            throw new Error('Folder name cannot be empty');
        }

        const trimmedName = name.trim();
        const existing = this._notesData.folders.find(f => f.name === trimmedName);
        if (existing) {
            throw new Error('DUPLICATE_FOLDER_NAME');
        }

        const newFolder = {
            id: GLib.uuid_string_random(),
            name: trimmedName,
        };
        this._notesData.folders.push(newFolder);
        this._saveNotes();
        return newFolder;
    }

    updateFolder(id, newName) {
        if (typeof newName !== 'string' || newName.trim().length === 0) {
            throw new Error('Folder name cannot be empty');
        }

        const folder = this.getFolderById(id);
        if (!folder) {
            return null;
        }

        const trimmedName = newName.trim();
        const collision = this._notesData.folders.find(f => f.id !== id && f.name === trimmedName);
        if (collision) {
            throw new Error('DUPLICATE_FOLDER_NAME');
        }

        folder.name = trimmedName;
        this._saveNotes();
        return folder;
    }

    deleteFolder(id, cascadeAction = 'orphan') {
        const folderIndex = this._notesData.folders.findIndex(f => f.id === id);
        if (folderIndex === -1) {
            return false;
        }

        this._notesData.folders.splice(folderIndex, 1);

        if (cascadeAction === 'cascade') {
            this._notesData.notes = this._notesData.notes.filter(note => note.folderId !== id);
        } else {
            for (const note of this._notesData.notes) {
                if (note.folderId === id) {
                    note.folderId = null;
                }
            }
        }

        this._saveNotes();
        return true;
    }

    // --- Note Operations ---

    getNotes(folderId = undefined) {
        if (folderId === undefined) {
            return this._notesData.notes;
        }
        if (folderId === null) {
            return this._notesData.notes.filter(note => note.folderId === null);
        }
        return this._notesData.notes.filter(note => note.folderId === folderId);
    }

    getNoteById(id) {
        return this._notesData.notes.find(note => note.id === id) || null;
    }

    addNote({ folderId = null, title = '', content }) {
        if (typeof content !== 'string' || content.trim().length === 0) {
            throw new Error('Note content cannot be empty');
        }

        const trimmedContent = content.trim();
        const trimmedTitle = (typeof title === 'string' ? title : '').trim();

        if (folderId !== null) {
            const folderExists = this._notesData.folders.some(f => f.id === folderId);
            if (!folderExists) {
                throw new Error('FOLDER_NOT_FOUND');
            }
        }

        const duplicate = this._notesData.notes.some(
            note => note.folderId === folderId && note.content === trimmedContent
        );
        if (duplicate) {
            throw new Error('DUPLICATE_NOTE_IN_FOLDER');
        }

        const now = new Date().toISOString();
        const newNote = {
            id: GLib.uuid_string_random(),
            folderId,
            title: trimmedTitle,
            content: trimmedContent,
            createdAt: now,
            updatedAt: now,
        };

        this._notesData.notes.unshift(newNote);
        this._saveNotes();
        return newNote;
    }

    updateNote(id, { folderId, title, content } = {}) {
        const note = this.getNoteById(id);
        if (!note) {
            return null;
        }

        const targetFolderId = folderId !== undefined ? folderId : note.folderId;
        const targetTitle = title !== undefined ? (typeof title === 'string' ? title.trim() : '') : note.title;
        const targetContent = content !== undefined ? content.trim() : note.content;

        if (targetContent.length === 0) {
            throw new Error('Note content cannot be empty');
        }

        if (targetFolderId !== null) {
            const folderExists = this._notesData.folders.some(f => f.id === targetFolderId);
            if (!folderExists) {
                throw new Error('FOLDER_NOT_FOUND');
            }
        }

        const duplicate = this._notesData.notes.some(
            other => other.id !== id && other.folderId === targetFolderId && other.content === targetContent
        );
        if (duplicate) {
            throw new Error('DUPLICATE_NOTE_IN_FOLDER');
        }

        note.folderId = targetFolderId;
        note.title = targetTitle;
        note.content = targetContent;
        note.updatedAt = new Date().toISOString();

        this._saveNotes();
        return note;
    }

    deleteNote(id) {
        const beforeCount = this._notesData.notes.length;
        this._notesData.notes = this._notesData.notes.filter(note => note.id !== id);
        if (this._notesData.notes.length !== beforeCount) {
            this._saveNotes();
            return true;
        }
        return false;
    }

    clearNotes() {
        this._notesData.notes = [];
        this._saveNotes();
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

    setRetentionPeriod(retentionPeriod) {
        this._retentionPeriod = retentionPeriod;
        this.purgeOldHistory(this._retentionPeriod);
    }

    _startPurgeTimer(retentionPeriod = 'daily') {
        this._retentionPeriod = retentionPeriod;
        this.purgeOldHistory(this._retentionPeriod);
        this._purgeTimeoutId = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, 3600, () => {
            this.purgeOldHistory(this._retentionPeriod);
            return GLib.SOURCE_CONTINUE;
        });
    }
}
