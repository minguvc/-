/* =========================================================
 * 저장소(브라우저 localStorage) + 졸업요건/졸업인증 계산 로직
 * 서버 없이 GitHub Pages에서 동작하도록 모든 데이터를
 * 사용자의 브라우저에 저장한다.
 * ========================================================= */
(function () {
  const KEY = "yegong-grad-db-v1";
  const SESSION_KEY = "yegong-grad-session-v1";

  // 엔티티별 기본키 이름
  const PK = {
    학생: "학생ID", 학과: "학과ID", 전공: "전공ID", 학생전공: "학생전공ID", 교수: "교수ID", 연구실: "연구실ID",
    사용자: "사용자ID", 강의: "강의ID", 교육과정: "교육과정ID", 이수요건: "이수요건ID", 강의편성: "편성ID",
    수강내역: "수강ID", 졸업인증기준: "기준ID", 졸업인증항목: "인증항목ID", 인정규칙: "규칙ID",
    졸업인정활동: "활동ID", 연구실적: "연구실적ID", 수상실적: "수상실적ID", 대외활동: "대외활동ID",
    자격증: "자격증ID", 기관: "기관ID", 인턴십: "인턴십ID", 프로젝트: "프로젝트ID", 프로젝트참여: null,
    증빙자료: "증빙자료ID", 졸업인증신청: "신청ID", 신청활동: "신청활동ID", 심사이력: "심사ID",
    포트폴리오: "포트폴리오ID", 진로가이드: "진로가이드ID", 진로리스트: "진로리스트ID",
  };

  const clone = (o) => JSON.parse(JSON.stringify(o));
  let data;

  function safeGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function safeSet(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function safeDel(k) { try { localStorage.removeItem(k); } catch (e) {} }

  function load() {
    const raw = safeGet(KEY);
    if (raw) { try { data = JSON.parse(raw); } catch (e) { data = null; } }
    if (!data) data = clone(window.SEED);
    // 새 테이블이 시드에 추가된 경우 보완
    for (const t of Object.keys(window.SEED)) if (!data[t]) data[t] = clone(window.SEED[t]);
  }
  function save() { safeSet(KEY, JSON.stringify(data)); }

  const DB = {
    PK,
    all: (t) => data[t] || [],
    get(t, id) { return (data[t] || []).find((r) => r[PK[t]] === id) || null; },
    where(t, fn) { return (data[t] || []).filter(fn); },
    nextId(t) { const k = PK[t]; return (data[t] || []).reduce((m, r) => Math.max(m, r[k] || 0), 0) + 1; },
    insert(t, row) {
      const k = PK[t];
      if (k && row[k] == null) row[k] = DB.nextId(t);
      data[t].push(row); save(); return row;
    },
    update(t, id, patch) { const r = DB.get(t, id); if (r) { Object.assign(r, patch); save(); } return r; },
    remove(t, fn) { data[t] = data[t].filter((r) => !fn(r)); save(); },
    reset() { data = clone(window.SEED); save(); },
    export() { return JSON.stringify(data, null, 2); },
    import(json) { const d = JSON.parse(json); if (!d.학생 || !d.졸업인정활동) throw new Error("형식이 올바르지 않습니다."); data = d; save(); },
    session: {
      get() { const v = safeGet(SESSION_KEY); return v ? Number(v) : null; },
      set(id) { safeSet(SESSION_KEY, String(id)); },
      clear() { safeDel(SESSION_KEY); },
    },
  };

  /* ---------------- 계산 로직 ---------------- */
  const GP = { "A+": 4.5, A0: 4.0, "B+": 3.5, B0: 3.0, "C+": 2.5, C0: 2.0, "D+": 1.5, D0: 1.0, F: 0 };
  const today = () => new Date().toISOString().slice(0, 10);

  const L = {
    GP, today,
    // 재수강으로 대체된 이전 수강, 미이수(F 등)를 제외한 유효 수강내역
    validEnrollments(학생ID) {
      const rows = DB.where("수강내역", (r) => r.학생ID === 학생ID);
      const superseded = new Set(rows.filter((r) => r.이전수강ID).map((r) => r.이전수강ID));
      return rows.filter((r) => !superseded.has(r.수강ID) && r.이수상태 === "이수" && r.성적 !== "F");
    },
    isSuperseded(수강) {
      return DB.where("수강내역", (r) => r.이전수강ID === 수강.수강ID).length > 0;
    },
    gpa(학생ID) {
      const rows = DB.where("수강내역", (r) => r.학생ID === 학생ID);
      const superseded = new Set(rows.filter((r) => r.이전수강ID).map((r) => r.이전수강ID));
      let pts = 0, cr = 0;
      for (const r of rows) {
        if (superseded.has(r.수강ID) || !(r.성적 in GP)) continue;
        const c = DB.get("강의", r.강의ID)?.학점 || 0;
        pts += GP[r.성적] * c; cr += c;
      }
      return cr ? pts / cr : 0;
    },
    // 학생전공의 이수시작연도에 맞는 교육과정 (적용연도 ≤ 이수시작연도 중 최신)
    curriculumFor(sm) {
      const list = DB.where("교육과정", (c) => c.전공ID === sm.전공ID && c.적용연도 <= sm.이수시작연도)
        .sort((a, b) => b.적용연도 - a.적용연도);
      return list[0] || null;
    },
    majorsOf(학생ID) {
      const order = { 주전공: 0, 복수전공: 1, 다중전공: 2, 부전공: 3 };
      return DB.where("학생전공", (s) => s.학생ID === 학생ID).sort((a, b) => (order[a.전공구분] ?? 9) - (order[b.전공구분] ?? 9));
    },
    // 수강내역별 이수요건 인정(동적 산출): 학생전공 기준으로 각 수강이 어떤 영역으로 인정되는지
    recognitions(sm) {
      const cur = L.curriculumFor(sm);
      const isMain = sm.전공구분 === "주전공";
      const out = [];
      for (const e of L.validEnrollments(sm.학생ID)) {
        const 편성 = cur ? DB.all("강의편성").find((p) => p.교육과정ID === cur.교육과정ID && p.강의ID === e.강의ID) : null;
        if (!편성 && !isMain) continue; // 복수전공은 편성된 과목만 인정
        out.push({ 수강: e, 편성, 영역: 편성 ? 편성.이수구분 : "일반선택", 인정학점: e.취득학점 });
      }
      return out;
    },
    requirementStatus(sm) {
      const cur = L.curriculumFor(sm);
      if (!cur) return { cur: null, rows: [], required: [] };
      const recs = L.recognitions(sm);
      const byArea = {};
      for (const r of recs) byArea[r.영역] = (byArea[r.영역] || 0) + r.인정학점;
      const total = sm.전공구분 === "주전공"
        ? L.validEnrollments(sm.학생ID).reduce((s, e) => s + e.취득학점, 0)
        : recs.reduce((s, r) => s + r.인정학점, 0);
      const doneCourses = new Set(recs.map((r) => r.수강.강의ID));
      const reqs = DB.where("이수요건", (q) => q.교육과정ID === cur.교육과정ID);
      const rows = reqs.map((q) => {
        const earned = q.이수영역 === "총학점" ? total : (byArea[q.이수영역] || 0);
        const mustList = DB.where("강의편성", (p) => p.교육과정ID === cur.교육과정ID && p.필수여부 && p.이수구분 === q.이수영역);
        const mustDone = mustList.filter((p) => doneCourses.has(p.강의ID));
        const ok = earned >= q.요구학점 && mustDone.length >= Math.min(q.필수교과목수, mustList.length);
        return { 요건: q, earned, ok, mustList, mustDone };
      });
      const required = DB.where("강의편성", (p) => p.교육과정ID === cur.교육과정ID && p.필수여부)
        .map((p) => ({ 편성: p, 강의: DB.get("강의", p.강의ID), done: doneCourses.has(p.강의ID) }));
      return { cur, rows, required, byArea, total };
    },

    /* ----- 졸업인증 ----- */
    criterionFor(학생ID) {
      const main = L.majorsOf(학생ID)[0];
      const kind = main ? main.전공구분 : "주전공";
      return DB.where("졸업인증기준", (c) => c.기준상태 === "적용중" && (c.적용전공구분 === kind || c.적용전공구분 === "전체"))[0]
        || DB.where("졸업인증기준", (c) => c.기준상태 === "적용중")[0] || null;
    },
    ruleFor(인증항목ID) {
      const t = today();
      return DB.where("인정규칙", (r) => r.인증항목ID === 인증항목ID && (!r.적용시작일 || r.적용시작일 <= t) && (!r.적용종료일 || r.적용종료일 >= t))[0]
        || DB.where("인정규칙", (r) => r.인증항목ID === 인증항목ID)[0] || null;
    },
    // 학생의 신청활동 (반려되지 않은 신청에 포함된 것)
    studentAppItems(학생ID) {
      const apps = DB.where("졸업인증신청", (a) => a.학생ID === 학생ID);
      const ids = new Set(apps.map((a) => a.신청ID));
      return DB.where("신청활동", (x) => ids.has(x.신청ID));
    },
    // 인정 횟수·최대 점수 제한을 적용해 인정 가능한 점수 계산
    allot(학생ID, 인증항목ID, requested, excludeIds = [], field = "임시인정점수") {
      const rule = L.ruleFor(인증항목ID);
      if (!rule) return requested;
      const used = L.studentAppItems(학생ID).filter((x) => {
        if (excludeIds.includes(x.신청활동ID)) return false;
        const act = DB.get("졸업인정활동", x.활동ID);
        return act && act.인증항목ID === 인증항목ID && (x.인정상태 === "확정" || x.인정상태 === "임시") && (x[field] ?? x.임시인정점수) > 0;
      });
      if (rule.최대인정횟수 && used.length >= rule.최대인정횟수) return 0;
      const sum = used.reduce((s, x) => s + (x[field] ?? x.임시인정점수 ?? 0), 0);
      return Math.max(0, Math.min(requested, (rule.최대인정점수 || Infinity) - sum));
    },
    scores(학생ID) {
      const items = L.studentAppItems(학생ID);
      const confirmed = items.filter((x) => x.인정상태 === "확정").reduce((s, x) => s + (x.확정인정점수 || 0), 0);
      const provisional = items.filter((x) => x.인정상태 === "임시").reduce((s, x) => s + (x.임시인정점수 || 0), 0);
      const pending = items.filter((x) => x.인정상태 === "대기").reduce((s, x) => s + (x.신청점수 || 0), 0);
      const crit = L.criterionFor(학생ID);
      const byItem = {};
      for (const x of items) {
        const act = DB.get("졸업인정활동", x.활동ID); if (!act) continue;
        const k = act.인증항목ID; byItem[k] = byItem[k] || { 확정: 0, 임시: 0, 대기: 0, 건수: 0 };
        if (x.인정상태 === "확정") { byItem[k].확정 += x.확정인정점수 || 0; byItem[k].건수++; }
        if (x.인정상태 === "임시") { byItem[k].임시 += x.임시인정점수 || 0; byItem[k].건수++; }
        if (x.인정상태 === "대기") byItem[k].대기 += x.신청점수 || 0;
      }
      return { confirmed, provisional, pending, required: crit ? crit.요구총점 : 0, crit, byItem };
    },
    activityLocked(act) { return act.활동상태 === "신청중" || act.활동상태 === "확정"; },
    detailTableOf(유형) {
      return { 연구실적: "연구실적", 수상실적: "수상실적", 대외활동: "대외활동", 자격증: "자격증", 인턴십: "인턴십", 프로젝트: "프로젝트" }[유형] || null;
    },
  };

  load();
  window.DB = DB;
  window.L = L;
})();
