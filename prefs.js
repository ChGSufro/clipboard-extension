import { ExtensionPreferences } from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';
import Adw from 'gi://Adw';
import Gtk from 'gi://Gtk';
import Gdk from 'gi://Gdk';
import { i18n } from './src/i18n.js';

/**
 * Normalizes user-entered accelerator strings (e.g. 'ctrl+alt+v', 'Super+V')
 * to standard GTK accelerator notation (<Control><Alt>v, <Super>v).
 *
 * @param {string} str
 * @returns {string|null}
 */
export function normalizeAccelerator(str) {
    if (!str || typeof str !== 'string') return '';
    let formatted = str.trim();
    if (formatted.length === 0) return '';

    if (!formatted.includes('<')) {
        const parts = formatted.split('+').map(p => p.trim());
        const key = parts.pop();
        const mods = parts.map(m => {
            const low = m.toLowerCase();
            if (low === 'ctrl' || low === 'control') return '<Control>';
            if (low === 'alt') return '<Alt>';
            if (low === 'shift') return '<Shift>';
            if (low === 'super' || low === 'win' || low === 'meta') return '<Super>';
            return `<${m}>`;
        }).join('');
        formatted = mods + key;
    }

    const [ok, keyval, mods] = Gtk.accelerator_parse(formatted);
    return ok ? Gtk.accelerator_name(keyval, mods) : null;
}

export default class ClipboardNotesPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();
        i18n.bindSettings(settings);

        const page = new Adw.PreferencesPage({
            title: i18n.t('prefs.page_general'),
            icon_name: 'preferences-other-symbolic',
        });

        // --- Group 1: Display Language ---
        const languageGroup = new Adw.PreferencesGroup({
            title: i18n.t('prefs.group_language_title'),
            description: i18n.t('prefs.group_language_desc'),
        });

        const languageRow = new Adw.ComboRow({
            title: i18n.t('prefs.row_language_title'),
            model: Gtk.StringList.new([
                i18n.t('prefs.lang_en'),
                i18n.t('prefs.lang_es'),
            ]),
        });

        const currentLang = settings.get_string('language');
        languageRow.selected = currentLang === 'es' ? 1 : 0;

        languageRow.connect('notify::selected', () => {
            const selectedLang = languageRow.selected === 1 ? 'es' : 'en';
            settings.set_string('language', selectedLang);
            i18n.setLanguage(selectedLang);
        });

        languageGroup.add(languageRow);
        page.add(languageGroup);

        // --- Group 2: History Retention Policy ---
        const retentionGroup = new Adw.PreferencesGroup({
            title: i18n.t('prefs.group_retention_title'),
            description: i18n.t('prefs.group_retention_desc'),
        });

        const retentionRow = new Adw.ComboRow({
            title: i18n.t('prefs.row_retention_title'),
            model: Gtk.StringList.new([
                i18n.t('prefs.retention_daily'),
                i18n.t('prefs.retention_weekly'),
            ]),
        });

        const currentRetention = settings.get_string('retention-period');
        retentionRow.selected = currentRetention === 'weekly' ? 1 : 0;

        retentionRow.connect('notify::selected', () => {
            const selectedVal = retentionRow.selected === 1 ? 'weekly' : 'daily';
            settings.set_string('retention-period', selectedVal);
        });

        retentionGroup.add(retentionRow);
        page.add(retentionGroup);

        // --- Group 3: Keyboard Shortcuts ---
        const shortcutGroup = new Adw.PreferencesGroup({
            title: i18n.t('prefs.group_shortcuts_title'),
            description: i18n.t('prefs.group_shortcuts_desc'),
        });

        const shortcutActionRow = new Adw.ActionRow({
            title: i18n.t('prefs.row_toggle_shortcut_title'),
            subtitle: i18n.t('prefs.row_toggle_shortcut_desc'),
        });

        const shortcutLabel = new Gtk.ShortcutLabel({
            disabled_text: i18n.t('prefs.label_shortcut_none'),
            valign: Gtk.Align.CENTER,
        });

        const currentShortcuts = settings.get_strv('toggle-sidebar-shortcut');
        const initialShortcut = currentShortcuts.length > 0 ? currentShortcuts[0] : '';
        shortcutLabel.accelerator = initialShortcut;

        const recordBtn = new Gtk.Button({
            label: i18n.t('prefs.btn_record_key'),
            valign: Gtk.Align.CENTER,
            css_classes: ['suggested-action'],
        });

        const clearBtn = new Gtk.Button({
            label: i18n.t('prefs.btn_clear'),
            valign: Gtk.Align.CENTER,
            css_classes: ['destructive-action'],
        });

        // Key recording controller attached to the preferences window
        let isRecording = false;
        const keyController = new Gtk.EventControllerKey();

        keyController.connect('key-pressed', (controller, keyval, keycode, state) => {
            if (!isRecording) return Gdk.EVENT_PROPAGATE;

            const mask = state & Gtk.accelerator_get_default_mod_mask();

            if (keyval === Gdk.KEY_Escape && mask === 0) {
                isRecording = false;
                recordBtn.label = i18n.t('prefs.btn_record_key');
                recordBtn.css_classes = ['suggested-action'];
                return Gdk.EVENT_STOP;
            }

            if (keyval === Gdk.KEY_Control_L || keyval === Gdk.KEY_Control_R ||
                keyval === Gdk.KEY_Alt_L || keyval === Gdk.KEY_Alt_R ||
                keyval === Gdk.KEY_Shift_L || keyval === Gdk.KEY_Shift_R ||
                keyval === Gdk.KEY_Super_L || keyval === Gdk.KEY_Super_R ||
                keyval === Gdk.KEY_Meta_L || keyval === Gdk.KEY_Meta_R) {
                return Gdk.EVENT_PROPAGATE;
            }

            const accelName = Gtk.accelerator_name(keyval, mask);
            if (accelName) {
                settings.set_strv('toggle-sidebar-shortcut', [accelName]);
                shortcutLabel.accelerator = accelName;
                manualEntryRow.text = accelName;
            }

            isRecording = false;
            recordBtn.label = i18n.t('prefs.btn_record_key');
            recordBtn.css_classes = ['suggested-action'];
            return Gdk.EVENT_STOP;
        });

        window.add_controller(keyController);

        recordBtn.connect('clicked', () => {
            if (isRecording) {
                isRecording = false;
                recordBtn.label = i18n.t('prefs.btn_record_key');
                recordBtn.css_classes = ['suggested-action'];
            } else {
                isRecording = true;
                recordBtn.label = i18n.t('prefs.btn_recording');
                recordBtn.css_classes = ['accent'];
            }
        });

        clearBtn.connect('clicked', () => {
            settings.set_strv('toggle-sidebar-shortcut', []);
            shortcutLabel.accelerator = '';
            manualEntryRow.text = '';
            if (isRecording) {
                isRecording = false;
                recordBtn.label = i18n.t('prefs.btn_record_key');
                recordBtn.css_classes = ['suggested-action'];
            }
        });

        shortcutActionRow.add_suffix(shortcutLabel);
        shortcutActionRow.add_suffix(recordBtn);
        shortcutActionRow.add_suffix(clearBtn);
        shortcutGroup.add(shortcutActionRow);

        // Advanced Manual Entry with auto-normalization
        const manualEntryRow = new Adw.EntryRow({
            title: i18n.t('prefs.row_manual_entry_title'),
            text: initialShortcut,
            show_apply_button: true,
        });

        const applyManualShortcut = () => {
            const raw = manualEntryRow.text ? manualEntryRow.text.trim() : '';
            if (!raw) {
                settings.set_strv('toggle-sidebar-shortcut', []);
                shortcutLabel.accelerator = '';
                return;
            }
            const normalized = normalizeAccelerator(raw);
            if (normalized) {
                settings.set_strv('toggle-sidebar-shortcut', [normalized]);
                shortcutLabel.accelerator = normalized;
                manualEntryRow.text = normalized;
            } else {
                manualEntryRow.text = i18n.t('prefs.error_invalid_shortcut');
            }
        };

        manualEntryRow.connect('apply', applyManualShortcut);
        manualEntryRow.connect('entry-activated', applyManualShortcut);

        shortcutGroup.add(manualEntryRow);
        page.add(shortcutGroup);

        window.add(page);
    }
}
