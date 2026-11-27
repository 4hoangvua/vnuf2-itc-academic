// ====================================================================
// NHÓM 3: TRẮC NGHIỆM (QUIZZES), KẾT QUẢ & ĐẤU TRƯỜNG REALTIME
// Ban Học Thuật - CLB Tin Học VNUF2
// Canonical Supabase PostgreSQL v2.2 (100% snake_case)
// ====================================================================

import {
  safePostgresId,
  normalizeSupabaseResponse,
  safeStorage
} from '../apiHelpers.js';

/**
 * Chuẩn hóa bản ghi quizzes theo lược đồ Supabase v2.2 (snake_case thuần).
 * Giữ nguyên cấu trúc phần tử bên trong questions_json ({ id, cauHoi, luaChon, dapAnDung, giaiThich }).
 * @param {any} row
 */
function normalizeQuizRow(row) {
  if (!row || typeof row !== 'object') return row;
  const rawStatus = String(row.status ?? 'draft').toLowerCase();
  const status = (rawStatus === 'open' || rawStatus === 'closed') ? rawStatus : 'draft';
  return {
    id: row.id,
    session_id: row.session_id ?? null,
    title: row.title || '',
    description: row.description || '',
    duration_minutes: row.duration_minutes !== undefined && row.duration_minutes !== null
      ? Number(row.duration_minutes)
      : 10,
    status,
    questions_json: Array.isArray(row.questions_json) ? row.questions_json : [],
    exam_question_limit: row.exam_question_limit !== undefined && row.exam_question_limit !== null
      ? Number(row.exam_question_limit)
      : 10,
    created_at: row.created_at || ''
  };
}

/**
 * Làm phẳng bản ghi quiz_results / v_quiz_leaderboard sang snake_case v2.2 thuần
 * @param {any} row
 * @param {any} [fallbackQuiz]
 */
function flattenQuizResultRow(row, fallbackQuiz = null) {
  if (!row || typeof row !== 'object') return row;
  const memberObj = Array.isArray(row.members) ? row.members[0] : (row.members || {});
  const quizObj = Array.isArray(row.quizzes) ? row.quizzes[0] : (row.quizzes || {});
  const answersJson = (row.answers_json && typeof row.answers_json === 'object' && !Array.isArray(row.answers_json))
    ? row.answers_json
    : {};

  return {
    id: row.id,
    quiz_id: row.quiz_id ?? fallbackQuiz?.id ?? null,
    session_id: row.session_id ?? quizObj?.session_id ?? fallbackQuiz?.session_id ?? null,
    mssv: String(row.mssv || '').trim().toUpperCase(),
    student_name: row.student_name || memberObj?.full_name || '',
    score: row.score !== undefined && row.score !== null ? Number(row.score) : 0,
    correct_count: row.correct_count !== undefined && row.correct_count !== null ? Number(row.correct_count) : 0,
    total_count: row.total_count !== undefined && row.total_count !== null ? Number(row.total_count) : 0,
    answers_json: answersJson,
    time_spent_seconds: row.time_spent_seconds !== undefined && row.time_spent_seconds !== null
      ? Number(row.time_spent_seconds)
      : 0,
    is_official: row.is_official !== undefined ? Boolean(row.is_official) : true,
    submitted_at: row.submitted_at || '',
    quiz_title: row.quiz_title || quizObj?.title || fallbackQuiz?.title || ''
  };
}

/**
 * Chuẩn hóa bản ghi member_wallets / quiz_profiles sang snake_case v2.2 thuần
 * @param {any} row
 */
function normalizeWalletRow(row) {
  if (!row || typeof row !== 'object') return row;
  const coinsBalance = row.coins_balance !== undefined && row.coins_balance !== null
    ? Number(row.coins_balance)
    : (row.coins !== undefined && row.coins !== null ? Number(row.coins) : 0);

  return {
    mssv: String(row.mssv || '').trim().toUpperCase(),
    coins_balance: coinsBalance,
    streak_days: row.streak_days !== undefined && row.streak_days !== null ? Number(row.streak_days) : 0,
    last_active_date: row.last_active_date || '',
    total_answered: row.total_answered !== undefined && row.total_answered !== null ? Number(row.total_answered) : 0,
    total_correct: row.total_correct !== undefined && row.total_correct !== null ? Number(row.total_correct) : 0,
    badges: Array.isArray(row.badges) ? row.badges : [],
    wrong_q_ids: Array.isArray(row.wrong_q_ids) ? row.wrong_q_ids : [],
    bookmarked_q_ids: Array.isArray(row.bookmarked_q_ids) ? row.bookmarked_q_ids : [],
    updated_at: row.updated_at || ''
  };
}

/**
 * Xử lý tất cả các câu truy vấn và ghi dữ liệu Supabase thuộc phân hệ Trắc nghiệm, Câu hỏi & Đấu trường
 * @param {string} action
 * @param {any} payload
 * @param {any} client Supabase Client
 * @returns {Promise<any|null>}
 */
export async function handleQuizzesSupabase(action, payload, client) {
  // 3.1 Lấy hồ sơ rèn luyện trắc nghiệm của sinh viên
  if (action === 'getMemberQuizProfile') {
    const mssv = (payload && (payload.mssv || payload.MSSV)) || safeStorage.getItem('bht_mssv');
    if (!mssv) return null;
    const cleanMssv = String(mssv).trim().toUpperCase();
    let { data, error } = await client
      .from('member_wallets')
      .select('*')
      .eq('mssv', cleanMssv)
      .maybeSingle();
    if (error || !data) {
      const v1Res = await client
        .from('quiz_profiles')
        .select('*')
        .eq('mssv', cleanMssv)
        .maybeSingle();
      if (v1Res.data) {
        data = v1Res.data;
        error = null;
      }
    }
    if (error) throw error;
    if (!data) return null;
    return normalizeSupabaseResponse(normalizeWalletRow(data));
  }

  // 3.2 Lấy thông tin bài thi và bảng xếp hạng theo buổi học
  if (action === 'getQuizBySession') {
    const sessionId = (payload && (payload.session_id ?? payload.sessionId ?? payload.SessionID)) ?? '';
    if (sessionId === '' || sessionId === null) return null;
    const safeSid = safePostgresId(sessionId);
    const currentMssv = String(
      (payload && (payload.mssv || payload.MSSV)) || safeStorage.getItem('bht_mssv') || ''
    ).trim().toUpperCase();
    const isAdmin = Boolean(
      payload && (payload.is_admin === true || payload.isAdmin === true || String(payload.role || '').toLowerCase() === 'admin')
    );

    const quizQuery = client.from('quizzes').select('*').eq('session_id', safeSid);

    const [quizRes, resultsRes, roomRes] = await Promise.all([
      quizQuery.maybeSingle(),
      client
        .from('v_quiz_leaderboard')
        .select('*')
        .eq('session_id', safeSid)
        .order('score', { ascending: false })
        .order('time_spent_seconds', { ascending: true }),
      client
        .from('realtime_quiz_rooms')
        .select('id, session_id, quiz_id, status, phase, current_question_index, rewards_finalized')
        .eq('session_id', safeSid)
        .order('id', { ascending: false })
        .limit(1)
        .maybeSingle()
        .then(r => r, () => ({ data: null, error: null }))
    ]);

    if (quizRes.error && quizRes.error.code !== 'PGRST116') throw quizRes.error;

    let leaderboardData = resultsRes.data;
    if (resultsRes.error) {
      const fallbackRes = await client
        .from('quiz_results')
        .select('*, members(full_name), quizzes!inner(title, session_id)')
        .eq('quizzes.session_id', safeSid)
        .order('score', { ascending: false })
        .order('time_spent_seconds', { ascending: true });
      if (fallbackRes.error) throw fallbackRes.error;
      leaderboardData = fallbackRes.data;
    }

    if (!quizRes.data) {
      return normalizeSupabaseResponse({
        quiz: null,
        userResult: null,
        leaderboard: []
      });
    }

    const quiz = normalizeQuizRow(quizRes.data);
    const leaderboard = (leaderboardData || []).map(r => flattenQuizResultRow(r, quiz));
    let userResult = leaderboard.find(r => r.mssv === currentMssv) || null;

    if (userResult && userResult.id && (!userResult.answers_json || Object.keys(userResult.answers_json).length === 0)) {
      try {
        const { data: detailData } = await client
          .from('quiz_results')
          .select('answers_json')
          .eq('id', userResult.id)
          .maybeSingle();
        if (detailData && detailData.answers_json && typeof detailData.answers_json === 'object') {
          userResult = {
            ...userResult,
            answers_json: detailData.answers_json
          };
        }
      } catch (detailErr) {
        console.warn('[Supabase getQuizBySession details error]:', detailErr);
      }
    }

    let returnedQuiz = quiz;
    const isQuizDraft = quiz.status === 'draft';
    const isQuizClosed = quiz.status === 'closed';
    const hasLeaderboard = leaderboard.length > 0;

    if (!isAdmin && isQuizDraft) {
      returnedQuiz = {
        ...quiz,
        questions_json: []
      };
    } else if (!isAdmin && !userResult && !isQuizClosed && !hasLeaderboard) {
      const examLimit = Number(quiz.exam_question_limit) || (quiz.questions_json || []).length;
      const safeQuestions = (quiz.questions_json || []).slice(0, examLimit).map(q => ({
        id: q.id,
        cauHoi: q.cauHoi,
        luaChon: q.luaChon
      }));
      returnedQuiz = {
        ...quiz,
        questions_json: safeQuestions
      };
    }

    const activeArenaRoom = (roomRes && !roomRes.error && roomRes.data) ? roomRes.data : null;

    return normalizeSupabaseResponse({
      quiz: returnedQuiz,
      userResult,
      leaderboard,
      activeArenaRoom
    });
  }

  // 3.3 Lấy toàn bộ kết quả trắc nghiệm và thống kê câu hỏi theo buổi học
  if (action === 'getQuizResultsBySession') {
    const sessionId = (payload && (payload.session_id ?? payload.sessionId ?? payload.SessionID)) ?? '';
    if (sessionId === '' || sessionId === null) return null;
    const safeSid = safePostgresId(sessionId);

    const { data: rawQuiz, error: quizErr } = await client
      .from('quizzes')
      .select('*')
      .eq('session_id', safeSid)
      .maybeSingle();

    if (quizErr && quizErr.code !== 'PGRST116') throw quizErr;

    if (!rawQuiz) {
      return normalizeSupabaseResponse({
        quiz: null,
        results: [],
        stats: null
      });
    }

    const { data: resultsData, error: resultsErr } = await client
      .from('quiz_results')
      .select('*, members(full_name)')
      .eq('quiz_id', rawQuiz.id)
      .order('score', { ascending: false })
      .order('time_spent_seconds', { ascending: true });

    if (resultsErr) throw resultsErr;

    const quiz = normalizeQuizRow(rawQuiz);
    let results = (resultsData || []).map(r => flattenQuizResultRow(r, quiz));

    const questions = Array.isArray(quiz.questions_json) ? quiz.questions_json : [];
    const totalSubs = results.length;
    const avgScore = totalSubs ? Math.round(results.reduce((s, r) => s + Number(r.score || 0), 0) / totalSubs) : 0;

    // Bổ sung đáp án từng câu từ realtime_quiz_answers cho các bài nộp Đấu trường (nếu answers_json chưa lưu chi tiết từng câu)
    const arenaPlayedIndices = new Set();
    try {
      const { data: roomsData } = await client
        .from('realtime_quiz_rooms')
        .select('id')
        .eq('quiz_id', rawQuiz.id);

      const roomIds = new Set((roomsData || []).map(rm => Number(rm.id)).filter(Boolean));
      results.forEach((r) => {
        const rid = r.answers_json && Number(r.answers_json.room_id);
        if (rid) roomIds.add(rid);
      });

      if (roomIds.size > 0) {
        const { data: arenaAnswers } = await client
          .from('realtime_quiz_answers')
          .select('room_id, question_index, mssv, choice_index')
          .in('room_id', Array.from(roomIds));

        if (Array.isArray(arenaAnswers) && arenaAnswers.length > 0) {
          const byRoomMssv = new Map();
          const byMssv = new Map();

          arenaAnswers.forEach((ans) => {
            const qIdx = Number(ans.question_index);
            if (!Number.isInteger(qIdx) || qIdx < 0) return;
            arenaPlayedIndices.add(qIdx);

            const qObj = questions[qIdx];
            const qKey = qObj && qObj.id !== undefined && qObj.id !== null ? String(qObj.id) : String(qIdx + 1);
            const cleanMssv = String(ans.mssv || '').trim().toUpperCase();
            if (!cleanMssv) return;

            const rmKey = `${ans.room_id}_${cleanMssv}`;
            if (!byRoomMssv.has(rmKey)) byRoomMssv.set(rmKey, {});
            byRoomMssv.get(rmKey)[qKey] = Number(ans.choice_index);

            if (!byMssv.has(cleanMssv)) byMssv.set(cleanMssv, {});
            byMssv.get(cleanMssv)[qKey] = Number(ans.choice_index);
          });

          results = results.map((r) => {
            const cleanMssv = String(r.mssv || '').trim().toUpperCase();
            const rid = r.answers_json && r.answers_json.room_id;
            const fallbackMap = (rid && byRoomMssv.get(`${rid}_${cleanMssv}`)) || byMssv.get(cleanMssv);
            if (!fallbackMap) return r;
            return {
              ...r,
              answers_json: {
                ...fallbackMap,
                ...(r.answers_json || {})
              }
            };
          });
        }
      }
    } catch (arenaErr) {
      console.warn('[getQuizStats Arena Answers Sync]:', arenaErr);
    }

    // Chỉ phân tích các câu thực sự đã được thi trong Đấu trường hoặc có trong bài làm (thay vì toàn bộ ngân hàng luyện tập tự do)
    const answeredQIds = new Set();
    results.forEach((r) => {
      if (!r.answers_json || typeof r.answers_json !== 'object') return;
      Object.keys(r.answers_json).forEach((k) => {
        if (k === 'arena_points' || k === 'rank' || k === 'room_id') return;
        const v = r.answers_json[k];
        if (v !== undefined && v !== null && v !== '') {
          answeredQIds.add(String(k));
        }
      });
    });

    const filteredQuestionsWithIndex = questions
      .map((q, idx) => ({ q, originalIndex: idx }))
      .filter(({ q, originalIndex }) => {
        const qKey = q && q.id !== undefined && q.id !== null ? String(q.id) : String(originalIndex + 1);
        return arenaPlayedIndices.has(originalIndex) || answeredQIds.has(qKey);
      });

    const targetQuestions = filteredQuestionsWithIndex.length > 0
      ? filteredQuestionsWithIndex
      : questions.map((q, idx) => ({ q, originalIndex: idx }));

    const isArenaFiltered = filteredQuestionsWithIndex.length > 0 && filteredQuestionsWithIndex.length < questions.length;

    const stats = {
      totalSubmissions: totalSubs,
      avgScore,
      totalBankQuestions: questions.length,
      isArenaFiltered,
      questionStats: targetQuestions.map(({ q, originalIndex }) => {
        const qKey = q && q.id !== undefined && q.id !== null ? q.id : (originalIndex + 1);
        const correct = results.filter(r =>
          r.answers_json &&
          r.answers_json[qKey] !== undefined &&
          r.answers_json[qKey] !== null &&
          r.answers_json[qKey] !== '' &&
          Number(r.answers_json[qKey]) === Number(q.dapAnDung)
        ).length;
        return {
          id: q.id,
          questionNumber: originalIndex + 1,
          cauHoi: q.cauHoi,
          correctCount: correct,
          totalCount: totalSubs,
          accuracyRate: totalSubs ? Math.round((correct / totalSubs) * 100) : 0
        };
      })
    };

    return normalizeSupabaseResponse({
      quiz,
      results,
      stats
    });
  }

  // 3.4 Lấy ngân hàng câu hỏi cá nhân (Câu làm sai hoặc Bookmark)
  if (action === 'getPersonalQuizPool') {
    const cleanMssv = String((payload && (payload.mssv || payload.MSSV)) || safeStorage.getItem('bht_mssv') || '').trim().toUpperCase();
    const poolType = String((payload && (payload.pool_type || payload.poolType || payload.type)) || 'wrong').toLowerCase();
    if (!cleanMssv) {
      return normalizeSupabaseResponse({
        poolType,
        total: 0,
        questions: []
      });
    }

    const { data: wallet, error: walletErr } = await client
      .from('member_wallets')
      .select('wrong_q_ids, bookmarked_q_ids')
      .eq('mssv', cleanMssv)
      .maybeSingle();

    if (walletErr) throw walletErr;

    const targetKeys = wallet ? (poolType === 'wrong' ? (wallet.wrong_q_ids || []) : (wallet.bookmarked_q_ids || [])) : [];
    if (!targetKeys || targetKeys.length === 0) {
      return normalizeSupabaseResponse({
        poolType,
        total: 0,
        questions: []
      });
    }

    const quizQuestionMap = new Map();
    targetKeys.forEach(k => {
      const str = String(k).trim();
      let qId = null;
      let quizId = null;
      if (str.includes(':')) {
        const parts = str.split(':');
        quizId = parts[0];
        qId = Number(parts[1]);
      } else if (str.includes('_')) {
        const parts = str.split('_');
        qId = Number(parts.pop());
        quizId = parts.join('_');
      }
      if (quizId && !isNaN(qId)) {
        if (!quizQuestionMap.has(quizId)) quizQuestionMap.set(quizId, []);
        quizQuestionMap.get(quizId).push(qId);
      }
    });

    const matchedQuestions = [];
    const quizIds = Array.from(quizQuestionMap.keys()).map(id => safePostgresId(id));

    if (quizIds.length > 0) {
      const { data: quizRows } = await client
        .from('quizzes')
        .select('id, title, session_id, questions_json')
        .in('id', quizIds);

      (quizRows || []).forEach(qRow => {
        const targetQIds = quizQuestionMap.get(String(qRow.id)) || quizQuestionMap.get(Number(qRow.id)) || [];
        const allQs = Array.isArray(qRow.questions_json) ? qRow.questions_json : [];
        allQs.forEach(qItem => {
          if (targetQIds.includes(Number(qItem.id))) {
            matchedQuestions.push({
              ...qItem,
              quiz_id: String(qRow.id),
              quiz_title: qRow.title,
              session_id: String(qRow.session_id || '')
            });
          }
        });
      });
    }

    return normalizeSupabaseResponse({
      poolType,
      total: matchedQuestions.length,
      questions: matchedQuestions
    });
  }

  // 3.5 Bật / Tắt trạng thái mở đề thi trắc nghiệm
  if (action === 'toggleQuizStatus') {
    const sessionId = (payload && (payload.session_id ?? payload.sessionId ?? payload.SessionID)) ?? '';
    const targetStatus = (payload && (payload.target_status || payload.targetStatus || payload.status || payload.TrangThai || payload.trangThai)) || 'open';
    if (sessionId === '' || sessionId === null) return null;
    const normalizedTarget = String(targetStatus).toLowerCase();
    const lowerStatus = normalizedTarget === 'closed' ? 'closed' : (normalizedTarget === 'draft' ? 'draft' : 'open');

    const { data, error } = await client
      .from('quizzes')
      .update({ status: lowerStatus })
      .eq('session_id', safePostgresId(sessionId))
      .select()
      .maybeSingle();

    if (error) throw error;
    return normalizeSupabaseResponse(data ? normalizeQuizRow(data) : { success: true, status: lowerStatus });
  }

  // 3.6 Reset bài nộp của 1 thí sinh
  if (action === 'resetQuizSubmission') {
    const sessionId = (payload && (payload.session_id ?? payload.sessionId ?? payload.SessionID)) ?? '';
    const mssv = (payload && (payload.mssv || payload.MSSV)) || '';
    if (sessionId === '' || sessionId === null || !mssv) return null;

    const safeSid = safePostgresId(sessionId);
    const { data: qRow } = await client.from('quizzes').select('id').eq('session_id', safeSid).maybeSingle();
    if (!qRow) return null;

    const { error } = await client
      .from('quiz_results')
      .delete()
      .eq('quiz_id', qRow.id)
      .eq('mssv', String(mssv).trim().toUpperCase());

    if (error) throw error;
    return normalizeSupabaseResponse({ success: true, message: `Đã reset bài nộp của ${mssv}` });
  }

  // 3.7 Xóa toàn bộ lịch sử câu hỏi sai của thí sinh
  if (action === 'clearWrongHistory') {
    const mssv = (payload && (payload.mssv || payload.MSSV)) || safeStorage.getItem('bht_mssv');
    if (!mssv) return null;
    const cleanMssv = String(mssv).trim().toUpperCase();
    const { error } = await client
      .from('member_wallets')
      .update({ wrong_q_ids: [] })
      .eq('mssv', cleanMssv);
    if (error) throw error;
    return normalizeSupabaseResponse({ success: true, message: 'Đã xóa toàn bộ lịch sử câu hỏi làm sai!' });
  }

  // 3.8 Reset bài nộp của tất cả thí sinh trong buổi học
  if (action === 'resetAllQuizSubmissions') {
    const sessionId = (payload && (payload.session_id ?? payload.sessionId ?? payload.SessionID)) ?? '';
    if (sessionId === '' || sessionId === null) return null;
    const safeSid = safePostgresId(sessionId);

    const { data: qData } = await client.from('quizzes').select('id').eq('session_id', safeSid);
    const quizIds = (qData || []).map(q => q.id).filter(Boolean);
    if (quizIds.length === 0) {
      return normalizeSupabaseResponse({ success: true, message: 'Đã reset toàn bộ bài nộp' });
    }

    const { error } = await client
      .from('quiz_results')
      .delete()
      .in('quiz_id', quizIds);

    if (error) throw error;
    return normalizeSupabaseResponse({ success: true, message: 'Đã reset toàn bộ bài nộp' });
  }

  // 3.9 Lưu đề trắc nghiệm
  if (action === 'saveQuiz') {
    const sid = (payload && (payload.session_id ?? payload.sessionId ?? payload.SessionID)) ?? null;
    const safeSid = (sid !== null && sid !== '') ? safePostgresId(sid) : null;
    const title = (payload && (payload.title || payload.tieuDe || payload.TieuDe)) || 'Trắc nghiệm củng cố';
    const desc = (payload && (payload.description ?? payload.moTa ?? payload.MoTa)) || '';
    const duration = Number(payload && (payload.duration_minutes ?? payload.thoiGianPhut ?? payload.ThoiGianPhut)) || 10;
    const questions = (payload && (payload.questions_json || payload.questions || payload.danhSachCauHoi || payload.DanhSachCauHoi)) || [];
    const examLimit = payload && (payload.exam_question_limit ?? payload.examQuestionLimit ?? payload.soCauThi ?? payload.SoCauThi);
    const status = String((payload && (payload.status || payload.trangThai || payload.TrangThai || 'draft'))).toLowerCase();

    const quizRow = {
      session_id: safeSid,
      title,
      description: desc,
      duration_minutes: duration,
      questions_json: questions,
      status: (status === 'open' || status === 'closed') ? status : 'draft'
    };
    if (examLimit !== undefined && examLimit !== null && !isNaN(Number(examLimit))) {
      quizRow.exam_question_limit = Number(examLimit);
    }

    let result;
    const qid = payload && (payload.id ?? payload.quiz_id ?? payload.quizId ?? payload.QuizID);
    if (qid !== undefined && qid !== null && qid !== '') {
      const safeQid = safePostgresId(qid);
      const { data, error } = await client.from('quizzes').update(quizRow).eq('id', safeQid).select().single();
      if (error) throw error;
      result = data;
    } else {
      const { data, error } = await client.from('quizzes').insert([quizRow]).select().single();
      if (error) throw error;
      result = data;
    }

    return normalizeSupabaseResponse({
      success: true,
      message: 'Lưu đề trắc nghiệm thành công!',
      data: normalizeQuizRow(result)
    });
  }

  // 3.10 Nộp bài thi trắc nghiệm
  if (action === 'submitQuiz') {
    const isPractice = Boolean(payload && (payload.is_practice ?? payload.isPractice));
    if (isPractice) {
      // Ôn luyện hoàn toàn Local-First, không ghi nhận vào quiz_results Supabase để không ảnh hưởng BXH
      return normalizeSupabaseResponse({
        success: true,
        message: 'Hoàn thành ôn luyện!',
        data: {
          is_practice: true
        }
      });
    }

    const sid = (payload && (payload.session_id ?? payload.sessionId ?? payload.SessionID)) ?? '';
    const safeSid = (sid !== '' && sid !== null) ? safePostgresId(sid) : null;
    const qid = (payload && (payload.quiz_id ?? payload.quizId ?? payload.QuizID)) ?? null;
    const mssv = String((payload && (payload.mssv || payload.MSSV)) || safeStorage.getItem('bht_mssv') || '').trim().toUpperCase();
    if (!mssv) throw new Error('Thiếu MSSV khi nộp bài');

    let targetQuiz = null;
    if (qid !== null && qid !== '' && qid !== 'CUSTOM_POOL') {
      const safeQid = safePostgresId(qid);
      if (typeof safeQid === 'number') {
        const { data } = await client.from('quizzes').select('*').eq('id', safeQid).maybeSingle();
        targetQuiz = data;
      }
    }
    if (!targetQuiz && safeSid !== null && typeof safeSid === 'number') {
      const { data } = await client.from('quizzes').select('*').eq('session_id', safeSid).maybeSingle();
      targetQuiz = data;
    }
    if (!targetQuiz) throw new Error('Không tìm thấy đề trắc nghiệm');

    // Chặn nộp trùng bài thi chính thức
    const { data: existing } = await client
      .from('quiz_results')
      .select('id')
      .eq('quiz_id', targetQuiz.id)
      .eq('mssv', mssv)
      .eq('is_official', true)
      .maybeSingle();
    if (existing) {
      return {
        success: false,
        errorCode: 'ALREADY_SUBMITTED',
        message: 'Bạn đã nộp bài thi chính thức trước đó rồi! Hãy chuyển sang chế độ ôn luyện tự do.'
      };
    }

    const answers = (payload && (payload.answers_json || payload.answers || payload.chiTietTraLoi || payload.ChiTietTraLoi)) || {};
    const questions = Array.isArray(targetQuiz.questions_json) ? targetQuiz.questions_json : [];
    let correct = 0;
    questions.forEach(q => {
      if (answers[q.id] !== undefined && answers[q.id] !== null && answers[q.id] !== '' && Number(answers[q.id]) === Number(q.dapAnDung)) {
        correct++;
      }
    });
    const total = questions.length || 1;
    const score = Math.round((correct / total) * 100);
    const timeSpent = Number(
      payload && (payload.time_spent_seconds ?? payload.timeSpentSeconds ?? payload.durationSeconds ?? payload.thoiGianLamGiay ?? payload.ThoiGianLamGiay)
    ) || 0;

    const resRow = {
      quiz_id: targetQuiz.id,
      mssv,
      score,
      correct_count: correct,
      total_count: total,
      answers_json: answers,
      time_spent_seconds: timeSpent,
      is_official: true,
      submitted_at: new Date().toISOString()
    };

    const { data: inserted, error: insErr } = await client
      .from('quiz_results')
      .insert([resRow])
      .select()
      .single();
    if (insErr) throw insErr;

    const normalizedQuiz = normalizeQuizRow(targetQuiz);
    const normalizedResult = flattenQuizResultRow(inserted, normalizedQuiz);

    return normalizeSupabaseResponse({
      success: true,
      message: 'Nộp bài thi chính thức thành công!',
      data: {
        result: normalizedResult,
        quiz: normalizedQuiz,
        id: normalizedResult.id,
        score,
        correct_count: correct,
        total_count: total,
        time_spent_seconds: timeSpent,
        is_official: true
      }
    });
  }

  // 3.11 Xóa đề trắc nghiệm
  if (action === 'deleteQuiz') {
    const qid = payload && (payload.id ?? payload.quiz_id ?? payload.quizId ?? payload.QuizID);
    if (qid === undefined || qid === null || qid === '') throw new Error('Thiếu quiz_id');
    const safeQid = safePostgresId(qid);
    const { error } = await client.from('quizzes').delete().eq('id', safeQid);
    if (error) throw error;
    return normalizeSupabaseResponse({ success: true, message: 'Đã xóa đề trắc nghiệm!' });
  }

  // 3.12 Đánh dấu / Bỏ đánh dấu câu hỏi bookmark
  if (action === 'toggleQuestionBookmark') {
    const mssv = String((payload && (payload.mssv || payload.MSSV)) || safeStorage.getItem('bht_mssv') || '').trim().toUpperCase();
    const qid = payload && (payload.question_id ?? payload.questionId ?? payload.qid ?? payload.id);
    const quizId = payload && (payload.quiz_id ?? payload.quizId ?? payload.QuizID);
    if (!mssv || qid === undefined || qid === null || qid === '') throw new Error('Thiếu thông tin bookmark');
    const { data: wallet } = await client.from('member_wallets').select('bookmarked_q_ids').eq('mssv', mssv).maybeSingle();
    let bookmarks = (wallet && Array.isArray(wallet.bookmarked_q_ids)) ? [...wallet.bookmarked_q_ids] : [];

    const strQid = String(qid);
    const formattedKey = (quizId && !strQid.includes('_') && !strQid.includes(':'))
      ? `${quizId}_${strQid}`
      : strQid;

    const isCurrentlyBookmarked = bookmarks.includes(formattedKey) || bookmarks.includes(strQid);
    if (isCurrentlyBookmarked) {
      bookmarks = bookmarks.filter(id => id !== formattedKey && id !== strQid);
    } else {
      bookmarks.push(formattedKey);
    }
    await client.from('member_wallets').upsert({ mssv, bookmarked_q_ids: bookmarks }, { onConflict: 'mssv' });
    const nowBookmarked = !isCurrentlyBookmarked;
    return normalizeSupabaseResponse({
      success: true,
      bookmarked: nowBookmarked,
      bookmarked_q_ids: bookmarks,
      data: {
        bookmarked: nowBookmarked,
        bookmarked_q_ids: bookmarks
      }
    });
  }

  // 3.13 Lưu kết quả Đấu trường Trắc nghiệm Realtime
  if (action === 'saveArenaResults') {
    const sessionId = (payload && (payload.session_id ?? payload.sessionId ?? payload.SessionID)) ?? '';
    const quizId = (payload && (payload.quiz_id ?? payload.quizId ?? payload.QuizID)) ?? '';
    let participants = [];

    const rawList = Array.isArray(payload.results) && payload.results.length > 0
      ? payload.results
      : (Array.isArray(payload.leaderboard) && payload.leaderboard.length > 0 ? payload.leaderboard : []);

    if (rawList.length > 0) {
      participants = rawList;
    } else if (payload && (payload.mssv || payload.MSSV)) {
      participants = [payload];
    }

    let targetQuizId = null;
    if (sessionId !== '' && sessionId !== null) {
      const safeSid = safePostgresId(sessionId);
      const { data: qData } = await client.from('quizzes').select('id').eq('session_id', safeSid).maybeSingle();
      if (qData && qData.id) {
        targetQuizId = qData.id;
      }
    }
    if (!targetQuizId && quizId !== '' && quizId !== null) {
      const safeQid = safePostgresId(quizId);
      const { data: qData2 } = await client.from('quizzes').select('id').eq('id', safeQid).maybeSingle();
      if (qData2 && qData2.id) {
        targetQuizId = qData2.id;
      }
    }
    if (!targetQuizId) {
      try {
        const { data: newQ } = await client.from('quizzes').insert({
          session_id: (sessionId !== '' && sessionId !== null) ? safePostgresId(sessionId) : null,
          title: 'Trắc nghiệm Đấu trường',
          status: 'closed'
        }).select('id').single();
        if (newQ && newQ.id) targetQuizId = newQ.id;
      } catch (e) {
        console.warn('[Supabase create arena quiz error]:', e);
      }
    }

    const dedupMap = new Map();
    participants.forEach((p, idx) => {
      let pMssv = String(p.mssv || p.MSSV || '').trim().toUpperCase();
      if (!pMssv) pMssv = 'SV_ARENA_' + (idx + 1);
      const existing = dedupMap.get(pMssv);
      const pScore = Number(p.score !== undefined ? p.score : (p.points || 0));
      if (!existing || pScore >= Number(existing.score !== undefined ? existing.score : (existing.points || 0))) {
        dedupMap.set(pMssv, { ...p, mssv: pMssv });
      }
    });
    const cleanParticipants = Array.from(dedupMap.values());

    const uniqueMssvs = Array.from(new Set(cleanParticipants.map(p => String(p.mssv || p.MSSV || '').trim().toUpperCase()).filter(Boolean)));
    if (uniqueMssvs.length > 0) {
      try {
        const { data: existingMembers } = await client.from('members').select('mssv').in('mssv', uniqueMssvs);
        const existingSet = new Set((existingMembers || []).map(m => String(m.mssv).trim().toUpperCase()));
        const missingMembers = [];
        for (const p of cleanParticipants) {
          const m = String(p.mssv || p.MSSV || '').trim().toUpperCase();
          if (m && !existingSet.has(m)) {
            existingSet.add(m);
            missingMembers.push({
              mssv: m,
              full_name: String(p.full_name || p.student_name || p.hoTen || p.HoTen || p.name || m).trim(),
              role: 'member',
              is_active: true
            });
          }
        }
        if (missingMembers.length > 0) {
          await client.from('members').upsert(missingMembers, { onConflict: 'mssv' });
        }
      } catch (mErr) {
        console.warn('[Supabase ensure members error]:', mErr);
      }
    }

    const rowsToInsert = cleanParticipants.map((p, idx) => {
      const pMssv = String(p.mssv || p.MSSV || '').trim().toUpperCase();
      const rawScore = Number(p.score !== undefined ? p.score : (p.points || 0));
      const pCorrect = Number(p.correct_count ?? p.correctCount ?? 0);
      const pTotal = Number(p.total_count ?? p.totalCount ?? 10);
      const pTime = Number(p.time_spent_seconds ?? p.timeSpentSeconds ?? p.durationSeconds ?? 0);
      const pAnswers = p.answers_json || p.answers || p.chiTietTraLoi || {};

      let pScore = rawScore;
      const arenaPts = Number(p.points !== undefined ? p.points : (p.arenaScore || rawScore));
      if (pScore > 100) {
        if (pTotal > 0 && pCorrect > 0) {
          const maxSpeed = pTotal * 1000;
          const speedPts = Math.min(maxSpeed, p.rawSpeedPoints || arenaPts);
          const accScore = (pCorrect / pTotal) * 80;
          const spdScore = maxSpeed > 0 ? (speedPts / maxSpeed) * 20 : 0;
          pScore = Math.min(100, Math.round((accScore + spdScore) * 100) / 100);
        } else {
          pScore = Math.min(100, Math.round(rawScore / (Math.max(1, pTotal) * 10)));
        }
      }
      pScore = Math.min(100, Math.max(0, Math.round(pScore * 100) / 100));

      return {
        quiz_id: targetQuizId,
        mssv: pMssv,
        score: pScore,
        correct_count: pCorrect,
        total_count: pTotal,
        answers_json: { ...pAnswers, arena_points: arenaPts, rank: p.rank || (idx + 1) },
        submitted_at: new Date().toISOString(),
        time_spent_seconds: pTime,
        is_official: true
      };
    });

    if (rowsToInsert.length > 0 && targetQuizId) {
      try {
        await client.from('quiz_results').delete().eq('quiz_id', targetQuizId).in('mssv', uniqueMssvs);
      } catch (delErr) {
        console.warn('[Supabase delete existing results]:', delErr);
      }
      const { error: insErr } = await client.from('quiz_results').insert(rowsToInsert);
      if (insErr) {
        console.warn('[Supabase saveArenaResults Insert Error]:', insErr);
      }

      // Cộng Xu thưởng Đấu trường (ARENA_REWARD) vào ví & lịch sử giao dịch nếu chưa cộng cho quiz này
      try {
        const refId = String(targetQuizId || sessionId || '');
        const { data: existingRewards } = await client
          .from('coin_transactions')
          .select('mssv')
          .eq('transaction_type', 'ARENA_REWARD')
          .eq('reference_id', refId)
          .in('mssv', uniqueMssvs);
        const rewardedSet = new Set((existingRewards || []).map(r => String(r.mssv || '').trim().toUpperCase()));

        for (let i = 0; i < rowsToInsert.length; i++) {
          const r = rowsToInsert[i];
          if (rewardedSet.has(r.mssv)) continue;
          const rankNum = Number((r.answers_json && r.answers_json.rank) || (i + 1));
          const earned = rankNum === 1 ? 100
            : rankNum === 2 ? 70
              : rankNum === 3 ? 50
                : (Number(r.score) >= 50 ? 40 : 20);
          await client.rpc('adjust_member_coins', {
            p_mssv: r.mssv,
            p_amount: earned,
            p_type: 'ARENA_REWARD',
            p_ref_id: refId,
            p_note: `Thưởng Đấu trường hạng #${rankNum} (+${earned} xu)`
          });
        }
      } catch (rewardErr) {
        console.warn('[Supabase saveArenaResults Reward Error]:', rewardErr);
      }
    }

    return normalizeSupabaseResponse({
      success: true,
      savedCount: rowsToInsert.length,
      results: rowsToInsert,
      message: `Đã lưu kết quả Đấu trường cho ${rowsToInsert.length} sinh viên lên Supabase!`
    });
  }

  // 3.14 Ghi nhận câu trả lời luyện tập (cập nhật streak, tổng câu trả lời, danh sách câu sai)
  if (action === 'recordQuizAnswer') {
    const mssv = String((payload && (payload.mssv || payload.MSSV)) || safeStorage.getItem('bht_mssv') || '').trim().toUpperCase();
    if (!mssv) throw new Error('Thiếu MSSV');
    const isCorrect = Boolean(payload && (payload.is_correct ?? payload.isCorrect));
    const rawQuizId = payload && (payload.quiz_id ?? payload.quizId);
    const rawQuestionId = payload && (payload.question_id ?? payload.questionId);
    const qKey = payload && (
      payload.question_key ||
      payload.questionKey ||
      (rawQuizId && rawQuestionId ? `${rawQuizId}_${rawQuestionId}` : rawQuestionId)
    );

    const { data: wallet } = await client.from('member_wallets').select('*').eq('mssv', mssv).maybeSingle();
    const todayStr = new Date().toISOString().split('T')[0];
    let streak = (wallet && wallet.streak_days) || 0;
    const lastDate = (wallet && wallet.last_active_date) || '';
    if (lastDate !== todayStr) {
      const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
      streak = (lastDate === yesterday) ? streak + 1 : 1;
    }
    let wrongIds = (wallet && Array.isArray(wallet.wrong_q_ids)) ? [...wallet.wrong_q_ids] : [];
    if (qKey) {
      const strKey = String(qKey);
      if (isCorrect) {
        wrongIds = wrongIds.filter(k => k !== strKey);
      } else if (!wrongIds.includes(strKey)) {
        wrongIds.push(strKey);
      }
    }

    const updatedWallet = {
      mssv,
      streak_days: streak,
      last_active_date: todayStr,
      total_answered: ((wallet && wallet.total_answered) || 0) + 1,
      total_correct: ((wallet && wallet.total_correct) || 0) + (isCorrect ? 1 : 0),
      wrong_q_ids: wrongIds,
      updated_at: new Date().toISOString()
    };

    const { data, error } = await client
      .from('member_wallets')
      .upsert(updatedWallet, { onConflict: 'mssv' })
      .select()
      .single();
    if (error) throw error;

    return normalizeSupabaseResponse({
      success: true,
      data: normalizeWalletRow(data)
    });
  }

  // 3.15 Cập nhật danh sách câu hỏi làm sai (đồng bộ sau khi ôn luyện giải đúng)
  if (action === 'updateWrongQuestions') {
    const mssv = String((payload && (payload.mssv || payload.MSSV)) || safeStorage.getItem('bht_mssv') || '').trim().toUpperCase();
    const wrongQIds = Array.isArray(payload && (payload.wrong_q_ids || payload.wrongQuestionIds))
      ? (payload.wrong_q_ids || payload.wrongQuestionIds)
      : [];
    if (!mssv) throw new Error('Thiếu MSSV');
    const { error } = await client.from('member_wallets').update({ wrong_q_ids: wrongQIds }).eq('mssv', mssv);
    if (error) throw error;
    return normalizeSupabaseResponse({
      success: true,
      wrong_q_ids: wrongQIds,
      data: { wrong_q_ids: wrongQIds }
    });
  }

  // 3.16 Đồng bộ trạng thái phòng Đấu trường (Host tạo/cập nhật current_question_index, phase, question_ends_at)
  if (action === 'syncArenaRoomState') {
    const safeSid = safePostgresId(payload && (payload.session_id ?? payload.sessionId));
    const safeQid = safePostgresId(payload && (payload.quiz_id ?? payload.quizId));
    const safeRoomId = safePostgresId(payload && (payload.room_id ?? payload.roomId));
    const hostMssv = String((payload && (payload.host_mssv || payload.hostMssv)) || safeStorage.getItem('bht_mssv') || '').trim().toUpperCase() || null;
    const phase = String((payload && payload.phase) || 'LOBBY').toUpperCase();
    const status = String((payload && payload.status) || (phase === 'PODIUM' ? 'completed' : phase === 'LOBBY' ? 'waiting' : 'in_progress')).toLowerCase();
    const qIdx = Math.max(0, Number(payload && (payload.current_question_index ?? payload.currentQuestionIndex)) || 0);
    const durSec = Math.max(5, Number(payload && (payload.duration_sec ?? payload.durationSec)) || 20);
    const questionEndsAt = (payload && (payload.question_ends_at ?? payload.questionEndsAt)) || null;
    const resetRoom = Boolean(payload && (payload.reset_room || payload.resetRoom));

    const roomRecord = {
      session_id: safeSid || null,
      quiz_id: safeQid || null,
      host_mssv: hostMssv,
      current_question_index: qIdx,
      phase,
      duration_sec: durSec,
      question_ends_at: questionEndsAt,
      status,
      started_at: phase === 'QUESTION' && qIdx === 0 ? new Date().toISOString() : undefined
    };
    if (resetRoom) {
      roomRecord.rewards_finalized = false;
      roomRecord.started_at = null;
    }

    let targetRoom = null;
    if (safeRoomId) {
      const { data, error } = await client
        .from('realtime_quiz_rooms')
        .update(roomRecord)
        .eq('id', safeRoomId)
        .select('*')
        .single();
      if (error) throw error;
      targetRoom = data;
    } else if (safeSid) {
      const { data: existing } = await client
        .from('realtime_quiz_rooms')
        .select('*')
        .eq('session_id', safeSid)
        .order('id', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (existing && existing.id && (!existing.rewards_finalized || resetRoom)) {
        if (resetRoom) {
          await client.from('realtime_quiz_answers').delete().eq('room_id', existing.id);
        }
        const { data, error } = await client
          .from('realtime_quiz_rooms')
          .update(roomRecord)
          .eq('id', existing.id)
          .select('*')
          .single();
        if (error) throw error;
        targetRoom = data;
      } else {
        const { data, error } = await client
          .from('realtime_quiz_rooms')
          .insert({ ...roomRecord, rewards_finalized: false })
          .select('*')
          .single();
        if (error) throw error;
        targetRoom = data;
      }
    }

    return normalizeSupabaseResponse({
      success: true,
      room: targetRoom,
      data: targetRoom
    });
  }

  // 3.17 Đọc trạng thái phòng Đấu trường hiện tại (phục vụ F5 / Reconnect nhảy đúng câu đang thi)
  if (action === 'getArenaRoomState') {
    const safeSid = safePostgresId(payload && (payload.session_id ?? payload.sessionId));
    const safeRoomId = safePostgresId(payload && (payload.room_id ?? payload.roomId));
    let query = client.from('realtime_quiz_rooms').select('*');
    if (safeRoomId) {
      query = query.eq('id', safeRoomId);
    } else if (safeSid) {
      query = query.eq('session_id', safeSid).order('id', { ascending: false }).limit(1);
    } else {
      throw new Error('Thiếu session_id hoặc room_id để đọc trạng thái phòng');
    }

    const { data: room, error } = await query.maybeSingle();
    if (error) throw error;

    let myAnswer = null;
    const mssv = String((payload && (payload.mssv || payload.MSSV)) || safeStorage.getItem('bht_mssv') || '').trim().toUpperCase();
    if (room && room.id && mssv) {
      const { data: ansRow } = await client
        .from('realtime_quiz_answers')
        .select('*')
        .eq('room_id', room.id)
        .eq('question_index', Number(room.current_question_index) || 0)
        .eq('mssv', mssv)
        .maybeSingle();
      myAnswer = ansRow || null;
    }

    return normalizeSupabaseResponse({
      success: true,
      room: room || null,
      my_answer: myAnswer,
      server_now: new Date().toISOString(),
      data: room || null
    });
  }

  // 3.17b Lấy danh sách các phòng Đấu trường gần đây cho Trung tâm Thông báo Thành viên
  if (action === 'getMemberArenaRooms') {
    const { data, error } = await client
      .from('realtime_quiz_rooms')
      .select('id, session_id, quiz_id, status, phase, started_at, created_at, quizzes(title)')
      .order('id', { ascending: false })
      .limit(20);
    if (error) throw error;

    const list = (data || []).map(r => ({
      ...r,
      quiz_title: (r.quizzes && r.quizzes.title) ? r.quizzes.title : ''
    }));
    return normalizeSupabaseResponse({ success: true, data: list });
  }

  // 3.18 Member tự upsert đáp án trực tiếp lên Supabase (khóa duy nhất room_id, question_index, mssv)
  if (action === 'submitArenaAnswer') {
    const safeRoomId = safePostgresId(payload && (payload.room_id ?? payload.roomId));
    if (!safeRoomId) throw new Error('Thiếu room_id để lưu đáp án');
    const qIdx = Math.max(0, Number(payload && (payload.question_index ?? payload.questionIndex)) || 0);
    const mssv = String((payload && (payload.mssv || payload.MSSV)) || safeStorage.getItem('bht_mssv') || '').trim().toUpperCase();
    if (!mssv) throw new Error('Thiếu MSSV');

    const endsAtRaw = payload && (payload.ends_at ?? payload.endsAt);
    const clockOffsetMs = Number(payload && (payload.clock_offset_ms ?? payload.clockOffsetMs)) || 0;
    if (endsAtRaw) {
      const endsAtMs = new Date(endsAtRaw).getTime();
      if (!Number.isNaN(endsAtMs) && (Date.now() + clockOffsetMs) > endsAtMs + 5000) {
        return normalizeSupabaseResponse({
          success: false,
          nonRetryable: true,
          errorCode: 'ARENA_ANSWER_EXPIRED',
          message: 'Đã hết thời gian nộp đáp án'
        });
      }
    }

    const row = {
      room_id: safeRoomId,
      question_index: qIdx,
      mssv,
      choice_index: Number(payload && (payload.choice_index ?? payload.choiceIndex)),
      is_correct: Boolean(payload && (payload.is_correct ?? payload.isCorrect)),
      points_earned: Math.max(0, Math.round(Number(payload && (payload.points_earned ?? payload.pointsEarned)) || 0)),
      time_spent_ms: Math.max(0, Math.round(Number(payload && (payload.time_spent_ms ?? payload.timeSpentMs)) || 0)),
      answered_at: new Date().toISOString()
    };

    const { data, error } = await client
      .from('realtime_quiz_answers')
      .upsert(row, { onConflict: 'room_id,question_index,mssv' })
      .select('*')
      .single();
    if (error) {
      const code = String(error.code || '');
      const msg = String(error.message || '');
      const isNonRetryable = code === '42501' || code === 'P0001' || code === '23503' ||
        /row-level security|policy|quá thời gian|permission/i.test(msg);
      if (isNonRetryable) {
        return normalizeSupabaseResponse({
          success: false,
          nonRetryable: true,
          errorCode: code || 'ARENA_ANSWER_REJECTED',
          message: msg
        });
      }
      throw error;
    }

    return normalizeSupabaseResponse({
      success: true,
      data
    });
  }

  // 3.19 Admin đọc toàn bộ đáp án câu hiện tại & tổng điểm từ DB khi REVEAL (không phụ thuộc RAM)
  if (action === 'getArenaQuestionAnswers') {
    const safeRoomId = safePostgresId(payload && (payload.room_id ?? payload.roomId));
    if (!safeRoomId) throw new Error('Thiếu room_id');
    const qIdx = Math.max(0, Number(payload && (payload.question_index ?? payload.questionIndex)) || 0);

    const { data: allAnswers, error } = await client
      .from('realtime_quiz_answers')
      .select('mssv, question_index, choice_index, is_correct, points_earned, time_spent_ms')
      .eq('room_id', safeRoomId);
    if (error) throw error;

    const currentAnswers = (allAnswers || []).filter(r => Number(r.question_index) === qIdx);
    const totalsByMssv = {};
    (allAnswers || []).forEach((r) => {
      const m = String(r.mssv || '').trim().toUpperCase();
      if (!m) return;
      if (!totalsByMssv[m]) {
        totalsByMssv[m] = { mssv: m, score: 0, correctCount: 0, totalTimeSpentMs: 0 };
      }
      totalsByMssv[m].score += Number(r.points_earned) || 0;
      if (r.is_correct) totalsByMssv[m].correctCount += 1;
      totalsByMssv[m].totalTimeSpentMs += Number(r.time_spent_ms) || 0;
    });

    return normalizeSupabaseResponse({
      success: true,
      answers: currentAnswers,
      totals_by_mssv: totalsByMssv,
      data: currentAnswers
    });
  }

  // 3.20 Admin gọi RPC nguyên tử chốt điểm Đấu trường & cộng Xu vào member_wallets
  if (action === 'finalizeArenaRoom') {
    const safeRoomId = safePostgresId(payload && (payload.room_id ?? payload.roomId));
    if (!safeRoomId) throw new Error('Thiếu room_id để chốt điểm Đấu trường');

    const { data, error } = await client.rpc('finalize_arena_room', { p_room_id: safeRoomId });
    if (error) throw error;

    return normalizeSupabaseResponse({
      success: Boolean(data && data.success !== false),
      ...(data || {}),
      data
    });
  }

  return null; // Không thuộc domain Quizzes
}
