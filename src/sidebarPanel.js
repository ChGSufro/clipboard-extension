import St from 'gi://St';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { ConfirmDialog } from './confirmDialog.js';
import { i18n } from './i18n.js';
import { filterHistoryItems, filterNotes, truncateText, isAcceptableMimeType, deriveNoteTitleFromContent } from './utils.js';
import { NotesView } from './notesView.js';

export { filterHistoryItems, filterNotes, truncateText, isAcceptableMimeType, deriveNoteTitleFromContent };
export const filterHistory = filterHistoryItems;

export class SidebarPanel {
    constructor({ extension, settings, storageManager, clipboardMonitor }) {
        this._extension = extension;
        this._settings = settings;
        this._storageManager = storageManager;
        this._clipboardMonitor = clipboardMonitor;
        this._isVisible = false;
        this._currentTab = 'history';
        this._searchQuery = '';
        this._expandedIds = new Set();
        this._activeTimeouts = new Set();

        this._notesView = new NotesView({
            storageManager: this._storageManager,
            onCopyFeedback: (card, text, label) => this._triggerCopyFeedback(card, text, label),
            onRefreshRequested: () => this._refreshContent(),
        });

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
            this._notesView.render(this._itemsBox, this._searchQuery);
        }
    }

    _renderHistoryActionRow() {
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
            new ConfirmDialog({
                title: i18n.t('history.clear_dialog_title'),
                message: i18n.t('history.clear_dialog_message'),
                onConfirm: () => {
                    this._storageManager.clearHistory();
                    this._refreshContent();
                },
            }).open();
        });

        row.add_child(entry);
        row.add_child(addBtn);
        row.add_child(clearBtn);
        return row;
    }

    _createHistoryCard(item) {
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
        if (clText) clText.line_wrap = true;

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

        const noteBtn = new St.Button({
            label: i18n.t('history.save_as_note_btn'),
            style_class: 'clipboard-history-note-btn',
            can_focus: true,
        });
        noteBtn.connect('clicked', () => this._saveHistoryItemAsNote(item, noteBtn));
        topRow.add_child(noteBtn);

        const del = new St.Button({
            label: '✕',
            style_class: 'clipboard-item-delete-btn',
            can_focus: true,
        });
        del.connect('clicked', () => {
            new ConfirmDialog({
                title: i18n.t('history.delete_dialog_title'),
                message: i18n.t('history.delete_dialog_message'),
                onConfirm: () => {
                    this._storageManager.deleteHistoryItem(item.id);
                    this._refreshContent();
                },
            }).open();
        });
        topRow.add_child(del);

        card.add_child(topRow);
        return card;
    }

    _saveHistoryItemAsNote(item, btn) {
        const content = item?.content || '';
        const title = deriveNoteTitleFromContent(content);
        try {
            this._storageManager.addNote({ folderId: null, title, content });
            if (btn) {
                const orig = btn.label;
                btn.label = '✓';
                const tid = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 1500, () => {
                    this._activeTimeouts.delete(tid);
                    if (btn.get_parent?.()) btn.label = orig;
                    return GLib.SOURCE_REMOVE;
                });
                this._activeTimeouts.add(tid);
            }
            if (Main?.osdWindowManager?.show) {
                try {
                    const icon = Gio.ThemedIcon.new('document-new-symbolic');
                    Main.osdWindowManager.show(-1, icon, i18n.t('history.saved_as_note_osd'), null);
                } catch (_) {}
            }
        } catch (err) {
            if (err.message === 'DUPLICATE_NOTE_IN_FOLDER') {
                if (Main?.osdWindowManager?.show) {
                    try {
                        const icon = Gio.ThemedIcon.new('dialog-information-symbolic');
                        Main.osdWindowManager.show(-1, icon, i18n.t('history.note_already_exists_osd'), null);
                    } catch (_) {}
                }
            }
        }
    }

    _renderHistoryTab() {
        this._itemsBox.add_child(this._renderHistoryActionRow());

        const items = filterHistoryItems(this._storageManager.getHistory(), this._searchQuery);
        if (items.length === 0) {
            this._itemsBox.add_child(new St.Label({
                text: i18n.t('history.empty'),
                style_class: 'clipboard-empty-label',
            }));
            return;
        }

        for (const item of items) {
            this._itemsBox.add_child(this._createHistoryCard(item));
        }
    }
}
