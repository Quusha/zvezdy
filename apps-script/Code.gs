/**
 * Сервер для «42 звезды о тебе».
 * Скрипт привязан к Google Таблице (Расширения → Apps Script).
 * Ответы лежат на листе «answers», одна строка на вопрос.
 *
 * Запуск вручную из редактора:
 *   setup()         создать лист, сгенерировать ключ и вывести личную ссылку в журнал
 *   showLink()      ещё раз показать личную ссылку
 *   newKey()        выдать новый ключ (старая ссылка перестанет работать)
 *   clearAnswers()  удалить все ответы (например, тестовые)
 */

// Адрес страницы на GitHub Pages, к нему добавляется #ключ.
var PAGE_URL = 'https://quusha.github.io/zvezdy/';

var SHEET = 'answers';
var HEAD = ['id', 'section', 'question', 'type', 'value', 'text', 'createdAt', 'updatedAt'];
var TYPES = ['text', 'phrase', 'choice', 'multi', 'scale', 'color'];
var ID_RE = /^q(0[1-9]|[1-3][0-9]|4[0-2])$/;
var ISO_RE = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/;
var MAX_TEXT = 10000;
var MAX_ITEMS = 42;

function doPost(e) {
  var req;
  try {
    req = JSON.parse((e && e.postData && e.postData.contents) || '');
  } catch (err) {
    return out_({ ok: false, error: 'bad_request' });
  }
  if (!req || typeof req !== 'object') return out_({ ok: false, error: 'bad_request' });
  if (!keyOk_(req.key)) return out_({ ok: false, error: 'auth' });

  if (req.action === 'load') return out_({ ok: true, answers: readAll_() });
  if (req.action === 'save') return out_(save_(req.answers));
  return out_({ ok: false, error: 'bad_request' });
}

function doGet() {
  return out_({ ok: false, error: 'use_post' });
}

// ---------- запись ----------

function save_(items) {
  if (!Array.isArray(items) || items.length < 1 || items.length > MAX_ITEMS) {
    return { ok: false, error: 'bad_request' };
  }
  for (var i = 0; i < items.length; i++) {
    if (!valid_(items[i])) return { ok: false, error: 'bad_request', id: items[i] && items[i].id };
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sheet = sheet_();
    var props = PropertiesService.getScriptProperties();
    var saved = [];
    var skipped = [];
    for (var j = 0; j < items.length; j++) {
      var it = items[j];
      var row = findRow_(sheet, it.id);
      var stored = row ? String(sheet.getRange(row, 8).getDisplayValue()) : '';
      var tomb = props.getProperty('del:' + it.id) || '';

      // Сервер никогда не заменяет более новую версию старой.
      if ((stored && it.updatedAt <= stored) || (tomb && it.updatedAt <= tomb)) {
        skipped.push(it.id);
        continue;
      }
      if (it.deleted) {
        if (row) sheet.deleteRow(row);
        props.setProperty('del:' + it.id, it.updatedAt);
      } else {
        var createdAt = row ? String(sheet.getRange(row, 7).getDisplayValue()) || it.createdAt : it.createdAt;
        var values = [it.id, it.section, it.question, it.type, it.value, it.text, createdAt, it.updatedAt];
        writeRow_(sheet, row || sheet.getLastRow() + 1, values);
        if (tomb) props.deleteProperty('del:' + it.id);
      }
      saved.push(it.id);
    }
    return { ok: true, saved: saved, skipped: skipped };
  } finally {
    lock.releaseLock();
  }
}

function valid_(it) {
  if (!it || typeof it !== 'object') return false;
  if (typeof it.id !== 'string' || !ID_RE.test(it.id)) return false;
  if (typeof it.updatedAt !== 'string' || !ISO_RE.test(it.updatedAt)) return false;
  if (it.deleted === true) return true;
  if (typeof it.createdAt !== 'string' || !ISO_RE.test(it.createdAt)) return false;
  if (TYPES.indexOf(it.type) < 0) return false;
  if (!str_(it.section, 100) || !str_(it.question, 500)) return false;
  if (!str_(it.value, 2000) || !str_(it.text, MAX_TEXT)) return false;
  return true;
}

function str_(v, max) {
  return typeof v === 'string' && v.length <= max;
}

/** Ячейки в текстовом формате, чтобы ответ «=1+1» не стал формулой. */
function writeRow_(sheet, row, values) {
  var range = sheet.getRange(row, 1, 1, HEAD.length);
  range.setNumberFormat('@');
  range.setValues([values]);
  // Страховка: если Таблица всё же распознала формулу, записываем с апострофом.
  var f = range.getFormulas()[0];
  var fixed = false;
  for (var i = 0; i < f.length; i++) {
    if (f[i]) {
      values[i] = "'" + values[i];
      fixed = true;
    }
  }
  if (fixed) range.setValues([values]);
}

// ---------- чтение ----------

function readAll_() {
  var sheet = sheet_();
  var last = sheet.getLastRow();
  if (last < 2) return [];
  var rows = sheet.getRange(2, 1, last - 1, HEAD.length).getDisplayValues();
  var list = [];
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (!ID_RE.test(r[0])) continue;
    list.push({ id: r[0], type: r[3], value: r[4], text: r[5], createdAt: r[6], updatedAt: r[7] });
  }
  return list;
}

function findRow_(sheet, id) {
  var last = sheet.getLastRow();
  if (last < 2) return 0;
  var ids = sheet.getRange(2, 1, last - 1, 1).getDisplayValues();
  for (var i = 0; i < ids.length; i++) if (ids[i][0] === id) return i + 2;
  return 0;
}

function sheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET);
    sheet.getRange(1, 1, 1, HEAD.length).setValues([HEAD]);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

// ---------- ключ ----------

function keyOk_(k) {
  var real = PropertiesService.getScriptProperties().getProperty('KEY');
  if (!real || typeof k !== 'string' || k.length !== real.length) return false;
  var diff = 0;
  for (var i = 0; i < real.length; i++) diff |= real.charCodeAt(i) ^ k.charCodeAt(i);
  return diff === 0;
}

function makeKey_() {
  return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
}

function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

// ---------- запуск вручную ----------

function setup() {
  var props = PropertiesService.getScriptProperties();
  if (!props.getProperty('KEY')) props.setProperty('KEY', makeKey_());
  var sheet = sheet_();
  sheet.getRange(1, 1, sheet.getMaxRows(), HEAD.length).setNumberFormat('@');
  showLink();
}

function showLink() {
  var k = PropertiesService.getScriptProperties().getProperty('KEY');
  if (!k) {
    Logger.log('Ключа пока нет. Запусти setup().');
    return;
  }
  Logger.log('Личная ссылка: ' + PAGE_URL + '#' + k);
}

function newKey() {
  PropertiesService.getScriptProperties().setProperty('KEY', makeKey_());
  showLink();
}

function clearAnswers() {
  var sheet = sheet_();
  var last = sheet.getLastRow();
  if (last > 1) sheet.deleteRows(2, last - 1);
  var props = PropertiesService.getScriptProperties();
  props.getKeys().forEach(function (k) {
    if (k.indexOf('del:') === 0) props.deleteProperty(k);
  });
  Logger.log('Ответы удалены.');
}
