// These are the game's localStorage slots. Controller bindings live in settings.
export const CAREER_KEY = 'void-privateer-save-v1';
export const SETTINGS_KEY = 'void-privateer-settings-v1';
// A reload can rejoin a live squad in this tab only. Never include this in a checkpoint.
export const SQUAD_REJOIN_KEY = 'wild-wild-space-squad-rejoin';
export const SQUAD_RUN_KEY = 'wild-wild-space-squad-run-v1';
export const ARENA_RUN_KEY = 'voidrunner-arena-run-v1';
export const ARENA_RECORD_KEY = 'voidrunner-arena-record-v1';
export const LANGUAGE_KEY = 'voidrunner-lang';
export const INSTALL_REMINDER_KEY = 'voidrunner-install-reminder';
export const PROBE_LANGUAGE_KEY = '__VOID_PRIVATEER_PROBE_LANG__';
export const TURRET_TEST_KEY = 'voidrunner-turret-test-v1';
export const DRONE_TEST_KEY = 'voidrunner-drone-test-v16';
export const REGULARS_TEST_KEY = 'voidrunner-regulars-test-v1';
export const landingPreviewKey = id => `voidrunner-landing-preview-v1-${id}`;
export const inventoryBackupKey = key => `${key}-pre-inventory`;
export const droneBackupKey = key => `${key}-pre-drones`;
