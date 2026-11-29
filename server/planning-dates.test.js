import {test} from 'node:test';
import assert from 'node:assert/strict';
import {upcomingMealDays,formatPlanningRange} from '../src/planning-dates.js';

test('Sunday starts the meal planner today and crosses into next week',()=>{
 assert.deepEqual(upcomingMealDays('2026-11-29'),['2026-11-29','2026-11-30','2026-12-01','2026-12-02','2026-12-03','2026-12-04','2026-12-05']);
});
test('meal navigation can look forward but cannot show a past block',()=>{
 assert.equal(upcomingMealDays('2026-11-29',7)[0],'2026-12-06');
 assert.equal(upcomingMealDays('2026-11-29',-7)[0],'2026-11-29');
 assert.equal(upcomingMealDays('2026-11-30')[0],'2026-11-30');
});
test('upcoming meals include leap days and cross year boundaries',()=>{
 assert.equal(upcomingMealDays('2028-02-28')[1],'2028-02-29');
 assert.equal(upcomingMealDays('2026-12-31')[6],'2027-01-06');
});
test('range labels show both months or years when needed',()=>{
 assert.equal(formatPlanningRange('2026-11-29','2026-12-05'),'29 Nov – 5 December 2026');
 assert.equal(formatPlanningRange('2026-12-31','2027-01-06'),'31 Dec 2026 – 6 January 2027');
 assert.equal(formatPlanningRange('2026-11-23','2026-11-29'),'23 – 29 November 2026');
});
