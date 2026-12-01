// ====================================================================
// NHÓM 5: PHÒNG LAB TRỰC QUAN & CODE LAB (VISUAL LAB & CODE LAB)
// Ban Học Thuật - CLB Tin Học VNUF2
// Canonical Supabase PostgreSQL v2.2 (100% snake_case)
// ====================================================================

import { normalizeSupabaseResponse, safePostgresId } from '../apiHelpers.js';

/**
 * Chuẩn hóa bản ghi tiến độ Visual Lab (snake_case)
 * @param {any} row
 */
export function normalizeVlabProgressRow(row) {
  if (!row || typeof row !== 'object') return row;
  return {
    id: row.id ?? null,
    mssv: String(row.mssv || '').trim().toUpperCase(),
    lesson_id: String(row.lesson_id || '').trim(),
    completed_step_ids: Array.isArray(row.completed_step_ids) ? row.completed_step_ids : [],
    earned_coins: Number(row.earned_coins) || 0,
    updated_at: row.updated_at || ''
  };
}

/**
 * Xử lý toàn bộ truy vấn & ghi dữ liệu Supabase cho Visual Lab / Code Lab
 * @param {string} action
 * @param {any} payload
 * @param {any} client Supabase Client
 * @returns {Promise<any|null>}
 */
export async function handleCodeLabSupabase(action, payload = {}, client) {
  const data = payload || {};

  if (action === 'getVisualLabProgress') {
    const mssv = String(data.mssv || '').trim().toUpperCase();
    if (!mssv) return { success: true, data: [] };
    let query = client
      .from('vlab_lesson_progress')
      .select('id, mssv, lesson_id, completed_step_ids, earned_coins, updated_at')
      .eq('mssv', mssv);
    if (data.lesson_id) {
      query = query.eq('lesson_id', String(data.lesson_id).trim());
    }
    const { data: rows, error } = await query;
    if (error) return normalizeSupabaseResponse(null, error);
    return {
      success: true,
      data: (rows || []).map(normalizeVlabProgressRow)
    };
  }

  if (action === 'getLabProblems') {
    let query = client
      .from('lab_problems')
      .select('id, lesson_code, session_id, lab_type, title, description_md, difficulty, starter_code, test_cases, coins_reward, is_open, created_at')
      .order('id', { ascending: true });
    if (data.lab_type) {
      query = query.eq('lab_type', String(data.lab_type).trim().toLowerCase());
    }
    const { data: rows, error } = await query;
    return normalizeSupabaseResponse(rows || [], error);
  }

  if (action === 'getLabSubmissions') {
    const mssv = String(data.mssv || '').trim().toUpperCase();
    let query = client
      .from('lab_submissions')
      .select('id, problem_id, mssv, code_json, passed_count, total_count, exec_time_ms, status, submitted_at')
      .order('submitted_at', { ascending: false })
      .limit(100);
    if (mssv) query = query.eq('mssv', mssv);
    if (data.problem_id) query = query.eq('problem_id', safePostgresId(data.problem_id));
    const { data: rows, error } = await query;
    return normalizeSupabaseResponse(rows || [], error);
  }

  if (action === 'syncVisualLabProgress') {
    const lessonId = String(data.lesson_id || '').trim();
    const stepId = String(data.step_id || '').trim();
    const completedStepIds = Array.isArray(data.completed_step_ids) ? data.completed_step_ids : [];
    const awardCoins = Number(data.award_coins ?? data.newly_awarded_coins) || 0;

    const { data: rpcRes, error } = await client.rpc('sync_vlab_progress', {
      p_lesson_id: lessonId,
      p_step_id: stepId,
      p_completed_step_ids: completedStepIds,
      p_award_coins: awardCoins
    });
    if (error) return normalizeSupabaseResponse(null, error);
    if (rpcRes && rpcRes.success === false) {
      return {
        success: false,
        errorCode: rpcRes.error || 'VLAB_SYNC_FAILED',
        message: rpcRes.message || 'Không thể đồng bộ tiến độ Lab'
      };
    }
    return {
      success: true,
      data: rpcRes || {
        lesson_id: lessonId,
        completed_step_ids: completedStepIds,
        newly_awarded_coins: 0
      }
    };
  }

  if (action === 'submitLabSolution') {
    const problemId = safePostgresId(data.problem_id);
    const { data: rpcRes, error } = await client.rpc('submit_lab_solution', {
      p_problem_id: problemId,
      p_code_json: data.code_json || {},
      p_passed: Number(data.passed_count) || 0,
      p_total: Number(data.total_count) || 0,
      p_exec_ms: Number(data.exec_time_ms) || 0
    });
    if (error) return normalizeSupabaseResponse(null, error);
    if (rpcRes && rpcRes.success === false) {
      return {
        success: false,
        errorCode: rpcRes.error || 'LAB_SUBMIT_FAILED',
        message: rpcRes.message || 'Không thể nộp bài Lab'
      };
    }
    return { success: true, data: rpcRes };
  }

  if (action === 'saveLabProblem') {
    const lessonCode = data.lesson_code ? String(data.lesson_code).trim() : null;
    const rowPayload = {
      ...(lessonCode ? { lesson_code: lessonCode } : {}),
      session_id: data.session_id ? safePostgresId(data.session_id) : null,
      lab_type: String(data.lab_type || 'web').trim().toLowerCase(),
      title: String(data.title || '').trim(),
      description_md: String(data.description_md || ''),
      difficulty: String(data.difficulty || 'easy').trim().toLowerCase(),
      starter_code: data.starter_code || {},
      test_cases: Array.isArray(data.test_cases) ? data.test_cases : [],
      coins_reward: Number(data.coins_reward) || 15,
      is_open: data.is_open !== false
    };
    let query;
    if (data.id) {
      query = client.from('lab_problems').update(rowPayload).eq('id', safePostgresId(data.id)).select().single();
    } else if (lessonCode) {
      query = client.from('lab_problems').upsert(rowPayload, { onConflict: 'lesson_code' }).select().single();
    } else {
      query = client.from('lab_problems').insert(rowPayload).select().single();
    }
    const { data: row, error } = await query;
    return normalizeSupabaseResponse(row, error);
  }

  return null;
}
