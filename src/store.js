// Lưu/đọc dữ liệu JSON trong thư mục data/
const fs = require('fs');
const path = require('path');

// Thư mục dữ liệu (đặt biến môi trường DATA_DIR để chạy thử với dữ liệu riêng)
const DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
fs.mkdirSync(DIR, { recursive: true });

function load(name, defaults) {
  try {
    const raw = fs.readFileSync(path.join(DIR, name + '.json'), 'utf8');
    return { ...defaults, ...JSON.parse(raw) };
  } catch {
    return { ...defaults };
  }
}

const timers = {};
function save(name, obj) {
  clearTimeout(timers[name]);
  timers[name] = setTimeout(() => {
    try {
      fs.writeFileSync(path.join(DIR, name + '.json'), JSON.stringify(obj, null, 2));
    } catch (e) {
      console.error('Không lưu được', name, e.message);
    }
  }, 500);
}

module.exports = { load, save };
