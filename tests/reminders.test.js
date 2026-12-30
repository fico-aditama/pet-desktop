const test = require('node:test'), assert = require('node:assert/strict');
const { create, after, wake, MINUTE } = require('../app/reminders');
const thursday = new Date(2026, 11, 31, 9, 0).getTime(), friday = new Date(2027, 0, 1, 9, 0).getTime();

test('in and every count from now', () => {
  assert.equal(create({ text: 'a', when: 'in', minutes: 5 }, thursday, 1).next, thursday + 5 * MINUTE);
  const r = create({ text: 'a', when: 'every', minutes: 30 }, thursday, 1);
  assert.equal(after(r, thursday + 45 * MINUTE).next, thursday + 75 * MINUTE);
});
test('a time that has passed today is tomorrow', () => {
  assert.equal(create({ text: 'a', when: 'once', time: '08:30' }, thursday, 1).next, new Date(2027, 0, 1, 8, 30).getTime());
  assert.equal(create({ text: 'a', when: 'once', time: '09:30' }, thursday, 1).next, thursday + 30 * MINUTE);
});
test('weekdays skip the weekend', () => {
  const r = create({ text: 'a', when: 'weekday', time: '08:30' }, friday, 1);
  assert.equal(r.next, new Date(2027, 0, 4, 8, 30).getTime());
});
test('a snoozed daily reminder keeps its own time', () => {
  const r = { ...create({ text: 'a', when: 'daily', time: '10:00' }, thursday, 1), next: thursday + 70 * MINUTE };
  assert.equal(after(r, r.next).next, new Date(2027, 0, 1, 10, 0).getTime());
});
test('once is finished after Done', () => assert.equal(after(create({ text: 'a', when: 'in', minutes: 1 }, thursday, 1), thursday), null));
test('nonsense is refused', () => {
  for (const v of [{ text: ' ', when: 'in', minutes: 5 }, { text: 'a', when: 'in', minutes: 0 }, { text: 'a', when: 'once', time: '25:00' }, { text: 'a', when: 'x' }]) assert.equal(create(v, thursday, 1), null);
});
test('after a long sleep only "every" begins again', () => {
  const [a, b] = wake([{ repeat: 'every', minutes: 10, next: 5 }, { repeat: 'once', next: 5 }], thursday);
  assert.equal(a.next, thursday + 10 * MINUTE);
  assert.equal(b.next, 5);
});
