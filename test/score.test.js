const test = require('node:test');
const assert = require('node:assert/strict');

const { scoreOf, gradeOf, countWords } = require('../src/services/audit');
const { normalizeUrl, AuditError } = require('../src/services/fetcher');

test('scoreOf: all pass is 100, all fail is 0, all warn is 50', () => {
  const results = [
    { weight: 10, status: 'pass' },
    { weight: 30, status: 'pass' },
    { weight: 60, status: 'pass' },
  ];
  assert.equal(scoreOf(results), 100);

  assert.equal(
    scoreOf(results.map((item) => ({ ...item, status: 'fail' }))),
    0,
  );
  assert.equal(
    scoreOf(results.map((item) => ({ ...item, status: 'warn' }))),
    50,
  );
});

test('scoreOf: a mixed report gives the weighted result', () => {
  const results = [
    { weight: 50, status: 'pass' },
    { weight: 20, status: 'warn' },
    { weight: 30, status: 'fail' },
  ];
  // 50 + 10 + 0 = 60 out of 100.
  assert.equal(scoreOf(results), 60);
});

test('gradeOf: the limits are 90, 75 and 50', () => {
  assert.equal(gradeOf(100).label, 'Excellent');
  assert.equal(gradeOf(90).label, 'Excellent');
  assert.equal(gradeOf(89).label, 'Good');
  assert.equal(gradeOf(75).label, 'Good');
  assert.equal(gradeOf(74).label, 'Needs work');
  assert.equal(gradeOf(50).label, 'Needs work');
  assert.equal(gradeOf(49).label, 'Poor');
  assert.equal(gradeOf(0).label, 'Poor');
});

test('countWords: counts words and ignores extra spaces', () => {
  assert.equal(countWords(''), 0);
  assert.equal(countWords('   '), 0);
  assert.equal(countWords('one two  three\n four'), 4);
});

test('normalizeUrl: adds https and keeps the path', () => {
  assert.equal(normalizeUrl('example.com/page').href, 'https://example.com/page');
  assert.equal(normalizeUrl('http://example.com').protocol, 'http:');
});

test('normalizeUrl: rejects empty, invalid and private addresses', () => {
  assert.throws(() => normalizeUrl(''), AuditError);
  assert.throws(() => normalizeUrl('http://'), AuditError);
  assert.throws(() => normalizeUrl('http://localhost:3000/'), AuditError);
  assert.throws(() => normalizeUrl('http://192.168.1.10/'), AuditError);
  assert.throws(() => normalizeUrl('ftp://example.com/file'), AuditError);
});
