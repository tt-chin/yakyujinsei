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
