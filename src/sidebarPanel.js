import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { i18n } from './i18n.js';
import {
    deriveNoteTitleFromContent, filterHistoryItems, filterNotes,
    formatRelativeTime, formatShortcutDisplay, getFolderBadgeVariant,
    getTextStats, isAcceptableMimeType, isCommandLike, isMarkdownHeading, truncateText,
} from './utils.js';
import { HistoryView } from './historyView.js';
import { NotesView } from './notesView.js';

export {
    deriveNoteTitleFromContent, filterHistoryItems, filterNotes,
    formatRelativeTime, formatShortcutDisplay, getFolderBadgeVariant,
    getTextStats, isAcceptableMimeType, isCommandLike, isMarkdownHeading, truncateText,
};
export const filterHistory = filterHistoryItems;

const PANEL_WIDTH = 380;
const SLIDE_IN_MS = 220;
const SLIDE_OUT_MS = 160;
const COPY_FEEDBACK_MS = 1200;

function addChromeActor(actor) {
    if (Main?.layoutManager?.addChrome) Main.layoutManager.addChrome(actor, { affectsStruts: false, trackFullscreen: false });
    else if (Main?.layoutManager?.uiGroup) Main.layoutManager.uiGroup.add_child(actor);
}

function removeChromeActor(actor) {
    if (Main?.layoutManager?.removeChrome) Main.layoutManager.removeChrome(actor);
    actor.destroy();
}

export class SidebarPanel {
    constructor({ extension, settings, storageManager, clipboardMonitor, onDataChanged = null }) {
        this._extension = extension;
        this._settings = settings;
        this._storageManager = storageManager;
        this._clipboardMonitor = clipboardMonitor;
        this._onDataChanged = onDataChanged;
        this._isVisible = false;
        this._currentTab = 'history';
        this._searchQuery = '';
        this._activeTimeouts = new Set();

        const viewDeps = {
            settings: this._settings,
            storageManager: this._storageManager,
            onCopyFeedback: (card, text, banner) => this._triggerCopyFeedback(card, text, banner),
            onRefreshRequested: () => this._refreshContent(),
            onDataChanged: () => this._onDataChanged?.(),
        };
        this._historyView = new HistoryView(viewDeps);
        this._notesView = new NotesView(viewDeps);

        i18n.bindSettings(this._settings);
        this._onLanguageChanged = () => { this._updateStaticLabels(); this._refreshContent(); };
        i18n.addListener(this._onLanguageChanged);
        this._shortcutChangedId = this._settings?.connect('changed::toggle-sidebar-shortcut', () => this._updateShortcutBadge()) || 0;
        this._overviewShowingId = Main?.overview?.connect('showing', () => this.hide()) || 0;
        this._buildUi();
    }

    toggle() {
        if (this._isVisible) this.hide();
        else this.show();
    }

    refresh() {
        if (this._isVisible) this._refreshContent();
    }

    _getActiveMonitorIndex() {
        return typeof global?.display?.get_current_monitor === 'function'
            ? global.display.get_current_monitor()
            : (Main.layoutManager.primaryIndex ?? 0);
    }

    show() {
        if (!this._container) return;
        const monIdx = this._getActiveMonitorIndex();
        const wa = Main.layoutManager.getWorkAreaForMonitor(monIdx);
        const mon = Main.layoutManager.monitors?.[monIdx];
        if (wa) {
            if (this._backdrop) {
                const bx = mon ? mon.x : wa.x;
                const bw = mon ? mon.width : wa.width;
                const bh = mon ? (mon.y + mon.height - wa.y) : wa.height;
                this._backdrop.set_position(bx, wa.y);
                this._backdrop.set_size(bw, bh);
                this._backdrop.show();
            }
            this._container.set_position(wa.x + wa.width - PANEL_WIDTH, wa.y);
            this._container.set_size(PANEL_WIDTH, wa.height);
        }
        this._updateShortcutBadge();
        this._updateStaticLabels();
        this._refreshContent();
        this._container.remove_all_transitions();
        this._container.translation_x = PANEL_WIDTH;
        this._container.opacity = 0;
        this._container.show();
        this._isVisible = true;
        this._container.ease({
            translation_x: 0, opacity: 255, duration: SLIDE_IN_MS, mode: Clutter.AnimationMode.EASE_OUT_QUAD,
            onComplete: () => {
                if (this._isVisible) {
                    this._container.translation_x = 0;
                    this._container.queue_redraw();
                    this._searchEntry?.grab_key_focus?.();
                }
            },
        });
    }

    hide() {
        if (!this._container || !this._isVisible) return;
        this._isVisible = false;
        this._backdrop?.hide();
        this._container.remove_all_transitions();
        this._container.ease({
            translation_x: PANEL_WIDTH, opacity: 0, duration: SLIDE_OUT_MS, mode: Clutter.AnimationMode.EASE_IN_QUAD,
            onComplete: () => {
                if (!this._isVisible && this._container) {
                    this._container.hide();
                    this._container.translation_x = 0;
                    this._container.opacity = 255;
                }
            },
        });
    }

    destroy() {
        if (this._onLanguageChanged) { i18n.removeListener(this._onLanguageChanged); this._onLanguageChanged = null; }
        if (this._shortcutChangedId && this._settings) { this._settings.disconnect(this._shortcutChangedId); this._shortcutChangedId = 0; }
        if (this._overviewShowingId && Main?.overview) { Main.overview.disconnect(this._overviewShowingId); this._overviewShowingId = 0; }
        for (const tid of this._activeTimeouts) GLib.Source.remove(tid);
        this._activeTimeouts.clear();
        this._historyView?.destroy();
        if (this._container) { this._container.remove_all_transitions(); removeChromeActor(this._container); this._container = null; }
        if (this._backdrop) { removeChromeActor(this._backdrop); this._backdrop = null; }
    }

    _triggerCopyFeedback(card, text, copiedBanner) {
        this._clipboardMonitor.copyText(text);
        card?.add_style_class_name?.('clipboard-card-copied');
        copiedBanner?.show?.();
        try {
            Main?.osdWindowManager?.show?.(-1, Gio.ThemedIcon.new('emblem-ok-symbolic'), i18n.t('history.copied_feedback'), null);
        } catch (_) {}
        const tid = GLib.timeout_add(GLib.PRIORITY_DEFAULT, COPY_FEEDBACK_MS, () => {
            this._activeTimeouts.delete(tid);
            try {
                if (card?.get_parent?.()) card.remove_style_class_name('clipboard-card-copied');
                if (copiedBanner?.get_parent?.()) copiedBanner.hide();
            } catch (_) {}
            return GLib.SOURCE_REMOVE;
        });
        this._activeTimeouts.add(tid);
    }

    _updateShortcutBadge() {
        if (!this._shortcutBadge || !this._settings) return;
        try {
            const shortcuts = this._settings.get_strv('toggle-sidebar-shortcut');
            const label = shortcuts?.length > 0 ? formatShortcutDisplay(shortcuts[0]) : '';
            this._shortcutBadge.text = label;
            this._shortcutBadge.visible = Boolean(label);
        } catch (_) {
            this._shortcutBadge.visible = false;
        }
    }

    _updateStaticLabels() {
        if (this._titleLbl) this._titleLbl.text = i18n.t('app.title');
        if (this._searchEntry) {
            this._searchEntry.hint_text = i18n.t(
                this._currentTab === 'history' ? 'app.search_history_placeholder' : 'app.search_notes_placeholder'
            );
        }
        this._updateTabCounts();
    }

    _updateTabCounts() {
        if (this._histBtn) this._histBtn.label = i18n.t('app.tab_history_count', { count: this._storageManager.getHistory().length });
        if (this._notesBtn) this._notesBtn.label = i18n.t('app.tab_notes_count', { count: this._storageManager.getNotes().length });
    }

    _buildHeader() {
        const header = new St.BoxLayout({ style_class: 'clipboard-sidebar-header', vertical: false });
        header.add_child(new St.Icon({ icon_name: 'edit-paste-symbolic', icon_size: 18, style_class: 'clipboard-header-icon', y_align: Clutter.ActorAlign.CENTER }));
        this._titleLbl = new St.Label({ text: i18n.t('app.title'), style_class: 'clipboard-title-label', x_expand: true, y_align: Clutter.ActorAlign.CENTER });
        this._shortcutBadge = new St.Label({ style_class: 'clipboard-shortcut-badge', y_align: Clutter.ActorAlign.CENTER, visible: false });
        const prefsBtn = new St.Button({
            style_class: 'clipboard-header-icon-btn', can_focus: true,
            child: new St.Icon({ icon_name: 'preferences-system-symbolic', icon_size: 16 }),
        });
        prefsBtn.connect('clicked', () => { this.hide(); this._extension?.openPreferences?.(); });
        const closeBtn = new St.Button({
            style_class: 'clipboard-header-icon-btn', can_focus: true,
            child: new St.Icon({ icon_name: 'window-close-symbolic', icon_size: 16 }),
        });
        closeBtn.connect('clicked', () => this.hide());
        [this._titleLbl, this._shortcutBadge, prefsBtn, closeBtn].forEach(w => header.add_child(w));
        this._updateShortcutBadge();
        return header;
    }

    _buildSearchBar() {
        const wrap = new St.BoxLayout({ style_class: 'clipboard-search-box', vertical: false });
        wrap.add_child(new St.Icon({ icon_name: 'edit-find-symbolic', icon_size: 15, style_class: 'clipboard-search-icon', y_align: Clutter.ActorAlign.CENTER }));
        this._searchEntry = new St.Entry({ hint_text: i18n.t('app.search_history_placeholder'), style_class: 'clipboard-search-entry', can_focus: true, x_expand: true });
        this._searchHint = new St.Label({ text: '/', style_class: 'clipboard-search-hint', y_align: Clutter.ActorAlign.CENTER });
        this._clearSearchBtn = new St.Button({
            style_class: 'clipboard-search-clear-btn', can_focus: true, visible: false,
            child: new St.Icon({ icon_name: 'edit-clear-symbolic', icon_size: 14 }),
        });
        this._clearSearchBtn.connect('clicked', () => { this._searchEntry.set_text(''); this._searchEntry.grab_key_focus?.(); });
        this._searchEntry.connect('notify::text', () => {
            this._searchQuery = this._searchEntry.get_text() || '';
            const hasQuery = this._searchQuery.length > 0;
            this._clearSearchBtn.visible = hasQuery;
            this._searchHint.visible = !hasQuery;
            this._refreshContent();
        });
        [this._searchEntry, this._searchHint, this._clearSearchBtn].forEach(w => wrap.add_child(w));
        return wrap;
    }

    _buildTabs() {
        const tabsBox = new St.BoxLayout({ style_class: 'clipboard-tabs-box', vertical: false });
        this._histBtn = new St.Button({ label: i18n.t('app.tab_history_count', { count: 0 }), style_class: 'clipboard-tab-button', can_focus: true, x_expand: true, checked: true });
        this._notesBtn = new St.Button({ label: i18n.t('app.tab_notes_count', { count: 0 }), style_class: 'clipboard-tab-button', can_focus: true, x_expand: true, checked: false });
        this._histBtn.connect('clicked', () => this._switchTab('history'));
        this._notesBtn.connect('clicked', () => this._switchTab('notes'));
        tabsBox.add_child(this._histBtn);
        tabsBox.add_child(this._notesBtn);
        return tabsBox;
    }

    _switchTab(tab) {
        if (this._currentTab === tab) return;
        this._currentTab = tab;
        this._histBtn.checked = tab === 'history';
        this._notesBtn.checked = tab === 'notes';
        this._updateStaticLabels();
        this._refreshContent();
    }

    _handleCapturedKeyEvent(_actor, event) {
        if (event.type() !== Clutter.EventType.KEY_PRESS) return Clutter.EVENT_PROPAGATE;
        const sym = event.get_key_symbol();
        const isCtrl = (event.get_state() & Clutter.ModifierType.CONTROL_MASK) !== 0;
        if (sym === Clutter.KEY_Escape) {
            if (this._currentTab === 'notes' && this._notesView.cancelActiveForms()) return Clutter.EVENT_STOP;
            if (this._searchQuery.length > 0) { this._searchEntry.set_text(''); return Clutter.EVENT_STOP; }
            this.hide();
            return Clutter.EVENT_STOP;
        }
        if ((isCtrl && (sym === Clutter.KEY_f || sym === Clutter.KEY_F)) ||
            (sym === Clutter.KEY_slash && !(global.stage?.get_key_focus?.() instanceof Clutter.Text))) {
            this._searchEntry?.grab_key_focus?.();
            return Clutter.EVENT_STOP;
        }
        return Clutter.EVENT_PROPAGATE;
    }

    _buildUi() {
        this._backdrop = new St.Widget({ style_class: 'clipboard-backdrop', reactive: true, visible: false });
        this._backdrop.connect('button-press-event', () => { this.hide(); return Clutter.EVENT_STOP; });
        this._container = new St.BoxLayout({ style_class: 'clipboard-sidebar-panel', vertical: true, reactive: true, visible: false, clip_to_allocation: true });
        this._container.connect('captured-event', (a, ev) => this._handleCapturedKeyEvent(a, ev));
        this._container.add_child(this._buildHeader());
        const controls = new St.BoxLayout({ style_class: 'clipboard-controls-section', vertical: true });
        controls.add_child(this._buildSearchBar());
        controls.add_child(this._buildTabs());
        this._container.add_child(controls);
        this._scrollArea = new St.ScrollView({
            style_class: 'clipboard-scroll-area',
            hscrollbar_policy: St.PolicyType.NEVER,
            vscrollbar_policy: St.PolicyType.AUTOMATIC,
            y_expand: true,
            clip_to_allocation: true,
        });
        const vadj = this._scrollArea.vadjustment ?? this._scrollArea.get_vscroll_bar?.()?.get_adjustment?.();
        vadj?.connect?.('notify::value', () => this._container?.queue_redraw());
        this._itemsBox = new St.BoxLayout({ vertical: true, style_class: 'clipboard-content-box' });
        this._scrollArea.set_child(this._itemsBox);
        this._container.add_child(this._scrollArea);
        addChromeActor(this._backdrop);
        addChromeActor(this._container);
    }

    _refreshContent() {
        if (!this._itemsBox) return;
        this._updateTabCounts();
        this._itemsBox.destroy_all_children();
        if (this._currentTab === 'history') this._historyView.render(this._itemsBox, this._searchQuery);
        else this._notesView.render(this._itemsBox, this._searchQuery);
    }
}
