import { ExtensionPreferences } from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';
import Adw from 'gi://Adw';
import Gtk from 'gi://Gtk';

export default class ClipboardNotesPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();

        const page = new Adw.PreferencesPage({
            title: 'General',
            icon_name: 'preferences-other-symbolic',
        });

        const retentionGroup = new Adw.PreferencesGroup({
            title: 'History Retention Policy',
            description: 'Configure how long clipboard history items are retained before purge.',
        });

        const retentionRow = new Adw.ComboRow({
            title: 'Retention Period',
            model: Gtk.StringList.new(['daily', 'weekly']),
        });

        const currentRetention = settings.get_string('retention-period');
        retentionRow.selected = currentRetention === 'weekly' ? 1 : 0;

        retentionRow.connect('notify::selected', () => {
            const selectedVal = retentionRow.selected === 1 ? 'weekly' : 'daily';
            settings.set_string('retention-period', selectedVal);
        });

        retentionGroup.add(retentionRow);
        page.add(retentionGroup);

        const shortcutGroup = new Adw.PreferencesGroup({
            title: 'Keyboard Shortcuts',
            description: 'Configure keyboard shortcuts to toggle the sidebar panel.',
        });

        const shortcutRow = new Adw.EntryRow({
            title: 'Toggle Sidebar Shortcut',
            show_apply_button: true,
        });

        const currentShortcuts = settings.get_strv('toggle-sidebar-shortcut');
        shortcutRow.text = currentShortcuts.length > 0 ? currentShortcuts[0] : '';

        const updateShortcut = () => {
            const val = shortcutRow.text ? shortcutRow.text.trim() : '';
            if (val.length > 0) {
                settings.set_strv('toggle-sidebar-shortcut', [val]);
            } else {
                settings.set_strv('toggle-sidebar-shortcut', []);
            }
        };

        shortcutRow.connect('apply', updateShortcut);
        shortcutRow.connect('entry-activated', updateShortcut);

        shortcutGroup.add(shortcutRow);
        page.add(shortcutGroup);

        window.add(page);
    }
}
