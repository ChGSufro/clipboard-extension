import Clutter from 'gi://Clutter';
import St from 'gi://St';
import { ConfirmDialog } from './confirmDialog.js';
import { i18n } from './i18n.js';
import { filterNotes, truncateText } from './utils.js';

function createBtn({ label = '', style = '', checked = false, expand = false, onClick = null }) {
    const b = new St.Button({
        label, style_class: style, checked: Boolean(checked), x_expand: Boolean(expand), can_focus: true,
    });
    if (onClick) b.connect('clicked', onClick);
    return b;
}

export class NotesView {
    constructor({ storageManager, onCopyFeedback, onRefreshRequested }) {
        this._storageManager = storageManager;
        this._onCopyFeedback = onCopyFeedback;
        this._onRefreshRequested = onRefreshRequested;
        this._selectedFolderId = 'all';
        this._folderDropdownOpen = false;
        this._editingNoteId = null;
        this._showNoteForm = false;
        this._showFolderForm = false;
        this._expandedIds = new Set();
    }

    _selectFolder(folderId) {
        this._selectedFolderId = folderId;
        this._folderDropdownOpen = false;
        this._onRefreshRequested();
    }

    _getFolderDisplayName(folderId) {
        if (folderId === 'all') return i18n.t('notes.all_folders');
        if (folderId === null || folderId === undefined) return i18n.t('notes.no_folder');
        const found = this._storageManager.getFolders().find(f => f.id === folderId);
        return found ? found.name : i18n.t('notes.no_folder');
    }

    _renderNavBar(container) {
        const navBar = new St.BoxLayout({ style_class: 'clipboard-folder-nav-bar', vertical: false });
        navBar.add_child(createBtn({
            label: i18n.t('notes.all_folders'),
            style: 'clipboard-tab-button',
            checked: this._selectedFolderId === 'all',
            onClick: () => this._selectFolder('all'),
        }));

        const currentName = this._getFolderDisplayName(this._selectedFolderId);
        const folderLabel = i18n.t('notes.folder_prefix', { name: currentName });
        const arrow = this._folderDropdownOpen ? '▴' : '▾';

        navBar.add_child(createBtn({
            label: `${folderLabel} ${arrow}`,
            style: 'clipboard-folder-dropdown-btn',
            checked: this._selectedFolderId !== 'all',
            expand: true,
            onClick: () => {
                this._folderDropdownOpen = !this._folderDropdownOpen;
                this._onRefreshRequested();
            },
        }));
        container.add_child(navBar);
        if (this._folderDropdownOpen) this._renderFolderDropdown(container);
    }

    _renderFolderDropdown(container) {
        const menu = new St.BoxLayout({ style_class: 'clipboard-folder-dropdown-menu', vertical: true });
        menu.add_child(createBtn({
            label: i18n.t('notes.no_folder'),
            style: 'clipboard-folder-menu-item',
            checked: this._selectedFolderId === null,
            onClick: () => this._selectFolder(null),
        }));

        for (const f of this._storageManager.getFolders()) {
            menu.add_child(createBtn({
                label: f.name,
                style: 'clipboard-folder-menu-item',
                checked: this._selectedFolderId === f.id,
                onClick: () => this._selectFolder(f.id),
            }));
        }
        container.add_child(menu);
    }

    _renderActionButtons(container) {
        const bar = new St.BoxLayout({ style_class: 'clipboard-note-actions-bar', vertical: false });
        bar.add_child(createBtn({
            label: i18n.t('notes.add_note_btn'),
            style: 'clipboard-sm-button',
            onClick: () => { this._showNoteForm = !this._showNoteForm; this._onRefreshRequested(); },
        }));
        bar.add_child(createBtn({
            label: i18n.t('notes.add_folder_btn'),
            style: 'clipboard-sm-button',
            onClick: () => { this._showFolderForm = !this._showFolderForm; this._onRefreshRequested(); },
        }));

        if (this._selectedFolderId && this._selectedFolderId !== 'all') {
            bar.add_child(createBtn({
                label: i18n.t('notes.del_folder_btn'),
                style: 'clipboard-del-folder-btn',
                onClick: () => {
                    new ConfirmDialog({
                        title: i18n.t('notes.delete_folder_dialog_title'),
                        message: i18n.t('notes.delete_folder_dialog_message'),
                        onConfirm: () => {
                            this._storageManager.deleteFolder(this._selectedFolderId, 'orphan');
                            this._selectedFolderId = 'all';
                            this._onRefreshRequested();
                        },
                    }).open();
                },
            }));
        }
        container.add_child(bar);
    }

    _renderFolderForm(container) {
        const row = new St.BoxLayout({ style_class: 'clipboard-inline-form', vertical: false });
        const e = new St.Entry({
            hint_text: i18n.t('folder_form.placeholder'),
            style_class: 'clipboard-folder-entry',
            can_focus: true,
            x_expand: true,
        });
        row.add_child(e);
        row.add_child(createBtn({
            label: i18n.t('folder_form.save_btn'),
            style: 'clipboard-add-button',
            onClick: () => {
                const name = e.get_text()?.trim();
                if (!name) return;
                try {
                    this._storageManager.createFolder(name);
                    this._showFolderForm = false;
                    this._onRefreshRequested();
                } catch (_) { e.set_text(''); }
            },
        }));
        container.add_child(row);
    }

    _buildFolderDropdownSelector(initialFolderId, onSelect) {
        const container = new St.BoxLayout({ vertical: true });
        const row = new St.BoxLayout({ style_class: 'clipboard-folder-select-row', vertical: false });
        row.add_child(new St.Label({
            text: i18n.t('note_form.folder_label'),
            style_class: 'clipboard-folder-select-label',
        }));

        let currentId = initialFolderId;
        const menu = new St.BoxLayout({
            style_class: 'clipboard-folder-dropdown-menu',
            vertical: true,
            visible: false,
        });

        const getBtnLabel = isOpen => `${this._getFolderDisplayName(currentId)} ${isOpen ? '▴' : '▾'}`;
        const folderBtn = createBtn({
            label: getBtnLabel(false),
            style: 'clipboard-folder-dropdown-btn',
            expand: true,
            onClick: () => {
                menu.visible = !menu.visible;
                folderBtn.label = getBtnLabel(menu.visible);
            },
        });
        row.add_child(folderBtn);
        container.add_child(row);

        const buttons = [];
        const opts = [{ id: null, name: i18n.t('notes.no_folder') }, ...this._storageManager.getFolders()];
        for (const opt of opts) {
            const btn = createBtn({
                label: opt.name,
                style: 'clipboard-folder-menu-item',
                checked: currentId === opt.id,
                onClick: () => {
                    currentId = opt.id;
                    buttons.forEach(b => { b.checked = (b._folderId === currentId); });
                    folderBtn.label = getBtnLabel(false);
                    menu.visible = false;
                    onSelect(currentId);
                },
            });
            btn._folderId = opt.id;
            buttons.push(btn);
            menu.add_child(btn);
        }
        container.add_child(menu);
        return container;
    }

    _handleSaveNote(note, title, content, folderId, errLabel) {
        try {
            if (note) {
                this._storageManager.updateNote(note.id, { folderId, title, content });
                this._editingNoteId = null;
            } else {
                this._storageManager.addNote({ folderId, title, content });
                this._showNoteForm = false;
            }
            this._onRefreshRequested();
        } catch (e) {
            const errKeyMap = {
                'DUPLICATE_NOTE_IN_FOLDER': 'note_form.error_duplicate',
                'Note content cannot be empty': 'note_form.error_empty',
                'FOLDER_NOT_FOUND': 'note_form.error_folder_not_found',
            };
            errLabel.text = errKeyMap[e.message] ? i18n.t(errKeyMap[e.message]) : e.message;
            errLabel.show();
        }
    }

    _renderNoteForm(container, note = null) {
        const box = new St.BoxLayout({ style_class: 'clipboard-note-form-box', vertical: true });
        const t = new St.Entry({
            hint_text: i18n.t('note_form.title_placeholder'),
            text: note?.title || '',
            style_class: 'clipboard-form-entry',
            can_focus: true,
        });
        const c = new St.Entry({
            hint_text: i18n.t('note_form.content_placeholder'),
            text: note?.content || '',
            style_class: 'clipboard-form-entry-multiline',
            can_focus: true,
            reactive: true,
        });

        const hintActor = typeof c.get_hint_actor === 'function' ? c.get_hint_actor() : c.hint_actor;
        if (hintActor) hintActor.reactive = false;

        const clText = typeof c.get_clutter_text === 'function' ? c.get_clutter_text() : c.clutter_text;
        if (clText) {
            clText.reactive = true;
            clText.editable = true;
            clText.can_focus = true;
            clText.single_line_mode = false;
            clText.activatable = false;
            clText.line_wrap = true;
        }

        c.connect('button-press-event', () => {
            if (clText && typeof clText.grab_key_focus === 'function') {
                clText.grab_key_focus();
            }
            return Clutter.EVENT_STOP;
        });

        const handleTab = (_a, ev) => {
            const sym = typeof ev.get_key_symbol === 'function' ? ev.get_key_symbol() : ev.keyval;
            if (sym === Clutter.KEY_Tab || sym === Clutter.KEY_ISO_Left_Tab) {
                if (clText && typeof clText.grab_key_focus === 'function') {
                    clText.grab_key_focus();
                }
                return Clutter.EVENT_STOP;
            }
            return Clutter.EVENT_PROPAGATE;
        };
        t.connect('key-press-event', handleTab);
        const tClText = typeof t.get_clutter_text === 'function' ? t.get_clutter_text() : t.clutter_text;
        if (tClText && typeof tClText.connect === 'function') {
            tClText.connect('key-press-event', handleTab);
        }

        let formFolderId = note
            ? (note.folderId !== undefined ? note.folderId : null)
            : (this._selectedFolderId !== 'all' ? this._selectedFolderId : null);

        const folderSelector = this._buildFolderDropdownSelector(formFolderId, id => { formFolderId = id; });
        const err = new St.Label({ text: '', style_class: 'clipboard-error-label', visible: false });

        const btnRow = new St.BoxLayout({ vertical: false, style_class: 'clipboard-form-btn-row' });
        btnRow.add_child(createBtn({
            label: note ? i18n.t('note_form.update_btn') : i18n.t('note_form.create_btn'),
            style: 'clipboard-add-button',
            expand: true,
            onClick: () => {
                const title = t.get_text()?.trim() || '';
                const content = (typeof c.get_text === 'function' ? c.get_text() : clText?.get_text?.() || '')?.trim() || '';
                this._handleSaveNote(note, title, content, formFolderId, err);
            },
        }));
        btnRow.add_child(createBtn({
            label: i18n.t('note_form.cancel_btn'),
            style: 'clipboard-clear-button',
            onClick: () => {
                if (note) this._editingNoteId = null;
                else this._showNoteForm = false;
                this._onRefreshRequested();
            },
        }));

        [t, c, folderSelector, err, btnRow].forEach(w => box.add_child(w));
        container.add_child(box);
    }

    _renderNoteCard(container, note) {
        const isLong = note.content.includes('\n') || note.content.length > 150;
        const isExpanded = this._expandedIds.has(note.id);
        const card = new St.BoxLayout({ style_class: 'clipboard-note-card', vertical: true, reactive: true });

        const top = new St.BoxLayout({ vertical: false });
        top.add_child(new St.Label({
            text: note.title || i18n.t('note_card.untitled'),
            style_class: 'clipboard-note-title',
            x_expand: true,
        }));

        if (isLong) {
            top.add_child(createBtn({
                label: isExpanded ? '▲' : '▼',
                style: 'clipboard-expand-btn',
                onClick: () => {
                    if (isExpanded) this._expandedIds.delete(note.id);
                    else this._expandedIds.add(note.id);
                    this._onRefreshRequested();
                },
            }));
        }

        top.add_child(createBtn({
            label: '✎',
            style: 'clipboard-sm-icon-btn',
            onClick: () => {
                this._editingNoteId = note.id;
                this._onRefreshRequested();
            },
        }));
        top.add_child(createBtn({
            label: '✕',
            style: 'clipboard-sm-icon-btn',
            onClick: () => {
                new ConfirmDialog({
                    title: i18n.t('note_card.delete_dialog_title'),
                    message: i18n.t('note_card.delete_dialog_message'),
                    onConfirm: () => {
                        this._storageManager.deleteNote(note.id);
                        this._onRefreshRequested();
                    },
                }).open();
            },
        }));
        card.add_child(top);

        const label = new St.Label({
            text: isExpanded ? note.content : truncateText(note.content, 3, 200),
            style_class: isExpanded ? 'clipboard-item-content-expanded' : 'clipboard-item-content',
        });
        const clText = typeof label.get_clutter_text === 'function' ? label.get_clutter_text() : label.clutter_text;
        if (clText) clText.line_wrap = true;

        const clickArea = new St.Button({ style_class: 'clipboard-card-click-area', can_focus: true });
        clickArea.set_child(label);
        clickArea.connect('clicked', () => this._onCopyFeedback(card, note.content, label));
        card.add_child(clickArea);

        container.add_child(card);
    }

    render(container, searchQuery) {
        this._renderNavBar(container);
        this._renderActionButtons(container);

        if (this._showFolderForm) this._renderFolderForm(container);
        if (this._showNoteForm) this._renderNoteForm(container, null);

        const notes = filterNotes(this._storageManager.getNotes(), searchQuery, this._selectedFolderId);
        if (notes.length === 0) {
            container.add_child(new St.Label({
                text: i18n.t('notes.empty'),
                style_class: 'clipboard-empty-label',
            }));
            return;
        }

        for (const note of notes) {
            if (this._editingNoteId === note.id) {
                this._renderNoteForm(container, note);
            } else {
                this._renderNoteCard(container, note);
            }
        }
    }
}
