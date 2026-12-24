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

// COPY-02 batch 4 group E1 (retirement and share-image narrative, career-retirement.js only): approved wording
// (tasks/COPY_02_BATCH4_PROPOSAL.md §11, §12). Same contract as batch 1. Source mode maps the 20 approved rows; rendered
// mode maps fragments without template values that avoid the farewell() pitcher substitutions, tag-stripped forms
// when the HTML form is absent, and the Hall of Fame team sentence whose phrase moved after the full stop.
export const COPY_02_BATCH4_E1_MARKER='一筋のスポットライトがその姿を照らし出した。';

export function baselineNeedsCopy02Batch4E1(ref,root){
  try{execFileSync('git',['grep','-q','-F',COPY_02_BATCH4_E1_MARKER,ref,'--','docs/src'],{cwd:root,stdio:'ignore'});return false;}
  catch(error){if(error.status===1)return true;throw error;}
}

export function projectCopy02Batch4E1(text,file){
  if(typeof text!=='string')throw Error('COPY_02_STRING_REQUIRED');
  if(file===undefined){
    const pairs=[
      ["4万人の観衆で埋まり、外野フェンスには現役時代の写真が並ぶ。","4万人で埋まり、外野にはキャリア各年の写真が並ぶ。"],
      ["照明が落ち、一筋のスポットライトがその姿を照らし出した。涙を流す仲間、帽子を取って整列する相手選手、スタンドに流れるバラード調の応援歌。場内を一周し、グラブをホームベースにそっと置いた。この試合は、台湾プロ野球のレギュラーシーズン史上最高の視聴率を記録した。","照明が落ち、スポットライトがあなたを照らした。泣く仲間、脱帽して並ぶ相手選手、二塁後方で流れる応援歌のバラード版。場内を一周し、グラブをホームベースへそっと置いた。この試合は台湾プロ野球史上最高視聴率のレギュラーシーズン戦となった。"],
      ["かつての仲間が各地から駆けつけて花束を手渡し、","かつての仲間が各地から花を贈りに戻り、"],
      ["シーズン最後の本拠地戦、先発マウンドを託された。1回を投げ終えて交代すると、観客は総立ちで拍手。仲間はダッグアウト前に二列で並び、ハイタッチで迎えた。花火もライブもない。ただスタンドには「全力の一球一球をありがとう」と手書きした横断幕が掲げられていた。","シーズン最後の本拠地戦、球団はあなたを先発マウンドへ送った。1回を投げ終えて交代すると、観客は総立ちで拍手。仲間はダッグアウト前に二列で並び、ハイタッチで迎えた。花火もライブもない。ただスタンドには「全力の一球一球をありがとう」と手書きした横断幕が掲げられていた。"],
      ["シーズン最後の本拠地戦、1番打者として先発出場した。最初の打席を終えて交代すると、観客は総立ちで拍手。仲間はダッグアウト前に二列で並び、ハイタッチで迎えた。花火もライブもない。ただスタンドには「全力で走った一歩一歩をありがとう」と手書きした横断幕が掲げられていた。","シーズン最後の本拠地戦、球団はあなたを一番打者で先発起用。最初の打席後に交代すると、観客は総立ちで拍手。仲間はダッグアウト前に二列で並び、ハイタッチで迎えた。花火もライブもない。ただスタンドには「全力で走った一歩一歩をありがとう」と手書きした横断幕が掲げられていた。"],
      ["球団が<b class=\"hl\">引退試合</b>を用意した。最後の守備を終えると一人グラウンドに残り、両軍の選手が整列。花束贈呈、監督との抱擁、そして何度も宙を舞う<b class=\"hl\">胴上げ</b>。場内を一周し、満員のファンへ深々と頭を下げた。翌朝、胴上げの写真がスポーツ紙各紙の一面を飾った。","球団が<b class=\"hl\">引退試合</b>を用意した。最後の守備を終えると一人グラウンドに残され、両軍選手が整列。花束、監督との抱擁、そして何度も<b class=\"hl\">胴上げ</b>された。花束を抱えて場内を一周し、満員のファンへ深々と頭を下げた。翌朝、宙を舞う写真が全スポーツ紙の一面を飾った。"],
      ["ダッグアウトから飛び出して抱きしめ、大型ビジョンにはキャリアのハイライト映像が流れる――<b class=\"hl\">Curtain Call</b>。再びベンチから姿を見せ、帽子を二度掲げた。会見には各国のメディアが詰めかけ、日本でも各局が特集を組んだ。","ダッグアウトから出て抱きしめ、大型ビジョンに功績映像が流れる――<b class=\"hl\">Curtain Call</b>。再び姿を見せ、二度帽子を振った。会見には各国メディアが詰めかけ、日本のスポーツメディアも一晩中特集を放送した。"],
      ["キャリア最後のシリーズ前、球団がささやかなセレモニーを開催。額装ユニフォームと記念レリーフが贈られ、仲間がハイタッチで送り出す。地元紙は「スーパースターではない。だが、どの監督も欲しがる選手だ」と記した。","キャリア最後のシリーズ前、球団が簡単なセレモニーを開催。額装ユニフォームと記念レリーフが贈られ、仲間がハイタッチで送り出す。地元紙は「スーパースターではない。だが、どの監督も欲しがる選手だ」と記した。"],
      ["無人の球場の写真に「Thank you, baseball.」の一文だけを添えて投稿。日本時間の深夜、いいねは静かに10万を超えた。","無人の球場の写真に「Thank you、 baseball.」の一文だけを添えて投稿。日本時間の深夜、いいねは静かに10万を超えた。"],
      ["スパイクを磨いてバッグにしまい、仲間と一人ずつ抱き合う。","スパイクを磨いてバッグへ入れ、仲間と一人ずつ抱き合い、"],
      ["を後にする前に、もう一度スコアボードを振り返った。その向こうに沈む夕日は、初めてこのグラウンドに立った日と同じように美しかった。","を後にする前にスコアボードをもう一度振り返る。初めてこのグラウンドに立った日の夕日と同じように美しい。"],
      ["<b class=\"hl\">一つの時代を築いた</b>選手として、その名は","あなたは<b class=\"hl\">一つの時代を築いた</b>。その名は"],
      ["宅建の資格を取り、不動産営業になった。内見で6階まで階段を上っても顔色ひとつ変えず、客からは「雰囲気が違う」と言われる。16歳で数千人の観衆の前に立った男が、価格交渉を恐れるはずもない。3年後には店の営業成績トップとなり、名刺の隅には小さく背番号を刷った。","不動産営業の資格を取った。内見で6階まで上っても顔色ひとつ変えず、客からは「雰囲気が違う」と言われる。16歳で数千人を前に投げた男が、価格交渉を恐れるはずもない。3年後には店の営業トップとなり、名刺の肩書きの下には小さく「元プロ野球選手」と記した。"],
      ["叔父のもとで型枠大工になった。現場では夏の練習以上に日焼けしたが、体幹の強さと負けん気にはベテラン職人も舌を巻いた。5年後には職長を任され、稼ぎも悪くない。「ここでは誰も俺をベンチに下げない」と笑った。","叔父のもとで型枠大工になった。現場で春季キャンプ以上に日焼けしたが、体幹の強さと負けん気にベテラン職人も感心。5年後には班を率い、給料も二軍時代に引けを取らない。「ここでは誰も俺を二軍へ落とさない」と笑った。"],
      ["ワイシャツ姿で出社する毎日。同僚が知っているのは「昔、野球をやっていた」ことだけだ。ところが企業対抗のソフトボール大会で場外へ一発を放ち、全員が3秒沈黙。それ以来、相手チームは毎年「あの人、今年も出るんですか？」と真っ先に聞いてくるようになった。","シャツ姿で出社し、同僚が知っているのは「昔、野球をやっていた」ことだけ。ところが社内ソフトボール大会で一発を場外へ運び、全員が3秒沈黙。それ以来、相手企業は毎年「あの人、今年も出るんですか？」と先に聞くようになった。"],
      ["台湾式の朝ごはん屋を引き継いだ。店名は「満塁」。高校時代のユニフォームを壁に飾り、卵焼きは守備と同じく堅実だ。毎朝、朝練前の少年野球の子どもたちが立ち寄る。店主が大根餅を焼きながら、投手のリリースポイントの見方を教えてくれるからだ――卵の追加は無料。","朝食店を引き継ぎ、店名は「満塁」。高校時代のユニフォームを飾り、卵焼きは守備と同じく堅実。近所の少年野球選手が放課後に集まる。店主が大根餅を焼きながら、投手のリリースポイントの見方を教えてくれるからだ――卵追加は無料。"],
      ["母校の指導者になった。給料は高くないが、自分が歩ききれなかった道を地図にして後輩へ託した。7年目、教え子の投手がドラフト1位で指名された。中継カメラが捉えた恩師は、本人以上に泣いていた。","母校の指導者になった。給料は高くないが、自分が歩ききれなかった道を地図にして後輩へ渡した。7年目、教え子の投手がドラフト1巡目指名。中継カメラに映ったあなたは、本人以上に泣いていた。"],
      ["起業し、スマホのスロー映像でアマチュア選手のスイング軌道を分析するアプリを開発。1年目は倒産寸前だったが、3年目に大手スポーツクラブが全店で導入した。投資家向け資料の1枚目には「自分が立てなかった舞台に、もっと多くの人を立たせたい」とだけ書いた。","起業し、スマホのスロー映像で一般選手のスイング軌道を分析する野球トレーニング技術を開発。1年目は倒産寸前、3年目にスポーツセンターが一括導入した。資金調達資料の1枚目には「自分が立てなかった舞台に、もっと多くの人を立たせたい」とだけ書いた。"],
      ["消防士になり、体力試験は全種目1位。教官に経歴を聞かれ「野球をやっていました」と答えた。初めて人命救助に出た夜、ふと気づく。もうグラウンドに立つことはなくても、人を担いで火災現場から救い出せる――この両手はまだ役に立つ。","消防士になり、体力試験は全種目1位。教官に前職を聞かれ「野球です」と答えた。初めて人命救助に出た夜、ふと気づく。もう150キロは投げられなくても、人を担いで火災現場から救い出せる――この両手はまだ役に立つ。"],
    ];
    const plain=v=>v.replace(/<[^>]*>/g,'');
    for(const [current,old] of pairs){
      if(text.includes(current))text=text.split(current).join(old);
      else if(plain(current)!==current)text=text.split(plain(current)).join(plain(old));
    }
    text=text.replace(/代表球団は(<b class="hl">[^<]+<\/b>|[^<。、]+?)。([^<。]+?)として名を残した。/g,'代表球団は$1、$2として。');
    text=text.replace(/代表球団は(<b class="hl">[^<]+<\/b>|[^<。、]+?)。攻守兼備の([^<。]*?)として評価された。/g,'代表球団は$1、攻撃的にも守備的にも優れた選手$2。');
    return text;
  }
  if(String(file).split('/').pop()!=='career-retirement.js')return text;
  const source=[
    ["${{SS:'史上最高の遊撃手の一人',CF:'守備範囲でリーグを震撼させた中堅手',C:'捕手守備の化身',_:'守備のレジェンド'}[dp]||('球界屈指の'+posN)}として名を残した。","、${{SS:'史上最高の遊撃手の一人',CF:'守備範囲でリーグを震撼させた中堅手',C:'捕手守備の化身',_:'守備のレジェンド'}[dp]||('球界屈指の'+posN)}として"],
    ["攻守兼備の${posN}として評価された。","、攻撃的にも守備的にも優れた選手${posN}"],
    ["引退試合の舞台は<b class=\"hl\">台北ドーム</b>。4万人の観衆で埋まり、外野フェンスには現役時代の写真が並ぶ。9回裏、最後の打席を終えると照明が落ち、一筋のスポットライトがその姿を照らし出した。涙を流す仲間、帽子を取って整列する相手選手、スタンドに流れるバラード調の応援歌。場内を一周し、グラブをホームベースにそっと置いた。この試合は、台湾プロ野球のレギュラーシーズン史上最高の視聴率を記録した。","引退試合の舞台は<b class=\"hl\">台北ドーム</b>。4万人で埋まり、外野にはキャリア各年の写真が並ぶ。9回裏、最後の打席を終えると照明が落ち、スポットライトがあなたを照らした。泣く仲間、脱帽して並ぶ相手選手、二塁後方で流れる応援歌のバラード版。場内を一周し、グラブをホームベースへそっと置いた。この試合は台湾プロ野球史上最高視聴率のレギュラーシーズン戦となった。"],
    ["球団が引退セレモニーを開催。本拠地は満員となり、大型ビジョンには甲子園の夢が破れた高校時代から${S.pos==='P'?'プロ初登板':'プロ初安打'}までの映像が流れた。かつての仲間が各地から駆けつけて花束を手渡し、監督は言葉を詰まらせる。最後に帽子を取り、四方のスタンドへ深々と一礼。応援団の太鼓は、ダッグアウトへ消えるまで鳴りやまなかった。","球団が引退セレモニーを開催。本拠地は満員となり、大型ビジョンには甲子園の夢が破れた高校時代から${S.pos==='P'?'プロ初登板':'プロ初安打'}までの映像が流れた。かつての仲間が各地から花を贈りに戻り、監督は言葉を詰まらせる。最後に帽子を取り、四方のスタンドへ深々と一礼。応援団の太鼓は、ダッグアウトへ消えるまで鳴りやまなかった。"],
    ["シーズン最後の本拠地戦、先発マウンドを託された。1回を投げ終えて交代すると、観客は総立ちで拍手。仲間はダッグアウト前に二列で並び、ハイタッチで迎えた。花火もライブもない。ただスタンドには「全力の一球一球をありがとう」と手書きした横断幕が掲げられていた。","シーズン最後の本拠地戦、球団はあなたを先発マウンドへ送った。1回を投げ終えて交代すると、観客は総立ちで拍手。仲間はダッグアウト前に二列で並び、ハイタッチで迎えた。花火もライブもない。ただスタンドには「全力の一球一球をありがとう」と手書きした横断幕が掲げられていた。"],
    ["シーズン最後の本拠地戦、1番打者として先発出場した。最初の打席を終えて交代すると、観客は総立ちで拍手。仲間はダッグアウト前に二列で並び、ハイタッチで迎えた。花火もライブもない。ただスタンドには「全力で走った一歩一歩をありがとう」と手書きした横断幕が掲げられていた。","シーズン最後の本拠地戦、球団はあなたを一番打者で先発起用。最初の打席後に交代すると、観客は総立ちで拍手。仲間はダッグアウト前に二列で並び、ハイタッチで迎えた。花火もライブもない。ただスタンドには「全力で走った一歩一歩をありがとう」と手書きした横断幕が掲げられていた。"],
    ["球団が<b class=\"hl\">引退試合</b>を用意した。最後の守備を終えると一人グラウンドに残り、両軍の選手が整列。花束贈呈、監督との抱擁、そして何度も宙を舞う<b class=\"hl\">胴上げ</b>。場内を一周し、満員のファンへ深々と頭を下げた。翌朝、胴上げの写真がスポーツ紙各紙の一面を飾った。","球団が<b class=\"hl\">引退試合</b>を用意した。最後の守備を終えると一人グラウンドに残され、両軍選手が整列。花束、監督との抱擁、そして何度も<b class=\"hl\">胴上げ</b>された。花束を抱えて場内を一周し、満員のファンへ深々と頭を下げた。翌朝、宙を舞う写真が全スポーツ紙の一面を飾った。"],
    ["本拠地最終戦。最後の打席を前に観客は3分間の総立ち拍手。主審も脇へ下がって静かに待った。打席後に交代すると、全員がダッグアウトから飛び出して抱きしめ、大型ビジョンにはキャリアのハイライト映像が流れる――<b class=\"hl\">Curtain Call</b>。再びベンチから姿を見せ、帽子を二度掲げた。会見には各国のメディアが詰めかけ、日本でも各局が特集を組んだ。","本拠地最終戦。最後の打席を前に観客は3分間の総立ち拍手。主審も脇へ下がって静かに待った。打席後に交代すると、全員がダッグアウトから出て抱きしめ、大型ビジョンに功績映像が流れる――<b class=\"hl\">Curtain Call</b>。再び姿を見せ、二度帽子を振った。会見には各国メディアが詰めかけ、日本のスポーツメディアも一晩中特集を放送した。"],
    ["キャリア最後のシリーズ前、球団がささやかなセレモニーを開催。額装ユニフォームと記念レリーフが贈られ、仲間がハイタッチで送り出す。地元紙は「スーパースターではない。だが、どの監督も欲しがる選手だ」と記した。","キャリア最後のシリーズ前、球団が簡単なセレモニーを開催。額装ユニフォームと記念レリーフが贈られ、仲間がハイタッチで送り出す。地元紙は「スーパースターではない。だが、どの監督も欲しがる選手だ」と記した。"],
    ["無人の球場の写真に「Thank you, baseball.」の一文だけを添えて投稿。日本時間の深夜、いいねは静かに10万を超えた。","無人の球場の写真に「Thank you、 baseball.」の一文だけを添えて投稿。日本時間の深夜、いいねは静かに10万を超えた。"],
    ["スポットライトはない。スパイクを磨いてバッグにしまい、仲間と一人ずつ抱き合う。${retirementGround}を後にする前に、もう一度スコアボードを振り返った。その向こうに沈む夕日は、初めてこのグラウンドに立った日と同じように美しかった。","スポットライトはない。スパイクを磨いてバッグへ入れ、仲間と一人ずつ抱き合い、${retirementGround}を後にする前にスコアボードをもう一度振り返る。初めてこのグラウンドに立った日の夕日と同じように美しい。"],
    ["代表球団は<b class=\"hl\">${cap}</b>。${phr}","代表球団は<b class=\"hl\">${cap}</b>${phr}。"],
    ["初回投票で殿堂入り――ただ名を連ねただけではない。<b class=\"hl\">一つの時代を築いた</b>選手として、その名は${S.legendLeague||'野球界'}の歴史に刻まれる。","初回投票で殿堂入り――ただ名を連ねただけではない。あなたは<b class=\"hl\">一つの時代を築いた</b>。その名は${S.legendLeague||'野球界'}の歴史に刻まれる。"],
    ["宅建の資格を取り、不動産営業になった。内見で6階まで階段を上っても顔色ひとつ変えず、客からは「雰囲気が違う」と言われる。16歳で数千人の観衆の前に立った男が、価格交渉を恐れるはずもない。3年後には店の営業成績トップとなり、名刺の隅には小さく背番号を刷った。","不動産営業の資格を取った。内見で6階まで上っても顔色ひとつ変えず、客からは「雰囲気が違う」と言われる。16歳で数千人を前に投げた男が、価格交渉を恐れるはずもない。3年後には店の営業トップとなり、名刺の肩書きの下には小さく「元プロ野球選手」と記した。"],
    ["叔父のもとで型枠大工になった。現場では夏の練習以上に日焼けしたが、体幹の強さと負けん気にはベテラン職人も舌を巻いた。5年後には職長を任され、稼ぎも悪くない。「ここでは誰も俺をベンチに下げない」と笑った。","叔父のもとで型枠大工になった。現場で春季キャンプ以上に日焼けしたが、体幹の強さと負けん気にベテラン職人も感心。5年後には班を率い、給料も二軍時代に引けを取らない。「ここでは誰も俺を二軍へ落とさない」と笑った。"],
    ["ワイシャツ姿で出社する毎日。同僚が知っているのは「昔、野球をやっていた」ことだけだ。ところが企業対抗のソフトボール大会で場外へ一発を放ち、全員が3秒沈黙。それ以来、相手チームは毎年「あの人、今年も出るんですか？」と真っ先に聞いてくるようになった。","シャツ姿で出社し、同僚が知っているのは「昔、野球をやっていた」ことだけ。ところが社内ソフトボール大会で一発を場外へ運び、全員が3秒沈黙。それ以来、相手企業は毎年「あの人、今年も出るんですか？」と先に聞くようになった。"],
    ["台湾式の朝ごはん屋を引き継いだ。店名は「満塁」。高校時代のユニフォームを壁に飾り、卵焼きは守備と同じく堅実だ。毎朝、朝練前の少年野球の子どもたちが立ち寄る。店主が大根餅を焼きながら、投手のリリースポイントの見方を教えてくれるからだ――卵の追加は無料。","朝食店を引き継ぎ、店名は「満塁」。高校時代のユニフォームを飾り、卵焼きは守備と同じく堅実。近所の少年野球選手が放課後に集まる。店主が大根餅を焼きながら、投手のリリースポイントの見方を教えてくれるからだ――卵追加は無料。"],
    ["母校の指導者になった。給料は高くないが、自分が歩ききれなかった道を地図にして後輩へ託した。7年目、教え子の投手がドラフト1位で指名された。中継カメラが捉えた恩師は、本人以上に泣いていた。","母校の指導者になった。給料は高くないが、自分が歩ききれなかった道を地図にして後輩へ渡した。7年目、教え子の投手がドラフト1巡目指名。中継カメラに映ったあなたは、本人以上に泣いていた。"],
    ["起業し、スマホのスロー映像でアマチュア選手のスイング軌道を分析するアプリを開発。1年目は倒産寸前だったが、3年目に大手スポーツクラブが全店で導入した。投資家向け資料の1枚目には「自分が立てなかった舞台に、もっと多くの人を立たせたい」とだけ書いた。","起業し、スマホのスロー映像で一般選手のスイング軌道を分析する野球トレーニング技術を開発。1年目は倒産寸前、3年目にスポーツセンターが一括導入した。資金調達資料の1枚目には「自分が立てなかった舞台に、もっと多くの人を立たせたい」とだけ書いた。"],
    ["消防士になり、体力試験は全種目1位。教官に経歴を聞かれ「野球をやっていました」と答えた。初めて人命救助に出た夜、ふと気づく。もうグラウンドに立つことはなくても、人を担いで火災現場から救い出せる――この両手はまだ役に立つ。","消防士になり、体力試験は全種目1位。教官に前職を聞かれ「野球です」と答えた。初めて人命救助に出た夜、ふと気づく。もう150キロは投げられなくても、人を担いで火災現場から救い出せる――この両手はまだ役に立つ。"],
  ];
  for(const [current,old] of source){
    if(text.split(current).length!==2)throw Error('COPY_02_SOURCE_PAIR_NOT_ONCE '+file+': '+current.slice(0,20));
    text=text.replace(current,()=>old);
  }
  return text;
}
export const revertCopy02Batch4E1Source=(file,text)=>projectCopy02Batch4E1(text,file);

// COPY-02 batch 4 group E2 (retirement fan board, career-retirement.js only): approved wording
// (tasks/COPY_02_BATCH4_PROPOSAL.md §14, §15). Same contract as batch 1. Source mode maps the 14 approved rows; rendered
// mode maps fragments without the player name or tool role, and the failed-move sentence including the country name
// only inside that sentence (CTY is used nowhere else).
export const COPY_02_BATCH4_E2_MARKER='ストイックすぎて怖い。朝4時から球場におるような男';

export function baselineNeedsCopy02Batch4E2(ref,root){
  try{execFileSync('git',['grep','-q','-F',COPY_02_BATCH4_E2_MARKER,ref,'--','docs/src'],{cwd:root,stdio:'ignore'});return false;}
  catch(error){if(error.status===1)return true;throw error;}
}

export function projectCopy02Batch4E2(text,file){
  if(typeof text!=='string')throw Error('COPY_02_STRING_REQUIRED');
  if(file===undefined){
    text=text.replace(/の顔だったのに、アメリカの([^<「」。]*?)ではまるで通用せず。現地ファンも「誰やこいつ？」状態。獲った球団、/g,'の顔だったのに、アメリカ合衆国の$1ではまるで通用せず。現地ファンも「誰やこいつ？」状態。獲った球団、');
    const pairs=[
      ["いつか子どもを球場に連れていって、「父ちゃんは","いつか子どもを球場へ連れてきて、「父ちゃんは"],
      ["海外メディア、もう殿堂入りの得票率を予想してて草。どう見ても当確やろ。","海外メディア、もう殿堂入りの得票率を計算してて草。心配ゼロかよ。"],
      ["野球ってこんなに面白いんだって教えてくれてありがとう","日本野球を世界へ連れていってくれてありがとう"],
      ["プロの舞台に立っただけで、画面の前の俺らより何倍もすごいんだよ","少なくとも本当にプロの舞台に立った。画面の前の俺らより何倍もすごい"],
      ["泥くさく食らいついてた姿、忘れないぞ","泥くさいプレーと大事な一本、忘れないぞ"],
      ["ではまるで通用せず。現地ファンも「誰やこいつ？」状態。獲った球団、完全に高値づかみで草。","ではまるで通用せず――「誰やこいつ？」地元ファンも困惑。獲得した球団、完全に高値づかみで草。"],
      ["優勝をもたらしたチームの顔。永久欠番待ったなし。残ってくれてありがとう","一球団一筋。永久欠番待ったなし。残ってくれてありがとう"],
      ["代表ユニを着たら別人。永遠の国民的英雄や","代表ユニを着たこの男、永遠の国民的英雄や"],
      ["胸の日の丸を指さしたあの場面、今でもスマホの壁紙や","胸を指したあの場面、今でもスマホの壁紙や"],
      ["ストイックすぎて怖い。朝4時から球場におるような男","自律しすぎて怖い。朝4時の球場がホームみたいな男"],
      ["同じ球団で15年、すべてをささげた。","15年間、一筋の球団にすべてをささげた。"],
      ["縦縞を10年背負ってくれてありがとう。虎党はずっと忘れへんで","阪神ストライプス愛してる。ずっとついていくで"],
      ["だけはマジで無双やった。ここ一番で出てくると盛り上がったわ","だけはマジで無双。勝負どころで出せばええねん。"],
    ];
    for(const [current,old] of pairs)text=text.split(current).join(old);
    return text;
  }
  if(String(file).split('/').pop()!=='career-retirement.js')return text;
  const source=[
    ["'いつか子どもを球場に連れていって、「父ちゃんは{n}のプレーを生で見たんだぞ」って自慢するわ。'","'いつか子どもを球場へ連れてきて、「父ちゃんは{n}のプレーを生で見たんだぞ」って自慢するわ。'"],
    ["'海外メディア、もう殿堂入りの得票率を予想してて草。どう見ても当確やろ。'","'海外メディア、もう殿堂入りの得票率を計算してて草。心配ゼロかよ。'"],
    ["'野球ってこんなに面白いんだって教えてくれてありがとう'","'日本野球を世界へ連れていってくれてありがとう'"],
    ["'プロの舞台に立っただけで、画面の前の俺らより何倍もすごいんだよ'","'少なくとも本当にプロの舞台に立った。画面の前の俺らより何倍もすごい'"],
    ["'泥くさく食らいついてた姿、忘れないぞ'","'泥くさいプレーと大事な一本、忘れないぞ'"],
    ["MLB:'アメリカ'}","MLB:'アメリカ合衆国'}"],
    ["ではまるで通用せず。現地ファンも「誰やこいつ？」状態。獲った球団、完全に高値づかみで草。`","ではまるで通用せず――「誰やこいつ？」地元ファンも困惑。獲得した球団、完全に高値づかみで草。`"],
    ["'優勝をもたらしたチームの顔。永久欠番待ったなし。残ってくれてありがとう'","'一球団一筋。永久欠番待ったなし。残ってくれてありがとう'"],
    ["'代表ユニを着たら別人。永遠の国民的英雄や'","'代表ユニを着たこの男、永遠の国民的英雄や'"],
    ["胸の日の丸を指さしたあの場面、今でもスマホの壁紙や'","胸を指したあの場面、今でもスマホの壁紙や'"],
    ["'ストイックすぎて怖い。朝4時から球場におるような男'","'自律しすぎて怖い。朝4時の球場がホームみたいな男'"],
    ["'同じ球団で15年、すべてをささげた。'","'15年間、一筋の球団にすべてをささげた。'"],
    ["'縦縞を10年背負ってくれてありがとう。虎党はずっと忘れへんで'","'阪神ストライプス愛してる。ずっとついていくで'"],
    ["`${S.toolRole}だけはマジで無双やった。ここ一番で出てくると盛り上がったわ`","`${S.toolRole}だけはマジで無双。勝負どころで出せばええねん。`"],
  ];
  for(const [current,old] of source){
    if(text.split(current).length!==2)throw Error('COPY_02_SOURCE_PAIR_NOT_ONCE '+file+': '+current.slice(0,20));
    text=text.replace(current,()=>old);
  }
  return text;
}
export const revertCopy02Batch4E2Source=(file,text)=>projectCopy02Batch4E2(text,file);

// COPY-02 batch 4 group E3 (retirement tables, career review, share image, trait cards): approved wording
// (tasks/COPY_02_BATCH4_PROPOSAL.md §17, §18). Same contract as batch 1. Rendered mode maps the counted labels by pattern
// and only inside the profile or share-title text around them (the wife's children count keeps its wording).
export const COPY_02_BATCH4_E3_MARKER='海外での最初の記録';

export function baselineNeedsCopy02Batch4E3(ref,root){
  try{execFileSync('git',['grep','-q','-F',COPY_02_BATCH4_E3_MARKER,ref,'--','docs/src'],{cwd:root,stdio:'ignore'});return false;}
  catch(error){if(error.status===1)return true;throw error;}
}

export function projectCopy02Batch4E3(text,file){
  if(typeof text!=='string')throw Error('COPY_02_STRING_REQUIRED');
  if(file===undefined){
    text=text.replace(/｜前妻 [^<｜]*/g,part=>part.replace(/（子ども(\d+)人）/g,'（$1）'))
      .replace(/｜子ども：計(\d+)人/g,'｜子ども合計 $1 人')
      .replace(/｜浮気・不倫 (\d+)回（発覚(\d+)回）/g,'｜不倫 $1($2)')
      .replace(/大会｜重傷：(\d+)回/g,'大会｜キャリア通算の大故障：$1回')
      .replace(/通算タイトル（(\d+)件）/g,'通算タイトル（$1 件）');
    const pairs=[
      ["（プロでの出場記録なし）","（プロレベルの試合実績なし）"],
      ["（受賞歴なし）","（彼のキャリアでは賞を受賞していません）"],
      ["重傷（通算）","大きな故障（通算）"],
      ["海外での最初の記録","海外での記録"],
      ["各リーグの評価、年度別成績、引退時の出来事は、下の「内容と結果」を開くと確認できます。共有と新しい野球人生の開始は、記録の最後から行えます。","各リーグの評価・年度別成績・物語は下の「内容と結果」を開いて確認できます。共有と新しい人生の操作は記録の後にあります。"],
      ["25歳未満で安全選択に累計15回成功。浮気・不倫の発覚がなく、夜食などの誘惑に負けた回数も5回未満。","25歳未満で安全選択に累計15回成功し、私生活の条件を達成。"],
      ["「自律の鬼」を取得しておらず、浮気・不倫とその発覚が合わせて1回以上。夜食などの誘惑に負けた回数も含めて合計4回以上。","私生活と間食の累計が取得条件に到達。"],
      ["トレーニング以外のイベントで勝負選択に累計11回失敗、または「クズ男」を取得済み。","対人イベントの失敗または私生活の悪評により取得。"],
      ["記念称号のため、能力への追加効果はありません。","能力への追加効果はない記念称号です。"],
      ["「非売品」として扱われ、球団はトレードに応じません。","球団がトレードを拒否する、非売品の扱いになります。"],
      ["得意分野での出場機会が増えます。","得意分野での出場機会を追加する起用補正があります。"],
    ];
    for(const [current,old] of pairs)text=text.split(current).join(old);
    return text;
  }
  const source={
    'career-retirement.js':[
      ["（プロでの出場記録なし）","（プロレベルの試合実績なし）"],
      ["（受賞歴なし）","（彼のキャリアでは賞を受賞していません）"],
      ["（子ども${Number(e?.kids)||0}人）","（${Number(e?.kids)||0}）"],
      ["子ども：計${totKids}人","子ども合計 ${totKids} 人"],
      ["｜浮気・不倫 ${lv.affairs}回（発覚${lv.caught}回）","｜不倫 ${lv.affairs}(${lv.caught})"],
      ["重傷：","キャリア通算の大故障："],
    ],
    'career-review.js':[
      ["海外での最初の記録","海外での記録"],
      ["各リーグの評価、年度別成績、引退時の出来事は、下の「内容と結果」を開くと確認できます。共有と新しい野球人生の開始は、記録の最後から行えます。","各リーグの評価・年度別成績・物語は下の「内容と結果」を開いて確認できます。共有と新しい人生の操作は記録の後にあります。"],
    ],
    'trait-result-card.js':[
      ["25歳未満で安全選択に累計15回成功。浮気・不倫の発覚がなく、夜食などの誘惑に負けた回数も5回未満。","25歳未満で安全選択に累計15回成功し、私生活の条件を達成。"],
      ["「自律の鬼」を取得しておらず、浮気・不倫とその発覚が合わせて1回以上。夜食などの誘惑に負けた回数も含めて合計4回以上。","私生活と間食の累計が取得条件に到達。"],
      ["トレーニング以外のイベントで勝負選択に累計11回失敗、または「クズ男」を取得済み。","対人イベントの失敗または私生活の悪評により取得。"],
      ["記念称号のため、能力への追加効果はありません。","能力への追加効果はない記念称号です。"],
      ["「非売品」として扱われ、球団はトレードに応じません。","球団がトレードを拒否する、非売品の扱いになります。"],
      ["得意分野での出場機会が増えます。","得意分野での出場機会を追加する起用補正があります。"],
    ],
    'share-image.js':[
      ["'件）'","' 件）'"],
    ],
  }[String(file).split('/').pop()];
  for(const [current,old] of source||[]){
    if(text.split(current).length!==2)throw Error('COPY_02_SOURCE_PAIR_NOT_ONCE '+file+': '+current.slice(0,20));
    text=text.replace(current,()=>old);
  }
  return text;
}
export const revertCopy02Batch4E3Source=(file,text)=>projectCopy02Batch4E3(text,file);

// Self-contained source of the rendered-text projection for the batches the baseline lacks (batch 4 E3
// first, then batch 4 E2, batch 4 E1, batch 4, batch 2 and batch 1), for E2Es that inject it into the page; null when the baseline has all.
export function copy02ProjectionSource(batch1,batch2,batch4=false,batch4E1=false,batch4E2=false,batch4E3=false){
  if(!batch1&&!batch2&&!batch4&&!batch4E1&&!batch4E2&&!batch4E3)return null;
  const fn=(on,f)=>on?f.toString():'t=>t';
  return '(text=>('+fn(batch1,projectCopy02Batch1)+')(('+fn(batch2,projectCopy02Batch2)+')(('+fn(batch4,projectCopy02Batch4)+')(('+fn(batch4E1,projectCopy02Batch4E1)+')(('+fn(batch4E2,projectCopy02Batch4E2)+')(('+fn(batch4E3,projectCopy02Batch4E3)+')(text)))))))';
}
