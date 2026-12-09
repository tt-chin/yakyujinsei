// COPY-02 batch 1 (2.3.2): approved Japanese narrative strings only. Never call on S or RNG.
// Maps the candidate's new wording back to the pre-2.3.2 baseline wording, so historical
// source/DOM/card comparisons stay strict for everything else. Each fragment is identical in
// the source literal and in the rendered card text. The projection is self-contained because
// the E2Es inject it into the page with toString().
import {execFileSync} from 'node:child_process';

export const COPY_02_BATCH1_MARKER='レスたった3件のスレに、本人が降臨して返信してた';

// True when the baseline predates batch 1: its product source lacks the new fan-board line.
// Search docs/src only; tasks/ and docs/reviews quote the approved wording before it shipped.
export function baselineNeedsCopy02Batch1(ref,root){
  try{execFileSync('git',['grep','-q','-F',COPY_02_BATCH1_MARKER,ref,'--','docs/src'],{cwd:root,stdio:'ignore'});return false;}
  catch(error){if(error.status===1)return true;throw error;}
}

// Rendered text or card bodies (no file): map whichever pairs appear, since a career reaches only some.
// Source text of one engine file (file = path or basename): every pair of that file must occur exactly
// once; files without batch 1 edits are returned unchanged.
export function projectCopy02Batch1(text,file){
  if(typeof text!=='string')throw Error('COPY_02_STRING_REQUIRED');
  const table={
  'career-movement.js':[
    ['結果で、この契約に見合う選手だと証明した。','あなたはこの契約にふさわしい人物であることを証明しました。'],
    ['不満をぶちまけたものの、トレードは結局まとまらなかった。チームには残ったが、周囲との空気は少しぎくしゃくしている。','苦情は苦情、この取引は結局実現しませんでした。あなたはまだ元のチームにいますが、雰囲気は少し緊張しています。'],
    ['黙ってプレーに集中したが、トレードは成立した。',"あなたの沈黙にもかかわらず、チームは取引を完了しました。 '"],
    ['この街のファンは、入団からずっと成長を見守ってきた。','この街のファンはあなたの成長を見守ってきた。'],
    ['もはや、この球団の代名詞だ。','あなたこそ、この球団の代名詞だ。'],
  ],
  'career-retirement.js':[
    ['誰これ？って思って調べたら、ちゃんとプロでやってた人だった','ねえ、これは誰ですか？ …調べてみたら、実はプロでプレーしていたことが分かりました。'],
    ['レスたった3件のスレに、本人が降臨して返信してた','掲示板にはメッセージが 3 件しかなく、そのうちの 1 件に本人が返信しました。'],
    ['球団の公式サイトに、引退を伝える短いリリースが載った。SNSで報告したその夜、古くからのファン数十人がコメント欄に集まり、「お疲れさまでした」と書き込んでいった。誰もが引退セレモニーで送り出されるわけではない。それでも、真剣にプレーした選手のことは、必ず誰かが覚えている。',
     'チームの公式ウェブサイトのプレスリリースで引退を発表しましたね。あなたがこの投稿を投稿した夜、何十人もの古いファンがあなたのソーシャルメディアに殺到し、「お疲れ様でした」というメッセージを残しました。それがプロ野球の特徴です。誰もが儀式を持っているわけではありませんが、真剣にプレーする人には必ずそれを覚えている人がいます。'],
    ['アマチュア野球のBクラスのチームに入った。平日は会社勤め、週末はユニフォーム姿。昨年の協会杯で放ったサヨナラ打の動画が話題になり、いちばん多かったコメントは「このスイング、素人じゃないだろ」。――そりゃそうだ。野球を愛するのに、野球で食べていく必要はない。そのことを誰よりも知っている。',
     'あなたはディビジョン B のアマチュア野球チームに参加します。平日は出勤し、週末にはジャージを着て、昨年のアソシエーションカップでサヨナラヒットを打った動画が話題になった。最も多かったコメントは「このスイングはアマチュアっぽくない」です。 - そうじゃないから。野球を愛するために野球で生計を立てる必要はないことを、あなたは誰よりも知っています。'],
  ],
  };
  if(file===undefined){for(const pairs of Object.values(table))for(const [current,old] of pairs)text=text.split(current).join(old);return text;}
  const pairs=table[String(file).split('/').pop()];
  if(!pairs)return text;
  for(const [current,old] of pairs){
    if(text.split(current).length!==2)throw Error('COPY_02_SOURCE_PAIR_NOT_ONCE '+file+': '+current.slice(0,20));
    text=text.replace(current,()=>old);
  }
  return text;
}
export const revertCopy02Batch1Source=(file,text)=>projectCopy02Batch1(text,file);

// COPY-02 batch 2 (2.4.1): approved terminology (サイコロ／潜在能力上限／来季／全角括弧) only.
// Same contract as batch 1, but some fragments differ between source and rendered text (template
// values, <b> tags), so rendered mode adds a text-only pair and one scoped rule. primaryPos() (the full-width
// parentheses) is drawn only on the share-image canvas, never in the DOM, so it has no rendered-mode rule.
export const COPY_02_BATCH2_MARKER='来季に結果を出せば返上';

export function baselineNeedsCopy02Batch2(ref,root){
  try{execFileSync('git',['grep','-q','-F',COPY_02_BATCH2_MARKER,ref,'--','docs/src'],{cwd:root,stdio:'ignore'});return false;}
  catch(error){if(error.status===1)return true;throw error;}
}

export function projectCopy02Batch2(text,file){
  if(typeof text!=='string')throw Error('COPY_02_STRING_REQUIRED');
  const table={
  'player-ability.js':[
    ['シーズン前にサイコロを1個自動で振り','シーズン前にダイスを1個自動で振り'],
    ['<b class="up">+5</b>（潜在能力上限 +10 → ${S.pot[k]}）','<b class="up">+5</b>(最大潜在力+10 →${S.pot[k]}）'],
    ['今後、トレーニングのサイコロは','今後、トレーニングダイスは'],
  ],
  'season-phases.js':[
    ['今後、すべてのトレーニングのサイコロが','今後、すべてのトレーニングダイスが'],
  ],
  'career-retirement.js':[
    ["'スイングマン（'+list.slice(0,2).join('、')+'）'","'スイングマン('+list.slice(0,2).join('、')+')'"],
    ["'ユーティリティープレーヤー（'+noDH.join('、')+'）'","'ユーティリティープレーヤー('+noDH.join('、')+')'"],
    ['キャリア年表（プロ成績）','キャリア年表 (キャリアの実績)'],
  ],
  'player-injury.js':[
    ['（来季全休・能力も再低下）','（翌年全休・能力も再低下）'],
    ['その場で断裂。来季は','その場で断裂。翌年は'],
    ['<b class="dn">来季はシーズン全休</b>となる。','<b class="dn">来季開幕にも間に合わない</b>（翌季全休）。'],
  ],
  'career-movement.js':[
    ['「チームの癌」が発動。来季に結果を出せば返上','「チームの癌」が発動。翌年に結果を出せば返上'],
  ],
  };
  if(file===undefined){
    for(const pairs of Object.values(table))for(const [current,old] of pairs)text=text.split(current).join(old);
    text=text.split('医師は首を横に振った。来季はシーズン全休となる。').join('医師は首を横に振った。来季開幕にも間に合わない（翌季全休）。');
    // 大器晩成 only: 天才 (season-phases.js) already used this format before batch 2.
    text=text.replace(/潜在能力を再評価：[^。]*。/g,m=>m.split('（潜在能力上限 +10 → ').join('(最大潜在力+10 →'));
    return text;
  }
  const pairs=table[String(file).split('/').pop()];
  if(!pairs)return text;
  for(const [current,old] of pairs){
    if(text.split(current).length!==2)throw Error('COPY_02_SOURCE_PAIR_NOT_ONCE '+file+': '+current.slice(0,20));
    text=text.replace(current,()=>old);
  }
  return text;
}
export const revertCopy02Batch2Source=(file,text)=>projectCopy02Batch2(text,file);

// COPY-02 batch 4 (2.7.2): approved romance-event narrative (player-romance.js) only. Same contract as
// batch 1. Rendered mode also handles text without tags (each pair falls back to its tag-stripped form when
// the HTML form is absent), the removed space before a name, and the sentence whose change sits between
// template values. Old wording is left unchanged.
export const COPY_02_BATCH4_MARKER='その目に浮かんだものには、気づかないふりをした。';

export function baselineNeedsCopy02Batch4(ref,root){
  try{execFileSync('git',['grep','-q','-F',COPY_02_BATCH4_MARKER,ref,'--','docs/src'],{cwd:root,stdio:'ignore'});return false;}
  catch(error){if(error.status===1)return true;throw error;}
}

export function projectCopy02Batch4(text,file){
  if(typeof text!=='string')throw Error('COPY_02_STRING_REQUIRED');
  const pairs4=[
    ['は最後に「もう待てない」と言い残し、背を向けた。しばらくは抜け殻のような日々が続いた――','は最後に『もう待てない』と言い残し、背を向けた。オフシーズン中ずっと抜け殻のように過ごした――'],
    ['を映すと、グラウンドから手を振って応えた。中継にはすかさずハートの演出が入り、翌日には「尊すぎる」がトレンド入り――','を映すと、あなたはグラウンド越しに合図。中継には即ハート演出が入り、翌日は尊すぎるとトレンド入り――'],
    ['結婚記念日。練習を早めに切り上げ、','結婚記念日は自主トレを切り上げ、'],
    ['「来年もまた来ようね」と彼女が笑う――','「来年もまた来ようね」と彼女が笑う。'],
    ['二度目の浮気現場を押さえられ、ファンからの評価は完全に固まった――<b class="dn">浮気・不倫がバレるたびに全能力−5</b>','二度目の浮気現場を押さえられ、ファンからの評価は完全に固まった――<b class="dn">浮気がバレるたびに全能力−5</b>'],
    ['大型ビジョンには「Marry Me」の文字。','大型ビジョンには「Marry Me」。'],
    ['オフに挙げた式では、バージンロードに本物のベースが並んだ――','オフに結婚し、レッドカーペットにはベースが並んだ――'],
    ['その目に浮かんだものには、気づかないふりをした。','その目に浮かんだものを、あなたは見なかったことにした。'],
    ['二度目の浮気がバレ、ファンからの評価は完全に固まった――<b class="dn">浮気・不倫がバレるたびに全能力−5</b>','２度目の現行犯で捕まりました。これからファンの心の中にあるあなたのイメージが決定されていくのですが——<b class="dn">浮気・不倫がバレる度に全能力が－5</b>'],
    ['ドライブレコーダーの映像が流出し、日時まできっちり裏付けられてしまった。','ドライブレコーダーの画面が流出し、タイムラインも綺麗に揃っていました。'],
  ];
  if(file===undefined){
    const plain=v=>v.replace(/<[^>]*>/g,'');
    for(const [current,old] of pairs4){
      if(text.includes(current))text=text.split(current).join(old);
      else if(plain(current)!==current)text=text.split(plain(current)).join(plain(old));
    }
    text=text.replace(/カメラがスタンドの(?! )/g,'カメラがスタンドの ');// the removed half-width space, HTML or text
    text=text.split('何度目でも、わが子を抱く瞬間は格別だ――').join('何度経験しても父親になった男の目は、以前とは違う――');
    text=text.replace(/人気([^<。、]{1,20}?)の<b class="hl">([^<]+)<\/b>と球場の外で/g,'あなたと人気$1の <b class="hl">$2</b>が球場外で');
    text=text.replace(/人気([^<。、 ]{1,20}?)の([^<。、 ]{1,20}?)と球場の外で/g,'あなたと人気$1の $2が球場外で');
    return text;
  }
  if(String(file).split('/').pop()!=='player-romance.js')return text;
  const source=[...pairs4,
    ['カメラがスタンドの<b class="hl">','カメラがスタンドの <b class="hl">'],
    ["${L.kids>1?'何度目でも、わが子を抱く瞬間は格別だ':'父親になった男の目は、以前とは違う'}","${L.kids>1?'何度経験しても':''}父親になった男の目は、以前とは違う"],
    ['`人気${partnerJob(p)}の<b class="hl">${p}</b>と球場の外で','`あなたと人気${partnerJob(p)}の <b class="hl">${p}</b>が球場外で'],
  ];
  for(const [current,old] of source){
    if(text.split(current).length!==2)throw Error('COPY_02_SOURCE_PAIR_NOT_ONCE '+file+': '+current.slice(0,20));
    text=text.replace(current,()=>old);
  }
  return text;
}
export const revertCopy02Batch4Source=(file,text)=>projectCopy02Batch4(text,file);

// Self-contained source of the rendered-text projection for the batches the baseline lacks (batch 4
// first, then batch 2, then batch 1), for E2Es that inject it into the page; null when the baseline has all.
export function copy02ProjectionSource(batch1,batch2,batch4=false){
  if(!batch1&&!batch2&&!batch4)return null;
  const fn=(on,f)=>on?f.toString():'t=>t';
  return '(text=>('+fn(batch1,projectCopy02Batch1)+')(('+fn(batch2,projectCopy02Batch2)+')(('+fn(batch4,projectCopy02Batch4)+')(text))))';
}
