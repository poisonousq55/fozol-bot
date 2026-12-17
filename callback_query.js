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

  if (q.data === 'make') {
    const link = await makeLink(user);
    await api.sendMessage({
      chat_id: user.id,
      parse_mode: 'HTML',
      link_preview_options: { is_disabled: true },
      text: `🔗 لینک شما:\n<code>${link}</code>\n\nهرکسی روی لینک شما کیلیک کند فورا به شما گذارش داده میشود`,
    });
    return answer('لینکت ساخته شد ✅');
  }

  if (q.data === 'cancel') return answer('باشه، چیزی فرستاده نشد');

  // بخش go: حذف شد چون دیگه نیازی به تأیید نیست

  const m = q.data?.match(/^(sorry|yes|no):([a-z0-9]{16})$/);
  if (!m) return answer();

  const [, action, id] = m;
  const c = await kv.get(`case:${id}`, { consistent: true });
  if (!c) return answer('این درخواست منقضی شده');

  if (action === 'sorry') {
    if (user.id !== c.victim) return answer('این دکمه برا تو نیست');
    const lock = `sorry:${id}`;
    if (!(await kv.add(lock, 1, { ttl: TTL }))) return answer('قبلا عذرخواهی کردی، منتظر باش 😅');
    try {
      await api.sendMessage({
        chat_id: c.owner,
        parse_mode: 'HTML',
        text: `کاربر <a href="tg://user?id=${c.victim}">${esc(c.victimName)}</a> که روی لینک شما فوضولی کرده بود درخواست عذرخواهی داده\nآیا این درخواست رو می پذیرید؟`,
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

  if (user.id !== c.owner) return answer('این دکمه برا تو نیست');
  const lock = `decided:${id}`;
  if (!(await kv.add(lock, action, { ttl: TTL }))) return answer('قبلا جواب دادی');

  const text = action === 'yes'
    ? `کاربر ${esc(c.victimName)} شما توسط رییس لینک ${esc(c.ownerName)} بخشیده شدید 😇\nحواستان باشد که روی لینک او دیگر کیلیک نکنید!`
    : `کاربر ${esc(c.victimName)} رییس لینک عذرخواهی شمارو نبخشیده است و داره به سمت پیوی شما میاد که آلاسکارو از دستون برداره بکوبونه به کلتون 🍦`;

  try {
    await api.sendMessage({ chat_id: c.victim, parse_mode: 'HTML', text });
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

async function report(token, user, answer) {
  const chat_id = user.id;
  const owner = await kv.get(`link:${token}`, { consistent: true });
  if (!owner?.id) return answer('این لینک معتبر نیست');
  if (owner.id === user.id) return answer('این لینک خودته 😄');

  const seenKey = `seen:${owner.id}:${user.id}`;
  if (!(await kv.add(seenKey, 1, { ttl: 60 }))) {
    return answer('همین الان گزارشت رفته فوضول 😂');
  }

  const caseId = randomId();
  const c = { owner: owner.id, ownerName: owner.name, victim: user.id, victimName: fullName(user) };
  await kv.set(`case:${caseId}`, c, { ttl: 2592000 });

  try {
    await api.sendMessage({
      chat_id: c.owner,
      parse_mode: 'HTML',
      text: `کاربر ${esc(c.ownerName)} عزیز یک فوضول شناسایی شد 🥳\n\nآیدی کاربر شناسایی شده: <code>${c.victim}</code>${user.username ? ' (@' + user.username + ')' : ''}\n\nاسم کاربر شناسایی شده: <a href="tg://user?id=${c.victim}">${esc(c.victimName)}</a>`,
    });
  } catch (e) {
    console.error(e);
    await kv.delete(seenKey);
    return answer('صاحب این لینک الان در دسترس نیست');
  }

  await api.sendMessage({
    chat_id,
    parse_mode: 'HTML',
    text: `کاربر ${esc(c.victimName)} شما در دام فوضول یاب ${esc(c.ownerName)} شدید 😈\nاین شخص میتونه بیاد پیویت الاسکارو خراب بکنه رو کله ی شما\nتا زمانی که نیومده پیوی سریعا از طریق دکمه ی زیر از او معضرت بخواهید`,
    reply_markup: { inline_keyboard: [[{ text: '🙏 معضرت خواهی', callback_data: `sorry:${caseId}` }]] },
  });
  return answer();
}

export default async function (q) {
  const answer = (text = '') => api.answerCallbackQuery({ callback_query_id: q.id, text });
  const user = q.from;

  if (q.data === 'make') {
    const link = await makeLink(user);
    await api.sendMessage({
      chat_id: user.id,
      parse_mode: 'HTML',
      link_preview_options: { is_disabled: true },
      text: `🔗 لینک شما:\n<code>${link}</code>\n\nهرکسی روی لینک شما کیلیک کند فورا به شما گذارش داده میشود`,
    });
    return answer('لینکت ساخته شد ✅');
  }

  if (q.data === 'cancel') return answer('باشه، چیزی فرستاده نشد');
  const go = q.data?.match(/^go:([a-z0-9]{16})$/);
  if (go) return report(go[1], user, answer);

  const m = q.data?.match(/^(sorry|yes|no):([a-z0-9]{16})$/);
  if (!m) return answer();

  const [, action, id] = m;
  const c = await kv.get(`case:${id}`, { consistent: true });
  if (!c) return answer('این درخواست منقضی شده');

  if (action === 'sorry') {
    if (user.id !== c.victim) return answer('این دکمه برا تو نیست');
    const lock = `sorry:${id}`;
    if (!(await kv.add(lock, 1, { ttl: TTL }))) return answer('قبلا عذرخواهی کردی، منتظر باش 😅');
    try {
      await api.sendMessage({
        chat_id: c.owner,
        parse_mode: 'HTML',
        text: `کاربر ${esc(c.ownerName)} فوضول شما ${esc(c.victimName)} درخواست عذرخواهی داده\nآیا این درخواست رو می پذیرید؟`,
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

  if (user.id !== c.owner) return answer('این دکمه برا تو نیست');
  const lock = `decided:${id}`;
  if (!(await kv.add(lock, action, { ttl: TTL }))) return answer('قبلا جواب دادی');

  const text = action === 'yes'
    ? `کاربر ${esc(c.victimName)} شما توسط رییس لینک ${esc(c.ownerName)} بخشیده شدید 😇\nحواستان باشد که روی لینک او دیگر کیلیک نکنید!`
    : `کاربر ${esc(c.victimName)} رییس لینک عذرخواهی شمارو نبخشیده است و داره به سمت پیوی شما میاد که آلاسکارو از دستون برداره بکوبونه به کلتون 🍦`;

  try {
    await api.sendMessage({ chat_id: c.victim, parse_mode: 'HTML', text });
  } catch (e) {
    console.error(e);
    await kv.delete(lock);
    return answer('نشد به فوضول پیام بدم، دوباره امتحان کن');
  }
  return answer(action === 'yes' ? 'بخشیدیش 😇' : 'نبخشیدیش 😈');
}
