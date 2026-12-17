const assert = require('node:assert/strict');
const app = require('./app.js');

const mem = new Map();
const fakeStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, v),
};

let state = app.loadState(fakeStorage);
assert.equal(state.tasks.length, 8);
assert.equal(app.filterTasks(state.tasks, 'today').length, 6);
assert.equal(app.filterTasks(state.tasks, 'upcoming').length, 2);
assert.equal(app.filterTasks(state.tasks, 'completed').length, 3);
assert.deepEqual(app.getCategoryCounts(state.tasks), { Personal: 2, Study: 2, Work: 3, Others: 1 });

const bad = app.addTask(state, { title: '   ' });
assert.equal(bad.ok, false);

const added = app.addTask(state, { title: 'Ship MVP', category: 'Work', priority: 'High', date: '2026-12-18', time: '14:30', remind: true });
assert.equal(added.ok, true);
state = added.state;
assert.equal(state.tasks.length, 9);
assert.equal(app.filterTasks(state.tasks, 'upcoming', 'Work').length, 2);

state = app.toggleTask(state, added.task.id);
assert.equal(app.filterTasks(state.tasks, 'completed').length, 4);

state = app.toggleSetting(state, 'compactCards');
app.saveState(state, fakeStorage);
const reloaded = app.loadState(fakeStorage);
assert.equal(reloaded.tasks.length, 9);
assert.equal(reloaded.settings.compactCards, true);

assert.deepEqual(app.getMonthGrid(2026, 11), { firstDay: 2, daysInMonth: 31 });
assert.equal(app.formatTime12h('14:30'), '2:30 PM');
assert.equal(app.formatTime12h('08:00'), '8:00 AM');

console.log('All LumaApp store assertions passed.');
