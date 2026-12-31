'use strict';
const $ = (id) => document.getElementById(id);
const form = $('form');
const NAMES = ['username', 'email', 'password'];
const readForm = () => Object.fromEntries(NAMES.map((n) => [n, form.elements[n].value]));
const clientFirst = () => form.elements.mode.value === 'client';

function show(name, message, ok = false) {
  // textContent, không dùng innerHTML: dữ liệu người dùng không bao giờ được chạy như HTML
  $(`${name}-msg`).textContent = message || '';
  $(`${name}-msg`).classList.toggle('ok', ok);
  form.elements[name].setAttribute('aria-invalid', String(Boolean(message) && !ok));
}

function addLog(action, requests, ms) {
  const row = $('log').insertRow(0);
  for (const text of [action, requests, `${ms < 1 ? '< 1' : ms.toFixed(0)} ms`]) row.insertCell().textContent = text;
  while ($('log').rows.length > 12) $('log').deleteRow(-1);
}

async function post(data) {
  const start = performance.now();
  const response = await fetch('/api/register', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
  });
  const body = await response.json();
  return { status: response.status, body, ms: performance.now() - start };
}

// Phản hồi từng ô ngay khi rời ô. Ô tên đăng nhập còn hỏi server bất đồng bộ, không chặn người dùng.
for (const name of NAMES) {
  form.elements[name].addEventListener('blur', async () => {
    const value = form.elements[name].value;
    if (!clientFirst() || !value) return;
    const start = performance.now();
    const error = Rules.FIELDS[name](value);
    show(name, error);
    addLog(`Kiểm tra ô ${name}`, 0, performance.now() - start);
    if (name !== 'username' || error) return;
    try {
      const response = await fetch(`/api/username?name=${encodeURIComponent(value)}`);
      const { available } = await response.json();
      if (form.elements.username.value !== value) return;      // người dùng đã gõ tiếp, bỏ kết quả cũ
      show('username', available ? 'Tên này còn trống.' : 'Tên đăng nhập đã có người dùng.', available);
    } catch { /* chỉ là gợi ý, server sẽ kiểm tra lại khi gửi */ }
  });
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const data = readForm();
  NAMES.forEach((n) => show(n, ''));
  $('result').textContent = '';
  if (clientFirst()) {
    const start = performance.now();
    const errors = Rules.validate(data);
    const ms = performance.now() - start;
    if (Object.keys(errors).length) {
      for (const [name, message] of Object.entries(errors)) show(name, message);
      addLog('Gửi form: client chặn', 0, ms);
      form.elements[Object.keys(errors)[0]].focus();
      return;
    }
  }
  $('submit').disabled = true;
  try {
    const { status, body, ms } = await post(data);
    addLog(`Gửi form: server trả ${status}`, 1, ms);
    for (const [name, message] of Object.entries(body.errors || {})) show(name, message);
    $('result').className = status === 201 ? 'ok' : 'bad';
    $('result').textContent = status === 201 ? body.message : body.message || 'Hãy sửa các ô báo lỗi.';
  } catch {
    $('result').className = 'bad';
    $('result').textContent = 'Không kết nối được server. Dữ liệu vẫn còn trong form, hãy thử lại.';
  } finally {
    $('submit').disabled = false;
  }
});

$('bench').addEventListener('click', async () => {
  $('bench').disabled = true;
  const bad = { username: 'a', email: 'sai', password: '123' };
  try {
    let local = 0, remote = 0;
    for (let i = 0; i < 10; i++) {
      $('bench-result').textContent = `Đang đo ${i + 1}/10...`;
      const start = performance.now();
      for (let k = 0; k < 1000; k++) Rules.validate(bad);      // lặp 1000 lần vì đồng hồ trình duyệt bị làm tròn
      local += (performance.now() - start) / 1000;
      remote += (await post(bad)).ms;
    }
    $('bench-result').textContent = `Client: ${(local / 10).toFixed(4)} ms, 0 request\nServer: ${(remote / 10).toFixed(1)} ms, 1 request`;
  } catch {
    $('bench-result').textContent = 'Không kết nối được server.';
  } finally {
    $('bench').disabled = false;
  }
});

fetch('/api/config').then((r) => r.json()).then(({ rtt }) => { $('rtt').textContent = `${rtt} ms`; })
  .catch(() => { $('rtt').textContent = 'không rõ'; });
