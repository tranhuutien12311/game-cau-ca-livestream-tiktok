// Tạo dự án Ao Cá Live mới từ mẫu: node tao-du-an.js <thư mục đích> [--install]
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const dest = process.argv[2];
if (!dest) { console.error('Cách dùng: node tao-du-an.js <thư mục đích> [--install]'); process.exit(1); }
const src = path.join(__dirname, '..', 'template');
const out = path.resolve(dest);
if (fs.existsSync(out) && fs.readdirSync(out).length) {
  console.error('Thư mục đích đã có file, không ghi đè: ' + out);
  process.exit(2);
}
fs.cpSync(src, out, { recursive: true });
console.log('Đã chép mẫu vào ' + out);
if (process.argv.includes('--install')) {
  console.log('Đang cài thư viện (npm install)...');
  execSync('npm install', { cwd: out, stdio: 'inherit' });
}
console.log('Xong. Chạy: cd "' + out + '" && npm start  (hoặc bấm đúp 1-chay-server.bat)');
