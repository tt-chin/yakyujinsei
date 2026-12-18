// UI-LAYOUT-COMBO-01 batch 2 (tasks/LAYOUT_COMBO_BATCH2_PLAN.md D2): note-layout.css adds no base colour; its --note-*
// values derive from the theme tokens, with a softer outline and an --amber bar fill in the dark themes. Each new
// pairing must meet WCAG in all 4 themes (text 4.5:1, non-text 3:1; POC §10.5), resolved through the themes.css model
// with the note-layout :root blocks injected.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {THEME_IDS} from '../docs/src/ui/theme-catalog.js';
import {themeColors,composite,contrastRatio} from './support/theme-colors.mjs';

const read=rel=>readFileSync(new URL('../'+rel,import.meta.url),'utf8').replace(/\r\n/g,'\n');
const themesCss=read('docs/styles/themes.css'),note=read('docs/styles/note-layout.css');
const blocks=[...note.matchAll(/^(:root[^{]*)\{([^}]*)\}/gm)].map(m=>({selector:m[1].trim(),body:m[2]}));
assert.deepEqual(blocks.map(b=>b.selector),[':root',':root[data-theme="night"],:root[data-theme="scoreboard"]'],'note-layout.css :root blocks');
assert.doesNotMatch(note.replace(/\/\*[\s\S]*?\*\//g,''),/#[\da-f]{3,8}\b|rgba?\(|hsla?\(/i,'note-layout.css uses theme tokens only, no colour literal');
const dark=['night','scoreboard'];
let css=themesCss.replace(/^:root \{/m,':root {'+blocks[0].body+';');
for(const theme of dark)css=css.replace(`:root[data-theme="${theme}"] {`,`:root[data-theme="${theme}"] {`+blocks[1].body+';');
const model=themeColors(css);
for(const theme of dark)assert.ok(model.declared(theme)['--note-line'].startsWith('color-mix('),theme+' softer outline injected');
const solid=(theme,name)=>{const c=model.color(theme,'--'+name);return c.alpha<1?composite(c,model.color(theme,'--bg')):c;};
let pairs=0;
for(const theme of THEME_IDS){
  const check=(fg,bg,min,label)=>{const r=contrastRatio(solid(theme,fg),solid(theme,bg));assert.ok(r>=min,`${theme} ${label} ${fg}/${bg}: ${r.toFixed(2)}`);pairs++;};
  check('chalk','panel',4.5,'note body');
  check('dim','panel',4.5,'note period / summary');
  check('dim','bg',4.5,'year heading');
  check('panel','amber',4.5,'★ tag');
  check('bg','amber',4.5,'share image ★ capsule (UI-LAYOUT-COMBO-01 batch 3)');
  check('primary-button-text','primary',4.5,'primary button');
  check('chalk','note-chip',4.5,'ability label');
  check('note-line','bg',3,'card / row outline');
  check('note-fill','panel2',3,'ability bar fill');
}
assert.equal(pairs,THEME_IDS.length*9);
assert.match(note,/\.btn\.main\{border-radius:var\(--radius-lg\);box-shadow:0 4px 12px var\(--shadow-color\);font-weight:900\}/,'2.15.1 primary button rounded-rectangle + soft floating shadow');
assert.match(read('docs/styles/decision-presentation.css'),/#act\[data-event-choice="true"\]>\.btn\.main small\{color:var\(--button-detail\)\}/,'2.15.1 event choice main <small> uses --button-detail over --panel2');
console.log(`note-layout: ${pairs} contrast pairs in ${THEME_IDS.length} themes PASS.`);
