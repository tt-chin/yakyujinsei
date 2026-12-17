// UX-MOBILE-01 I-1 batch 1: pinch zoom allowed, theme-color wiring and the Web App Manifest.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=file=>readFileSync(new URL('../'+file,import.meta.url));
const text=file=>read(file).toString('utf8').replaceAll('\r\n','\n');
let checks=0;
const check=(name,fn)=>{fn();checks++;console.log('PASS',name);};

const html=text('docs/index.html'),guide=text('docs/guide.html');
const viewport=page=>page.match(/<meta name="viewport" content="([^"]*)">/)?.[1];

check('viewport allows pinch zoom on the game and guide pages',()=>{
  for(const [name,page] of [['index',html],['guide',guide]]){
    assert.equal((page.match(/<meta name="viewport"/g)||[]).length,1,name+': exactly one viewport meta');
    const content=viewport(page);
    assert.ok(content,name+': viewport meta present');
    assert.match(content,/width=device-width/,name+': device width');
    assert.doesNotMatch(content,/maximum-scale|user-scalable/i,name+': zoom is not limited');
  }
});

check('both pages start with the standard theme-color',()=>{
  for(const page of [html,guide])assert.equal((page.match(/<meta name="theme-color" content="#fff8f8">/g)||[]).length,1);
});

check('theme-color follows the display theme from main.js and the guide page',()=>{
  const main=text('docs/src/main.js'),guidePage=text('docs/src/ui/guide-page.js');
  assert.match(main,/import \{ initializeThemeColor \} from '\.\/ui\/theme-color\.js';/);
  assert.match(main,/initializeDisplayPreferences\(\);\ninitializeThemeColor\(\);\nconst game=await import/);
  assert.match(guidePage,/Object\.assign\(document\.documentElement\.dataset,\{theme,fontSize,density\}\);\nsyncThemeColor\(\);/);
});

const manifest=JSON.parse(text('docs/manifest.webmanifest'));
check('index links the manifest once',()=>{
  assert.equal((html.match(/<link rel="manifest" href="\.\/manifest\.webmanifest">/g)||[]).length,1);
  assert.doesNotMatch(guide,/rel="manifest"/,'guide is not a separate app entry');
});

check('manifest fields',()=>{
  assert.deepEqual(Object.keys(manifest).sort(),['background_color','display','icons','lang','name','scope','short_name','start_url','theme_color']);
  assert.equal(manifest.name,'野球人生シミュレーター');
  assert.equal(manifest.short_name,'野球人生');
  assert.equal(manifest.lang,'ja');
  assert.equal(manifest.start_url,'./','start URL carries no seed or other parameter');
  assert.equal(manifest.scope,'./');
  assert.equal(manifest.display,'standalone');
  assert.equal(manifest.background_color,'#fff8f8');
  assert.equal(manifest.theme_color,'#fff8f8');
});

check('manifest icons are real PNG files of the declared size',()=>{
  assert.deepEqual(manifest.icons.map(icon=>icon.sizes),['192x192','512x512']);
  for(const icon of manifest.icons){
    assert.equal(icon.type,'image/png');
    assert.match(icon.src,/^\.\/assets\/icon-\d+\.png$/);
    const png=read('docs/'+icon.src.slice(2));
    assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a',icon.src+': PNG signature');
    assert.equal(png.subarray(12,16).toString('latin1'),'IHDR');
    const [width,height]=icon.sizes.split('x').map(Number);
    assert.equal(png.readUInt32BE(16),width,icon.src+': width');
    assert.equal(png.readUInt32BE(20),height,icon.src+': height');
  }
});

console.log(`mobile-head.test: ${checks} checks PASS`);
