import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { ConfirmDialog } from './confirmDialog.js';
import { i18n } from './i18n.js';
import { NoteEditorDialog } from './noteEditorDialog.js';
import { configureLabelWrap, createCopiedBanner, createIconButton } from './uiHelpers.js';
import {
    deriveNoteTitleFromContent,
    filterHistoryItems,
    formatRelativeTime,
    isCommandLike,
    truncateText,
} from './utils.js';

/**
 * Renders the History tab: manual clip input, retention meta bar,
 * command-aware cards, relative timestamps, and save-as-note action.
 */
export class HistoryView {
    constructor({ settings, storageManager, onCopyFeedback, onRefreshRequested, onDataChanged }) {
        this._settings = settings;
        this._storageManager = storageManager;
        this._onCopyFeedback = onCopyFeedback;
        this._onRefreshRequested = onRefreshRequested;
        this._onDataChanged = onDataChanged;
        this._expandedIds = new Set();
        this._activeTimeouts = new Set();
    }

    destroy() {
        for (const tid of this._activeTimeouts) GLib.Source.remove(tid);
        this._activeTimeouts.clear();
    }

    render(container, searchQuery) {
        container.add_child(this._renderQuickAddRow());
        const allItems = this._storageManager.getHistory();
        container.add_child(this._renderMetaBar(allItems.length));

        const items = filterHistoryItems(allItems, searchQuery);
        if (items.length === 0) {
            const emptyKey = searchQuery?.trim() ? 'history.empty_search' : 'history.empty';
            container.add_child(new St.Label({ text: i18n.t(emptyKey), style_class: 'clipboard-empty-label' }));
            return;
        }
        for (const item of items) container.add_child(this._createHistoryCard(item));
    }

    _notifyChanged() {
        this._onDataChanged?.();
        this._onRefreshRequested();
    }

    _getRetentionLabel() {
        try {
            return this._settings?.get_string('retention-period') === 'weekly'
                ? i18n.t('history.recent_retention_7d')
                : i18n.t('history.recent_retention_24h');
        } catch (_) {
            return i18n.t('history.recent_retention_24h');
        }
    }

    _renderQuickAddRow() {
        const row = new St.BoxLayout({ style_class: 'clipboard-action-row', vertical: false });
        const entry = new St.Entry({
            hint_text: i18n.t('history.new_clip_placeholder'),
            style_class: 'clipboard-manual-entry',
            can_focus: true,
            x_expand: true,
        });
        const submit = () => {
            const txt = entry.get_text()?.trim();
            if (!txt) return;
            this._storageManager.addHistoryItem(txt);
            entry.set_text('');
            this._notifyChanged();
        };
        const clText = typeof entry.get_clutter_text === 'function' ? entry.get_clutter_text() : entry.clutter_text;
        if (clText?.connect) clText.connect('activate', submit);

        const addBtn = new St.Button({ label: i18n.t('history.add_btn'), style_class: 'clipboard-add-button', can_focus: true });
        addBtn.connect('clicked', submit);
        row.add_child(entry);
        row.add_child(addBtn);
        return row;
    }

    _renderMetaBar(totalCount) {
        const bar = new St.BoxLayout({ style_class: 'clipboard-meta-bar', vertical: false });
        bar.add_child(new St.Label({
            text: this._getRetentionLabel(),
            style_class: 'clipboard-meta-label',
            x_expand: true,
            y_align: Clutter.ActorAlign.CENTER,
        }));
        if (totalCount > 0) {
            bar.add_child(createIconButton({
                iconName: 'user-trash-symbolic',
                label: i18n.t('history.clear_all_btn'),
                styleClass: 'clipboard-clear-link-btn',
                onClick: () => {
                    new ConfirmDialog({
                        title: i18n.t('history.clear_dialog_title'),
                        message: i18n.t('history.clear_dialog_message_count', { count: totalCount }),
                        confirmLabel: i18n.t('history.clear_confirm_btn'),
                        onConfirm: () => {
                            this._storageManager.clearHistory();
                            this._notifyChanged();
                        },
                    }).open();
                },
            }));
        }
        return bar;
    }

    _buildContentButton(item, card, copiedBanner, isExpanded, isCmd) {
        const click = new St.Button({
            style_class: isCmd ? 'clipboard-code-block' : 'clipboard-card-click-area',
            x_expand: true,
            can_focus: true,
        });
        const label = new St.Label({
            text: isExpanded ? item.content : truncateText(item.content, 3, 200),
            style_class: isCmd ? 'clipboard-item-code' : (isExpanded ? 'clipboard-item-content-expanded' : 'clipboard-item-content'),
            x_expand: true,
        });
        configureLabelWrap(label, isExpanded);
        click.set_child(label);
        click.connect('clicked', () => this._onCopyFeedback(card, item.content, copiedBanner));
        return click;
    }

    _buildCardFooter(item, isLong, isExpanded, isCmd) {
        const footer = new St.BoxLayout({ style_class: 'clipboard-card-footer', vertical: false });
        const metaParts = [formatRelativeTime(item.updatedAt || item.createdAt, i18n.getLanguage())];
        if (isCmd) metaParts.push(i18n.t('history.badge_command'));
        if (isExpanded) metaParts.push(i18n.t('history.badge_expanded'));

        footer.add_child(new St.Label({
            text: metaParts.filter(Boolean).join(' · '),
            style_class: 'clipboard-card-meta',
            x_expand: true,
            y_align: Clutter.ActorAlign.CENTER,
        }));
        if (isLong) {
            footer.add_child(createIconButton({
                iconName: isExpanded ? 'go-up-symbolic' : 'go-down-symbolic',
                label: i18n.t(isExpanded ? 'history.collapse_btn' : 'history.expand_btn'),
                styleClass: 'clipboard-expand-btn',
                onClick: () => {
                    if (isExpanded) this._expandedIds.delete(item.id);
                    else this._expandedIds.add(item.id);
                    this._onRefreshRequested();
                },
            }));
        }
        const noteBtn = createIconButton({
            iconName: 'bookmark-new-symbolic',
            label: i18n.t('history.save_as_note_btn'),
            styleClass: 'clipboard-history-note-btn',
            onClick: () => this.saveAsNote(item, noteBtn),
        });
        footer.add_child(noteBtn);
        footer.add_child(createIconButton({
            iconName: 'document-edit-symbolic',
            iconSize: 15,
            styleClass: 'clipboard-sm-icon-btn',
            onClick: () => {
                new NoteEditorDialog({
                    mode: 'history',
                    storageManager: this._storageManager,
                    item,
                    onSaved: () => this._notifyChanged(),
                }).open();
            },
        }));
        footer.add_child(createIconButton({
            iconName: 'window-close-symbolic',
            styleClass: 'clipboard-item-delete-btn',
            onClick: () => {
                new ConfirmDialog({
                    title: i18n.t('history.delete_dialog_title'),
                    message: i18n.t('history.delete_dialog_message'),
                    onConfirm: () => {
                        this._storageManager.deleteHistoryItem(item.id);
                        this._notifyChanged();
                    },
                }).open();
            },
        }));
        return footer;
    }

    _createHistoryCard(item) {
        const isLong = item.content.includes('\n') || item.content.length > 150;
        const isExpanded = this._expandedIds.has(item.id);
        const isCmd = isCommandLike(item.content);

        const card = new St.BoxLayout({
            style_class: isExpanded ? 'clipboard-item-card clipboard-item-card-expanded' : 'clipboard-item-card',
            vertical: true,
            reactive: true,
        });
        const copiedBanner = createCopiedBanner();
        card.add_child(copiedBanner);
        card.add_child(this._buildContentButton(item, card, copiedBanner, isExpanded, isCmd));
        card.add_child(this._buildCardFooter(item, isLong, isExpanded, isCmd));
        return card;
    }

    saveAsNote(item, btn) {
        const content = item?.content || '';
        const title = deriveNoteTitleFromContent(content);
        try {
            this._storageManager.addNote({ folderId: null, title, content });
            this._flashNoteSaved(btn);
            this._onDataChanged?.();
            this._showOsd('document-new-symbolic', i18n.t('history.saved_as_note_osd'));
        } catch (err) {
            if (err.message === 'DUPLICATE_NOTE_IN_FOLDER') {
                this._showOsd('dialog-information-symbolic', i18n.t('history.note_already_exists_osd'));
            }
        }
    }

    _flashNoteSaved(btn) {
        if (!btn) return;
        const origChild = btn.get_child();
        const savedBox = new St.BoxLayout({ vertical: false, y_align: Clutter.ActorAlign.CENTER });
        savedBox.add_child(new St.Icon({ icon_name: 'emblem-ok-symbolic', icon_size: 14, style_class: 'clipboard-btn-icon' }));
        savedBox.add_child(new St.Label({ text: i18n.t('history.saved_as_note_label'), y_align: Clutter.ActorAlign.CENTER }));
        btn.set_child(savedBox);
        const tid = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 1400, () => {
            this._activeTimeouts.delete(tid);
            if (btn.get_parent?.() && origChild) btn.set_child(origChild);
            return GLib.SOURCE_REMOVE;
        });
        this._activeTimeouts.add(tid);
    }

    _showOsd(iconName, text) {
        if (!Main?.osdWindowManager?.show) return;
        try {
            Main.osdWindowManager.show(-1, Gio.ThemedIcon.new(iconName), text, null);
        } catch (_) {}
    }
}
