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
        });

        this._sidebarPanel = new SidebarPanel({
            extension: this,
            settings: this._settings,
            storageManager: this._storageManager,
            clipboardMonitor: this._clipboardMonitor,
        });

        this._indicator = new PanelMenu.Button(0.0, 'ClipboardNotesIndicator', true);
        const icon = new St.Icon({
            icon_name: 'edit-paste-symbolic',
            style_class: 'system-status-icon',
        });
        this._indicator.add_child(icon);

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

        this._retentionChangedId = this._settings.connect('changed::retention-period', () => {
            if (this._storageManager) {
                const newPeriod = this._settings.get_string('retention-period');
                this._storageManager.setRetentionPeriod(newPeriod);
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

        if (this._storageManager) {
            this._storageManager.cleanup();
            this._storageManager = null;
        }

        this._settings = null;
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
