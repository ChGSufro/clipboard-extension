import { Extension } from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import St from 'gi://St';
import Clutter from 'gi://Clutter';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';

import { ClipboardMonitor } from './src/clipboardMonitor.js';
import { StorageManager } from './src/storageManager.js';
import { SidebarPanel } from './src/sidebarPanel.js';

export default class ClipboardNotesExtension extends Extension {
    enable() {
        this._settings = this.getSettings();
        this._storageManager = new StorageManager();
        this._clipboardMonitor = new ClipboardMonitor({
            storageManager: this._storageManager,
            onItemCaptured: () => this._handleDataChanged(),
        });

        this._sidebarPanel = new SidebarPanel({
            extension: this,
            settings: this._settings,
            storageManager: this._storageManager,
            clipboardMonitor: this._clipboardMonitor,
            onDataChanged: () => this._updateIndicatorCount(),
        });

        this._indicator = new PanelMenu.Button(0.0, 'ClipboardNotesIndicator', true);
        const indicatorBox = new St.BoxLayout({
            style_class: 'clipboard-panel-indicator',
            vertical: false,
            y_align: Clutter.ActorAlign.CENTER,
        });
        indicatorBox.add_child(new St.Icon({
            icon_name: 'edit-paste-symbolic',
            style_class: 'system-status-icon',
        }));
        this._countLabel = new St.Label({
            text: '0',
            style_class: 'clipboard-panel-count',
            y_align: Clutter.ActorAlign.CENTER,
            visible: false,
        });
        indicatorBox.add_child(this._countLabel);
        this._indicator.add_child(indicatorBox);

        this._indicator.connect('button-press-event', () => {
            this._sidebarPanel.toggle();
            return Clutter.EVENT_STOP;
        });

        Main.panel.addToStatusArea(this.uuid, this._indicator);

        this._bindShortcuts();
        this._clipboardMonitor.start();

        const retentionPeriod = this._settings.get_string('retention-period');
        this._storageManager.initialize({
            startTimer: true,
            retentionPeriod,
        });
        this._updateIndicatorCount();

        this._retentionChangedId = this._settings.connect('changed::retention-period', () => {
            if (this._storageManager) {
                const newPeriod = this._settings.get_string('retention-period');
                this._storageManager.setRetentionPeriod(newPeriod);
                this._handleDataChanged();
            }
        });
    }

    disable() {
        this._unbindShortcuts();

        if (this._retentionChangedId && this._settings) {
            this._settings.disconnect(this._retentionChangedId);
            this._retentionChangedId = 0;
        }

        if (this._clipboardMonitor) {
            this._clipboardMonitor.stop();
            this._clipboardMonitor = null;
        }

        if (this._sidebarPanel) {
            this._sidebarPanel.destroy();
            this._sidebarPanel = null;
        }

        if (this._indicator) {
            this._indicator.destroy();
            this._indicator = null;
        }
        this._countLabel = null;

        if (this._storageManager) {
            this._storageManager.cleanup();
            this._storageManager = null;
        }

        this._settings = null;
    }

    _handleDataChanged() {
        this._updateIndicatorCount();
        this._sidebarPanel?.refresh();
    }

    _updateIndicatorCount() {
        if (!this._countLabel || !this._storageManager) return;
        const count = this._storageManager.getHistory().length;
        this._countLabel.text = String(count);
        this._countLabel.visible = count > 0;
    }

    _bindShortcuts() {
        Main.wm.addKeybinding(
            'toggle-sidebar-shortcut',
            this._settings,
            Meta.KeyBindingFlags.NONE,
            Shell.ActionMode.NORMAL | Shell.ActionMode.OVERVIEW,
            () => {
                if (this._sidebarPanel) {
                    this._sidebarPanel.toggle();
                }
            }
        );
    }

    _unbindShortcuts() {
        Main.wm.removeKeybinding('toggle-sidebar-shortcut');
    }
}
