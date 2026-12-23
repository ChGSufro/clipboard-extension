/**
 * Internationalization (i18n) module for Clipboard & Notes GNOME Shell Extension.
 * Provides dictionary-based translations with fallback to English and parameter interpolation.
 */

export const TRANSLATIONS = {
    en: {
        // Common / Header
        'app.title': 'Clipboard & Notes',
        'app.search_placeholder': 'Search...',
        'app.search_history_placeholder': 'Search saved clips...',
        'app.search_notes_placeholder': 'Search by title or content...',
        'app.tab_history': 'History',
        'app.tab_notes': 'Notes',
        'app.tab_history_count': 'History ({count})',
        'app.tab_notes_count': 'Notes ({count})',
        'app.open_prefs_tooltip': 'Preferences',
        'app.close_panel_tooltip': 'Close',

        // History Tab
        'history.new_clip_placeholder': 'New clip...',
        'history.add_btn': 'Add',
        'history.clear_btn': 'Clear',
        'history.clear_all_btn': 'Clear all',
        'history.clear_confirm_btn': 'Clear history',
        'history.recent_retention_24h': 'Recent · 24h purge',
        'history.recent_retention_7d': 'Recent · 7d purge',
        'history.empty': 'No history items',
        'history.empty_search': 'No matching clips found',
        'history.clear_dialog_title': 'Clear History',
        'history.clear_dialog_message': 'Delete all clipboard history records?',
        'history.clear_dialog_message_count': '{count} recent clips will be deleted. Your permanent notes and folders will remain intact.',
        'history.delete_dialog_title': 'Delete History Item',
        'history.delete_dialog_message': 'Delete this record?',
        'history.edit_dialog_title': 'Edit clip',
        'history.copied_feedback': 'Copied to clipboard',
        'history.copied_label': 'Copied to clipboard!',
        'history.badge_command': 'Command',
        'history.badge_expanded': 'Expanded',
        'history.expand_btn': 'More',
        'history.collapse_btn': 'Less',
        'history.save_as_note_btn': 'Add as Note',
        'history.saved_as_note_label': 'Saved',
        'history.saved_as_note_osd': 'Saved as note',
        'history.note_already_exists_osd': 'Note already exists',

        // Notes Tab Navigation
        'notes.all_folders': 'All',
        'notes.no_folder': 'No Folder',
        'notes.folder_prefix': 'Folder: {name}',
        'notes.add_note_btn': '+ Note',
        'notes.new_note_btn': 'New note',
        'notes.new_note_header': 'New note',
        'notes.edit_note_header': 'Edit note',
        'notes.copy_btn': 'Copy',
        'notes.save_note_btn': 'Save note',
        'editor.save_btn': 'Save changes',
        'editor.shortcut_hint': 'Ctrl+Enter to save · Esc to cancel',
        'editor.stats': '{lines} lines · {chars} chars',
        'editor.error_empty_clip': 'Clip content cannot be empty',
        'notes.add_folder_btn': '+ Folder',
        'notes.del_folder_btn': 'Del Folder',
        'notes.delete_folder_dialog_title': 'Delete Folder',
        'notes.delete_folder_dialog_message': 'Delete folder and orphan notes?',
        'notes.empty': 'No notes found',
        'notes.empty_search': 'No matching notes found',

        // Folder Form
        'folder_form.placeholder': 'Folder name...',
        'folder_form.save_btn': 'Save',
        'folder_form.error_duplicate': 'Duplicate folder name',

        // Note Form
        'note_form.title_placeholder': 'Title...',
        'note_form.content_placeholder': 'Content (multiline supported)...',
        'note_form.folder_label': 'Folder:',
        'note_form.select_folder_prompt': 'Select folder',
        'note_form.create_btn': 'Create',
        'note_form.update_btn': 'Update',
        'note_form.cancel_btn': 'Cancel',
        'note_form.error_duplicate': 'Duplicate note in folder',
        'note_form.error_empty': 'Note content cannot be empty',
        'note_form.error_folder_not_found': 'Selected folder does not exist',

        // Note Card
        'note_card.untitled': 'Untitled',
        'note_card.delete_dialog_title': 'Delete Note',
        'note_card.delete_dialog_message': 'Delete this note permanently?',

        // Dialog Common
        'dialog.cancel': 'Cancel',
        'dialog.delete': 'Delete',

        // Preferences Window
        'prefs.page_general': 'General',
        'prefs.group_general_title': 'General',
        'prefs.group_retention_title': 'History Retention Policy',
        'prefs.group_retention_desc': 'Configure how long clipboard history items are retained before purge.',
        'prefs.row_retention_title': 'Retention Period',
        'prefs.row_retention_subtitle': 'Automatic hourly purge. Permanent notes are never deleted.',
        'prefs.retention_daily': 'Daily (24 hours)',
        'prefs.retention_weekly': 'Weekly (7 days)',

        'prefs.group_language_title': 'Language',
        'prefs.group_language_desc': 'Select the display language for the user interface.',
        'prefs.row_language_title': 'Display Language',
        'prefs.row_language_subtitle': 'Updates labels and views live without restarting GNOME Shell.',
        'prefs.lang_en': 'English (en)',
        'prefs.lang_es': 'Español (es)',

        'prefs.group_shortcuts_title': 'Keyboard Shortcuts',
        'prefs.group_shortcuts_desc': 'Configure global keybinding to toggle the sidebar panel (supports Alt, Ctrl, Super, Tab, Shift).',
        'prefs.row_toggle_shortcut_title': 'Toggle Sidebar Shortcut',
        'prefs.row_toggle_shortcut_desc': 'Press keys to record or type in entry below',
        'prefs.row_toggle_shortcut_subtitle': 'Press a combination or Esc to cancel recording.',
        'prefs.btn_record_key': 'Record Key',
        'prefs.btn_recording': 'Press keys... (Esc to cancel)',
        'prefs.btn_clear': 'Clear',
        'prefs.label_shortcut_none': 'None',
        'prefs.row_manual_entry_title': 'Manual Accelerator String',
        'prefs.row_manual_entry_hint': 'Manual entry (e.g. ctrl+alt+v)',
        'prefs.error_invalid_shortcut': 'Invalid shortcut syntax',
    },
    es: {
        // Common / Header
        'app.title': 'Portapapeles y Notas',
        'app.search_placeholder': 'Buscar...',
        'app.search_history_placeholder': 'Buscar clips guardados...',
        'app.search_notes_placeholder': 'Buscar por título o contenido...',
        'app.tab_history': 'Historial',
        'app.tab_notes': 'Notas',
        'app.tab_history_count': 'Historial ({count})',
        'app.tab_notes_count': 'Notas ({count})',
        'app.open_prefs_tooltip': 'Preferencias',
        'app.close_panel_tooltip': 'Cerrar',

        // History Tab
        'history.new_clip_placeholder': 'Nuevo clip...',
        'history.add_btn': 'Agregar',
        'history.clear_btn': 'Limpiar',
        'history.clear_all_btn': 'Limpiar todo',
        'history.clear_confirm_btn': 'Limpiar historial',
        'history.recent_retention_24h': 'Recientes · Purga 24h',
        'history.recent_retention_7d': 'Recientes · Purga 7d',
        'history.empty': 'No hay elementos en el historial',
        'history.empty_search': 'No se encontraron clips que coincidan',
        'history.clear_dialog_title': 'Limpiar Historial',
        'history.clear_dialog_message': '¿Eliminar todos los registros del historial?',
        'history.clear_dialog_message_count': 'Se eliminarán los {count} clips recientes del historial. Tus notas permanentes y carpetas permanecerán intactas.',
        'history.delete_dialog_title': 'Eliminar Elemento del Historial',
        'history.delete_dialog_message': '¿Eliminar este registro?',
        'history.edit_dialog_title': 'Editar clip',
        'history.copied_feedback': 'Copiado al portapapeles',
        'history.copied_label': '¡Copiado al portapapeles!',
        'history.badge_command': 'Comando',
        'history.badge_expanded': 'Expandido',
        'history.expand_btn': 'Más',
        'history.collapse_btn': 'Menos',
        'history.save_as_note_btn': '+ Nota',
        'history.saved_as_note_label': 'Guardada',
        'history.saved_as_note_osd': 'Guardado como nota',
        'history.note_already_exists_osd': 'La nota ya existe',

        // Notes Tab Navigation
        'notes.all_folders': 'Todas',
        'notes.no_folder': 'Sin carpeta',
        'notes.folder_prefix': 'Carpeta: {name}',
        'notes.add_note_btn': '+ Nota',
        'notes.new_note_btn': 'Nueva nota',
        'notes.new_note_header': 'Nueva nota',
        'notes.edit_note_header': 'Editar nota',
        'notes.copy_btn': 'Copiar',
        'notes.save_note_btn': 'Guardar nota',
        'editor.save_btn': 'Guardar cambios',
        'editor.shortcut_hint': 'Ctrl+Enter para guardar · Esc para cancelar',
        'editor.stats': '{lines} líneas · {chars} caracteres',
        'editor.error_empty_clip': 'El contenido del clip no puede estar vacío',
        'notes.add_folder_btn': '+ Carpeta',
        'notes.del_folder_btn': 'Eliminar Carpeta',
        'notes.delete_folder_dialog_title': 'Eliminar Carpeta',
        'notes.delete_folder_dialog_message': '¿Eliminar carpeta y desvincular notas?',
        'notes.empty': 'No se encontraron notas',
        'notes.empty_search': 'No se encontraron notas que coincidan',

        // Folder Form
        'folder_form.placeholder': 'Nombre de la carpeta...',
        'folder_form.save_btn': 'Guardar',
        'folder_form.error_duplicate': 'Nombre de carpeta duplicado',

        // Note Form
        'note_form.title_placeholder': 'Título...',
        'note_form.content_placeholder': 'Contenido (multilínea soportada)...',
        'note_form.folder_label': 'Carpeta:',
        'note_form.select_folder_prompt': 'Seleccionar carpeta',
        'note_form.create_btn': 'Crear',
        'note_form.update_btn': 'Actualizar',
        'note_form.cancel_btn': 'Cancelar',
        'note_form.error_duplicate': 'Nota duplicada en la carpeta',
        'note_form.error_empty': 'El contenido de la nota no puede estar vacío',
        'note_form.error_folder_not_found': 'La carpeta seleccionada no existe',

        // Note Card
        'note_card.untitled': 'Sin título',
        'note_card.delete_dialog_title': 'Eliminar Nota',
        'note_card.delete_dialog_message': '¿Eliminar esta nota permanentemente?',

        // Dialog Common
        'dialog.cancel': 'Cancelar',
        'dialog.delete': 'Eliminar',

        // Preferences Window
        'prefs.page_general': 'General',
        'prefs.group_general_title': 'General',
        'prefs.group_retention_title': 'Política de Retención del Historial',
        'prefs.group_retention_desc': 'Configura cuánto tiempo se retienen los elementos del historial antes de eliminarse.',
        'prefs.row_retention_title': 'Período de Retención',
        'prefs.row_retention_subtitle': 'Purga automática cada hora. Las notas permanentes no se eliminan.',
        'prefs.retention_daily': 'Diario (24 horas)',
        'prefs.retention_weekly': 'Semanal (7 días)',

        'prefs.group_language_title': 'Idioma',
        'prefs.group_language_desc': 'Selecciona el idioma de visualización de la interfaz.',
        'prefs.row_language_title': 'Idioma de la Interfaz',
        'prefs.row_language_subtitle': 'Actualiza etiquetas y vistas en vivo sin reiniciar GNOME Shell.',
        'prefs.lang_en': 'English (en)',
        'prefs.lang_es': 'Español (es)',

        'prefs.group_shortcuts_title': 'Atajos de Teclado',
        'prefs.group_shortcuts_desc': 'Configura la combinación global para alternar el panel lateral (soporta Alt, Ctrl, Super, Tab, Shift).',
        'prefs.row_toggle_shortcut_title': 'Atajo para Alternar Panel',
        'prefs.row_toggle_shortcut_desc': 'Presiona teclas para grabar o escribe en el campo inferior',
        'prefs.row_toggle_shortcut_subtitle': 'Pulsa una combinación o Esc para cancelar la grabación.',
        'prefs.btn_record_key': 'Grabar Tecla',
        'prefs.btn_recording': 'Presiona teclas... (Esc para cancelar)',
        'prefs.btn_clear': 'Limpiar',
        'prefs.label_shortcut_none': 'Ninguno',
        'prefs.row_manual_entry_title': 'Cadena de Acelerador Manual',
        'prefs.row_manual_entry_hint': 'Entrada manual (ej. ctrl+alt+v)',
        'prefs.error_invalid_shortcut': 'Sintaxis de atajo inválida',
    },
};

/**
 * Pure function to retrieve translation with fallback and parameter interpolation.
 *
 * @param {string} key
 * @param {string} [lang='en']
 * @param {Object} [params={}]
 * @returns {string}
 */
export function getTranslation(key, lang = 'en', params = {}) {
    if (!key || typeof key !== 'string') {
        return '';
    }

    const dict = TRANSLATIONS[lang] || TRANSLATIONS['en'];
    let text = dict ? dict[key] : undefined;

    if (text === undefined && lang !== 'en') {
        text = TRANSLATIONS['en'] ? TRANSLATIONS['en'][key] : undefined;
    }

    if (text === undefined) {
        text = key;
    }

    if (params && typeof params === 'object') {
        for (const [pKey, pVal] of Object.entries(params)) {
            text = text.replace(new RegExp(`\\{${pKey}\\}`, 'g'), String(pVal));
        }
    }

    return text;
}

/**
 * Centralized I18n Manager with Gio.Settings binding and reactivity.
 */
export class I18nManager {
    constructor(initialLanguage = 'en') {
        this._language = initialLanguage === 'es' ? 'es' : 'en';
        this._listeners = new Set();
        this._settings = null;
        this._settingsChangedId = 0;
    }

    getLanguage() {
        return this._language;
    }

    setLanguage(lang) {
        const normalized = lang === 'es' ? 'es' : 'en';
        if (this._language !== normalized) {
            this._language = normalized;
            this._notifyListeners();
        }
    }

    t(key, params = {}) {
        return getTranslation(key, this._language, params);
    }

    addListener(callback) {
        if (typeof callback === 'function') {
            this._listeners.add(callback);
        }
    }

    removeListener(callback) {
        this._listeners.delete(callback);
    }

    _notifyListeners() {
        for (const listener of this._listeners) {
            try {
                listener(this._language);
            } catch (err) {
                console.error(`[i18n] Error in listener callback: ${err.message}`);
            }
        }
    }

    bindSettings(settings) {
        if (!settings) return;
        this.unbindSettings();

        this._settings = settings;
        try {
            const currentLang = settings.get_string('language');
            if (currentLang) {
                this.setLanguage(currentLang);
            }
        } catch (_) {}

        this._settingsChangedId = settings.connect('changed::language', () => {
            try {
                const updated = settings.get_string('language');
                this.setLanguage(updated);
            } catch (_) {}
        });
    }

    unbindSettings() {
        if (this._settings && this._settingsChangedId) {
            this._settings.disconnect(this._settingsChangedId);
            this._settingsChangedId = 0;
            this._settings = null;
        }
    }
}

export const i18n = new I18nManager('en');
