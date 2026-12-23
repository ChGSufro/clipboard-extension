import Clutter from 'gi://Clutter';
import GObject from 'gi://GObject';
import Pango from 'gi://Pango';
import St from 'gi://St';
import * as ModalDialog from 'resource:///org/gnome/shell/ui/modalDialog.js';
import { i18n } from './i18n.js';
import { createButton } from './uiHelpers.js';
import { getTextStats } from './utils.js';

function mapSaveError(errMessage, mode) {
    if (mode === 'history') {
        return errMessage === 'History content cannot be empty'
            ? i18n.t('editor.error_empty_clip')
            : errMessage;
    }
    const map = {
        DUPLICATE_NOTE_IN_FOLDER: 'note_form.error_duplicate',
        'Note content cannot be empty': 'note_form.error_empty',
        FOLDER_NOT_FOUND: 'note_form.error_folder_not_found',
    };
    return map[errMessage] ? i18n.t(map[errMessage]) : errMessage;
}

/**
 * Spacious modal editor dialog for creating/editing notes and editing clipboard clips.
 * Uses a standalone fixed-height St.ScrollView with cursor auto-scroll so long texts
 * can always be scrolled comfortably all the way to the end.
 */
export const NoteEditorDialog = GObject.registerClass(
class NoteEditorDialog extends ModalDialog.ModalDialog {
    /**
     * @param {Object} options
     * @param {'note'|'history'} [options.mode='note']
     * @param {Object} options.storageManager
     * @param {Object|null} [options.note=null]
     * @param {Object|null} [options.item=null]
     * @param {string|null} [options.defaultFolderId=null]
     * @param {Function} options.onSaved
     */
    constructor({
        mode = 'note',
        storageManager,
        note = null,
        item = null,
        defaultFolderId = null,
        onSaved,
    }) {
        super({ styleClass: 'clipboard-editor-dialog' });

        this._mode = mode;
        this._storageManager = storageManager;
        this._note = note;
        this._item = item;
        this._onSaved = onSaved;
        this._selectedFolderId = note
            ? (note.folderId !== undefined ? note.folderId : null)
            : defaultFolderId;

        const body = new St.BoxLayout({
            style_class: 'clipboard-editor-body',
            vertical: true,
            x_expand: true,
        });

        this._buildHeader(body);
        if (this._mode === 'note') {
            this._buildTitleField(body);
        }
        this._buildContentArea(body);
        this._buildMetaRow(body);

        this._errLabel = new St.Label({
            text: '',
            style_class: 'clipboard-error-label',
            visible: false,
        });
        body.add_child(this._errLabel);
        this.contentLayout.add_child(body);

        this._buildButtons();
        this._updateStats();
        this._setInitialFocus();
    }

    _getFolderDisplayName(folderId) {
        if (folderId === null || folderId === undefined) return i18n.t('notes.no_folder');
        const found = this._storageManager.getFolders().find(f => f.id === folderId);
        return found ? found.name : i18n.t('notes.no_folder');
    }

    _buildHeader(container) {
        const header = new St.BoxLayout({
            style_class: 'clipboard-note-form-header',
            vertical: false,
            x_expand: true,
        });

        const titleRow = new St.BoxLayout({
            vertical: false,
            x_expand: true,
            y_align: Clutter.ActorAlign.CENTER,
        });
        titleRow.add_child(new St.Icon({
            icon_name: 'document-edit-symbolic',
            icon_size: 16,
            style_class: 'clipboard-note-form-icon',
        }));
        const titleKey = this._mode === 'history'
            ? 'history.edit_dialog_title'
            : (this._note ? 'notes.edit_note_header' : 'notes.new_note_header');
        titleRow.add_child(new St.Label({
            text: i18n.t(titleKey),
            style_class: 'clipboard-editor-title',
        }));
        header.add_child(titleRow);

        if (this._mode === 'note') {
            const menu = new St.BoxLayout({
                style_class: 'clipboard-folder-dropdown-menu',
                vertical: true,
                visible: false,
            });
            const getLabel = isOpen => `${this._getFolderDisplayName(this._selectedFolderId)} ${isOpen ? '▴' : '▾'}`;
            const dropdownBtn = createButton({
                label: getLabel(false),
                styleClass: 'clipboard-folder-dropdown-btn',
                onClick: () => {
                    menu.visible = !menu.visible;
                    dropdownBtn.label = getLabel(menu.visible);
                },
            });

            const buttons = [];
            const opts = [
                { id: null, name: i18n.t('notes.no_folder') },
                ...this._storageManager.getFolders(),
            ];
            for (const opt of opts) {
                const btn = createButton({
                    label: opt.name,
                    styleClass: 'clipboard-folder-menu-item',
                    checked: this._selectedFolderId === opt.id,
                    onClick: () => {
                        this._selectedFolderId = opt.id;
                        buttons.forEach(b => { b.checked = (b._folderId === opt.id); });
                        dropdownBtn.label = getLabel(false);
                        menu.visible = false;
                    },
                });
                btn._folderId = opt.id;
                buttons.push(btn);
                menu.add_child(btn);
            }

            header.add_child(dropdownBtn);
            container.add_child(header);
            container.add_child(menu);
        } else {
            container.add_child(header);
        }
    }

    _buildTitleField(container) {
        this._titleEntry = new St.Entry({
            hint_text: i18n.t('note_form.title_placeholder'),
            text: this._note?.title || '',
            style_class: 'clipboard-form-entry',
            can_focus: true,
            x_expand: true,
        });
        const handleTab = (_a, ev) => {
            const sym = typeof ev.get_key_symbol === 'function' ? ev.get_key_symbol() : ev.keyval;
            if (sym === Clutter.KEY_Tab || sym === Clutter.KEY_ISO_Left_Tab) {
                this._contentClText?.grab_key_focus?.();
                return Clutter.EVENT_STOP;
            }
            return Clutter.EVENT_PROPAGATE;
        };
        this._titleEntry.connect('key-press-event', handleTab);
        const tClText = typeof this._titleEntry.get_clutter_text === 'function'
            ? this._titleEntry.get_clutter_text()
            : this._titleEntry.clutter_text;
        if (tClText?.connect) tClText.connect('key-press-event', handleTab);
        container.add_child(this._titleEntry);
    }

    _buildContentArea(container) {
        const initialContent = this._mode === 'history'
            ? (this._item?.content || '')
            : (this._note?.content || '');

        this._scrollView = new St.ScrollView({
            style_class: 'clipboard-editor-scroll',
            hscrollbar_policy: St.PolicyType.NEVER,
            vscrollbar_policy: St.PolicyType.AUTOMATIC,
            overlay_scrollbars: false,
            x_expand: true,
            clip_to_allocation: true,
        });
        const vadj = this._scrollView.vadjustment ?? this._scrollView.get_vscroll_bar?.()?.get_adjustment?.();
        vadj?.connect?.('notify::value', () => this._scrollView?.queue_redraw());

        const wrapper = new St.BoxLayout({
            style_class: 'clipboard-editor-scroll-content',
            vertical: true,
            x_expand: true,
            reactive: true,
            clip_to_allocation: true,
        });

        this._contentEntry = new St.Entry({
            hint_text: i18n.t('note_form.content_placeholder'),
            text: initialContent,
            style_class: 'clipboard-editor-entry-multiline',
            can_focus: true,
            reactive: true,
            x_expand: true,
            y_align: Clutter.ActorAlign.START,
        });

        const hintActor = typeof this._contentEntry.get_hint_actor === 'function'
            ? this._contentEntry.get_hint_actor()
            : this._contentEntry.hint_actor;
        if (hintActor) hintActor.reactive = false;

        const clText = typeof this._contentEntry.get_clutter_text === 'function'
            ? this._contentEntry.get_clutter_text()
            : this._contentEntry.clutter_text;
        this._contentClText = clText;

        if (clText) {
            clText.reactive = true;
            clText.editable = true;
            clText.selectable = true;
            clText.can_focus = true;
            clText.single_line_mode = false;
            clText.activatable = false;
            clText.line_wrap = true;
            clText.line_wrap_mode = Pango.WrapMode.WORD_CHAR;
            clText.ellipsize = Pango.EllipsizeMode.NONE;

            clText.connect('key-press-event', (_a, ev) => {
                const sym = ev.get_key_symbol();
                const isCtrl = (ev.get_state() & Clutter.ModifierType.CONTROL_MASK) !== 0;
                if (isCtrl && (sym === Clutter.KEY_Return || sym === Clutter.KEY_KP_Enter)) {
                    this._handleSave();
                    return Clutter.EVENT_STOP;
                }
                return Clutter.EVENT_PROPAGATE;
            });
            clText.connect('text-changed', () => {
                this._updateStats();
                this._contentEntry.queue_relayout();
                this._ensureCursorVisible();
            });
            clText.connect('cursor-changed', () => this._ensureCursorVisible());
        }

        wrapper.connect('button-press-event', () => {
            this._contentClText?.grab_key_focus?.();
            return Clutter.EVENT_PROPAGATE;
        });

        wrapper.add_child(this._contentEntry);
        this._scrollView.set_child(wrapper);
        container.add_child(this._scrollView);
    }

    _ensureCursorVisible() {
        const adj = this._scrollView?.vadjustment
            ?? this._scrollView?.get_vscroll_bar?.()?.get_adjustment?.();
        if (!adj || !this._contentClText?.position_to_coords) return;

        const [ok, _x, y, lineHeight] = this._contentClText.position_to_coords(
            this._contentClText.cursor_position
        );
        if (!ok) return;

        const pad = 24;
        const top = Math.max(0, y - pad);
        const bottom = y + (lineHeight || 20) + pad;
        const viewTop = adj.value;
        const viewBottom = adj.value + adj.page_size;

        if (bottom > viewBottom) {
            adj.value = Math.min(adj.upper - adj.page_size, bottom - adj.page_size);
        } else if (top < viewTop) {
            adj.value = top;
        }
    }

    _buildMetaRow(container) {
        const row = new St.BoxLayout({
            style_class: 'clipboard-editor-footer-meta',
            vertical: false,
            x_expand: true,
        });
        this._statsLabel = new St.Label({
            text: '',
            style_class: 'clipboard-editor-stats',
            x_expand: true,
        });
        row.add_child(this._statsLabel);
        row.add_child(new St.Label({
            text: i18n.t('editor.shortcut_hint'),
            style_class: 'clipboard-editor-hint',
        }));
        container.add_child(row);
    }

    _updateStats() {
        if (!this._statsLabel) return;
        const text = this._contentEntry?.get_text?.() ?? this._contentClText?.get_text?.() ?? '';
        const { lines, chars } = getTextStats(text);
        this._statsLabel.text = i18n.t('editor.stats', { lines, chars });
    }

    _buildButtons() {
        const cancelBtn = this.addButton({
            label: i18n.t('note_form.cancel_btn'),
            action: () => {
                this.close();
                this.destroy();
            },
            key: Clutter.KEY_Escape,
        });
        cancelBtn?.add_style_class_name?.('clipboard-dialog-cancel-btn');

        const saveLabel = this._mode === 'note' && !this._note
            ? i18n.t('notes.save_note_btn')
            : i18n.t('editor.save_btn');
        const saveBtn = this.addButton({
            label: saveLabel,
            action: () => this._handleSave(),
        });
        saveBtn?.add_style_class_name?.('clipboard-dialog-save-btn');
    }

    _setInitialFocus() {
        const target = this._mode === 'note' && !this._note
            ? this._titleEntry
            : (this._contentClText || this._contentEntry);
        if (target) this.setInitialKeyFocus(target);
    }

    _handleSave() {
        const rawContent = this._contentEntry?.get_text?.()
            ?? this._contentClText?.get_text?.()
            ?? '';
        const content = rawContent.trim();

        try {
            if (this._mode === 'history') {
                this._storageManager.updateHistoryItem(this._item.id, content);
            } else {
                const title = this._titleEntry?.get_text?.().trim() || '';
                if (this._note) {
                    this._storageManager.updateNote(this._note.id, {
                        folderId: this._selectedFolderId,
                        title,
                        content,
                    });
                } else {
                    this._storageManager.addNote({
                        folderId: this._selectedFolderId,
                        title,
                        content,
                    });
                }
            }
            this.close();
            this._onSaved?.();
            this.destroy();
        } catch (err) {
            this._errLabel.text = mapSaveError(err.message, this._mode);
            this._errLabel.show();
        }
    }
});
