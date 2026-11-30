import test from 'node:test';
import assert from 'node:assert/strict';
import {FlareSalvo,updateCountermeasures} from '../../src/game/countermeasures.js';

test('countermeasure scans, ejection and flight reuse their preallocated vectors',()=>{
 for(const fn of [updateCountermeasures,FlareSalvo.prototype.fire,FlareSalvo.prototype.advance,FlareSalvo.prototype.nearest]){
  assert.doesNotMatch(fn.toString(),/\bnew\s|\.clone\(|\.map\(|\.filter\(|\.slice\(/);
 }
});
