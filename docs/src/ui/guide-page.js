import {readDisplayPreferences} from './preferences.js';
import {bindGuideNavigation,navigateGuide} from './guide-navigation.js';
import {syncThemeColor} from './theme-color.js';

let storage;
try { storage = window.localStorage; } catch { /* Use the default display settings. */ }
const {theme,fontSize,density} = readDisplayPreferences(storage);
Object.assign(document.documentElement.dataset,{theme,fontSize,density});
syncThemeColor();

const guide = document.querySelector('[data-guide-content]');
bindGuideNavigation(guide);
const followHash = () => navigateGuide(guide, location.hash);
window.addEventListener('hashchange', followHash);
followHash();
