import { initializeDisplayPreferences } from './ui/preferences.js';
import { initializeBoardMenu } from './ui/board-menu.js';
import { initializeInformationDialogs } from './ui/information-dialog.js';
import { initializeBugReportDialog } from './ui/bug-report.js';

initializeDisplayPreferences();
const game=await import('./engine/game.js');
await game.initializeBrowserSave();
initializeBoardMenu();
initializeInformationDialogs();
initializeBugReportDialog({getContext:game.bugReportContext});

