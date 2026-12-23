import Clutter from 'gi://Clutter';
import Pango from 'gi://Pango';
import St from 'gi://St';
import { i18n } from './i18n.js';
import { formatRelativeTime } from './utils.js';

export function createButton({ label = '', styleClass = '', checked = false, expand = false, onClick = null }) {
    const btn = new St.Button({
        label,
        style_class: styleClass,
        checked: Boolean(checked),
        x_expand: Boolean(expand),
        can_focus: true,
    });
    if (onClick) btn.connect('clicked', onClick);
    return btn;
}

export function createIconButton({ iconName, styleClass, label = null, iconSize = 14, expand = false, onClick = null }) {
    const btn = new St.Button({
        style_class: styleClass,
        x_expand: Boolean(expand),
        can_focus: true,
    });
    if (label) {
        const box = new St.BoxLayout({
            vertical: false,
            y_align: Clutter.ActorAlign.CENTER,
            x_align: Clutter.ActorAlign.CENTER,
        });
        box.add_child(new St.Icon({
            icon_name: iconName,
            icon_size: iconSize,
            style_class: 'clipboard-btn-icon',
        }));
        box.add_child(new St.Label({ text: label, y_align: Clutter.ActorAlign.CENTER }));
        btn.set_child(box);
    } else {
        btn.set_child(new St.Icon({ icon_name: iconName, icon_size: iconSize }));
    }
    if (onClick) btn.connect('clicked', onClick);
    return btn;
}

export function configureLabelWrap(label, isExpanded) {
    const clText = typeof label.get_clutter_text === 'function'
        ? label.get_clutter_text()
        : label.clutter_text;
    if (!clText) return;
    clText.line_wrap = true;
    clText.line_wrap_mode = Pango.WrapMode.WORD_CHAR;
    clText.ellipsize = isExpanded ? Pango.EllipsizeMode.NONE : Pango.EllipsizeMode.END;
}

export function createCopiedBanner() {
    const banner = new St.BoxLayout({
        style_class: 'clipboard-copied-banner',
        vertical: false,
        visible: false,
    });
    banner.add_child(new St.Icon({
        icon_name: 'emblem-ok-symbolic',
        icon_size: 14,
        style_class: 'clipboard-copied-icon',
    }));
    banner.add_child(new St.Label({
        text: i18n.t('history.copied_label'),
        style_class: 'clipboard-copied-banner-label',
        x_expand: true,
    }));
    banner.add_child(new St.Label({
        text: formatRelativeTime(new Date().toISOString(), i18n.getLanguage()),
        style_class: 'clipboard-copied-banner-time',
    }));
    return banner;
}
