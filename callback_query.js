import { api, kv } from 'sdk';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const fullName = (u) => [u.first_name, u.last_name].filter(Boolean).join(' ') || 'کاربر';
const TTL = 2592000;

function randomId() {
  let t = '';
  while (t.length < 16) t += Math.random().toString(36).slice(2);
  return t.slice(0, 16);
}

async function makeLink(user) {
  const key = `user:${user.id}`;
  let token = await kv.get(key, { consistent: true });
  if (!token) {
    token = randomId();
    if (!(await kv.add(key, token))) token = await kv.get(key, { consistent: true });
  }
  await kv.set(`link:${token}`, { id: user.id, name: fullName(user) });

  const me = await api.getMe();
  const label = user.username || String(user.id);
  return `https://t.me/${me.username}?start=${label}_fozol_yab_${token}`;
}

export default async function (q) {
  const answer = (text = '') => api.answerCallbackQuery({ callback_query_id: q.id, text });
  const user = q.from;

  // ساخت لینک
  if (q.data === 'make') {
    const link = await makeLink(user);
    await api.sendMessage({
      chat_id: user.id,
      parse_mode: 'HTML',
      link_preview_options: { is_disabled: true },
      text: `لینک شما:\n<code>${link}</code>\n\nهرکسی روی لینک شما کیلیک کند فورا به شما گذارش داده میشود`,
    });
    return answer('لینکت ساخته شد ✅');
  }

  if (q.data === 'cancel') return answer('باشه، چیزی فرستاده نشد');

  const m = q.data?.match(/^(sorry|yes|no):([a-z0-9]{16})$/);
  if (!m) return answer();

  const [, action, id] = m;
  const c = await kv.get(`case:${id}`, { consistent: true });
  if (!c) return answer('این درخواست منقضی شده');

  // دکمه معذرت خواهی
  if (action === 'sorry') {
    if (user.id !== c.victim) return answer('این دکمه برا تو نیست');

    const lock = `sorry:${id}`;
    if (!(await kv.add(lock, 1, { ttl: TTL }))) {
      return answer('قبلا عذرخواهی کردی، منتظر باش 😅');
    }

    try {
      await api.sendMessage({
        chat_id: c.owner,
        parse_mode: 'HTML',
        text: `کاربر ${esc(c.victimName)} فوضول شما درخواست عذرخواهی خواست\nآیا این درخواست رو می پذیرید؟`,
        reply_markup: {
          inline_keyboard: [[
            { text: '✅ بله', callback_data: `yes:${id}` },
            { text: '❌ خیر', callback_data: `no:${id}` },
          ]],
        },
      });
    } catch (e) {
      console.error(e);
      await kv.delete(lock);
      return answer('نشد بفرستم، دوباره امتحان کن');
    }
    return answer('عذرخواهیت فرستاده شد 🙏');
  }

  // دکمه بله یا خیر
  if (user.id !== c.owner) return answer('این دکمه برا تو نیست');

  const lock = `decided:${id}`;
  if (!(await kv.add(lock, action, { ttl: TTL }))) {
    return answer('قبلا جواب دادی');
  }

  let text;
  if (action === 'yes') {
    text = `کاربر ${esc(c.victimName)} شما توسط رییس لینک ${esc(c.ownerName)} بخشیده شدید\nحواستان باشد که روی لینک او دیگر کیلیک نکنید!`;
  } else {
    text = `کاربر ${esc(c.victimName)} رییس لینک عذرخواهی شمارو نبخشیده است و داره به سمت پیوی شما میاد که آلاسکارو از دستون برداره بکوبونه به کلتون`;
  }

  try {
    await api.sendMessage({
      chat_id: c.victim,
      parse_mode: 'HTML',
      text
    });
  } catch (e) {
    console.error(e);
    await kv.delete(lock);
    return answer('نشد به فوضول پیام بدم، دوباره امتحان کن');
  }

  return answer(action === 'yes' ? 'بخشیدیش 😇' : 'نبخشیدیش 😈');
}import { api, kv } from 'sdk';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const fullName = (u) => [u.first_name, u.last_name].filter(Boolean).join(' ') || 'کاربر';
const TTL = 2592000;

function randomId() {
  let t = '';
  while (t.length < 16) t += Math.random().toString(36).slice(2);
  return t.slice(0, 16);
}

async function makeLink(user) {
  const key = `user:${user.id}`;
  let token = await kv.get(key, { consistent: true });
  if (!token) {
    token = randomId();
    if (!(await kv.add(key, token))) token = await kv.get(key, { consistent: true });
  }
  await kv.set(`link:${token}`, { id: user.id, name: fullName(user) });

  const me = await api.getMe();
  const label = user.username || String(user.id);
  return `https://t.me/${me.username}?start=${label}_fozol_yab_${token}`;
}

export default async function (q) {
  const answer = (text = '') => api.answerCallbackQuery({ callback_query_id: q.id, text });
  const user = q.from;

  // ساخت لینک
  if (q.data === 'make') {
    const link = await makeLink(user);
    await api.sendMessage({
      chat_id: user.id,
      parse_mode: 'HTML',
      link_preview_options: { is_disabled: true },
      text: `لینک شما:\n<code>${link}</code>\n\nهرکسی روی لینک شما کیلیک کند فورا به شما گذارش داده میشود`,
    });
    return answer('لینکت ساخته شد ✅');
  }

  if (q.data === 'cancel') return answer('باشه، چیزی فرستاده نشد');

  const m = q.data?.match(/^(sorry|yes|no):([a-z0-9]{16})$/);
  if (!m) return answer();

  const [, action, id] = m;
  const c = await kv.get(`case:${id}`, { consistent: true });
  if (!c) return answer('این درخواست منقضی شده');

  // دکمه معذرت خواهی
  if (action === 'sorry') {
    if (user.id !== c.victim) return answer('این دکمه برا تو نیست');
    
    const lock = `sorry:${id}`;
    if (!(await kv.add(lock, 1, { ttl: TTL }))) {
      return answer('قبلا عذرخواهی کردی، منتظر باش 😅');
    }

    try {
      await api.sendMessage({
        chat_id: c.owner,
        parse_mode: 'HTML',
        text: `کاربر ${esc(c.victimName)} فوضول شما درخواست عذرخواهی خواست\nآیا این درخواست رو می پذیرید؟`,
        reply_markup: {
          inline_keyboard: [[
            { text: '✅ بله', callback_data: `yes:${id}` },
            { text: '❌ خیر', callback_data: `no:${id}` },
          ]],
        },
      });
    } catch (e) {
      console.error(e);
      await kv.delete(lock);
      return answer('نشد بفرستم، دوباره امتحان کن');
    }
    return answer('عذرخواهیت فرستاده شد 🙏');
  }

  // دکمه بله یا خیر
  if (user.id !== c.owner) return answer('این دکمه برا تو نیست');
  
  const lock = `decided:${id}`;
  if (!(await kv.add(lock, action, { ttl: TTL }))) {
    return answer('قبلا جواب دادی');
  }

  let text;
  if (action === 'yes') {
    text = `کاربر ${esc(c.victimName)} شما توسط رییس لینک ${esc(c.ownerName)} بخشیده شدید\nحواستان باشد که روی لینک او دیگر کیلیک نکنید!`;
  } else {
    text = `کاربر ${esc(c.victimName)} رییس لینک عذرخواهی شمارو نبخشیده است و داره به سمت پیوی شما میاد که آلاسکارو از دستون برداره بکوبونه به کلتون`;
  }

  try {
    await api.sendMessage({ 
      chat_id: c.victim, 
      parse_mode: 'HTML', 
      text 
    });
  } catch (e) {
    console.error(e);
    await kv.delete(lock);
    return answer('نشد به فوضول پیام بدم، دوباره امتحان کن');
  }

  return answer(action === 'yes' ? 'بخشیدیش 😇' : 'نبخشیدیش 😈');
}
