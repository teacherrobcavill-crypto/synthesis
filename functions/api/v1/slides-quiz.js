const TEACHER_PIN = '01823';

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  });
}

async function ensureTable(db) {
  if (!db) return;
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS slides_quiz_responses (
      id TEXT PRIMARY KEY,
      student_name TEXT NOT NULL,
      score INTEGER NOT NULL,
      total INTEGER NOT NULL,
      answers_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    )
  `).run();
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const pin = (url.searchParams.get('pin') || '').trim();
  if (pin !== TEACHER_PIN) {
    return jsonResponse({ error: 'Valid Teacher PIN required' }, 403);
  }

  try {
    await ensureTable(env.DB);
    const { results } = await env.DB.prepare(
      `SELECT id, student_name, score, total, answers_json, created_at
       FROM slides_quiz_responses
       ORDER BY created_at DESC
       LIMIT 200`
    ).all();

    const responses = (results || []).map((row) => {
      let answers = {};
      try { answers = JSON.parse(row.answers_json); } catch (_) {}
      return {
        id: row.id,
        studentName: row.student_name,
        score: row.score,
        total: row.total,
        answers,
        createdAt: row.created_at
      };
    });

    return jsonResponse({ responses }, 200);
  } catch (err) {
    return jsonResponse({ error: 'Failed to load quiz responses' }, 500);
  }
}

export async function onRequestPost(context) {
  const { request, env } = context;
  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON body' }, 400);
  }

  const studentName = typeof body?.studentName === 'string' ? body.studentName.trim().slice(0, 80) : '';
  if (!studentName) {
    return jsonResponse({ error: 'Student name is required' }, 400);
  }

  const score = Number.isFinite(Number(body?.score)) ? Number(body.score) : 0;
  const total = Number.isFinite(Number(body?.total)) ? Number(body.total) : 5;
  const answers = body?.answers && typeof body.answers === 'object' ? body.answers : {};
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();

  try {
    await ensureTable(env.DB);
    await env.DB.prepare(
      `INSERT INTO slides_quiz_responses (id, student_name, score, total, answers_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
      .bind(id, studentName, score, total, JSON.stringify(answers), createdAt)
      .run();

    return jsonResponse({ ok: true, id, createdAt }, 201);
  } catch (err) {
    return jsonResponse({ error: 'Failed to save quiz response' }, 500);
  }
}
