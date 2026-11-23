import GObject from 'gi://GObject';
import Clutter from 'gi://Clutter';
import St from 'gi://St';
import * as ModalDialog from 'resource:///org/gnome/shell/ui/modalDialog.js';
import { i18n } from './i18n.js';

/**
 * Native confirmation modal dialog for destructive deletion actions.
 * Integrated with i18n for dehardcoded button labels.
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

        const contentBox = new St.BoxLayout({
            style_class: 'clipboard-dialog-content',
            vertical: true,
            x_expand: true,
            y_expand: true,
        });

        if (title) {
            const titleLabel = new St.Label({
                text: title,
                style_class: 'clipboard-dialog-title',
            });
            contentBox.add_child(titleLabel);
        }

        if (message) {
            const messageLabel = new St.Label({
                text: message,
                style_class: 'clipboard-dialog-message',
            });
            contentBox.add_child(messageLabel);
        }

        this.contentLayout.add_child(contentBox);

        this.setInitialKeyFocus(this);

        this.addButton({
            label: cancelLabel || i18n.t('dialog.cancel'),
            action: () => {
                this.close();
                this.destroy();
            },
            key: Clutter.KEY_Escape,
        });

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
