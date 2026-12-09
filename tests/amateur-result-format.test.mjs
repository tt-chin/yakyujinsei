import assert from 'node:assert/strict';
import {formatAmateurResultLine} from '../docs/src/ui/amateur-result-format.js';
import {careerReviewModel} from '../docs/src/ui/career-review.js';
import {CareerPresenter} from '../docs/src/ui/career-presenter.js';

const cases=[
 ['夏の地方大会：ベスト8（能力点+5）、秋季地区大会：ベスト4（能力点+6）','夏の地方大会：ベスト8、秋季地区大会：ベスト4'],
 ['春季大会：準優勝(能力点+12)、秋季大会：予選敗退(能力点なし)','春季大会：準優勝、秋季大会：予選敗退'],
 ['春季大会（再試合）（能力点なし）、秋季大会(能力点+0)（延長12回）','春季大会（再試合）、秋季大会（延長12回）'],
 ['大会（能力点+5)(能力点なし）','大会'],
 ['大会（能力点-5）（能力点+N）（獲得点+5）','大会（能力点-5）（能力点+N）（獲得点+5）'],
 ['全休','全休'],['',''],[undefined,''],[null,''],
];
for(const [raw,expected] of cases){assert.equal(formatAmateurResultLine(raw),expected);assert.equal(formatAmateurResultLine(expected),expected,'idempotent');}
for(const pos of ['P','IF'])for(const [raw,expected] of cases.slice(0,6)){
 const pro={G:0,PA:1,AB:1,H:0,W:0,IP:0,SO:0},state={pos,year:2030,log:[{y:2026,age:16,tm:'高校',line:raw},{y:2030,age:20,tm:'球団',line:'プロ（能力点+99）',st:pro}],traits:{},statsByLevel:{}};
 const before=structuredClone(state),view=new CareerPresenter({getState:()=>state,labels:{},fmtMoney:String}).career(),review=careerReviewModel(state);
 assert.equal(view.yearly[0].summary,expected);assert.equal(review.moments[0].line,expected||'成績記録なし');
 assert.equal(view.yearly[1].summary,state.log[1].line,'professional summaries remain exact');
 assert.equal(careerReviewModel({...state,year:2026}).line,raw||'今季の成績記録なし','current season detail retains awards');
 assert.deepEqual(state,before,'formatting never rewrites stored rows');
}
console.log('PASS 9 formatter cases; P/IF multiple-tournament review/yearly projections, notes/pro statistics and raw state preserved');
