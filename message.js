import { api, kv } from 'sdk';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const fullName = (u) => [u.first_name, u.last_name].filter(Boolean).join(' ') || 'کاربر';
const TTL = 2592000;

function randomId() {
  let t = '';
  while (t.length < 16) t += Math.random().toString(36).slice(2);
  return t.slice(0, 16);
}

async function report(token, user) {
  const chat_id = user.id;
  const owner = await kv.get(`link:${token}`, { consistent: true });

  if (!owner?.id) {
    return api.sendMessage({ chat_id, text: 'این لینک معتبر نیست ❌' });
  }
  if (owner.id === user.id) {
    return api.sendMessage({ chat_id, text: 'این لینک خودته 😄' });
  }

  const seenKey = `seen:${owner.id}:${user.id}`;
  if (!(await kv.add(seenKey, 1, { ttl: 60 }))) {
    return api.sendMessage({ chat_id, text: 'همین الان گزارشت رفته فوضول 😂' });
  }

  const caseId = randomId();
  const c = {
    owner: owner.id,
    ownerName: owner.name,
    victim: user.id,
    victimName: fullName(user)
  };
  await kv.set(`case:${caseId}`, c, { ttl: TTL });

  try {
    await api.sendMessage({
      chat_id: c.owner,
      parse_mode: 'HTML',
      text: `کاربر ${esc(c.ownerName)} عزیز یک فوضول شناسایی شد 🥳\n\nیوزرنیم کاربر شناسایی شده: ${user.username ? '@' + user.username : 'نداره'}\n\nاسم کاربر شناسایی شده: ${esc(c.victimName)}`,
    });
  } catch (e) {
    console.error(e);
    await kv.delete(seenKey);
    return api.sendMessage({ chat_id, text: 'صاحب این لینک الان در دسترس نیست' });
  }

  return api.sendMessage({
    chat_id,
    parse_mode: 'HTML',
    text: 
