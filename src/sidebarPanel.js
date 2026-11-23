import St from 'gi://St';
import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { ConfirmDialog } from './confirmDialog.js';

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

export function isAcceptableMimeType(mimetypes) {
    if (!Array.isArray(mimetypes) || mimetypes.length === 0) return false;
    for (const m of mimetypes) {
        if (typeof m !== 'string') continue;
        const l = m.toLowerCase();
        if (l.includes('text/uri-list') || l.startsWith('image/') || l.includes('application/octet-stream')) return false;
    }
    return mimetypes.some(m => typeof m === 'string' && (m.toLowerCase().includes('text/plain') || m.toLowerCase().includes('utf8_string') || m.toLowerCase() === 'string'));
}

export class SidebarPanel {
    constructor({ extension, settings, storageManager, clipboardMonitor }) {
        this._extension = extension;
        this._settings = settings;
        this._storageManager = storageManager;
        this._clipboardMonitor = clipboardMonitor;
        this._isVisible = false;
        this._currentTab = 'history';
        this._selectedFolderId = 'all';
        this._searchQuery = '';
        this._editingNoteId = null;
        this._showNoteForm = false;
        this._showFolderForm = false;
        this._expandedIds = new Set();
        this._buildUi();
    }

    toggle() {
        if (this._isVisible) this.hide();
        else this.show();
    }

    show() {
        if (!this._container) return;
        const wa = Main.layoutManager.getWorkAreaForMonitor(Main.layoutManager.primaryIndex ?? 0);
        if (wa) {
            this._container.set_position(wa.x + wa.width - 380, wa.y);
            this._container.set_size(380, wa.height);
        }
        this._refreshContent();
        this._container.show();
        this._isVisible = true;
    }

    hide() {
        if (this._container && this._isVisible) {
            this._container.hide();
            this._isVisible = false;
        }
    }

    destroy() {
        if (this._container) {
            this._container.destroy();
            this._container = null;
        }
    }

    _triggerCopyFeedback(card, text, labelWidget) {
        this._clipboardMonitor.copyText(text);

        if (card) {
            card.add_style_class_name('clipboard-card-copied');
        }

        let originalLabelText = null;
        if (labelWidget && typeof labelWidget.get_text === 'function') {
            originalLabelText = labelWidget.get_text();
            labelWidget.set_text('✓ Copied to clipboard!');
        }

        if (Main?.osdWindowManager?.show) {
            try {
                const icon = Gio.ThemedIcon.new('edit-paste-symbolic');
                Main.osdWindowManager.show(-1, icon, 'Copied to clipboard', null);
            } catch (_) {}
        }

        GLib.timeout_add(GLib.PRIORITY_DEFAULT, 1200, () => {
            if (card) {
                card.remove_style_class_name('clipboard-card-copied');
            }
            if (labelWidget && originalLabelText !== null) {
                labelWidget.set_text(originalLabelText);
            }
            return GLib.SOURCE_REMOVE;
        });
    }

    _buildUi() {
        this._container = new St.BoxLayout({ style_class: 'clipboard-sidebar-panel', vertical: true, reactive: true, visible: false });

        const headerBox = new St.BoxLayout({ style_class: 'clipboard-sidebar-header', vertical: false });
        const titleLbl = new St.Label({ text: 'Clipboard & Notes', style_class: 'clipboard-title-label', x_expand: true });
        const closeBtn = new St.Button({ label: '✕', style_class: 'clipboard-close-button', can_focus: true });
        closeBtn.connect('clicked', () => this.hide());
        headerBox.add_child(titleLbl); headerBox.add_child(closeBtn);
        this._container.add_child(headerBox);

        this._searchEntry = new St.Entry({ hint_text: 'Search...', style_class: 'clipboard-search-entry', can_focus: true });
        this._searchEntry.connect('notify::text', () => {
            this._searchQuery = this._searchEntry.get_text() || '';
            this._refreshContent();
        });
        this._container.add_child(this._searchEntry);

        const tabsBox = new St.BoxLayout({ style_class: 'clipboard-tabs-box', vertical: false });
        this._histBtn = new St.Button({ label: 'History', style_class: 'clipboard-tab-button', can_focus: true, checked: true });
        this._notesBtn = new St.Button({ label: 'Notes', style_class: 'clipboard-tab-button', can_focus: true, checked: false });
        this._histBtn.connect('clicked', () => { this._currentTab = 'history'; this._histBtn.checked = true; this._notesBtn.checked = false; this._refreshContent(); });
        this._notesBtn.connect('clicked', () => { this._currentTab = 'notes'; this._notesBtn.checked = true; this._histBtn.checked = false; this._refreshContent(); });
        tabsBox.add_child(this._histBtn); tabsBox.add_child(this._notesBtn);
        this._container.add_child(tabsBox);

        this._scrollArea = new St.ScrollView({ hscrollbar_policy: St.PolicyType.NEVER, vscrollbar_policy: St.PolicyType.AUTOMATIC, y_expand: true });
        this._itemsBox = new St.BoxLayout({ vertical: true, style_class: 'clipboard-content-box' });
        this._scrollArea.add_child(this._itemsBox);
        this._container.add_child(this._scrollArea);
        Main.layoutManager.uiGroup.add_child(this._container);
    }

    _refreshContent() {
        this._itemsBox.destroy_all_children();
        if (this._currentTab === 'history') this._renderHistoryTab();
        else this._renderNotesTab();
    }

    _renderHistoryTab() {
        const row = new St.BoxLayout({ style_class: 'clipboard-action-row', vertical: false });
        const entry = new St.Entry({ hint_text: 'New clip...', style_class: 'clipboard-manual-entry', can_focus: true, x_expand: true });
        const addBtn = new St.Button({ label: 'Add', style_class: 'clipboard-add-button', can_focus: true });
        const clearBtn = new St.Button({ label: 'Clear', style_class: 'clipboard-clear-button', can_focus: true });

        addBtn.connect('clicked', () => {
            const txt = entry.get_text()?.trim();
            if (txt) { this._storageManager.addHistoryItem(txt); entry.set_text(''); this._refreshContent(); }
        });
        clearBtn.connect('clicked', () => {
            const dlg = new ConfirmDialog({
                title: 'Clear History', message: 'Delete all clipboard history records?',
                onConfirm: () => { this._storageManager.clearHistory(); this._refreshContent(); },
            });
            dlg.open();
        });
        row.add_child(entry); row.add_child(addBtn); row.add_child(clearBtn);
        this._itemsBox.add_child(row);

        const items = filterHistoryItems(this._storageManager.getHistory(), this._searchQuery);
        if (items.length === 0) {
            this._itemsBox.add_child(new St.Label({ text: 'No history items', style_class: 'clipboard-empty-label' }));
            return;
        }

        for (const item of items) {
            const isLong = item.content.includes('\n') || item.content.length > 150;
            const isExpanded = this._expandedIds.has(item.id);

            const card = new St.BoxLayout({ style_class: 'clipboard-item-card', vertical: true, reactive: true });
            const topRow = new St.BoxLayout({ vertical: false });

            const click = new St.Button({ style_class: 'clipboard-card-click-area', x_expand: true, can_focus: true });
            const label = new St.Label({
                text: isExpanded ? item.content : truncateText(item.content, 3, 200),
                style_class: isExpanded ? 'clipboard-item-content-expanded' : 'clipboard-item-content',
            });
            if (label.clutter_text) {
                label.clutter_text.line_wrap = true;
            }
            click.set_child(label);
            click.connect('clicked', () => this._triggerCopyFeedback(card, item.content, label));
            topRow.add_child(click);

            if (isLong) {
                const expandBtn = new St.Button({
                    label: isExpanded ? '▲' : '▼',
                    style_class: 'clipboard-expand-btn',
                    can_focus: true,
                });
                expandBtn.connect('clicked', () => {
                    if (isExpanded) this._expandedIds.delete(item.id);
                    else this._expandedIds.add(item.id);
                    this._refreshContent();
                });
                topRow.add_child(expandBtn);
            }

            const del = new St.Button({ label: '✕', style_class: 'clipboard-item-delete-btn', can_focus: true });
            del.connect('clicked', () => {
                const dlg = new ConfirmDialog({
                    title: 'Delete History Item', message: 'Delete this record?',
                    onConfirm: () => { this._storageManager.deleteHistoryItem(item.id); this._refreshContent(); },
                });
                dlg.open();
            });
            topRow.add_child(del);

            card.add_child(topRow);
            this._itemsBox.add_child(card);
        }
    }

    _renderNotesTab() {
        const scroll = new St.ScrollView({ hscrollbar_policy: St.PolicyType.AUTOMATIC, vscrollbar_policy: St.PolicyType.NEVER });
        const chips = new St.BoxLayout({ style_class: 'clipboard-folder-chips-box', vertical: false });
        const addChip = (lbl, id) => {
            const c = new St.Button({ label: lbl, style_class: 'clipboard-folder-chip', checked: this._selectedFolderId === id, can_focus: true });
            c.connect('clicked', () => { this._selectedFolderId = id; this._refreshContent(); });
            chips.add_child(c);
        };
        addChip('All', 'all'); addChip('No Folder', null);
        for (const f of this._storageManager.getFolders()) addChip(f.name, f.id);
        scroll.add_child(chips); this._itemsBox.add_child(scroll);

        const bar = new St.BoxLayout({ style_class: 'clipboard-note-actions-bar', vertical: false });
        const nBtn = new St.Button({ label: '+ Note', style_class: 'clipboard-sm-button', can_focus: true });
        const fBtn = new St.Button({ label: '+ Folder', style_class: 'clipboard-sm-button', can_focus: true });
        nBtn.connect('clicked', () => { this._showNoteForm = !this._showNoteForm; this._refreshContent(); });
        fBtn.connect('clicked', () => { this._showFolderForm = !this._showFolderForm; this._refreshContent(); });
        bar.add_child(nBtn); bar.add_child(fBtn);
        if (this._selectedFolderId && this._selectedFolderId !== 'all') {
            const delF = new St.Button({ label: 'Del Folder', style_class: 'clipboard-del-folder-btn', can_focus: true });
            delF.connect('clicked', () => {
                const dlg = new ConfirmDialog({
                    title: 'Delete Folder', message: 'Delete folder and orphan notes?',
                    onConfirm: () => { this._storageManager.deleteFolder(this._selectedFolderId, 'orphan'); this._selectedFolderId = 'all'; this._refreshContent(); },
                });
                dlg.open();
            });
            bar.add_child(delF);
        }
        this._itemsBox.add_child(bar);
        if (this._showFolderForm) this._renderFolderForm();
        if (this._showNoteForm) this._renderNoteForm(null);

        const notes = filterNotes(this._storageManager.getNotes(), this._searchQuery, this._selectedFolderId);
        if (notes.length === 0) {
            this._itemsBox.add_child(new St.Label({ text: 'No notes found', style_class: 'clipboard-empty-label' }));
            return;
        }
        for (const note of notes) {
            if (this._editingNoteId === note.id) this._renderNoteForm(note);
            else this._renderNoteCard(note);
        }
    }

    _renderFolderForm() {
        const row = new St.BoxLayout({ style_class: 'clipboard-inline-form', vertical: false });
        const e = new St.Entry({ hint_text: 'Folder name...', style_class: 'clipboard-folder-entry', can_focus: true, x_expand: true });
        const s = new St.Button({ label: 'Save', style_class: 'clipboard-add-button', can_focus: true });
        s.connect('clicked', () => {
            const name = e.get_text()?.trim();
            if (name) {
                try { this._storageManager.createFolder(name); this._showFolderForm = false; this._refreshContent(); }
                catch (err) { e.set_text(''); }
            }
        });
        row.add_child(e); row.add_child(s); this._itemsBox.add_child(row);
    }

    _renderNoteForm(note = null) {
        const box = new St.BoxLayout({ style_class: 'clipboard-note-form-box', vertical: true });
        const t = new St.Entry({ hint_text: 'Title...', text: note?.title || '', style_class: 'clipboard-form-entry', can_focus: true });

        // Multiline support for note content blocks
        const c = new St.Entry({ hint_text: 'Content (multiline supported)...', text: note?.content || '', style_class: 'clipboard-form-entry-multiline', can_focus: true });
        if (c.clutter_text) {
            c.clutter_text.single_line_mode = false;
            c.clutter_text.line_wrap = true;
        }

        const err = new St.Label({ text: '', style_class: 'clipboard-error-label', visible: false });
        const row = new St.BoxLayout({ vertical: false, style_class: 'clipboard-form-btn-row' });
        const save = new St.Button({ label: note ? 'Update' : 'Create', style_class: 'clipboard-add-button', can_focus: true, x_expand: true });
        const cancel = new St.Button({ label: 'Cancel', style_class: 'clipboard-clear-button', can_focus: true });

        save.connect('clicked', () => {
            const title = t.get_text()?.trim() || '';
            const content = c.get_text()?.trim() || '';
            try {
                if (note) {
                    this._storageManager.updateNote(note.id, { title, content });
                    this._editingNoteId = null;
                } else {
                    const fId = (this._selectedFolderId === 'all') ? null : this._selectedFolderId;
                    this._storageManager.addNote({ folderId: fId, title, content });
                    this._showNoteForm = false;
                }
                this._refreshContent();
            } catch (e) {
                err.text = e.message === 'DUPLICATE_NOTE_IN_FOLDER' ? 'Duplicate note in folder' : e.message;
                err.show();
            }
        });
        cancel.connect('clicked', () => {
            if (note) this._editingNoteId = null;
            else this._showNoteForm = false;
            this._refreshContent();
        });
        row.add_child(save); row.add_child(cancel);
        box.add_child(t); box.add_child(c); box.add_child(err); box.add_child(row);
        this._itemsBox.add_child(box);
    }

    _renderNoteCard(note) {
        const isLong = note.content.includes('\n') || note.content.length > 150;
        const isExpanded = this._expandedIds.has(note.id);

        const card = new St.BoxLayout({ style_class: 'clipboard-note-card', vertical: true, reactive: true });
        const top = new St.BoxLayout({ vertical: false });
        top.add_child(new St.Label({ text: note.title || 'Untitled', style_class: 'clipboard-note-title', x_expand: true }));

        if (isLong) {
            const expandBtn = new St.Button({
                label: isExpanded ? '▲' : '▼',
                style_class: 'clipboard-expand-btn',
                can_focus: true,
            });
            expandBtn.connect('clicked', () => {
                if (isExpanded) this._expandedIds.delete(note.id);
                else this._expandedIds.add(note.id);
                this._refreshContent();
            });
            top.add_child(expandBtn);
        }

        const edit = new St.Button({ label: '✎', style_class: 'clipboard-sm-icon-btn', can_focus: true });
        edit.connect('clicked', () => { this._editingNoteId = note.id; this._refreshContent(); });
        const del = new St.Button({ label: '✕', style_class: 'clipboard-sm-icon-btn', can_focus: true });
        del.connect('clicked', () => {
            const dlg = new ConfirmDialog({
                title: 'Delete Note', message: 'Delete this note permanently?',
                onConfirm: () => { this._storageManager.deleteNote(note.id); this._refreshContent(); },
            });
            dlg.open();
        });
        top.add_child(edit); top.add_child(del); card.add_child(top);

        const click = new St.Button({ style_class: 'clipboard-card-click-area', can_focus: true });
        const label = new St.Label({
            text: isExpanded ? note.content : truncateText(note.content, 3, 200),
            style_class: isExpanded ? 'clipboard-item-content-expanded' : 'clipboard-item-content',
        });
        if (label.clutter_text) {
            label.clutter_text.line_wrap = true;
        }
        click.set_child(label);
        click.connect('clicked', () => this._triggerCopyFeedback(card, note.content, label));
        card.add_child(click);
        this._itemsBox.add_child(card);
    }
}
