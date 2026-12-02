import test from 'node:test';
import assert from 'node:assert/strict';
import {analyze} from '../assets/stat-model-v311.js';
const schedule={0:['TP.HCM'],1:['Bến Tre'],2:['Đồng Nai'],3:['Tây Ninh'],4:['Vĩnh Long'],5:['TP.HCM'],6:['Tiền Giang']};
function fixture(){const dates={};for(let t=Date.parse('2010-01-01');t<=Date.parse('2015-01-04');t+=86400000){const d=new Date(t),date=d.toISOString().slice(0,10),station=schedule[(d.getUTCDay()+6)%7][0];dates[date]={draws:[{station,tails:Array(18).fill('00')}]}}return dates}
test('fixed models score eligible dates and preserve repeats',()=>{const r=analyze(fixture(),schedule,'2015-01-04');assert.equal(r.eligible,4);assert.ok(r.models.every(m=>m.hits===4));assert.ok(Math.abs(r.conditional-.02)<1e-10);assert.equal(r.counts[0],72)});
test('missing and incomplete dates excluded; future ignored',()=>{const d=fixture();delete d['2015-01-02'];d['2015-01-03'].draws[0].tails.pop();const r=analyze(d,schedule,'2015-01-03');assert.equal(r.eligible,1);assert.equal(r.missing,1);assert.equal(r.excluded,1);const earlier=analyze(d,schedule,'2015-01-01');d['2015-01-04'].draws[0].tails.fill('99');assert.deepEqual(analyze(d,schedule,'2015-01-01'),earlier)});
test('target day cannot train its own prediction',()=>{const d=fixture();d['2015-01-01'].draws[0].tails.fill('99');assert.ok(analyze(d,schedule,'2015-01-01').models.every(m=>m.hits===0))});
test('empty data does not falsely report hits',()=>{const r=analyze({},schedule,'2015-01-01');assert.equal(r.eligible,0);assert.equal(r.missing,1);assert.ok(r.models.every(m=>m.rate===null&&m.adjustedP===null))});
