/* Server: nguồn quyết định cuối cùng. Chỉ dùng module có sẵn của Node.js.
 *
 *   node server.js                      RTT mô phỏng 300 ms
 *   PORT=3000 WAN_RTT_MS=0 node server.js
 *
 * Mỗi request API bị giữ thêm nửa RTT ở chiều đi và nửa RTT ở chiều về để giả lập mạng WAN. */
'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { promisify } = require('node:util');
const { validate, FIELDS } = require('./shared/rules.js');

const scrypt = promisify(crypto.scrypt);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const MAX_BODY = 10 * 1024;

// Danh sách cố định: không ghép đường dẫn từ URL nên không có lỗ hổng path traversal
const STATIC = {
  '/': ['public/index.html', 'text/html; charset=utf-8'],
  '/app.js': ['public/app.js', 'text/javascript; charset=utf-8'],
  '/style.css': ['public/style.css', 'text/css; charset=utf-8'],
  '/rules.js': ['shared/rules.js', 'text/javascript; charset=utf-8'],
};

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

async function readJson(req) {
  if (!(req.headers['content-type'] || '').startsWith('application/json')) {
    throw new HttpError(415, 'Cần Content-Type: application/json');
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw new HttpError(413, 'Dữ liệu quá lớn');
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new HttpError(400, 'JSON không hợp lệ');
  }
}

function createServer({ rtt = 300, log = console.log } = {}) {
  const users = new Map([['admin', { email: 'admin@example.com' }]]);   // tên viết thường -> tài khoản

  async function register(req) {
    const body = await readJson(req);
    // 1. Kiểm tra lại toàn bộ định dạng. Không tin client: JavaScript phía client có thể bị bỏ qua.
    const errors = validate(body);
    if (Object.keys(errors).length) return [400, { errors }];
    // 2. Luật mà chỉ server biết: tên đã có người dùng chưa. Client không thể tự kiểm tra.
    const key = body.username.toLowerCase();
    if (users.has(key)) return [409, { errors: { username: 'Tên đăng nhập đã có người dùng.' } }];
    users.set(key, { email: body.email });                              // giữ chỗ trước khi chờ băm mật khẩu
    const salt = crypto.randomBytes(16);
    const hash = await scrypt(body.password, salt, 32);
    users.set(key, { email: body.email, salt, hash });
    return [201, { username: body.username, message: 'Đăng ký thành công.' }];
  }

  const api = {
    'POST /api/register': register,
    'GET /api/username': async (req, url) => {                          // hỏi trước, bất đồng bộ, chỉ là gợi ý
      const name = url.searchParams.get('name') || '';
      if (FIELDS.username(name)) return [400, { errors: { username: FIELDS.username(name) } }];
      return [200, { available: !users.has(name.toLowerCase()) }];
    },
    'GET /api/config': async () => [200, { rtt }],
  };

  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const send = (status, body, type = 'application/json; charset=utf-8') => {
      res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'self'" });
      res.end(body);
    };
    if (req.method === 'GET' && Object.hasOwn(STATIC, url.pathname)) {
      const [file, type] = STATIC[url.pathname];
      return send(200, fs.readFileSync(path.join(__dirname, file)), type);
    }
    if (!url.pathname.startsWith('/api/')) return send(404, '{"message":"Không tìm thấy"}');

    const started = performance.now();
    await sleep(rtt / 2);
    let status, body;
    try {
      const handler = api[`${req.method} ${url.pathname}`];
      if (!handler) throw new HttpError(404, 'Không có API này');
      [status, body] = await handler(req, url);
    } catch (error) {
      status = error.status || 500;
      body = { message: error.status ? error.message : 'Lỗi server' };
    }
    await sleep(rtt / 2);
    const detail = body.errors ? Object.keys(body.errors).join(', ') : body.message || '';
    log(`[SERVER] ${req.method} ${url.pathname} -> ${status} | ${(performance.now() - started).toFixed(0)} ms | ${detail}`);
    send(status, JSON.stringify(body));
  });
}

if (require.main === module) {
  const port = Number(process.env.PORT || 3000);
  const rtt = Number(process.env.WAN_RTT_MS ?? 300);
  createServer({ rtt }).listen(port, '127.0.0.1', () =>
    console.log(`[SERVER] http://localhost:${port} | RTT mô phỏng ${rtt} ms`));
}
module.exports = { createServer };
