import { initializeDisplayPreferences } from './ui/preferences.js';
import { initializeDailySeed } from './ui/daily-seed.js';
import { initializeBoardMenu } from './ui/board-menu.js';
import { initializeInformationDialogs } from './ui/information-dialog.js';
import { initializeBugReportDialog } from './ui/bug-report.js';
import { initializeThemeColor } from './ui/theme-color.js';
import { initializeDialogHistory } from './ui/dialog-history.js';
import { installErrorCapture } from './ui/error-capture.js';

initializeDisplayPreferences();
initializeThemeColor();
const game=await import('./engine/game.js');
await game.initializeBrowserSave();
initializeDailySeed();
initializeBoardMenu();
initializeInformationDialogs();
const bugReport=initializeBugReportDialog({getContext:game.bugReportContext});
initializeDialogHistory();
installErrorCapture({openReport:bugReport?.open});

