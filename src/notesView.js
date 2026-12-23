import Clutter from 'gi://Clutter';
import St from 'gi://St';
import { ConfirmDialog } from './confirmDialog.js';
import { i18n } from './i18n.js';
import { NoteEditorDialog } from './noteEditorDialog.js';
import { configureLabelWrap, createButton, createCopiedBanner, createIconButton } from './uiHelpers.js';
import {
    filterNotes,
    getFolderBadgeVariant,
    isCommandLike,
    isMarkdownHeading,
    truncateText,
} from './utils.js';

/**
 * Renders the Notes tab with single-row horizontal folder chips, inline folder/note forms,
 * deterministic folder pill variants, and command/Markdown aware note cards.
 */
export class NotesView {
    constructor({ storageManager, onCopyFeedback, onRefreshRequested, onDataChanged }) {
        this._storageManager = storageManager;
        this._onCopyFeedback = onCopyFeedback;
        this._onRefreshRequested = onRefreshRequested;
        this._onDataChanged = onDataChanged;
        this._selectedFolderId = 'all';
        this._folderDropdownOpen = false;
        this._showFolderForm = false;
        this._expandedIds = new Set();
    }

    hasActiveForm() {
        return Boolean(this._showFolderForm || this._folderDropdownOpen);
    }

    cancelActiveForms() {
        if (!this.hasActiveForm()) return false;
        this._showFolderForm = false;
        this._folderDropdownOpen = false;
        this._onRefreshRequested();
        return true;
    }

    _notifyChanged() {
        this._onDataChanged?.();
        this._onRefreshRequested();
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

    _renderFolderBar(container) {
        const navBar = new St.BoxLayout({ style_class: 'clipboard-folder-nav-bar', vertical: false });
        navBar.add_child(createButton({
            label: i18n.t('notes.all_folders'),
            styleClass: 'clipboard-folder-tab-btn',
            checked: this._selectedFolderId === 'all',
            onClick: () => this._selectFolder('all'),
        }));

        const currentName = this._getFolderDisplayName(this._selectedFolderId);
        const arrow = this._folderDropdownOpen ? '▴' : '▾';
        navBar.add_child(createButton({
            label: `${i18n.t('notes.folder_prefix', { name: currentName })} ${arrow}`,
            styleClass: 'clipboard-folder-dropdown-btn',
            checked: this._selectedFolderId !== 'all',
            expand: true,
            onClick: () => {
                this._folderDropdownOpen = !this._folderDropdownOpen;
                this._onRefreshRequested();
            },
        }));

        navBar.add_child(createIconButton({
            iconName: 'folder-new-symbolic',
            iconSize: 15,
            styleClass: 'clipboard-folder-icon-btn',
            onClick: () => {
                this._folderDropdownOpen = false;
                this._showFolderForm = !this._showFolderForm;
                this._onRefreshRequested();
            },
        }));

        if (this._selectedFolderId && this._selectedFolderId !== 'all') {
            navBar.add_child(createIconButton({
                iconName: 'user-trash-symbolic',
                iconSize: 15,
                styleClass: 'clipboard-del-folder-icon-btn',
                onClick: () => this._confirmDeleteFolder(),
            }));
        }

        container.add_child(navBar);
        if (this._folderDropdownOpen) this._renderFolderDropdown(container);
    }

    _renderFolderDropdown(container) {
        const menu = new St.BoxLayout({ style_class: 'clipboard-folder-dropdown-menu', vertical: true });
        menu.add_child(createButton({
            label: i18n.t('notes.no_folder'),
            styleClass: 'clipboard-folder-menu-item',
            checked: this._selectedFolderId === null,
            onClick: () => this._selectFolder(null),
        }));
        for (const f of this._storageManager.getFolders()) {
            menu.add_child(createButton({
                label: f.name,
                styleClass: 'clipboard-folder-menu-item',
                checked: this._selectedFolderId === f.id,
                onClick: () => this._selectFolder(f.id),
            }));
        }
        container.add_child(menu);
    }

    _confirmDeleteFolder() {
        new ConfirmDialog({
            title: i18n.t('notes.delete_folder_dialog_title'),
            message: i18n.t('notes.delete_folder_dialog_message'),
            onConfirm: () => {
                this._storageManager.deleteFolder(this._selectedFolderId, 'orphan');
                this._selectedFolderId = 'all';
                this._notifyChanged();
            },
        }).open();
    }

    _renderNewNoteCta(container) {
        const bar = new St.BoxLayout({ style_class: 'clipboard-note-cta-bar', vertical: false });
        bar.add_child(createIconButton({
            iconName: 'document-new-symbolic',
            label: i18n.t('notes.new_note_btn'),
            styleClass: 'clipboard-new-note-cta',
            expand: true,
            onClick: () => this._openNoteEditor(null),
        }));
        container.add_child(bar);
    }

    _openNoteEditor(note) {
        new NoteEditorDialog({
            mode: 'note',
            storageManager: this._storageManager,
            note,
            defaultFolderId: this._selectedFolderId !== 'all' ? this._selectedFolderId : null,
            onSaved: () => this._notifyChanged(),
        }).open();
    }

    _renderFolderForm(container) {
        const wrap = new St.BoxLayout({ style_class: 'clipboard-inline-form-wrap', vertical: true });
        const row = new St.BoxLayout({ style_class: 'clipboard-inline-form', vertical: false });
        const entry = new St.Entry({
            hint_text: i18n.t('folder_form.placeholder'),
            style_class: 'clipboard-folder-entry',
            can_focus: true,
            x_expand: true,
        });
        const err = new St.Label({ text: '', style_class: 'clipboard-error-label', visible: false });

        const saveFolder = () => {
            const name = entry.get_text()?.trim();
            if (!name) return;
            try {
                const created = this._storageManager.createFolder(name);
                this._showFolderForm = false;
                this._selectedFolderId = created.id;
                this._notifyChanged();
            } catch (e) {
                err.text = e.message === 'DUPLICATE_FOLDER_NAME' ? i18n.t('folder_form.error_duplicate') : e.message;
                err.show();
            }
        };

        const clText = typeof entry.get_clutter_text === 'function' ? entry.get_clutter_text() : entry.clutter_text;
        if (clText?.connect) clText.connect('activate', saveFolder);

        row.add_child(entry);
        row.add_child(createButton({ label: i18n.t('folder_form.save_btn'), styleClass: 'clipboard-add-button', onClick: saveFolder }));
        wrap.add_child(row);
        wrap.add_child(err);
        container.add_child(wrap);
    }

    _renderNoteBody(note, card, copiedBanner, isExpanded) {
        const isCmd = isCommandLike(note.content);
        const isMd = !isCmd && isMarkdownHeading(note.content);
        const clickArea = new St.Button({
            style_class: isCmd ? 'clipboard-code-block' : 'clipboard-card-click-area',
            x_expand: true,
            can_focus: true,
        });
        const label = new St.Label({
            text: isExpanded ? note.content : truncateText(note.content, 3, 200),
            style_class: isCmd
                ? 'clipboard-item-code'
                : (isMd ? 'clipboard-note-markdown' : (isExpanded ? 'clipboard-item-content-expanded' : 'clipboard-item-content')),
            x_expand: true,
        });
        configureLabelWrap(label, isExpanded);
        clickArea.set_child(label);
        clickArea.connect('clicked', () => this._onCopyFeedback(card, note.content, copiedBanner));
        return clickArea;
    }

    _renderNoteCard(container, note) {
        const isLong = note.content.includes('\n') || note.content.length > 150;
        const isExpanded = this._expandedIds.has(note.id);
        const card = new St.BoxLayout({ style_class: 'clipboard-note-card', vertical: true, reactive: true });

        const copiedBanner = createCopiedBanner();
        card.add_child(copiedBanner);

        const folderName = this._getFolderDisplayName(note.folderId);
        const pillVariant = getFolderBadgeVariant(note.folderId, folderName);
        const top = new St.BoxLayout({ style_class: 'clipboard-note-header', vertical: false });
        top.add_child(new St.Label({
            text: note.title || i18n.t('note_card.untitled'),
            style_class: 'clipboard-note-title',
            x_expand: true,
        }));
        top.add_child(new St.Label({
            text: folderName,
            style_class: `clipboard-folder-pill clipboard-folder-pill-${pillVariant}`,
            y_align: Clutter.ActorAlign.CENTER,
        }));
        card.add_child(top);
        card.add_child(this._renderNoteBody(note, card, copiedBanner, isExpanded));

        const footer = new St.BoxLayout({ style_class: 'clipboard-card-footer', vertical: false });
        const leftActions = new St.BoxLayout({ vertical: false, x_expand: true });
        leftActions.add_child(createIconButton({
            iconName: 'edit-copy-symbolic',
            label: i18n.t('notes.copy_btn'),
            styleClass: 'clipboard-copy-btn',
            onClick: () => this._onCopyFeedback(card, note.content, copiedBanner),
        }));
        if (isLong) {
            leftActions.add_child(createIconButton({
                iconName: isExpanded ? 'go-up-symbolic' : 'go-down-symbolic',
                label: i18n.t(isExpanded ? 'history.collapse_btn' : 'history.expand_btn'),
                styleClass: 'clipboard-expand-btn',
                onClick: () => {
                    if (isExpanded) this._expandedIds.delete(note.id);
                    else this._expandedIds.add(note.id);
                    this._onRefreshRequested();
                },
            }));
        }
        footer.add_child(leftActions);
        footer.add_child(createIconButton({
            iconName: 'document-edit-symbolic',
            iconSize: 15,
            styleClass: 'clipboard-sm-icon-btn',
            onClick: () => this._openNoteEditor(note),
        }));
        footer.add_child(createIconButton({
            iconName: 'user-trash-symbolic',
            iconSize: 15,
            styleClass: 'clipboard-item-delete-btn',
            onClick: () => {
                new ConfirmDialog({
                    title: i18n.t('note_card.delete_dialog_title'),
                    message: i18n.t('note_card.delete_dialog_message'),
                    onConfirm: () => {
                        this._storageManager.deleteNote(note.id);
                        this._notifyChanged();
                    },
                }).open();
            },
        }));
        card.add_child(footer);
        container.add_child(card);
    }

    render(container, searchQuery) {
        this._renderFolderBar(container);
        this._renderNewNoteCta(container);
        if (this._showFolderForm) this._renderFolderForm(container);

        const notes = filterNotes(this._storageManager.getNotes(), searchQuery, this._selectedFolderId);
        if (notes.length === 0) {
            const emptyKey = searchQuery?.trim() ? 'notes.empty_search' : 'notes.empty';
            container.add_child(new St.Label({ text: i18n.t(emptyKey), style_class: 'clipboard-empty-label' }));
            return;
        }
        for (const note of notes) this._renderNoteCard(container, note);
    }
}
