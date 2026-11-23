import St from 'gi://St';
import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { ConfirmDialog } from './confirmDialog.js';
import { i18n } from './i18n.js';
import { filterHistoryItems, filterNotes, truncateText, isAcceptableMimeType } from './utils.js';

export { filterHistoryItems, filterNotes, truncateText, isAcceptableMimeType };
export const filterHistory = filterHistoryItems;

export class SidebarPanel {
    constructor({ extension, settings, storageManager, clipboardMonitor }) {
        this._extension = extension;
        this._settings = settings;
        this._storageManager = storageManager;
        this._clipboardMonitor = clipboardMonitor;
        this._isVisible = false;
        this._currentTab = 'history';
        this._selectedFolderId = 'all';
        this._folderDropdownOpen = false;
        this._searchQuery = '';
        this._editingNoteId = null;
        this._showNoteForm = false;
        this._showFolderForm = false;
        this._expandedIds = new Set();
        this._activeTimeouts = new Set();

        // Bind i18n to settings and register reactivity listener
        i18n.bindSettings(this._settings);
        this._onLanguageChanged = () => {
            this._updateStaticLabels();
            this._refreshContent();
        };
        i18n.addListener(this._onLanguageChanged);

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
        if (this._onLanguageChanged) {
            i18n.removeListener(this._onLanguageChanged);
            this._onLanguageChanged = null;
        }

        for (const tid of this._activeTimeouts) {
            GLib.Source.remove(tid);
        }
        this._activeTimeouts.clear();

        if (this._container) {
            this._container.destroy();
            this._container = null;
        }
    }

    _triggerCopyFeedback(card, text, labelWidget) {
        this._clipboardMonitor.copyText(text);

        if (card && typeof card.add_style_class_name === 'function') {
            card.add_style_class_name('clipboard-card-copied');
        }

        let originalLabelText = null;
        if (labelWidget && typeof labelWidget.get_text === 'function') {
            originalLabelText = labelWidget.get_text();
            labelWidget.set_text(i18n.t('history.copied_label'));
        }

        if (Main?.osdWindowManager?.show) {
            try {
                const icon = Gio.ThemedIcon.new('edit-paste-symbolic');
                Main.osdWindowManager.show(-1, icon, i18n.t('history.copied_feedback'), null);
            } catch (_) {}
        }

        const timeoutId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 1200, () => {
            this._activeTimeouts.delete(timeoutId);
            try {
                if (card && typeof card.remove_style_class_name === 'function' && card.get_parent?.()) {
                    card.remove_style_class_name('clipboard-card-copied');
                }
                if (labelWidget && originalLabelText !== null && labelWidget.get_parent?.()) {
                    labelWidget.set_text(originalLabelText);
                }
            } catch (_) {}
            return GLib.SOURCE_REMOVE;
        });
        this._activeTimeouts.add(timeoutId);
    }

    _updateStaticLabels() {
        if (this._titleLbl) {
            this._titleLbl.text = i18n.t('app.title');
        }
        if (this._searchEntry) {
            this._searchEntry.hint_text = i18n.t('app.search_placeholder');
        }
        if (this._histBtn) {
            this._histBtn.label = i18n.t('app.tab_history');
        }
        if (this._notesBtn) {
            this._notesBtn.label = i18n.t('app.tab_notes');
        }
    }

    _buildUi() {
        this._container = new St.BoxLayout({
            style_class: 'clipboard-sidebar-panel',
            vertical: true,
            reactive: true,
            visible: false,
        });

        const headerBox = new St.BoxLayout({
            style_class: 'clipboard-sidebar-header',
            vertical: false,
        });
        this._titleLbl = new St.Label({
            text: i18n.t('app.title'),
            style_class: 'clipboard-title-label',
            x_expand: true,
        });
        const closeBtn = new St.Button({
            label: '✕',
            style_class: 'clipboard-close-button',
            can_focus: true,
        });
        closeBtn.connect('clicked', () => this.hide());
        headerBox.add_child(this._titleLbl);
        headerBox.add_child(closeBtn);
        this._container.add_child(headerBox);

        this._searchEntry = new St.Entry({
            hint_text: i18n.t('app.search_placeholder'),
            style_class: 'clipboard-search-entry',
            can_focus: true,
        });
        this._searchEntry.connect('notify::text', () => {
            this._searchQuery = this._searchEntry.get_text() || '';
            this._refreshContent();
        });
        this._container.add_child(this._searchEntry);

        const tabsBox = new St.BoxLayout({
            style_class: 'clipboard-tabs-box',
            vertical: false,
        });
        this._histBtn = new St.Button({
            label: i18n.t('app.tab_history'),
            style_class: 'clipboard-tab-button',
            can_focus: true,
            checked: true,
        });
        this._notesBtn = new St.Button({
            label: i18n.t('app.tab_notes'),
            style_class: 'clipboard-tab-button',
            can_focus: true,
            checked: false,
        });

        this._histBtn.connect('clicked', () => {
            this._currentTab = 'history';
            this._histBtn.checked = true;
            this._notesBtn.checked = false;
            this._refreshContent();
        });
        this._notesBtn.connect('clicked', () => {
            this._currentTab = 'notes';
            this._notesBtn.checked = true;
            this._histBtn.checked = false;
            this._refreshContent();
        });

        tabsBox.add_child(this._histBtn);
        tabsBox.add_child(this._notesBtn);
        this._container.add_child(tabsBox);

        this._scrollArea = new St.ScrollView({
            hscrollbar_policy: St.PolicyType.NEVER,
            vscrollbar_policy: St.PolicyType.AUTOMATIC,
            y_expand: true,
        });
        this._itemsBox = new St.BoxLayout({
            vertical: true,
            style_class: 'clipboard-content-box',
        });
        this._scrollArea.add_child(this._itemsBox);
        this._container.add_child(this._scrollArea);
        Main.layoutManager.uiGroup.add_child(this._container);
    }

    _refreshContent() {
        this._itemsBox.destroy_all_children();
        if (this._currentTab === 'history') {
            this._renderHistoryTab();
        } else {
            this._renderNotesTab();
        }
    }

    _renderHistoryTab() {
        const row = new St.BoxLayout({ style_class: 'clipboard-action-row', vertical: false });
        const entry = new St.Entry({
            hint_text: i18n.t('history.new_clip_placeholder'),
            style_class: 'clipboard-manual-entry',
            can_focus: true,
            x_expand: true,
        });
        const addBtn = new St.Button({
            label: i18n.t('history.add_btn'),
            style_class: 'clipboard-add-button',
            can_focus: true,
        });
        const clearBtn = new St.Button({
            label: i18n.t('history.clear_btn'),
            style_class: 'clipboard-clear-button',
            can_focus: true,
        });

        addBtn.connect('clicked', () => {
            const txt = entry.get_text()?.trim();
            if (txt) {
                this._storageManager.addHistoryItem(txt);
                entry.set_text('');
                this._refreshContent();
            }
        });
        clearBtn.connect('clicked', () => {
            const dlg = new ConfirmDialog({
                title: i18n.t('history.clear_dialog_title'),
                message: i18n.t('history.clear_dialog_message'),
                onConfirm: () => {
                    this._storageManager.clearHistory();
                    this._refreshContent();
                },
            });
            dlg.open();
        });
        row.add_child(entry);
        row.add_child(addBtn);
        row.add_child(clearBtn);
        this._itemsBox.add_child(row);

        const items = filterHistoryItems(this._storageManager.getHistory(), this._searchQuery);
        if (items.length === 0) {
            this._itemsBox.add_child(new St.Label({
                text: i18n.t('history.empty'),
                style_class: 'clipboard-empty-label',
            }));
            return;
        }

        for (const item of items) {
            const isLong = item.content.includes('\n') || item.content.length > 150;
            const isExpanded = this._expandedIds.has(item.id);

            const card = new St.BoxLayout({
                style_class: 'clipboard-item-card',
                vertical: true,
                reactive: true,
            });
            const topRow = new St.BoxLayout({ vertical: false });

            const click = new St.Button({
                style_class: 'clipboard-card-click-area',
                x_expand: true,
                can_focus: true,
            });
            const label = new St.Label({
                text: isExpanded ? item.content : truncateText(item.content, 3, 200),
                style_class: isExpanded ? 'clipboard-item-content-expanded' : 'clipboard-item-content',
            });
            const clText = typeof label.get_clutter_text === 'function' ? label.get_clutter_text() : label.clutter_text;
            if (clText) {
                clText.line_wrap = true;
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

            const del = new St.Button({
                label: '✕',
                style_class: 'clipboard-item-delete-btn',
                can_focus: true,
            });
            del.connect('clicked', () => {
                const dlg = new ConfirmDialog({
                    title: i18n.t('history.delete_dialog_title'),
                    message: i18n.t('history.delete_dialog_message'),
                    onConfirm: () => {
                        this._storageManager.deleteHistoryItem(item.id);
                        this._refreshContent();
                    },
                });
                dlg.open();
            });
            topRow.add_child(del);

            card.add_child(topRow);
            this._itemsBox.add_child(card);
        }
    }

    _getFolderDisplayName(folderId) {
        if (folderId === 'all') {
            return i18n.t('notes.all_folders');
        }
        if (folderId === null || folderId === undefined) {
            return i18n.t('notes.no_folder');
        }
        const folders = this._storageManager.getFolders();
        const found = folders.find(f => f.id === folderId);
        return found ? found.name : i18n.t('notes.no_folder');
    }

    _renderNotesTab() {
        // Compact folder navigation bar with direct 'All' button and dropdown selector
        const navBar = new St.BoxLayout({
            style_class: 'clipboard-folder-nav-bar',
            vertical: false,
        });

        const allBtn = new St.Button({
            label: i18n.t('notes.all_folders'),
            style_class: 'clipboard-tab-button',
            checked: this._selectedFolderId === 'all',
            can_focus: true,
        });
        allBtn.connect('clicked', () => {
            this._selectedFolderId = 'all';
            this._folderDropdownOpen = false;
            this._refreshContent();
        });
        navBar.add_child(allBtn);

        const currentFolderName = this._getFolderDisplayName(this._selectedFolderId);
        const folderLabelText = i18n.t('notes.folder_prefix', { name: currentFolderName });
        const arrow = this._folderDropdownOpen ? '▴' : '▾';

        const dropdownBtn = new St.Button({
            label: `${folderLabelText} ${arrow}`,
            style_class: 'clipboard-folder-dropdown-btn',
            checked: this._selectedFolderId !== 'all',
            can_focus: true,
            x_expand: true,
        });
        dropdownBtn.connect('clicked', () => {
            this._folderDropdownOpen = !this._folderDropdownOpen;
            this._refreshContent();
        });
        navBar.add_child(dropdownBtn);
        this._itemsBox.add_child(navBar);

        // Dropdown selection container if open
        if (this._folderDropdownOpen) {
            const dropdownBox = new St.BoxLayout({
                style_class: 'clipboard-folder-dropdown-menu',
                vertical: true,
            });

            const noFolderBtn = new St.Button({
                label: i18n.t('notes.no_folder'),
                style_class: 'clipboard-folder-menu-item',
                checked: this._selectedFolderId === null,
                can_focus: true,
            });
            noFolderBtn.connect('clicked', () => {
                this._selectedFolderId = null;
                this._folderDropdownOpen = false;
                this._refreshContent();
            });
            dropdownBox.add_child(noFolderBtn);

            for (const f of this._storageManager.getFolders()) {
                const fBtn = new St.Button({
                    label: f.name,
                    style_class: 'clipboard-folder-menu-item',
                    checked: this._selectedFolderId === f.id,
                    can_focus: true,
                });
                fBtn.connect('clicked', () => {
                    this._selectedFolderId = f.id;
                    this._folderDropdownOpen = false;
                    this._refreshContent();
                });
                dropdownBox.add_child(fBtn);
            }
            this._itemsBox.add_child(dropdownBox);
        }

        // Secondary actions bar (+ Note, + Folder, Del Folder)
        const bar = new St.BoxLayout({
            style_class: 'clipboard-note-actions-bar',
            vertical: false,
        });
        const nBtn = new St.Button({
            label: i18n.t('notes.add_note_btn'),
            style_class: 'clipboard-sm-button',
            can_focus: true,
        });
        const fBtn = new St.Button({
            label: i18n.t('notes.add_folder_btn'),
            style_class: 'clipboard-sm-button',
            can_focus: true,
        });

        nBtn.connect('clicked', () => {
            this._showNoteForm = !this._showNoteForm;
            this._refreshContent();
        });
        fBtn.connect('clicked', () => {
            this._showFolderForm = !this._showFolderForm;
            this._refreshContent();
        });
        bar.add_child(nBtn);
        bar.add_child(fBtn);

        if (this._selectedFolderId && this._selectedFolderId !== 'all') {
            const delF = new St.Button({
                label: i18n.t('notes.del_folder_btn'),
                style_class: 'clipboard-del-folder-btn',
                can_focus: true,
            });
            delF.connect('clicked', () => {
                const dlg = new ConfirmDialog({
                    title: i18n.t('notes.delete_folder_dialog_title'),
                    message: i18n.t('notes.delete_folder_dialog_message'),
                    onConfirm: () => {
                        this._storageManager.deleteFolder(this._selectedFolderId, 'orphan');
                        this._selectedFolderId = 'all';
                        this._refreshContent();
                    },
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
            this._itemsBox.add_child(new St.Label({
                text: i18n.t('notes.empty'),
                style_class: 'clipboard-empty-label',
            }));
            return;
        }

        for (const note of notes) {
            if (this._editingNoteId === note.id) {
                this._renderNoteForm(note);
            } else {
                this._renderNoteCard(note);
            }
        }
    }

    _renderFolderForm() {
        const row = new St.BoxLayout({
            style_class: 'clipboard-inline-form',
            vertical: false,
        });
        const e = new St.Entry({
            hint_text: i18n.t('folder_form.placeholder'),
            style_class: 'clipboard-folder-entry',
            can_focus: true,
            x_expand: true,
        });
        const s = new St.Button({
            label: i18n.t('folder_form.save_btn'),
            style_class: 'clipboard-add-button',
            can_focus: true,
        });
        s.connect('clicked', () => {
            const name = e.get_text()?.trim();
            if (name) {
                try {
                    this._storageManager.createFolder(name);
                    this._showFolderForm = false;
                    this._refreshContent();
                } catch (err) {
                    e.set_text('');
                }
            }
        });
        row.add_child(e);
        row.add_child(s);
        this._itemsBox.add_child(row);
    }

    _renderNoteForm(note = null) {
        const box = new St.BoxLayout({
            style_class: 'clipboard-note-form-box',
            vertical: true,
        });

        const t = new St.Entry({
            hint_text: i18n.t('note_form.title_placeholder'),
            text: note?.title || '',
            style_class: 'clipboard-form-entry',
            can_focus: true,
        });

        // Multiline support with safe Clutter.Text access and newline insertion on Enter
        const c = new St.Entry({
            hint_text: i18n.t('note_form.content_placeholder'),
            text: note?.content || '',
            style_class: 'clipboard-form-entry-multiline',
            can_focus: true,
        });
        const clutterText = typeof c.get_clutter_text === 'function' ? c.get_clutter_text() : c.clutter_text;
        if (clutterText) {
            clutterText.single_line_mode = false;
            clutterText.activatable = false;
            clutterText.line_wrap = true;
            clutterText.editable = true;
        }

        // Folder selection in note form (create and edit modes)
        let formFolderId = note
            ? (note.folderId !== undefined ? note.folderId : null)
            : (this._selectedFolderId !== 'all' ? this._selectedFolderId : null);

        const folderSelectRow = new St.BoxLayout({
            style_class: 'clipboard-folder-select-row',
            vertical: false,
        });
        const folderLabel = new St.Label({
            text: i18n.t('note_form.folder_label'),
            style_class: 'clipboard-folder-select-label',
        });
        folderSelectRow.add_child(folderLabel);

        const folderChipsScroll = new St.ScrollView({
            hscrollbar_policy: St.PolicyType.AUTOMATIC,
            vscrollbar_policy: St.PolicyType.NEVER,
            x_expand: true,
        });
        const folderChipsBox = new St.BoxLayout({
            style_class: 'clipboard-folder-select-chips',
            vertical: false,
        });

        const folderButtons = [];
        const folderOptions = [
            { id: null, name: i18n.t('notes.no_folder') },
            ...this._storageManager.getFolders(),
        ];

        for (const opt of folderOptions) {
            const btn = new St.Button({
                label: opt.name,
                style_class: 'clipboard-folder-chip',
                checked: formFolderId === opt.id,
                can_focus: true,
            });
            btn.connect('clicked', () => {
                formFolderId = opt.id;
                for (const otherBtn of folderButtons) {
                    otherBtn.checked = (otherBtn._folderId === formFolderId);
                }
            });
            btn._folderId = opt.id;
            folderButtons.push(btn);
            folderChipsBox.add_child(btn);
        }

        folderChipsScroll.add_child(folderChipsBox);
        folderSelectRow.add_child(folderChipsScroll);

        const err = new St.Label({
            text: '',
            style_class: 'clipboard-error-label',
            visible: false,
        });

        const row = new St.BoxLayout({
            vertical: false,
            style_class: 'clipboard-form-btn-row',
        });
        const save = new St.Button({
            label: note ? i18n.t('note_form.update_btn') : i18n.t('note_form.create_btn'),
            style_class: 'clipboard-add-button',
            can_focus: true,
            x_expand: true,
        });
        const cancel = new St.Button({
            label: i18n.t('note_form.cancel_btn'),
            style_class: 'clipboard-clear-button',
            can_focus: true,
        });

        save.connect('clicked', () => {
            const title = t.get_text()?.trim() || '';
            const content = (typeof c.get_text === 'function' ? c.get_text() : clutterText?.get_text?.() || '')?.trim() || '';
            try {
                if (note) {
                    this._storageManager.updateNote(note.id, {
                        folderId: formFolderId,
                        title,
                        content,
                    });
                    this._editingNoteId = null;
                } else {
                    this._storageManager.addNote({
                        folderId: formFolderId,
                        title,
                        content,
                    });
                    this._showNoteForm = false;
                }
                this._refreshContent();
            } catch (e) {
                if (e.message === 'DUPLICATE_NOTE_IN_FOLDER') {
                    err.text = i18n.t('note_form.error_duplicate');
                } else if (e.message === 'Note content cannot be empty') {
                    err.text = i18n.t('note_form.error_empty');
                } else if (e.message === 'FOLDER_NOT_FOUND') {
                    err.text = i18n.t('note_form.error_folder_not_found');
                } else {
                    err.text = e.message;
                }
                err.show();
            }
        });

        cancel.connect('clicked', () => {
            if (note) this._editingNoteId = null;
            else this._showNoteForm = false;
            this._refreshContent();
        });

        row.add_child(save);
        row.add_child(cancel);

        box.add_child(t);
        box.add_child(c);
        box.add_child(folderSelectRow);
        box.add_child(err);
        box.add_child(row);
        this._itemsBox.add_child(box);
    }

    _renderNoteCard(note) {
        const isLong = note.content.includes('\n') || note.content.length > 150;
        const isExpanded = this._expandedIds.has(note.id);

        const card = new St.BoxLayout({
            style_class: 'clipboard-note-card',
            vertical: true,
            reactive: true,
        });
        const top = new St.BoxLayout({ vertical: false });
        top.add_child(new St.Label({
            text: note.title || i18n.t('note_card.untitled'),
            style_class: 'clipboard-note-title',
            x_expand: true,
        }));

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

        const edit = new St.Button({
            label: '✎',
            style_class: 'clipboard-sm-icon-btn',
            can_focus: true,
        });
        edit.connect('clicked', () => {
            this._editingNoteId = note.id;
            this._refreshContent();
        });

        const del = new St.Button({
            label: '✕',
            style_class: 'clipboard-sm-icon-btn',
            can_focus: true,
        });
        del.connect('clicked', () => {
            const dlg = new ConfirmDialog({
                title: i18n.t('note_card.delete_dialog_title'),
                message: i18n.t('note_card.delete_dialog_message'),
                onConfirm: () => {
                    this._storageManager.deleteNote(note.id);
                    this._refreshContent();
                },
            });
            dlg.open();
        });
        top.add_child(edit);
        top.add_child(del);
        card.add_child(top);

        const click = new St.Button({
            style_class: 'clipboard-card-click-area',
            can_focus: true,
        });
        const label = new St.Label({
            text: isExpanded ? note.content : truncateText(note.content, 3, 200),
            style_class: isExpanded ? 'clipboard-item-content-expanded' : 'clipboard-item-content',
        });
        const clText = typeof label.get_clutter_text === 'function' ? label.get_clutter_text() : label.clutter_text;
        if (clText) {
            clText.line_wrap = true;
        }
        click.set_child(label);
        click.connect('clicked', () => this._triggerCopyFeedback(card, note.content, label));
        card.add_child(click);
        this._itemsBox.add_child(card);
    }
}
