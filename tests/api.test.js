// Chạy:  npm test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createServer } = require('../server.js');
const { validate } = require('../shared/rules.js');

const GOOD = { username: 'nguyen', email: 'nguyen@example.com', password: 'matkhau2027' };
let server, base;
test.before(async () => {
  server = createServer({ rtt: 0, log: () => {} });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => { server.close(); server.closeAllConnections(); });
const post = (body, headers = { 'Content-Type': 'application/json' }) => fetch(`${base}/api/register`,
  { method: 'POST', headers, body: typeof body === 'string' ? body : JSON.stringify(body) });

test('luật định dạng dùng chung', () => {
  assert.deepEqual(validate(GOOD), {});
  for (const [field, values] of Object.entries({
    username: ['ab', 'a'.repeat(21), 'có dấu', ' nguyen'],
    email: ['x', 'a@b', 'a b@c.vn', 'a@b..vn', '@b.vn'],
    password: ['abc123', 'chicochuthoi', '1234567890', 'a1'.repeat(40)],
  })) for (const value of values) assert.deepEqual(Object.keys(validate({ ...GOOD, [field]: value })), [field], value);
  assert.equal(Object.keys(validate(null)).length, 3);
});

test('đăng ký, rồi trùng tên kể cả khác hoa thường', async () => {
  assert.equal((await post(GOOD)).status, 201);
  assert.equal((await post({ ...GOOD, username: 'NGUYEN' })).status, 409);
  const check = await (await fetch(`${base}/api/username?name=Nguyen`)).json();
  assert.equal(check.available, false);
});

test('hai request cùng tên đến cùng lúc: chỉ một thành công', async () => {
  const results = await Promise.all([1, 2, 3].map(() => post({ ...GOOD, username: 'dongthoi' })));
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409, 409]);
});

test('server chặn dữ liệu xấu dù client bị bỏ qua', async () => {
  assert.equal((await post({ ...GOOD, username: 'x1y', password: '1' })).status, 400);
  assert.equal((await post({ username: {}, email: [], password: 1 })).status, 400);
  assert.equal((await post('{hỏng')).status, 400);
  assert.equal((await post('null')).status, 400);
  assert.equal((await post('a=1', { 'Content-Type': 'application/x-www-form-urlencoded' })).status, 415);
  assert.equal((await post({ ...GOOD, note: 'x'.repeat(20000) })).status, 413);
});

test('phục vụ file tĩnh, không lộ file khác', async () => {
  assert.match(await (await fetch(`${base}/`)).text(), /Đăng ký tài khoản/);
  assert.match(await (await fetch(`${base}/rules.js`)).text(), /validate/);
  for (const url of ['/server.js', '/%2e%2e/server.js', '/constructor', '/api/khong-co']) {
    assert.equal((await fetch(base + url)).status, 404, url);
  }
});
