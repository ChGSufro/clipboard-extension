import St from 'gi://St';
import Clutter from 'gi://Clutter';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import { ConfirmDialog } from './confirmDialog.js';

/**
 * Vertical right-hand sidebar panel for managing history and notes.
 */
export class SidebarPanel {
    constructor({ extension, settings, storageManager, clipboardMonitor }) {
        this._extension = extension;
        this._settings = settings;
        this._storageManager = storageManager;
        this._clipboardMonitor = clipboardMonitor;
        this._isVisible = false;
        this._currentTab = 'history';

        this._buildUi();
    }

    toggle() {
        if (this._isVisible) {
            this.hide();
        } else {
            this.show();
        }
    }

    show() {
        if (this._container && !this._isVisible) {
            this._refreshContent();
            this._container.show();
            this._isVisible = true;
        }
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

        const historyBtn = new St.Button({
            label: 'History',
            style_class: 'clipboard-tab-button',
            can_focus: true,
            checked: true,
        });

        const notesBtn = new St.Button({
            label: 'Notes',
            style_class: 'clipboard-tab-button',
            can_focus: true,
            checked: false,
        });

        historyBtn.connect('clicked', () => {
            this._currentTab = 'history';
            historyBtn.checked = true;
            notesBtn.checked = false;
            this._refreshContent();
        });

        notesBtn.connect('clicked', () => {
            this._currentTab = 'notes';
            notesBtn.checked = true;
            historyBtn.checked = false;
            this._refreshContent();
        });

        headerBox.add_child(historyBtn);
        headerBox.add_child(notesBtn);
        this._container.add_child(headerBox);

        this._scrollArea = new St.ScrollView({
            hscrollbar_policy: St.PolicyType.NEVER,
            vscrollbar_policy: St.PolicyType.AUTOMATIC,
            y_expand: true,
        });

        this._itemsBox = new St.BoxLayout({
            vertical: true,
        });

        this._scrollArea.add_child(this._itemsBox);
        this._container.add_child(this._scrollArea);

        Main.layoutManager.uiGroup.add_child(this._container);
    }

    _refreshContent() {
        this._itemsBox.destroy_all_children();

        if (this._currentTab === 'history') {
            const items = this._storageManager.getHistory();
            for (const item of items) {
                const card = new St.Button({
                    style_class: 'clipboard-item-card',
                    reactive: true,
                    can_focus: true,
                });
                const label = new St.Label({
                    text: item.content,
                    style_class: 'clipboard-item-content',
                });
                card.set_child(label);

                card.connect('clicked', () => {
                    this._clipboardMonitor.copyText(item.content);
                });

                this._itemsBox.add_child(card);
            }
        }
    }
}
