import { api, kv } from 'sdk';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const fullName = (u) => [u.first_name, u.last_name].filter(Boolean).join(' ') || 'کاربر';

export default async function (message) {
  if (message.chat.type !== 'private' || !message.from) return;

  const chat_id = message.chat.id;
  const user = message.from;
  const match = message.text?.match(/^\/start(?:\s+(\S+))?$/);
  const payload = match?.[1];

  if (!payload) {
    return api.sendMessage({
      chat_id,
      parse_mode: 'HTML',
      text: `کاربر ${esc(fullName(user))} خوش اومدی به ربات فوضول یاب 🌠\n\nبا ساخت لینک میتونی لینکتو توی بایو بذاری و کسی غیر از خودت بهش کیلیک کنه گذارش برات میاد میتونی آیدی و اسم طرف رو ببینی 😉`,
      reply_markup: { inline_keyboard: [[{ text: '🔗 ساخت لینک', callback_data: 'make' }]] },
    });
  }

  const token = payload.match(/_([a-z0-9]{16})$/)?.[1];
  const owner = token ? await kv.get(`link:${token}`, { consistent: true }) : null;

  if (!owner) return api.sendMessage({ chat_id, text: 'این لینک معتبر نیست ❌' });
  if (owner.id === user.id) return api.sendMessage({ chat_id, text: 'این لینک خودته 😄' });

  return api.sendMessage({
    chat_id,
    text: '🕵️ این یه لینک فوضول یابه!\nاگه ادامه بدی، اسم و آیدی و یوزرنیمت برای سازنده ی لینک فرستاده میشه.',
    reply_markup: { inline_keyboard: [
      [{ text: '👀 ادامه میدم', callback_data: `go:${token}` }],
      [{ text: '❌ بیخیال', callback_data: 'cancel' }],
    ] },
  });
}