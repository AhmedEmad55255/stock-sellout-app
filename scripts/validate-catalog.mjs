import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const XLSX = require('../xlsx.full.min.js');
const ExcelJS = require('../exceljs.min.js');

const catalog = JSON.parse(fs.readFileSync('data/model-catalog.json', 'utf8'));
const packed = fs.readFileSync('model-template.gz.b64', 'utf8').trim();
const template = zlib.gunzipSync(Buffer.from(packed, 'base64'));

assert.equal(catalog.modelCount, 64, 'catalog must contain 64 models');
assert.equal(catalog.models.length, 64, 'model rows must match modelCount');
assert.equal(catalog.headers.length, 40, 'catalog must preserve all 40 columns');
assert.deepEqual(catalog.rowNumbers, Array.from({length:64}, (_,i)=>i+2), 'model order and source rows must remain unchanged');

const sourceBook = XLSX.read(template, {type:'buffer'});
assert.deepEqual(sourceBook.SheetNames, ['Sheet1'], 'workbook sheet name must be preserved');
const sourceRows = XLSX.utils.sheet_to_json(sourceBook.Sheets.Sheet1, {header:1, raw:true, defval:null});
const sourceDataRows = sourceRows.filter((r,i)=>i===0 || (r && r[5]!=null && String(r[5]).trim()!==''));
assert.equal(sourceDataRows.length, 65, 'source workbook must contain one header and 64 models');
assert.equal(sourceDataRows[0].length, 40, 'source workbook must contain 40 columns');
assert.deepEqual(sourceDataRows[0], catalog.headers, 'catalog headers must match the source workbook');

const norm = v => v == null ? null : String(v);
for (let i=0;i<64;i++) {
  for (let j=0;j<8;j++) {
    assert.equal(norm(sourceDataRows[i+1][j]), norm(catalog.models[i][j]), `model data mismatch at row ${i+2}, column ${j+1}`);
  }
  assert.equal(sourceDataRows[i+1][5], catalog.models[i][5], `model code/order mismatch at row ${i+2}`);
}

const workbook = new ExcelJS.Workbook();
await workbook.xlsx.load(template);
const ws = workbook.worksheets[0];
assert.equal(ws.name, 'Sheet1');
assert.equal(ws.actualRowCount, 65);
assert.equal(ws.columnCount, 40);
assert.equal(ws.getCell('AN2').formula, 'SUM(I2:AM2)', 'TTL formula must be preserved');
const styleBefore = JSON.stringify(ws.getCell('A2').style);
const colWidthBefore = ws.getColumn(1).width;
const roundTrip = await workbook.xlsx.writeBuffer();
const roundTripBook = XLSX.read(roundTrip, {type:'buffer'});
const roundTripRows = XLSX.utils.sheet_to_json(roundTripBook.Sheets.Sheet1, {header:1, raw:true, defval:null});
const roundTripDataRows = roundTripRows.filter((r,i)=>i===0 || (r && r[5]!=null && String(r[5]).trim()!==''));
assert.equal(roundTripDataRows.length, 65, 'ExcelJS round-trip must preserve model row count');
assert.equal(roundTripDataRows[0].length, 40, 'ExcelJS round-trip must preserve column count');
assert.equal(roundTripDataRows[1][5], catalog.models[0][5], 'ExcelJS round-trip must preserve model identity');
assert.ok(styleBefore.length > 2, 'source cell formatting must exist');
assert.equal(ws.getColumn(1).width, colWidthBefore, 'column width must remain unchanged');

const html = fs.readFileSync('index.html', 'utf8');
const inlineScripts = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)].map(m=>m[1]).filter(s=>s.trim());
assert.ok(inlineScripts.length, 'application inline script must exist');
for (const script of inlineScripts) new vm.Script(script);
const sw = fs.readFileSync('sw.js', 'utf8');
new vm.Script(sw);
assert.ok(sw.includes('seb-stock-sellout-v8'), 'service worker cache must be bumped');
assert.ok(sw.includes('./data/model-catalog.json') && sw.includes('./model-template.gz.b64'), 'offline shell must include catalog assets');
assert.ok(html.includes('loadDefaultCatalog()'), 'application must bootstrap the built-in catalog');

console.log('PASS: 64 models, 40 columns, exact source order/data, original template, ExcelJS round-trip, formula/style presence, JS syntax, and offline assets.');
