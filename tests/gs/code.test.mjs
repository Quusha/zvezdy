// Проверка apps-script/Code.gs на имитации сервисов Google.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { randomUUID } from 'node:crypto';

function makeEnv() {
  const props = new Map();
  const sheets = new Map();
  class Sheet {
    rows = []; // [{v, fmt, formula}]
    getLastRow() { let n = this.rows.length; while (n && this.rows[n - 1].every((c) => c.v === '')) n--; return n; }
    getMaxRows() { return 1000; }
    cell(r, c) {
      while (this.rows.length < r) this.rows.push([]);
      const row = this.rows[r - 1];
      while (row.length < c) row.push({ v: '', fmt: '' });
      return row[c - 1];
    }
    getRange(r, c, nr = 1, nc = 1) {
      const sh = this;
      const each = (fn) => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => fn(sh.cell(r + i, c + j))));
      const range = {
        setValues(vals) {
          vals.forEach((row, i) => row.forEach((v, j) => {
            const cl = sh.cell(r + i, c + j);
            const s = String(v);
            if (s.startsWith("'")) { cl.v = s.slice(1); cl.formula = ''; }
            else if (s.startsWith('=') && cl.fmt !== '@') { cl.formula = s; cl.v = '#EVAL'; }
            else { cl.v = s; cl.formula = ''; }
          }));
          return range;
        },
        setNumberFormat(f) { each((cl) => (cl.fmt = f)); return range; },
        getDisplayValues() { return each((cl) => cl.v); },
        getDisplayValue() { return sh.cell(r, c).v; },
        getFormulas() { return each((cl) => cl.formula || ''); },
      };
      return range;
    }
    deleteRow(r) { this.rows.splice(r - 1, 1); }
    deleteRows(r, n) { this.rows.splice(r - 1, n); }
    setFrozenRows() {}
  }
  const ctx = {
    SpreadsheetApp: { getActiveSpreadsheet: () => ({
      getSheetByName: (n) => sheets.get(n) || null,
      insertSheet: (n) => { const s = new Sheet(); sheets.set(n, s); return s; },
    }) },
    PropertiesService: { getScriptProperties: () => ({
      getProperty: (k) => (props.has(k) ? props.get(k) : null),
      setProperty: (k, v) => props.set(k, String(v)),
      deleteProperty: (k) => props.delete(k),
      getKeys: () => [...props.keys()],
    }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (s) => ({ s, setMimeType() { return this; } }) },
    Utilities: { getUuid: () => randomUUID() },
    Logger: { log() {} },
  };
  vm.createContext(ctx);
  vm.runInContext(readFileSync(new URL('../../apps-script/Code.gs', import.meta.url), 'utf8'), ctx);
  ctx.setup();
  const key = props.get('KEY');
  const post = (body) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(body) } }).s);
  const sheet = () => sheets.get('answers');
  return { key, post, sheet, props, ctx };
}

const T = (n) => new Date(Date.UTC(2026, 11, 21, 12, 0, n)).toISOString();
const item = (id, extra = {}) => ({ id, section: 'Разминка', question: 'Вопрос', type: 'text', value: '', text: 'ответ', createdAt: T(0), updatedAt: T(1), ...extra });

test('ключ длиной не меньше 32 знаков', () => {
  const { key } = makeEnv();
  assert.ok(key.length >= 32);
});

test('без верного ключа нельзя ни читать, ни писать', () => {
  const { post, key, sheet } = makeEnv();
  assert.deepEqual(post({ action: 'load', key: 'x'.repeat(64) }), { ok: false, error: 'auth' });
  const wrong = (key[0] === 'a' ? 'b' : 'a') + key.slice(1);
  assert.deepEqual(post({ action: 'save', key: wrong, answers: [item('q01')] }), { ok: false, error: 'auth' });
  assert.deepEqual(post({ action: 'save', answers: [item('q01')] }), { ok: false, error: 'auth' });
  assert.equal(sheet().getLastRow(), 1);
});

test('сохранение, обновление той же строки, удаление', () => {
  const { post, key, sheet } = makeEnv();
  assert.equal(post({ action: 'save', key, answers: [item('q17', { text: 'первый' })] }).ok, true);
  assert.equal(post({ action: 'save', key, answers: [item('q17', { text: 'второй', updatedAt: T(5) })] }).ok, true);
  assert.equal(sheet().getLastRow(), 2);
  let rows = post({ action: 'load', key }).answers;
  assert.equal(rows.length, 1);
  assert.equal(rows[0].text, 'второй');
  assert.equal(rows[0].createdAt, T(0));
  post({ action: 'save', key, answers: [{ id: 'q17', updatedAt: T(9), deleted: true }] });
  assert.equal(post({ action: 'load', key }).answers.length, 0);
});

test('старая версия не заменяет новую, в том числе после удаления', () => {
  const { post, key } = makeEnv();
  post({ action: 'save', key, answers: [item('q02', { text: 'новая', updatedAt: T(10) })] });
  const r = post({ action: 'save', key, answers: [item('q02', { text: 'старая', updatedAt: T(3) })] });
  assert.deepEqual(r.skipped, ['q02']);
  assert.equal(post({ action: 'load', key }).answers[0].text, 'новая');
  post({ action: 'save', key, answers: [{ id: 'q02', updatedAt: T(20), deleted: true }] });
  post({ action: 'save', key, answers: [item('q02', { text: 'запоздалая', updatedAt: T(15) })] });
  assert.equal(post({ action: 'load', key }).answers.length, 0);
  post({ action: 'save', key, answers: [item('q02', { text: 'снова', updatedAt: T(30) })] });
  assert.equal(post({ action: 'load', key }).answers[0].text, 'снова');
});

test('повтор того же запроса не создаёт дублей', () => {
  const { post, key, sheet } = makeEnv();
  const batch = [item('q01'), item('q02'), item('q03')];
  post({ action: 'save', key, answers: batch });
  post({ action: 'save', key, answers: batch });
  assert.equal(sheet().getLastRow(), 4);
});

test('«=1+1», казахские буквы и эмодзи сохраняются как текст', () => {
  const { post, key } = makeEnv();
  const text = '=1+1 әғқңөұүһі ӘҒҚҢӨҰҮҺІ 🌟👩‍🚀';
  post({ action: 'save', key, answers: [item('q05', { text, value: '=SUM(A1)' })] });
  const a = post({ action: 'load', key }).answers[0];
  assert.equal(a.text, text);
  assert.equal(a.value, '=SUM(A1)');
});

test('проверки: id, длина, число ответов', () => {
  const { post, key } = makeEnv();
  assert.equal(post({ action: 'save', key, answers: [item('q43')] }).ok, false);
  assert.equal(post({ action: 'save', key, answers: [item('q00')] }).ok, false);
  assert.equal(post({ action: 'save', key, answers: [item('q01', { text: 'я'.repeat(10001) })] }).ok, false);
  assert.equal(post({ action: 'save', key, answers: [item('q01', { text: 'я'.repeat(10000) })] }).ok, true);
  const many = Array.from({ length: 43 }, (_, i) => item('q' + String((i % 42) + 1).padStart(2, '0')));
  assert.equal(post({ action: 'save', key, answers: many }).ok, false);
  assert.equal(post({ action: 'save', key, answers: [] }).ok, false);
  assert.equal(post({ action: 'save', key, answers: [item('q01', { type: 'html' })] }).ok, false);
  assert.equal(post({ action: 'oops', key }).ok, false);
});

test('clearAnswers очищает таблицу', () => {
  const env = makeEnv();
  env.post({ action: 'save', key: env.key, answers: [item('q01'), item('q02')] });
  env.post({ action: 'save', key: env.key, answers: [{ id: 'q03', updatedAt: T(4), deleted: true }] });
  env.ctx.clearAnswers();
  assert.equal(env.post({ action: 'load', key: env.key }).answers.length, 0);
  assert.equal(env.props.has('del:q03'), false);
});
