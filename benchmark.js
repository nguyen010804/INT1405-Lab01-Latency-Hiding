/* Task 3: đo chênh lệch giữa hai cách kiểm tra, với nhiều mức RTT.
 *   node benchmark.js [--log logs/trace.txt] */
'use strict';
const fs = require('node:fs');
const { createServer } = require('./server.js');
const { validate } = require('./shared/rules.js');

const file = process.argv[2] === '--log' ? process.argv[3] : null;
if (file) fs.writeFileSync(file, '');
const say = (text) => { console.log(text); if (file) fs.appendFileSync(file, text + '\n'); };

// Một người dùng điền form: hai lần đầu còn lỗi, lần thứ ba mới đúng
const attempts = (name) => [
  { username: 'ng', email: 'nguyen@', password: '123' },
  { username: name, email: 'nguyen@example.com', password: 'matkhau' },
  { username: name, email: 'nguyen@example.com', password: 'matkhau2027' },
];

async function session(base, name, clientFirst) {
  let requests = 0, feedback = 0, faulty = 0;
  const start = performance.now();
  for (const data of attempts(name)) {
    const t = performance.now();
    if (clientFirst && Object.keys(validate(data)).length) {
      feedback += performance.now() - t; faulty++;
      continue;                                                // client chặn, không tốn request
    }
    requests++;
    const response = await fetch(`${base}/api/register`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
    });
    await response.json();
    if (response.status !== 201) { feedback += performance.now() - t; faulty++; }
  }
  return { requests, feedback: feedback / faulty, total: performance.now() - start };
}

(async () => {
  say('Kịch bản: điền form 3 lần (2 lần sai, 1 lần đúng). Lấy trung bình 5 lượt.\n');
  say('RTT mô phỏng | Cách kiểm tra      | Request | Chờ báo lỗi (ms) | Tổng thời gian chờ (ms)');
  say('-------------+--------------------+---------+------------------+------------------------');
  for (const rtt of [0, 50, 150, 300]) {
    const server = createServer({ rtt, log: () => {} });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const base = `http://127.0.0.1:${server.address().port}`;
    await session(base, 'khoi_dong', false);                   // làm nóng, không tính vào kết quả
    for (const clientFirst of [false, true]) {
      const runs = [];
      for (let i = 0; i < 5; i++) runs.push(await session(base, `user_${clientFirst}_${i}`, clientFirst));
      const mean = (key) => runs.reduce((sum, r) => sum + r[key], 0) / runs.length;
      say(`${String(rtt).padStart(9)} ms | ${(clientFirst ? 'Client rồi server' : 'Chỉ server').padEnd(18)} | `
        + `${mean('requests').toFixed(0).padStart(7)} | ${mean('feedback').toFixed(3).padStart(16)} | ${mean('total').toFixed(1).padStart(23)}`);
    }
    server.close(); server.closeAllConnections();
  }

  say('\nBỏ qua client: gửi thẳng dữ liệu sai tới server');
  const server = createServer({ rtt: 0, log: say });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const send = (body, type = 'application/json') => fetch(`http://127.0.0.1:${server.address().port}/api/register`,
    { method: 'POST', headers: { 'Content-Type': type }, body });
  const cases = [
    ['mật khẩu yếu', JSON.stringify({ username: 'hacker', email: 'h@x.vn', password: '1' }), 400],
    ['thiếu trường', '{}', 400],
    ['sai kiểu dữ liệu', JSON.stringify({ username: ['admin'], email: {}, password: 12345678 }), 400],
    ['tên đã có (khác hoa thường)', JSON.stringify({ username: 'ADMIN', email: 'a@b.vn', password: 'matkhau2027' }), 409],
    ['JSON hỏng', '{hỏng', 400],
  ];
  let passed = 0;
  for (const [name, body, expected] of cases) {
    const { status } = await send(body);
    passed += status === expected;
    say(`   ${status === expected ? 'PASS' : 'FAIL'} ${name}: mong đợi ${expected}, nhận ${status}`);
  }
  server.close(); server.closeAllConnections();
  say(`\nTỔNG KẾT: ${passed}/${cases.length} trường hợp bị server chặn đúng`);
  process.exitCode = passed === cases.length ? 0 : 1;
})();
