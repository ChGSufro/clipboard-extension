import ModalDialog from 'resource:///org/gnome/shell/ui/modalDialog.js';
import Clutter from 'gi://Clutter';

/**
 * Native confirmation modal dialog for destructive deletion actions.
 */
export class ConfirmDialog extends ModalDialog.ModalDialog {
    constructor({ title, message, onConfirm }) {
        super({ styleClass: 'clipboard-confirm-dialog' });

        this._onConfirm = onConfirm;

        this.setInitialKeyFocus(this);

        this.addButton({
            label: 'Cancel',
            action: () => this.close(),
            key: Clutter.KEY_Escape,
        });

        this.addButton({
            label: 'Delete',
            action: () => {
                this.close();
                if (this._onConfirm) {
                    this._onConfirm();
                }
            },
        });
    }
}
