import { Hono } from 'hono';
import { isValidPhone, normalizePhone } from '../../shared/rules.js';
import { nextCounter, nowIso } from '../lib/db.js';
import { jsonError, readJson } from '../lib/http.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VALID_TOPICS = new Set(['Đơn hàng', 'Bán lại sách', 'Đánh giá', 'Góp ý khác']);

const contactRoutes = new Hono();

contactRoutes.post('/', async (c) => {
  if (!c.env?.DB) {
    return jsonError(c, 503, 'Cơ sở dữ liệu chưa được cấu hình.');
  }
  const body = await readJson(c);
  if (!body) return jsonError(c, 400, 'Dữ liệu gửi lên không hợp lệ.');

  const trimStr = (v) => (typeof v === 'string' ? v.trim() : '');
  const fieldErrors = {};

  const name = trimStr(body.name);
  if (!name) fieldErrors.name = 'Vui lòng nhập họ và tên.';
  else if (name.length > 100) fieldErrors.name = 'Họ và tên tối đa 100 ký tự.';

  const rawContact = trimStr(body.contact);
  if (!rawContact) {
    fieldErrors.contact = 'Vui lòng nhập email hoặc số điện thoại để chúng mình phản hồi.';
  } else if (!EMAIL_RE.test(rawContact) && !isValidPhone(rawContact)) {
    fieldErrors.contact = 'Vui lòng nhập email hoặc số điện thoại hợp lệ.';
  }

  const topic = trimStr(body.topic);
  if (!topic) fieldErrors.topic = 'Vui lòng chọn chủ đề.';
  else if (!VALID_TOPICS.has(topic)) fieldErrors.topic = 'Chủ đề không hợp lệ.';

  const orderCode = trimStr(body.orderCode).slice(0, 40);
  const message = trimStr(body.message);
  if (message.length < 20) fieldErrors.message = 'Nội dung cần ít nhất 20 ký tự.';
  else if (message.length > 1000) fieldErrors.message = 'Nội dung tối đa 1.000 ký tự.';

  if (Object.keys(fieldErrors).length) {
    return jsonError(c, 400, Object.values(fieldErrors)[0], fieldErrors);
  }

  const user = c.get('user');
  const contact = isValidPhone(rawContact) ? normalizePhone(rawContact) : rawContact.toLowerCase();
  const seq = await nextCounter(c.env.DB, 'contact');
  const id = `LH-${String(seq).padStart(4, '0')}`;
  const now = nowIso();

  await c.env.DB
    .prepare(
      `INSERT INTO contact_messages (id, user_id, name, contact, topic, order_code, message, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'new', ?)`
    )
    .bind(id, user?.id ?? null, name, contact, topic, orderCode, message, now)
    .run();

  return c.json(
    {
      id,
      demo: true,
      message: 'Demo: Soil Sách đã ghi nhận yêu cầu của bạn.',
    },
    201
  );
});

export default contactRoutes;
