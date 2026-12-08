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
    CREATE TABLE IF NOT EXISTS student_checkins (
      id TEXT PRIMARY KEY,
      student_name TEXT NOT NULL,
      understand_text TEXT NOT NULL,
      dont_understand_text TEXT NOT NULL,
      questions_text TEXT NOT NULL DEFAULT '',
      topic_ratings_json TEXT NOT NULL DEFAULT '{}',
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
      `SELECT id, student_name, understand_text, dont_understand_text, questions_text, topic_ratings_json, created_at
       FROM student_checkins
       ORDER BY created_at DESC
       LIMIT 300`
    ).all();

    const responses = (results || []).map((row) => {
      let topicRatings = {};
      try { topicRatings = JSON.parse(row.topic_ratings_json || '{}'); } catch (_) {}
      return {
        id: row.id,
        studentName: row.student_name,
        understandText: row.understand_text,
        dontUnderstandText: row.dont_understand_text,
        questionsText: row.questions_text || '',
        topicRatings,
        createdAt: row.created_at
      };
    });

    return jsonResponse({ responses }, 200);
  } catch (err) {
    return jsonResponse({ error: 'Failed to load student feedback responses' }, 500);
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

  const rawName = typeof body?.studentName === 'string' ? body.studentName.trim().slice(0, 80) : '';
  const studentName = rawName || 'Anonymous';

  const understandText = typeof body?.understandText === 'string'
    ? body.understandText.trim().slice(0, 4000)
    : '';
  const dontUnderstandText = typeof body?.dontUnderstandText === 'string'
    ? body.dontUnderstandText.trim().slice(0, 4000)
    : '';
  const questionsText = typeof body?.questionsText === 'string'
    ? body.questionsText.trim().slice(0, 2000)
    : '';
  const topicRatings = body?.topicRatings && typeof body.topicRatings === 'object'
    ? body.topicRatings
    : {};

  if (!understandText && !dontUnderstandText && !questionsText && Object.keys(topicRatings).length === 0) {
    return jsonResponse({ error: 'Please write some feedback or rate at least one topic before submitting.' }, 400);
  }

  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();

  try {
    await ensureTable(env.DB);
    await env.DB.prepare(
      `INSERT INTO student_checkins (id, student_name, understand_text, dont_understand_text, questions_text, topic_ratings_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        id,
        studentName,
        understandText,
        dontUnderstandText,
        questionsText,
        JSON.stringify(topicRatings),
        createdAt
      )
      .run();

    return jsonResponse({ ok: true, id, createdAt }, 201);
  } catch (err) {
    return jsonResponse({ error: 'Failed to save student feedback' }, 500);
  }
}

export async function onRequestDelete(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const pin = (url.searchParams.get('pin') || '').trim();
  if (pin !== TEACHER_PIN) {
    return jsonResponse({ error: 'Valid Teacher PIN required' }, 403);
  }

  const id = (url.searchParams.get('id') || '').trim();
  if (!id) {
    return jsonResponse({ error: 'Response id is required' }, 400);
  }

  try {
    await ensureTable(env.DB);
    await env.DB.prepare(`DELETE FROM student_checkins WHERE id = ?`).bind(id).run();
    return jsonResponse({ ok: true, deletedId: id }, 200);
  } catch (err) {
    return jsonResponse({ error: 'Failed to delete response' }, 500);
  }
}
