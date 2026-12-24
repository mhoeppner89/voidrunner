import { checkGameUpdate } from './gameUpdates.js';
import { displayMode, installIphoneViewport } from './displayMode.js';
import { isAppleTouchDevice } from './renderWork.js';
import { getLanguage, t } from './i18n.js';
import { uiIcon } from './uiIcons.js';
import { CAREER_FILENAME, exportCareerFile, parseCareerFile, describeCareerImport, restoreCareerFile } from './careerFile.js';
import { INSTALL_REMINDER_KEY } from './storageKeys.js';

const fortnight = 14 * 24 * 60 * 60 * 1000;
const key = (command, label, style = 'secondary') =>
    `<button type="button" class="sx-btn sx-btn-${style}" data-ui-command="${command}">${t(label)}</button>`;

// The existing German INSTALL key means fitting equipment.
const installKey = () => key('install-app', getLanguage() === 'en' ? 'INSTALL' : 'Install app', 'primary');

export function installStripMarkup() {
    return `<aside class="install-strip" hidden>
        <span><strong>${t('PLAY FULL SCREEN')}</strong><span class="install-separator"> · </span>${t('Add Wild Wild Space to your Home Screen')}</span>
        ${key('install-help', 'HOW')}${installKey()}
        <button type="button" data-ui-command="dismiss-install" aria-label="${t('Dismiss reminder')}">×</button>
    </aside>`;
}

// Shown once a new release has finished installing. The running page keeps
// its build until the player restarts; nothing reloads on its own.
export function updateStripMarkup() {
    return `<aside class="install-strip update-strip" hidden role="status">
        <span><strong>${t('UPDATE READY')}</strong><span class="install-separator"> · </span>${t('Restart to play the new version.')}</span>
        ${key('reload-page', 'RESTART', 'primary')}
    </aside>`;
}

export const careerFileKeys = () => key('export-career', 'SAVE CAREER FILE') + key('load-career', 'LOAD CAREER FILE');

export class FullscreenUI {
    constructor(ui) {
        this.ui = ui;
        this.mode = displayMode();
        installIphoneViewport();
        ui.root.classList.toggle('is-standalone', this.mode.standalone);
        this.strip = ui.root.querySelector('.install-strip:not(.update-strip)');
        this.updateStrip = ui.root.querySelector('.update-strip');
        this.checkButton = ui.root.querySelector('.title-check');
        this.checkButton.hidden = this.mode.native || !navigator.serviceWorker;
        this.dialog = ui.root.querySelector('#display-dialog');
        this.input = ui.root.querySelector('#career-file');
        this.input.addEventListener('change', () => void this.readFile());
        this.dialog.addEventListener('close', () => { this.pendingImport = undefined; });
        this.dialog.addEventListener('keydown', event => {
            if (event.key === 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                this.dialog.close();
            }
        });
        if (this.mode.native)
            window.addEventListener('voidrunner-career-save-error', () => this.exportError());
        if (this.mode.native || this.mode.standalone) return;
        try { this.dismissedUntil = Number(localStorage.getItem(INSTALL_REMINDER_KEY)); } catch {}
        window.addEventListener('beforeinstallprompt', event => {
            event.preventDefault();
            this.prompt = event;
            this.sync();
        });
        window.addEventListener('appinstalled', () => {
            this.prompt = undefined;
            this.sync();
        });
    }

    sync() {
        const {native, standalone, iosBrowser, canElementFullscreen} = this.mode;
        const showManual = !native && !standalone && (iosBrowser || canElementFullscreen);
        for (const control of this.ui.root.querySelectorAll('[data-fullscreen-control]'))
            control.hidden = !showManual || (iosBrowser && control.closest('#rotate-notice') !== null);
        const help = this.ui.root.querySelector('.rotation-help');
        if (help) help.hidden = !iosBrowser;
        const auto = this.ui.root.querySelector('[data-fullscreen-auto]');
        if (auto) auto.hidden = !showManual || iosBrowser || !canElementFullscreen;
        this.updateStrip.hidden = !this.updateWaiting;
        this.strip.hidden = this.updateWaiting || native || standalone || (!iosBrowser && !this.prompt) || this.dismissedUntil > Date.now();
        for (const button of this.ui.root.querySelectorAll('[data-ui-command="install-app"]')) button.hidden = !this.prompt;
        this.ui.root.querySelector('.title-actions [data-ui-command="load-career"]').hidden = native || !standalone || this.ui.hasCareerSave;
    }

    async checkUpdate() {
        if (this.checkingUpdate || this.updateWaiting) return;
        const button = this.checkButton, label = button.querySelector('span');
        clearTimeout(this.resetUpdateLabel);
        this.checkingUpdate = true;
        button.disabled = true;
        button.setAttribute('aria-busy', 'true');
        label.textContent = t('Checking…');
        const controller = new AbortController();
        // Worker registration itself has no abort option. Allow a retry
        // even if the browser is still waiting for its script request.
        let timeout;
        const deadline = new Promise((_, reject) => {
            timeout = setTimeout(() => { controller.abort(); reject(new Error('Update timed out')); }, 45000);
        });
        try {
            const ready = await Promise.race([deadline, checkGameUpdate(controller.signal, () => {
                label.textContent = t('Downloading update…');
            })]);
            if (ready) this.updateReady();
            else label.textContent = t('Up to date');
        } catch {
            label.textContent = navigator.onLine ? t('Check failed · Retry') : t('Offline · Retry');
        } finally {
            clearTimeout(timeout);
            this.checkingUpdate = false;
            button.disabled = false;
            button.removeAttribute('aria-busy');
            this.resetUpdateLabel = setTimeout(() => { label.textContent = t('Check for updates'); }, 5000);
        }
    }

    updateReady() {
        this.updateWaiting = true;
        this.sync();
    }

    dismiss() {
        this.dismissedUntil = Date.now() + fortnight;
        try { localStorage.setItem(INSTALL_REMINDER_KEY, String(this.dismissedUntil)); } catch {}
        this.sync();
    }

    async install() {
        const event = this.prompt;
        if (!event) return;
        this.prompt = undefined;
        try {
            await event.prompt();
            await event.userChoice;
        } catch {
            // Some browsers withdraw the prompt when installability changes.
        } finally {
            this.sync();
            if (this.dialog.open) this.dialog.close();
        }
    }

    panel(title, body) {
        this.dialog.innerHTML = `<section class="sx-panel">
            <header class="sx-panel-head"><h2 id="display-heading">${t(title)}</h2>
            ${key('close-display-dialog', 'Back', 'ghost')}</header>${body}</section>`;
        if (!this.dialog.open) this.dialog.showModal();
        this.dialog.querySelector('button').focus({preventScroll: true});
    }

    help() {
        if (this.mode.native || this.mode.standalone) return;
        const steps = [
            ['share', 'Tap Share', 'On newer iOS versions, open the ••• menu first.'],
            ['addHome', 'Choose Add to Home Screen', 'Leave “Open as Web App” on.'],
            ['home', 'Start Wild Wild Space from your Home Screen', ''],
        ];
        const directions = this.mode.iosBrowser
            ? `<ol class="install-steps">${steps.map(([icon, title, detail], i) => `<li>
                ${uiIcon(icon, 22)}<div><strong>${i + 1}. ${t(title)}</strong>${detail ? `<span>${t(detail)}</span>` : ''}</div>
            </li>`).join('')}</ol>`
            : `<div class="install-directions"><p>${t('Install Wild Wild Space and launch it from its app icon.')}</p>
                ${installKey()}</div>`;
        const note = this.mode.iosBrowser ? 'Bring your career along — the Home Screen app keeps its own saves.' : 'Keep a backup of your career and settings.';
        this.panel('PLAY FULL SCREEN', `<div class="install-columns">${directions}
            <div class="install-career">${uiIcon('cargo', 26)}<p>${t(note)}</p>${key('export-career', 'SAVE CAREER FILE')}</div></div>`);
    }

    async exportFile() {
        try {
            this.ui.actions?.checkpointCareer?.();
            const text = exportCareerFile(localStorage);
            if (!text) {
                this.panel('SAVE CAREER FILE', `<p>${t('There is no saved game data yet.')}</p>`);
                return;
            }
            const file = new File([text], CAREER_FILENAME, {type: 'application/json'});
            if (isAppleTouchDevice() && navigator.canShare?.({files: [file]})) {
                try { await navigator.share({files: [file]}); return; }
                catch (error) { if (error.name === 'AbortError') return; }
            }
            // Packaged WebViews do not hand blob download links to a file manager.
            if (this.mode.native && typeof window.VoidrunnerNative.saveCareerFile === 'function') {
                window.VoidrunnerNative.saveCareerFile(text);
                return;
            }
            const url = URL.createObjectURL(file);
            const link = document.createElement('a');
            link.href = url;
            link.download = CAREER_FILENAME;
            this.ui.root.append(link);
            link.click();
            link.remove();
            setTimeout(() => URL.revokeObjectURL(url), 60000);
        } catch {
            this.exportError();
        }
    }

    exportError() {
        this.panel('SAVE CAREER FILE', `<p>${t('The career file could not be saved.')}</p>`);
    }

    async readFile() {
        const file = this.input.files[0];
        this.input.value = '';
        if (!file) return;
        this.pendingImport = undefined;
        try {
            const entries = parseCareerFile(await file.text());
            const {added, replaced} = describeCareerImport(localStorage, entries);
            const row = (label, items) => items.length
                ? `<p><strong>${t(label)}</strong> · ${items.map(item => t(item)).join(', ')}</p>` : '';
            this.panel('LOAD CAREER FILE', `<div class="career-import">
                ${row('Replace on this device', replaced)}${row('Add to this device', added)}
                <p>${t('Load these records and restart Wild Wild Space?')}</p>${key('confirm-import', 'Load and restart', 'primary')}</div>`);
            this.pendingImport = entries;
        } catch {
            this.panel('LOAD CAREER FILE', `<p role="alert">${t('This file is damaged or is not a supported Wild Wild Space career file.')}</p>`);
        }
    }

    confirmImport() {
        if (!this.dialog.open || !this.pendingImport) return;
        try {
            restoreCareerFile(localStorage, this.pendingImport);
        } catch {
            this.panel('LOAD CAREER FILE', `<p role="alert">${t('Could not write saved data on this device.')}</p>`);
            return;
        } finally {
            this.pendingImport = undefined;
        }
        this.ui.actions.restartAfterImport();
    }
}
