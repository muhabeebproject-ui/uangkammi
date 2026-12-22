const enc = new TextEncoder();
async function sign(s) {
  const k = await crypto.subtle.importKey('raw', enc.encode(s), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const b = await crypto.subtle.sign('HMAC', k, enc.encode('admin-v1'));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}
const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const DEF = { title: 'Transparansi Keuangan', cats: { masuk: ['Donasi', 'Iuran', 'Lainnya'], keluar: ['Operasional', 'Konsumsi', 'Transport', 'Lainnya'] }, tx: [] };

export async function onRequest({ request, env }) {
  if (!env.KEUANGAN || !env.ADMIN_PASSWORD) return J({ error: 'Server belum dikonfigurasi (KV KEUANGAN / ADMIN_PASSWORD)' }, 500);
  const p = new URL(request.url).pathname.replace(/\/$/, '');
  const m = request.method;
  if (p === '/api/data' && m === 'GET') return J(JSON.parse((await env.KEUANGAN.get('data')) || 'null') || DEF);
  const tok = await sign(env.ADMIN_PASSWORD);
  if (p === '/api/login' && m === 'POST') {
    const { password } = await request.json();
    return password === env.ADMIN_PASSWORD ? J({ token: tok }) : J({ error: 'Password salah' }, 401);
  }
  if (p === '/api/data' && m === 'PUT') {
    if (request.headers.get('authorization') !== 'Bearer ' + tok) return J({ error: 'Unauthorized' }, 401);
    const d = await request.json();
    if (!d || !Array.isArray(d.tx) || !d.cats) return J({ error: 'Data tidak valid' }, 400);
    await env.KEUANGAN.put('data', JSON.stringify(d));
    return J({ ok: 1 });
  }
  return J({ error: 'Not found' }, 404);
}
