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
      lesson TEXT NOT NULL DEFAULT 'lesson1',
      student_name TEXT NOT NULL,
      score INTEGER NOT NULL,
      total INTEGER NOT NULL,
      answers_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    )
  `).run();

  // Safely migrate existing tables created before the lesson / preset columns were added.
  const { results: cols } = await db.prepare(`PRAGMA table_info(slides_quiz_responses)`).all();
  const colNames = new Set((cols || []).map((c) => c.name));
  if (!colNames.has('lesson')) {
    await db.prepare(`ALTER TABLE slides_quiz_responses ADD COLUMN lesson TEXT NOT NULL DEFAULT 'lesson1'`).run();
  }
  if (!colNames.has('preset_name')) {
    await db.prepare(`ALTER TABLE slides_quiz_responses ADD COLUMN preset_name TEXT`).run();
  }
  if (!colNames.has('preset_data')) {
    await db.prepare(`ALTER TABLE slides_quiz_responses ADD COLUMN preset_data TEXT`).run();
  }
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const pin = (url.searchParams.get('pin') || '').trim();
  if (pin !== TEACHER_PIN) {
    return jsonResponse({ error: 'Valid Teacher PIN required' }, 403);
  }

  const downloadId = (url.searchParams.get('downloadPreset') || '').trim();
  if (downloadId) {
    try {
      await ensureTable(env.DB);
      const row = await env.DB.prepare(
        `SELECT preset_name, preset_data FROM slides_quiz_responses WHERE id = ?`
      ).bind(downloadId).first();
      if (!row || !row.preset_data) {
        return jsonResponse({ error: 'Preset not found' }, 404);
      }
      const safeName = (row.preset_name || 'preset.vital').replace(/[^a-zA-Z0-9._-]/g, '_');
      return new Response(row.preset_data, {
        status: 200,
        headers: {
          'Content-Type': 'application/octet-stream',
          'Content-Disposition': `attachment; filename="${safeName}"`,
          'Cache-Control': 'no-store'
        }
      });
    } catch (err) {
      return jsonResponse({ error: 'Failed to download preset' }, 500);
    }
  }

  const lessonFilter = (url.searchParams.get('lesson') || '').trim();

  try {
    await ensureTable(env.DB);
    const stmt = lessonFilter && lessonFilter !== 'all'
      ? env.DB.prepare(
          `SELECT id, lesson, student_name, score, total, answers_json, preset_name,
                  CASE WHEN preset_data IS NOT NULL AND preset_data != '' THEN 1 ELSE 0 END AS has_preset,
                  created_at
           FROM slides_quiz_responses
           WHERE lesson = ?
           ORDER BY created_at DESC
           LIMIT 200`
        ).bind(lessonFilter)
      : env.DB.prepare(
          `SELECT id, lesson, student_name, score, total, answers_json, preset_name,
                  CASE WHEN preset_data IS NOT NULL AND preset_data != '' THEN 1 ELSE 0 END AS has_preset,
                  created_at
           FROM slides_quiz_responses
           ORDER BY created_at DESC
           LIMIT 200`
        );
    const { results } = await stmt.all();

    const responses = (results || []).map((row) => {
      let answers = {};
      try { answers = JSON.parse(row.answers_json); } catch (_) {}
      return {
        id: row.id,
        lesson: row.lesson || 'lesson1',
        studentName: row.student_name,
        score: row.score,
        total: row.total,
        answers,
        presetName: row.preset_name || null,
        hasPreset: Boolean(row.has_preset),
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

  const lesson = typeof body?.lesson === 'string' && body.lesson.trim()
    ? body.lesson.trim().slice(0, 32)
    : 'lesson1';
  const score = Number.isFinite(Number(body?.score)) ? Number(body.score) : 0;
  const total = Number.isFinite(Number(body?.total)) ? Number(body.total) : 5;
  const answers = body?.answers && typeof body.answers === 'object' ? body.answers : {};
  const presetName = typeof body?.presetName === 'string' && body.presetName.trim()
    ? body.presetName.trim().slice(0, 120)
    : null;
  const presetData = typeof body?.presetData === 'string' && body.presetData.length > 0
    ? body.presetData.slice(0, 2000000)
    : null;
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();

  try {
    await ensureTable(env.DB);
    await env.DB.prepare(
      `INSERT INTO slides_quiz_responses (id, lesson, student_name, score, total, answers_json, preset_name, preset_data, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(id, lesson, studentName, score, total, JSON.stringify(answers), presetName, presetData, createdAt)
      .run();

    return jsonResponse({ ok: true, id, lesson, createdAt }, 201);
  } catch (err) {
    return jsonResponse({ error: 'Failed to save quiz response' }, 500);
  }
}
