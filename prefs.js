import { ExtensionPreferences } from 'resource:///org/gnome/Shell/Extensions/js/extension/prefs.js';
import Adw from 'gi://Adw';
import Gtk from 'gi://Gtk';

export default class ClipboardNotesPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();

        const page = new Adw.PreferencesPage({
            title: 'General',
            icon_name: 'preferences-other-symbolic',
        });

        const generalGroup = new Adw.PreferencesGroup({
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

        generalGroup.add(retentionRow);
        page.add(generalGroup);
        window.add(page);
    }
}
