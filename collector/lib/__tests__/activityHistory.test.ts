import {describe,it,expect} from 'vitest';
import {activityHistory} from '../activityHistory';
describe('local activity history',()=>{
  it('bounds history to 90 UTC days and only includes published providers and valid totals',()=>{
    const result=activityHistory({generatedAt:'2026-11-29T23:00:00Z',providers:{claude:{displayName:'Claude'}},daily:[
      {date:'2026-11-29',provider:'claude',totalTokens:150},
      {date:'2026-09-01',provider:'claude',totalTokens:25},
      {date:'2026-08-31',provider:'claude',totalTokens:90},
      {date:'2026-11-30',provider:'claude',totalTokens:90},
      {date:'2026-11-29',provider:'codex',totalTokens:900},
      {date:'2026-11-28',provider:'claude',totalTokens:-5},
      {date:'2026-11-31',provider:'claude',totalTokens:20}
    ]});
    expect(result?.end).toBe('2026-11-29');
    expect(result?.rows).toEqual([{date:'2026-11-29',provider:'claude',tokens:150},{date:'2026-09-01',provider:'claude',tokens:25}]);
    expect(result?.names.claude).toBe('Claude');
  });
  it('preserves absence rather than inventing measurements',()=>{
    expect(activityHistory({generatedAt:'2026-11-29',providers:{},daily:[]})?.rows).toEqual([]);
    expect(activityHistory({generatedAt:'invalid',daily:[]})).toBeNull();
    expect(activityHistory({generatedAt:'2026-11-29'})).toBeNull();
  });
});
