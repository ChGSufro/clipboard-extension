import GObject from 'gi://GObject';
import Clutter from 'gi://Clutter';
import Pango from 'gi://Pango';
import St from 'gi://St';
import * as ModalDialog from 'resource:///org/gnome/shell/ui/modalDialog.js';
import { i18n } from './i18n.js';

/**
 * Native confirmation modal dialog for destructive deletion actions.
 * Styled to match the layered dark palette with a symbolic warning badge.
 */
export const ConfirmDialog = GObject.registerClass(
class ConfirmDialog extends ModalDialog.ModalDialog {
    /**
     * @param {Object} options
     * @param {string} options.title - Dialog title
     * @param {string} options.message - Warning message
     * @param {Function} options.onConfirm - Callback invoked on confirmation
     * @param {string} [options.cancelLabel] - Optional custom cancel label
     * @param {string} [options.confirmLabel] - Optional custom confirm label
     */
    constructor({ title, message, onConfirm, cancelLabel, confirmLabel }) {
        super({ styleClass: 'clipboard-confirm-dialog' });

        this._onConfirm = onConfirm;

        const headerRow = new St.BoxLayout({
            style_class: 'clipboard-dialog-header-row',
            vertical: false,
            x_expand: true,
        });

        const badge = new St.Bin({
            style_class: 'clipboard-dialog-warning-badge',
            y_align: Clutter.ActorAlign.START,
            child: new St.Icon({
                icon_name: 'dialog-warning-symbolic',
                style_class: 'clipboard-dialog-warning-icon',
                icon_size: 20,
            }),
        });
        headerRow.add_child(badge);

        const textCol = new St.BoxLayout({
            style_class: 'clipboard-dialog-content',
            vertical: true,
            x_expand: true,
        });

        if (title) {
            textCol.add_child(new St.Label({
                text: title,
                style_class: 'clipboard-dialog-title',
            }));
        }

        if (message) {
            const messageLabel = new St.Label({
                text: message,
                style_class: 'clipboard-dialog-message',
                x_expand: true,
            });
            const clText = typeof messageLabel.get_clutter_text === 'function'
                ? messageLabel.get_clutter_text()
                : messageLabel.clutter_text;
            if (clText) {
                clText.line_wrap = true;
                clText.line_wrap_mode = Pango.WrapMode.WORD_CHAR;
            }
            textCol.add_child(messageLabel);
        }

        headerRow.add_child(textCol);
        this.contentLayout.add_child(headerRow);
        this.setInitialKeyFocus(this);

        const cancelButton = this.addButton({
            label: cancelLabel || i18n.t('dialog.cancel'),
            action: () => {
                this.close();
                this.destroy();
            },
            key: Clutter.KEY_Escape,
        });
        if (cancelButton && typeof cancelButton.add_style_class_name === 'function') {
            cancelButton.add_style_class_name('clipboard-dialog-cancel-btn');
        }

        const deleteButton = this.addButton({
            label: confirmLabel || i18n.t('dialog.delete'),
            action: () => {
                this.close();
                if (this._onConfirm) {
                    this._onConfirm();
                }
                this.destroy();
            },
        });
        if (deleteButton && typeof deleteButton.add_style_class_name === 'function') {
            deleteButton.add_style_class_name('clipboard-dialog-delete-btn');
        }
    }
});
