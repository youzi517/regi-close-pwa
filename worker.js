export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // 1. メニュー取得 API (GET /api/menus)
    if (url.pathname === '/api/menus' && request.method === 'GET') {
      try {
        if (!env.MENU_KV) {
          return new Response(JSON.stringify({ error: 'MENU_KV binding not found' }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
          });
        }
        const data = await env.MENU_KV.get('menus_v1');
        return new Response(data || 'null', {
          headers: {
            'Content-Type': 'application/json',
            'Cache-Control': 'no-cache, no-store, must-revalidate',
            'Access-Control-Allow-Origin': '*'
          }
        });
      } catch (e) {
        return new Response(JSON.stringify({ error: e.message }), {
          status: 500,
          headers: { 'Content-Type': 'application/json' }
        });
      }
    }

    // 2. メニュー更新 API (POST /api/menus) - メニュー全体同期
    if (url.pathname === '/api/menus' && request.method === 'POST') {
      try {
        if (!env.MENU_KV) {
          return new Response(JSON.stringify({ error: 'MENU_KV binding not found' }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
          });
        }
        // 認証緩和：確認ダイアログ経由で誰でも全体反映可能

        const body = await request.text();
        const parsed = JSON.parse(body);
        let count = 0;
        if (Array.isArray(parsed) && parsed.length > 0) {
          count = parsed.length;
        } else if (parsed && typeof parsed === 'object' && Array.isArray(parsed.popular) && parsed.popular.length > 0) {
          count = parsed.popular.length;
        } else {
          return new Response(JSON.stringify({ error: 'Invalid menu data format' }), {
            status: 400,
            headers: { 'Content-Type': 'application/json' }
          });
        }

        await env.MENU_KV.put('menus_v1', body);
        return new Response(JSON.stringify({ success: true, count: count, updatedAt: new Date().toISOString() }), {
          headers: {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*'
          }
        });
      } catch (e) {
        return new Response(JSON.stringify({ error: e.message }), {
          status: 500,
          headers: { 'Content-Type': 'application/json' }
        });
      }
    }

    // 3. 静的ファイル配信（index.html, manifest.json, sw.js 等）
    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('Not Found', { status: 404 });
  }
};
