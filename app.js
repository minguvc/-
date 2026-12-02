/* =========================================================
 * 화면(뷰) + 라우팅 — 해시 라우팅이라 GitHub Pages에서
 * 새로고침해도 404가 나지 않는다.
 * ========================================================= */
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmt = (n, d = 0) => Number(n || 0).toFixed(d);
  const pct = (a, b) => (b ? Math.min(100, (a / b) * 100) : 0);

  const STATUS_TAG = {
    등록: "", 신청중: "warn", 확정: "ok", 반려: "bad",
    제출: "warn", 교수승인: "info", 최종확인: "ok",
    대기: "warn", 임시: "info", 불인정: "bad",
    공식: "brand", 학생입력: "",
  };
  const tag = (s) => `<span class="tag ${STATUS_TAG[s] ?? ""}">${esc(s)}</span>`;

  /* ---------------- 상태 ---------------- */
  let user = null;
  const ui = { majorTab: 0, dataTable: "학생", erdZoom: false, profStudent: null };

  function me() { return user; }
  function currentStudentId() { return user?.학생ID; }
  function profId() { return user?.교수ID; }

  /* ---------------- 공통 UI ---------------- */
  function toast(msg) {
    const t = document.createElement("div"); t.className = "toast"; t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.remove(), 2200);
  }
  function modal({ title, body, foot, onMount, wide }) {
    closeModal();
    const bg = document.createElement("div");
    bg.className = "modal-bg"; bg.id = "modal";
    bg.innerHTML = `<div class="modal" style="${wide ? "width:min(860px,100%)" : ""}">
      <header><h3>${title}</h3><button data-close aria-label="닫기">×</button></header>
      <div class="body">${body}</div>${foot ? `<footer>${foot}</footer>` : ""}</div>`;
    bg.addEventListener("click", (e) => { if (e.target === bg || e.target.closest("[data-close]")) closeModal(); });
    document.body.appendChild(bg);
    onMount && onMount(bg);
    return bg;
  }
  function closeModal() { $("#modal")?.remove(); }
  function confirmBox(msg, ok) {
    modal({ title: "확인", body: `<p style="margin:0">${msg}</p>`,
      foot: `<button class="btn" data-close>취소</button><button class="btn pri" id="cf-ok">확인</button>`,
      onMount: (m) => $("#cf-ok", m).onclick = () => { closeModal(); ok(); } });
  }
  function formData(root) {
    const o = {};
    root.querySelectorAll("[name]").forEach((el) => {
      if (el.type === "checkbox") o[el.name] = el.checked;
      else if (el.type === "number") o[el.name] = el.value === "" ? null : Number(el.value);
      else if (el.type !== "file") o[el.name] = el.value.trim();
    });
    return o;
  }
  const field = (label, name, val = "", type = "text", extra = "") =>
    `<div class="field ${extra.includes("full") ? "full" : ""}"><label>${label}</label>${
      type === "textarea" ? `<textarea name="${name}">${esc(val)}</textarea>`
      : `<input type="${type}" name="${name}" value="${esc(val)}" ${extra.replace("full", "")}>`}</div>`;
  const select = (label, name, opts, val, extra = "") =>
    `<div class="field ${extra}"><label>${label}</label><select name="${name}">${opts.map(([v, t]) =>
      `<option value="${esc(v)}" ${String(v) === String(val) ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></div>`;

  /* ---------------- 네비게이션 ---------------- */
  const NAV = {
    학생: [
      ["dashboard", "졸업현황 대시보드", "◎"], ["courses", "수강·성적 관리", "▤"], ["activities", "졸업인증 활동", "✦"],
      ["applications", "인증 신청", "➤"], ["portfolio", "포트폴리오", "▣"], ["careers", "진로정보", "◇"],
    ],
    지도교수: [["review", "심사 대기", "✓"], ["advisees", "지도학생 현황", "◎"], ["careers", "진로정보", "◇"]],
    학부사무실: [["confirm", "최종 확인", "✓"], ["allapps", "전체 신청 현황", "▤"], ["criteria", "졸업인증 기준 관리", "⚙"], ["careers", "진로정보", "◇"]],
  };
  const COMMON = [["erd", "ERD 보기", "⌗"], ["data", "데이터 관리", "⛁"]];

  function pendingCount() {
    if (!user) return 0;
    if (user.사용자유형 === "지도교수") {
      const mine = new Set(DB.where("학생", (s) => s.지도교수ID === profId()).map((s) => s.학생ID));
      return DB.where("졸업인증신청", (a) => a.신청상태 === "제출" && mine.has(a.학생ID)).length;
    }
    if (user.사용자유형 === "학부사무실") return DB.where("졸업인증신청", (a) => a.신청상태 === "교수승인").length;
    return 0;
  }

  function displayName(u) {
    if (u.학생ID) return DB.get("학생", u.학생ID)?.이름;
    if (u.교수ID) return DB.get("교수", u.교수ID)?.교수명 + " 교수";
    return "예술공학부 사무실";
  }

  function shell(route, content) {
    const items = NAV[user.사용자유형];
    const pc = pendingCount();
    const link = ([r, t, i]) => `<a href="#/${r}" class="${route === r ? "on" : ""}"><span>${i}</span>${t}${
      (r === "review" || r === "confirm") && pc ? `<span class="badge">${pc}</span>` : ""}</a>`;
    return `<div class="mobile-top"><button id="menu-btn" aria-label="메뉴">☰</button><b>예공 졸업관리</b></div>
    <div class="app">
      <aside class="side" id="side">
        <div class="brand"><b>예공 졸업관리</b><span>중앙대학교 예술공학부</span></div>
        <nav class="nav">${items.map(link).join("")}<div class="sec">설계 · 데이터</div>${COMMON.map(link).join("")}</nav>
        <div class="me"><b>${esc(displayName(user))}</b><span class="faint">${esc(user.사용자유형)} · ${esc(user.로그인ID)}</span>
          <button id="logout">계정 전환</button></div>
      </aside>
      <main class="main">${content}</main>
    </div>`;
  }
  const top = (title, sub = "", right = "") =>
    `<div class="topbar"><div><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ""}</div><div class="row">${right}</div></div>`;

  /* =========================================================
   * 로그인
   * ========================================================= */
  function viewLogin() {
    const colors = { 학생: "#1d4fa3", 지도교수: "#1f8a5b", 학부사무실: "#5b4bb7" };
    const accts = DB.all("사용자").filter((u) => u.계정상태 === "활성").map((u) => {
      let desc = "";
      if (u.학생ID) {
        const s = DB.get("학생", u.학생ID);
        desc = `${s.학번} · ${L.majorsOf(s.학생ID).map((m) => DB.get("전공", m.전공ID)?.전공명 + " " + m.전공구분).join(", ")}`;
      } else if (u.교수ID) desc = DB.get("교수", u.교수ID)?.연구분야 + " · 지도교수";
      else desc = "최종 확인 · 기준 관리";
      const name = displayName(u);
      return `<button data-login="${u.사용자ID}"><span class="av" style="background:${colors[u.사용자유형]}">${esc(name[0])}</span>
        <div><b>${esc(name)} <span class="tag">${esc(u.사용자유형)}</span></b><span>${esc(desc)}</span></div></button>`;
    }).join("");
    return `<div class="login"><div class="login-card">
      <h1>예술공학부 졸업관리 통합 서비스</h1>
      <p class="sub">학점·졸업요건·졸업인증·포트폴리오를 한곳에서 확인합니다.<br><span class="small faint">데모 버전 — 계정을 선택해 접속하세요. 데이터는 이 브라우저에만 저장됩니다.</span></p>
      <div class="acct">${accts}</div></div></div>`;
  }

  /* =========================================================
   * 학생 — 졸업현황 대시보드
   * ========================================================= */
  function studentDashboardHTML(학생ID, readonly = false) {
    const s = DB.get("학생", 학생ID);
    const majors = L.majorsOf(학생ID);
    const idx = Math.min(ui.majorTab, majors.length - 1);
    const sm = majors[idx];
    const st = sm ? L.requirementStatus(sm) : null;
    const sc = L.scores(학생ID);
    const gpa = L.gpa(학생ID);
    const mainSt = majors[0] ? L.requirementStatus(majors[0]) : null;
    const totalReq = mainSt?.rows.find((r) => r.요건.이수영역 === "총학점");
    const okCount = st ? st.rows.filter((r) => r.ok).length : 0;
    const reqMissing = st ? st.required.filter((r) => !r.done) : [];
    const certOk = sc.confirmed >= sc.required;

    const remain = [];
    const missingAll = [];
    majors.forEach((m) => {
      const ms = L.requirementStatus(m);
      const pre = majors.length > 1 ? `[${DB.get("전공", m.전공ID)?.전공명} ${m.전공구분}] ` : "";
      for (const r of ms.rows) if (!r.ok) remain.push(`${pre}${r.요건.요건명} ${Math.max(0, r.요건.요구학점 - r.earned)}학점${r.mustDone.length < Math.min(r.요건.필수교과목수, r.mustList.length) ? " · 필수 교과목 미이수" : ""}`);
      const miss = (ms.required || []).filter((x) => !x.done);
      if (miss.length) missingAll.push(`${pre}필수 교과목: ${miss.map((x) => x.강의.강의명).join(", ")}`);
    });
    if (!certOk) remain.push(`졸업인증 ${sc.required - sc.confirmed}점(확정 기준)`);

    const stats = `<div class="grid g4">
      <div class="card stat"><div class="k">취득 학점 (주전공 기준)</div><div class="v num">${mainSt?.total ?? 0}<small>/ ${totalReq?.요건.요구학점 ?? "-"}</small></div>
        <div class="bar mt"><i class="${totalReq?.ok ? "ok" : ""}" style="width:${pct(mainSt?.total, totalReq?.요건.요구학점)}%"></i></div></div>
      <div class="card stat"><div class="k">평점 평균</div><div class="v num">${fmt(gpa, 2)}<small>/ 4.5</small></div>
        <div class="s faint">재수강 시 최근 성적만 반영</div></div>
      <div class="card stat"><div class="k">졸업인증 점수</div><div class="v num">${sc.confirmed}<small>/ ${sc.required}</small></div>
        <div class="s">${sc.provisional ? `<span class="tag info">임시 +${sc.provisional}</span> ` : ""}${sc.pending ? `<span class="tag warn">심사중 ${sc.pending}</span>` : ""}${!sc.provisional && !sc.pending ? '<span class="faint">확정 점수 기준</span>' : ""}</div></div>
      <div class="card stat"><div class="k">졸업 가능 여부</div><div class="v" style="font-size:20px;margin-top:8px">${remain.length + missingAll.length ? '<span class="tag warn" style="font-size:14px">요건 미충족</span>' : '<span class="tag ok" style="font-size:14px">졸업요건 충족</span>'}</div>
        <div class="s faint">${remain.length + missingAll.length ? `남은 요건 ${remain.length + missingAll.length}개` : "모든 요건 충족"}</div></div>
    </div>`;

    const tabs = majors.length > 1 ? `<div class="tabs">${majors.map((m, i) =>
      `<button data-major="${i}" class="${i === idx ? "on" : ""}">${esc(DB.get("전공", m.전공ID)?.전공명)} · ${esc(m.전공구분)}</button>`).join("")}</div>` : "";

    const reqCard = st && st.cur ? `<div class="card"><h3>영역별 이수 현황 <span class="right small faint">${esc(st.cur.교육과정명)} · ${okCount}/${st.rows.length} 충족</span></h3>
      ${tabs}
      ${st.rows.map((r) => `<div class="req"><div class="t">${esc(r.요건.이수영역 === "총학점" ? "총 학점" : r.요건.이수영역)}</div>
        <div><div class="bar"><i class="${r.ok ? "ok" : ""}" style="width:${pct(r.earned, r.요건.요구학점)}%"></i></div>
        ${r.요건.필수교과목수 ? `<div class="small faint" style="margin-top:4px">필수 교과목 ${r.mustDone.length}/${Math.min(r.요건.필수교과목수, r.mustList.length)} 이수</div>` : ""}</div>
        <div class="n num">${r.earned} / ${r.요건.요구학점} ${r.ok ? "✓" : ""}</div></div>`).join("")}
      ${st.byArea["일반선택"] ? `<div class="small faint mt">일반선택(교육과정 외) ${st.byArea["일반선택"]}학점은 총 학점에만 반영됩니다.</div>` : ""}
    </div>` : `<div class="card"><h3>영역별 이수 현황</h3><div class="empty">적용 가능한 교육과정이 없습니다.</div></div>`;

    const mustCard = st && st.cur ? `<div class="card"><h3>필수 교과목 이수 여부 <span class="right small faint">${reqMissing.length ? `${reqMissing.length}과목 남음` : "모두 이수"}</span></h3>
      <div class="chk-list">${st.required.map((r) => `<span class="course-pill ${r.done ? "done" : "todo"}">${r.done ? "✓" : "○"} ${esc(r.강의.강의명)} <span class="faint">${esc(r.편성.이수구분)}</span></span>`).join("")}</div>
    </div>` : "";

    const items = DB.where("졸업인증항목", (i) => i.기준ID === sc.crit?.기준ID && i.활성화여부);
    const certCard = `<div class="card"><h3>졸업인증 점수 <span class="right small faint">${esc(sc.crit?.기준명 || "")}</span></h3>
      <div class="bar" style="height:14px"><i class="prov" style="width:${pct(sc.confirmed + sc.provisional, sc.required)}%"></i><i class="${certOk ? "ok" : ""}" style="width:${pct(sc.confirmed, sc.required)}%;position:relative"></i></div>
      <div class="legend"><span><i style="background:var(--brand)"></i>확정 ${sc.confirmed}점</span><span><i style="background:#9fb5e3"></i>임시(교수 승인) ${sc.provisional}점</span><span>요구 ${sc.required}점</span></div>
      <div class="tbl-wrap mt"><table><thead><tr><th>인증항목</th><th>확정</th><th>임시</th><th>심사중</th><th>인정 한도</th></tr></thead><tbody>
      ${items.map((i) => { const b = sc.byItem[i.인증항목ID] || {}; const r = L.ruleFor(i.인증항목ID);
        return `<tr><td>${esc(i.항목명)}</td><td class="num">${b.확정 || 0}</td><td class="num">${b.임시 || 0}</td><td class="num">${b.대기 || 0}</td>
        <td class="small faint">${r ? `최대 ${r.최대인정횟수}회 · ${r.최대인정점수}점` : "-"}</td></tr>`; }).join("")}
      </tbody></table></div></div>`;

    const remainCard = `<div class="card"><h3>졸업까지 남은 요건</h3>${remain.length + missingAll.length
      ? `<ul style="margin:0;padding-left:18px">${remain.map((x) => `<li>${esc(x)}</li>`).join("")}${missingAll.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`
      : '<div class="empty" style="padding:12px">모든 졸업요건을 충족했습니다 🎉</div>'}
      ${!readonly ? `<div class="row mt"><a class="btn" href="#/courses">수강내역 입력</a><a class="btn" href="#/activities">활동 등록</a></div>` : ""}</div>`;

    return `${stats}<div class="grid g2 mt">${reqCard}<div class="grid" style="align-content:start">${remainCard}${mustCard}</div></div><div class="mt">${certCard}</div>`;
  }

  function viewDashboard() {
    const s = DB.get("학생", currentStudentId());
    const majors = L.majorsOf(s.학생ID).map((m) => `${DB.get("전공", m.전공ID)?.전공명}(${m.전공구분}, ${m.이수시작연도}~)`).join(" · ");
    const adv = DB.get("교수", s.지도교수ID);
    return top(`${esc(s.이름)}님의 졸업현황`, `${esc(s.학번)} · ${s.입학연도}학번 · ${esc(majors)} · 지도교수 ${esc(adv?.교수명 || "-")}`) + studentDashboardHTML(s.학생ID);
  }

  /* =========================================================
   * 학생 — 수강·성적
   * ========================================================= */
  function viewCourses() {
    const sid = currentStudentId();
    const main = L.majorsOf(sid)[0];
    const cur = main ? L.curriculumFor(main) : null;
    const rows = DB.where("수강내역", (r) => r.학생ID === sid).sort((a, b) => (a.수강연도 - b.수강연도) || String(a.학기).localeCompare(String(b.학기)));
    const body = rows.map((r) => {
      const c = DB.get("강의", r.강의ID);
      const p = cur ? DB.all("강의편성").find((x) => x.교육과정ID === cur.교육과정ID && x.강의ID === r.강의ID) : null;
      const sup = L.isSuperseded(r);
      const editable = r.데이터출처 === "학생입력";
      return `<tr class="${sup ? "dim" : ""}"><td class="num">${r.수강연도}-${esc(r.학기)}</td><td class="small faint">${esc(c?.강의코드)}</td>
        <td>${sup ? `<s>${esc(c?.강의명)}</s>` : esc(c?.강의명)} ${r.재수강여부 ? '<span class="tag info">재수강</span>' : ""}${sup ? ' <span class="small faint">재수강으로 대체됨</span>' : ""}</td>
        <td>${esc(p ? p.이수구분 : "일반선택")}</td><td class="num">${c?.학점}</td><td class="num"><b>${esc(r.성적)}</b></td><td class="num">${r.취득학점}</td>
        <td>${tag(r.데이터출처)}</td>
        <td class="act">${editable ? `<button class="btn sm" data-edit-enr="${r.수강ID}">수정</button> <button class="btn sm bad" data-del-enr="${r.수강ID}">삭제</button>` : '<span class="small faint">공식 데이터</span>'}</td></tr>`;
    }).join("");
    const gpa = L.gpa(sid);
    const valid = L.validEnrollments(sid);
    return top("수강·성적 관리", "공식 학사 데이터는 수정할 수 없고, 직접 입력한 내역만 수정·삭제할 수 있습니다.",
      `<button class="btn pri" id="add-enr">＋ 수강내역 입력</button>`) +
      `<div class="grid g3"><div class="card stat"><div class="k">유효 이수 과목</div><div class="v num">${valid.length}<small>과목</small></div></div>
       <div class="card stat"><div class="k">취득 학점</div><div class="v num">${valid.reduce((s, e) => s + e.취득학점, 0)}<small>학점</small></div></div>
       <div class="card stat"><div class="k">평점 평균</div><div class="v num">${fmt(gpa, 2)}<small>/ 4.5</small></div></div></div>
      <div class="card mt"><h3>수강내역 <span class="right small faint">이수구분은 ${esc(cur?.교육과정명 || "주전공 교육과정")} 기준</span></h3>
      <div class="tbl-wrap"><table><thead><tr><th>학기</th><th>코드</th><th>강의명</th><th>이수구분</th><th>학점</th><th>성적</th><th>취득</th><th>출처</th><th></th></tr></thead>
      <tbody>${body || `<tr><td colspan="9" class="empty">수강내역이 없습니다.</td></tr>`}</tbody></table></div></div>`;
  }

  function enrollmentForm(r) {
    const sid = currentStudentId();
    const courses = DB.all("강의").map((c) => [c.강의ID, `${c.강의명} (${c.강의코드}, ${c.학점}학점)`]);
    const prevs = DB.where("수강내역", (x) => x.학생ID === sid && (!r || x.수강ID !== r.수강ID))
      .map((x) => [x.수강ID, `${x.수강연도}-${x.학기} ${DB.get("강의", x.강의ID)?.강의명} (${x.성적})`]);
    const v = r || { 강의ID: courses[0][0], 수강연도: new Date().getFullYear(), 학기: "1", 성적: "A0", 재수강여부: false, 이전수강ID: "" };
    modal({
      title: r ? "수강내역 수정" : "수강내역 입력",
      body: `<div class="form" id="enr-form">
        ${select("강의", "강의ID", courses, v.강의ID, "full")}
        ${field("수강연도", "수강연도", v.수강연도, "number", 'min="2000" max="2100"')}
        ${select("학기", "학기", [["1", "1학기"], ["2", "2학기"], ["S", "여름계절"], ["W", "겨울계절"]], v.학기)}
        ${select("성적", "성적", ["A+", "A0", "B+", "B0", "C+", "C0", "D+", "D0", "F", "P"].map((g) => [g, g]), v.성적)}
        <div class="field"><label>재수강</label><label class="check"><input type="checkbox" name="재수강여부" ${v.재수강여부 ? "checked" : ""}> 재수강한 과목입니다</label></div>
        ${select("이전 수강 (재수강일 때)", "이전수강ID", [["", "선택 안 함"], ...prevs], v.이전수강ID ?? "", "full")}
        <div class="full notice">직접 입력한 내역은 <b>학생입력</b>으로 표시되어 공식 학사 데이터와 구분됩니다.</div></div>`,
      foot: `<button class="btn" data-close>취소</button><button class="btn pri" id="enr-save">저장</button>`,
      onMount: (m) => $("#enr-save", m).onclick = () => {
        const d = formData($("#enr-form", m));
        d.강의ID = Number(d.강의ID); d.이전수강ID = d.이전수강ID ? Number(d.이전수강ID) : null;
        if (!d.수강연도) return toast("수강연도를 입력하세요.");
        if (d.재수강여부 && !d.이전수강ID) return toast("재수강이면 이전 수강을 선택하세요.");
        const c = DB.get("강의", d.강의ID);
        const pass = d.성적 !== "F";
        Object.assign(d, { 취득학점: pass ? c.학점 : 0, 이수상태: pass ? "이수" : "미이수" });
        if (r) DB.update("수강내역", r.수강ID, d);
        else DB.insert("수강내역", { ...d, 학생ID: sid, 데이터출처: "학생입력" });
        closeModal(); toast("저장했습니다."); render();
      },
    });
  }

  /* =========================================================
   * 학생 — 졸업인증 활동
   * ========================================================= */
  const DETAIL_FIELDS = {
    연구실적: [["연구명"], ["논문명"], ["학술지명"], ["학술지등급", "select", ["SCI(E)", "KCI 등재", "KCI 등재후보", "국제학술대회", "국내학술대회", "기타"]], ["게재일", "date"], ["연구분야"], ["연구실ID", "lab"]],
    수상실적: [["대회명"], ["주최기관"], ["수상명"], ["수상등급", "select", ["대상", "1등", "2등", "3등", "장려", "입선", "기타"]], ["수상일", "date"]],
    대외활동: [["활동명"], ["주관기관"], ["활동기간", "text", "예) 2025-03-01 ~ 2025-06-30"], ["활동내용", "textarea"]],
    자격증: [["자격증명"], ["발급기관"], ["취득일", "date"], ["자격증번호"]],
    인턴십: [["기관ID", "org"], ["시작일", "date"], ["종료일", "date"], ["근무내용", "textarea"], ["학점인정여부", "checkbox"]],
    프로젝트: [["프로젝트명"], ["프로젝트유형", "select", ["수업", "공모전", "전시", "산학협력", "개인", "기타"]], ["시작일", "date"], ["종료일", "date"], ["기관ID", "org-opt"], ["역할"], ["프로젝트설명", "textarea"]],
  };

  function detailOf(act) {
    const item = DB.get("졸업인증항목", act.인증항목ID);
    const t = L.detailTableOf(item?.유형);
    if (!t) return null;
    return DB.all(t).find((r) => r.활동ID === act.활동ID) || null;
  }

  function detailFieldsHTML(유형, d = {}) {
    const defs = DETAIL_FIELDS[유형] || [];
    if (!defs.length) return "";
    return `<div class="fs">${esc(유형)} 상세정보</div>` + defs.map(([k, type = "text", opt]) => {
      const v = d[k] ?? "";
      if (type === "select") return select(k, "d_" + k, [["", "선택"], ...opt.map((o) => [o, o])], v);
      if (type === "lab") return select("연구실 (선택)", "d_" + k, [["", "없음"], ...DB.all("연구실").map((l) => [l.연구실ID, l.연구실명])], v);
      if (type === "org" || type === "org-opt") return select(type === "org" ? "기업·기관" : "주관기관 (선택)", "d_" + k,
        [["", type === "org" ? "기관 선택" : "없음"], ...DB.all("기관").map((o) => [o.기관ID, `${o.기관명} (${o.기관유형})`]), ["__new", "＋ 새 기관 입력"]], v);
      if (type === "checkbox") return `<div class="field"><label>${k}</label><label class="check"><input type="checkbox" name="d_${k}" ${v ? "checked" : ""}> 학점 인정됨</label></div>`;
      if (type === "textarea") return field(k, "d_" + k, v, "textarea", "full");
      return `<div class="field"><label>${k}</label><input type="${type}" name="d_${k}" value="${esc(v)}" ${opt ? `placeholder="${esc(opt)}"` : ""}></div>`;
    }).join("") + `<div class="field full" id="new-org" style="display:none"><label>새 기관 (기관명 / 기관유형 / 산업분야 / 소재지)</label>
      <div class="row"><input name="o_기관명" placeholder="기관명" style="flex:2"><input name="o_기관유형" placeholder="기업/공공기관" style="flex:1"><input name="o_산업분야" placeholder="산업분야" style="flex:1"><input name="o_소재지" placeholder="소재지" style="flex:1"></div></div>`;
  }

  function viewActivities() {
    const sid = currentStudentId();
    const acts = DB.where("졸업인정활동", (a) => a.학생ID === sid && !a.삭제일).sort((a, b) => b.활동일자.localeCompare(a.활동일자));
    const deleted = DB.where("졸업인정활동", (a) => a.학생ID === sid && a.삭제일);
    const rows = acts.map((a) => {
      const item = DB.get("졸업인증항목", a.인증항목ID);
      const files = DB.where("증빙자료", (f) => f.활동ID === a.활동ID);
      const locked = L.activityLocked(a);
      return `<tr><td class="num">${esc(a.활동일자)}</td><td><b>${esc(a.활동명)}</b>${a.활동설명 ? `<div class="small faint">${esc(a.활동설명)}</div>` : ""}</td>
        <td>${esc(item?.항목명)}</td><td class="num">${item?.기본인정점수 ?? "-"}점</td>
        <td class="small">${files.length ? `📎 ${files.length}개` : '<span class="tag bad">증빙 없음</span>'}</td><td>${tag(a.활동상태)}</td>
        <td class="act"><button class="btn sm" data-view-act="${a.활동ID}">상세</button>
        ${locked ? '<span class="small faint" title="신청이 접수된 활동은 수정·삭제할 수 없습니다"> 🔒</span>'
          : `<button class="btn sm" data-edit-act="${a.활동ID}">수정</button> <button class="btn sm bad" data-del-act="${a.활동ID}">삭제</button>`}</td></tr>`;
    }).join("");
    return top("졸업인증 활동", "졸업인증 내규에서 인정하는 활동만 등록할 수 있습니다. 신청이 접수된 활동은 수정·삭제가 제한됩니다.",
      `<button class="btn pri" id="add-act">＋ 활동 등록</button>`) +
      `<div class="card"><div class="tbl-wrap"><table><thead><tr><th>활동일자</th><th>활동명</th><th>인증항목</th><th>기본점수</th><th>증빙</th><th>상태</th><th></th></tr></thead>
      <tbody>${rows || `<tr><td colspan="7" class="empty">등록된 활동이 없습니다. 오른쪽 위에서 활동을 등록하세요.</td></tr>`}</tbody></table></div></div>
      ${deleted.length ? `<div class="card mt"><h3>삭제된 활동 <span class="right small faint">논리 삭제 — 기록 보존</span></h3>
        <div class="tbl-wrap"><table><tbody>${deleted.map((a) => `<tr class="dim"><td>${esc(a.활동일자)}</td><td><s>${esc(a.활동명)}</s></td><td class="small">삭제일 ${esc(a.삭제일)}</td>
        <td class="act"><button class="btn sm" data-restore-act="${a.활동ID}">복구</button></td></tr>`).join("")}</tbody></table></div></div>` : ""}`;
  }

  function activityForm(act) {
    const sid = currentStudentId();
    const crit = L.criterionFor(sid);
    const items = DB.where("졸업인증항목", (i) => i.기준ID === crit?.기준ID && i.활성화여부);
    if (!items.length) return toast("현재 적용 중인 졸업인증 항목이 없습니다.");
    const v = act || { 인증항목ID: items[0].인증항목ID, 활동명: "", 활동일자: L.today(), 활동설명: "" };
    const d = act ? (detailOf(act) || {}) : {};
    if (act && DB.get("졸업인증항목", act.인증항목ID)?.유형 === "프로젝트") {
      const pj = DB.all("프로젝트참여").find((p) => p.프로젝트ID === d.프로젝트ID && p.학생ID === sid); if (pj) d.역할 = pj.역할;
    }
    const files = act ? DB.where("증빙자료", (f) => f.활동ID === act.활동ID) : [];
    const typeOf = (id) => DB.get("졸업인증항목", Number(id))?.유형;
    const ruleText = (id) => { const r = L.ruleFor(Number(id)); const i = DB.get("졸업인증항목", Number(id));
      return r ? `기본 ${i.기본인정점수}점 · 최대 ${r.최대인정횟수}회 / ${r.최대인정점수}점 · ${r.인정조건}` : ""; };
    modal({
      title: act ? "활동 수정" : "졸업인증 활동 등록", wide: true,
      body: `<div class="form" id="act-form">
        ${select("인증항목", "인증항목ID", items.map((i) => [i.인증항목ID, i.항목명]), v.인증항목ID, "full")}
        <div class="full small faint" id="rule-txt" style="margin-top:-6px">${esc(ruleText(v.인증항목ID))}</div>
        ${field("활동명", "활동명", v.활동명, "text", "full")}
        ${field("활동일자", "활동일자", v.활동일자, "date")}
        <div></div>
        ${field("활동설명", "활동설명", v.활동설명, "textarea", "full")}
        <div class="full form" id="detail-box" style="padding:0">${detailFieldsHTML(typeOf(v.인증항목ID), d)}</div>
        <div class="fs">증빙자료</div>
        <div class="field full"><input type="file" id="ev-files" multiple>
          <div class="hint">정적 사이트 데모라 파일 자체는 저장하지 않고 파일명·업로드일만 기록합니다. 실제 운영 시 파일 저장소(예: 학교 서버, S3)와 연결하세요.</div>
          ${files.length ? `<div class="chk-list mt">${files.map((f) => `<span class="course-pill">📎 ${esc(f.파일명)} <button class="link small" data-rm-file="${f.증빙자료ID}">삭제</button></span>`).join("")}</div>` : ""}</div>
      </div>`,
      foot: `<button class="btn" data-close>취소</button><button class="btn pri" id="act-save">저장</button>`,
      onMount: (m) => {
        const box = $("#detail-box", m);
        const bindOrg = () => box.querySelectorAll('select[name="d_기관ID"]').forEach((s) => s.onchange = () => { $("#new-org", m).style.display = s.value === "__new" ? "" : "none"; });
        bindOrg();
        $('select[name="인증항목ID"]', m).onchange = (e) => { box.innerHTML = detailFieldsHTML(typeOf(e.target.value), {}); $("#rule-txt", m).textContent = ruleText(e.target.value); bindOrg(); };
        m.addEventListener("click", (e) => { const b = e.target.closest("[data-rm-file]"); if (b) { DB.remove("증빙자료", (f) => f.증빙자료ID === Number(b.dataset.rmFile)); b.parentElement.remove(); } });
        $("#act-save", m).onclick = () => {
          const all = formData($("#act-form", m));
          const base = { 인증항목ID: Number(all.인증항목ID), 활동명: all.활동명, 활동일자: all.활동일자, 활동설명: all.활동설명 };
          if (!base.활동명 || !base.활동일자) return toast("활동명과 활동일자를 입력하세요.");
          const 유형 = typeOf(base.인증항목ID);
          const det = {}; for (const k in all) if (k.startsWith("d_")) det[k.slice(2)] = all[k];
          // 기관 처리
          if (det.기관ID === "__new") {
            if (!all.o_기관명) return toast("새 기관명을 입력하세요.");
            const o = DB.insert("기관", { 기관명: all.o_기관명, 기관유형: all.o_기관유형 || "기업", 산업분야: all.o_산업분야, 소재지: all.o_소재지 });
            det.기관ID = o.기관ID;
          } else if ("기관ID" in det) det.기관ID = det.기관ID ? Number(det.기관ID) : null;
          if ("연구실ID" in det) det.연구실ID = det.연구실ID ? Number(det.연구실ID) : null;
          if (유형 === "인턴십" && !det.기관ID) return toast("인턴십 기관을 선택하세요.");

          let a = act;
          if (a) {
            // 유형이 바뀌면 이전 상세 삭제
            const oldT = L.detailTableOf(DB.get("졸업인증항목", a.인증항목ID)?.유형);
            if (oldT && oldT !== L.detailTableOf(유형)) DB.remove(oldT, (r) => r.활동ID === a.활동ID);
            DB.update("졸업인정활동", a.활동ID, base);
          } else a = DB.insert("졸업인정활동", { ...base, 학생ID: sid, 활동상태: "등록", 등록일: L.today(), 삭제일: null });

          const t = L.detailTableOf(유형);
          if (t) {
            const 역할 = det.역할; delete det.역할;
            const ex = DB.all(t).find((r) => r.활동ID === a.활동ID);
            let rec;
            if (ex) rec = DB.update(t, ex[DB.PK[t]], det); else rec = DB.insert(t, { ...det, 활동ID: a.활동ID });
            if (t === "프로젝트") {
              DB.remove("프로젝트참여", (p) => p.프로젝트ID === rec.프로젝트ID && p.학생ID === sid);
              DB.insert("프로젝트참여", { 프로젝트ID: rec.프로젝트ID, 학생ID: sid, 역할: 역할 || "" });
            }
          }
          for (const f of $("#ev-files", m).files) DB.insert("증빙자료", { 활동ID: a.활동ID, 파일명: f.name, 파일경로: `evidence/${a.활동ID}/${f.name}`, 업로드일: L.today() });
          const pf = DB.all("포트폴리오").find((p) => p.학생ID === sid);
          if (pf) DB.update("포트폴리오", pf.포트폴리오ID, { 수정일: L.today() });
          closeModal(); toast("저장했습니다."); render();
        };
      },
    });
  }

  function activityDetail(id) {
    const a = DB.get("졸업인정활동", id);
    const item = DB.get("졸업인증항목", a.인증항목ID);
    const d = detailOf(a) || {};
    const files = DB.where("증빙자료", (f) => f.활동ID === id);
    const hist = DB.where("신청활동", (x) => x.활동ID === id).map((x) => ({ x, app: DB.get("졸업인증신청", x.신청ID) }));
    const pretty = (k, v) => {
      if (k === "기관ID") return DB.get("기관", v)?.기관명 || "-";
      if (k === "연구실ID") return DB.get("연구실", v)?.연구실명 || "-";
      if (typeof v === "boolean") return v ? "예" : "아니오";
      return v || "-";
    };
    const dl = Object.entries(d).filter(([k]) => !k.endsWith("ID") || k === "기관ID" || k === "연구실ID").filter(([k]) => k !== "활동ID")
      .map(([k, v]) => `<dt>${esc(k === "기관ID" ? "기관" : k === "연구실ID" ? "연구실" : k)}</dt><dd>${esc(pretty(k, v))}</dd>`).join("");
    modal({
      title: esc(a.활동명),
      body: `<div class="row" style="margin-bottom:12px">${tag(a.활동상태)} <span class="tag brand">${esc(item?.항목명)}</span> <span class="faint small">${esc(a.활동일자)} · 등록 ${esc(a.등록일)}</span></div>
        ${a.활동설명 ? `<p class="muted">${esc(a.활동설명)}</p>` : ""}
        <dl class="kv">${dl || '<dt>상세정보</dt><dd>-</dd>'}</dl>
        <h4 class="mt" style="font-size:14px">증빙자료</h4>${files.length ? `<div class="chk-list mt">${files.map((f) => `<span class="course-pill">📎 ${esc(f.파일명)} <span class="faint">${esc(f.업로드일)}</span></span>`).join("")}</div>` : '<p class="faint small">없음</p>'}
        <h4 class="mt" style="font-size:14px">신청 이력</h4>${hist.length ? `<ul class="timeline mt">${hist.map(({ x, app }) =>
          `<li class="${x.인정상태 === "불인정" ? "bad" : ""}">신청 #${app.신청ID} (${esc(app.신청일)}) · ${tag(x.인정상태)} 신청 ${x.신청점수}점${x.임시인정점수 != null ? ` · 임시 ${x.임시인정점수}점` : ""}${x.확정인정점수 != null ? ` · 확정 ${x.확정인정점수}점` : ""}</li>`).join("")}</ul>` : '<p class="faint small">아직 신청하지 않았습니다.</p>'}`,
      foot: `<button class="btn" data-close>닫기</button>`,
    });
  }

  /* =========================================================
   * 학생 — 졸업인증 신청
   * ========================================================= */
  function appCard(app, { reviewer = null } = {}) {
    const s = DB.get("학생", app.학생ID);
    const items = DB.where("신청활동", (x) => x.신청ID === app.신청ID);
    const hist = DB.where("심사이력", (h) => h.신청ID === app.신청ID).sort((a, b) => a.심사ID - b.심사ID);
    const sum = (f) => items.reduce((t, x) => t + (x[f] || 0), 0);
    const local = {}; // 같은 신청 안에서 같은 항목이 여러 건일 때 한도를 순차 적용
    const rows = items.map((x) => {
      const a = DB.get("졸업인정활동", x.활동ID); const it = DB.get("졸업인증항목", a?.인증항목ID);
      let suggest = 0;
      if (reviewer === "prof" && a) {
        const rule = L.ruleFor(a.인증항목ID); const lu = local[a.인증항목ID] || (local[a.인증항목ID] = { n: 0, s: 0 });
        const base = L.allot(app.학생ID, a.인증항목ID, Infinity, items.map((i) => i.신청활동ID));
        suggest = Math.max(0, Math.min(x.신청점수, base - lu.s));
        if (rule && rule.최대인정횟수) {
          const prior = L.studentAppItems(app.학생ID).filter((y) => !items.some((i) => i.신청활동ID === y.신청활동ID) && (y.인정상태 === "임시" || y.인정상태 === "확정") && DB.get("졸업인정활동", y.활동ID)?.인증항목ID === a.인증항목ID).length;
          if (prior + lu.n >= rule.최대인정횟수) suggest = 0;
        }
        if (suggest > 0) { lu.n++; lu.s += suggest; }
      }
      const files = DB.where("증빙자료", (f) => f.활동ID === x.활동ID).length;
      let scoreCell = "";
      if (reviewer === "prof") scoreCell = `<input type="number" class="num" min="0" style="width:70px;padding:4px 6px;border:1px solid #d6dce8;border-radius:6px" data-score="${x.신청활동ID}" value="${suggest}">`;
      else if (reviewer === "office") scoreCell = `<input type="number" class="num" min="0" style="width:70px;padding:4px 6px;border:1px solid #d6dce8;border-radius:6px" data-score="${x.신청활동ID}" value="${x.임시인정점수 ?? 0}">`;
      return `<tr><td><button class="link" data-view-act="${a?.활동ID}">${esc(a?.활동명)}</button></td><td class="small">${esc(it?.항목명)}</td><td class="small">${files ? `📎${files}` : '<span class="tag bad">없음</span>'}</td>
        <td class="num">${x.신청점수}</td><td class="num">${x.임시인정점수 ?? "-"}</td><td class="num">${x.확정인정점수 ?? "-"}</td><td>${tag(x.인정상태)}</td>${reviewer ? `<td>${scoreCell}</td>` : ""}</tr>`;
    }).join("");
    const reviewerName = (id) => { const u = DB.get("사용자", id); return u ? displayName(u) : "-"; };
    const actions = reviewer === "prof"
      ? `<div class="row mt"><input id="cm-${app.신청ID}" placeholder="심사의견 (반려 시 사유 필수)" style="flex:1;min-width:200px;border:1px solid #d6dce8;border-radius:8px;padding:7px 10px">
         <button class="btn bad" data-reject="${app.신청ID}">반려</button><button class="btn ok" data-approve="${app.신청ID}">승인 → 임시 점수 반영</button></div>`
      : reviewer === "office"
      ? `<div class="row mt"><input id="cm-${app.신청ID}" placeholder="확인 의견 (반려 시 사유 필수)" style="flex:1;min-width:200px;border:1px solid #d6dce8;border-radius:8px;padding:7px 10px">
         <button class="btn bad" data-reject="${app.신청ID}">반려</button><button class="btn pri" data-finalize="${app.신청ID}">최종 확인 → 확정 점수 반영</button></div>` : "";
    return `<div class="card"><h3>신청 #${app.신청ID} ${tag(app.신청상태)} <span class="right small faint">${reviewer ? `${esc(s.이름)} (${esc(s.학번)}) · ` : ""}신청일 ${esc(app.신청일)}${app.최종확인일 ? ` · 최종확인 ${esc(app.최종확인일)}` : ""}</span></h3>
      <div class="tbl-wrap"><table><thead><tr><th>활동</th><th>항목</th><th>증빙</th><th>신청</th><th>임시</th><th>확정</th><th>상태</th>${reviewer ? `<th>${reviewer === "prof" ? "임시 인정점수" : "확정 인정점수"}</th>` : ""}</tr></thead>
      <tbody>${rows}</tbody><tfoot><tr><td colspan="3" class="small faint" style="padding:9px 10px">합계</td><td class="num"><b>${sum("신청점수")}</b></td><td class="num"><b>${sum("임시인정점수")}</b></td><td class="num"><b>${sum("확정인정점수")}</b></td><td colspan="${reviewer ? 2 : 1}"></td></tr></tfoot></table></div>
      ${reviewer ? '<div class="small faint">기본값은 인정규칙(최대 인정 횟수·점수)을 적용한 값입니다. 0점은 불인정으로 처리됩니다.</div>' : ""}
      ${hist.length ? `<ul class="timeline mt">${hist.map((h) => `<li class="${h.심사결과 === "반려" ? "bad" : ""}"><b>${esc(h.심사단계)}</b> ${tag(h.심사결과 === "승인" ? "최종확인" : "반려").replace("최종확인", "승인")} · ${esc(reviewerName(h.심사자ID))} · ${esc(h.심사일)}${h.심사의견 ? `<div class="faint">${esc(h.심사의견)}</div>` : ""}</li>`).join("")}</ul>` : ""}
      ${actions}</div>`;
  }

  function viewApplications() {
    const sid = currentStudentId();
    const apps = DB.where("졸업인증신청", (a) => a.학생ID === sid).sort((a, b) => b.신청ID - a.신청ID);
    const available = DB.where("졸업인정활동", (a) => a.학생ID === sid && !a.삭제일 && (a.활동상태 === "등록" || a.활동상태 === "반려"));
    return top("졸업인증 신청", "등록한 활동을 묶어 신청하면 지도교수 승인(임시 점수) → 학부 사무실 최종 확인(확정 점수) 순서로 반영됩니다.",
      `<button class="btn pri" id="new-app" ${available.length ? "" : "disabled"}>＋ 새 신청 (${available.length}건 가능)</button>`) +
      `<div class="card" style="margin-bottom:16px"><div class="row small"><span class="tag warn">제출</span>→<span class="tag info">교수승인 · 임시 점수</span>→<span class="tag ok">최종확인 · 확정 점수</span>
        <span class="faint">반려된 신청도 기록으로 보존되며, 반려된 활동은 수정 후 다시 신청할 수 있습니다.</span></div></div>
      <div class="grid">${apps.map((a) => appCard(a)).join("") || '<div class="card empty">아직 신청 내역이 없습니다.</div>'}</div>`;
  }

  function newApplication() {
    const sid = currentStudentId();
    const available = DB.where("졸업인정활동", (a) => a.학생ID === sid && !a.삭제일 && (a.활동상태 === "등록" || a.활동상태 === "반려"));
    modal({
      title: "졸업인증 신청", wide: true,
      body: `<p class="muted" style="margin-top:0">신청할 활동을 선택하세요. 신청 후에는 심사가 끝날 때까지 활동을 수정·삭제할 수 없습니다.</p>
      <div class="tbl-wrap"><table><thead><tr><th></th><th>활동</th><th>항목</th><th>증빙</th><th>신청점수</th><th>예상 인정</th></tr></thead><tbody>
      ${available.map((a) => { const it = DB.get("졸업인증항목", a.인증항목ID); const f = DB.where("증빙자료", (x) => x.활동ID === a.활동ID).length;
        const exp = L.allot(sid, a.인증항목ID, it.기본인정점수);
        return `<tr><td><input type="checkbox" data-pick="${a.활동ID}" ${f ? "checked" : ""}></td><td>${esc(a.활동명)} ${a.활동상태 === "반려" ? tag("반려") : ""}</td><td class="small">${esc(it.항목명)}</td>
        <td class="small">${f ? `📎${f}` : '<span class="tag bad">없음</span>'}</td><td class="num">${it.기본인정점수}</td><td class="num">${exp}${exp < it.기본인정점수 ? ' <span class="small faint">(한도)</span>' : ""}</td></tr>`; }).join("")}
      </tbody></table></div><div class="notice warn mt">증빙자료가 없는 활동은 심사에서 반려될 수 있습니다.</div>`,
      foot: `<button class="btn" data-close>취소</button><button class="btn pri" id="app-submit">신청 제출</button>`,
      onMount: (m) => $("#app-submit", m).onclick = () => {
        const ids = [...m.querySelectorAll("[data-pick]:checked")].map((c) => Number(c.dataset.pick));
        if (!ids.length) return toast("활동을 하나 이상 선택하세요.");
        const app = DB.insert("졸업인증신청", { 학생ID: sid, 신청일: L.today(), 신청상태: "제출", 최종확인일: null });
        for (const id of ids) {
          const a = DB.get("졸업인정활동", id); const it = DB.get("졸업인증항목", a.인증항목ID); const r = L.ruleFor(a.인증항목ID);
          DB.insert("신청활동", { 신청ID: app.신청ID, 활동ID: id, 규칙ID: r?.규칙ID ?? null, 신청점수: it.기본인정점수, 임시인정점수: null, 확정인정점수: null, 인정상태: "대기" });
          DB.update("졸업인정활동", id, { 활동상태: "신청중" });
        }
        closeModal(); toast("신청을 제출했습니다."); render();
      },
    });
  }

  /* =========================================================
   * 학생 — 포트폴리오
   * ========================================================= */
  function viewPortfolio() {
    const sid = currentStudentId();
    const s = DB.get("학생", sid);
    const pf = DB.all("포트폴리오").find((p) => p.학생ID === sid);
    const acts = DB.where("졸업인정활동", (a) => a.학생ID === sid && !a.삭제일).sort((a, b) => b.활동일자.localeCompare(a.활동일자));
    const items = DB.where("졸업인증항목", () => true);
    const groups = {};
    for (const a of acts) (groups[a.인증항목ID] = groups[a.인증항목ID] || []).push(a);
    const sc = L.scores(sid);
    const majors = L.majorsOf(sid).map((m) => `${DB.get("전공", m.전공ID)?.전공명} ${m.전공구분}`).join(" · ");
    const block = Object.keys(groups).map((k) => {
      const it = items.find((i) => i.인증항목ID === Number(k));
      return `<div class="card"><h3>${esc(it?.항목명)} <span class="right small faint">${groups[k].length}건</span></h3>${groups[k].map((a) => {
        const d = detailOf(a) || {};
        const sub = [d.수상명 && `${d.수상명}`, d.주최기관, d.학술지명, d.발급기관, d.주관기관, d.기관ID && DB.get("기관", d.기관ID)?.기관명, d.프로젝트유형].filter(Boolean).join(" · ");
        return `<div class="pf-item"><div class="d num">${esc(a.활동일자)}</div><div><h4>${esc(a.활동명)}</h4><div class="small muted">${esc(sub)}</div>${a.활동설명 ? `<div class="small faint">${esc(a.활동설명)}</div>` : ""}</div>
          <div>${tag(a.활동상태)}</div></div>`; }).join("")}</div>`;
    }).join("");
    return top("나의 포트폴리오", `본인만 열람할 수 있습니다 · 등록한 졸업인증 활동을 모아 보여줍니다 (별도 저장 없음)${pf ? ` · 최근 수정 ${esc(pf.수정일)}` : ""}`,
      `<button class="btn" onclick="window.print()">인쇄 / PDF 저장</button>`) +
      `<div class="card" style="margin-bottom:16px"><div class="row"><div><h2 style="font-size:20px">${esc(s.이름)}</h2><div class="muted small">${esc(s.학번)} · ${esc(majors)} · ${esc(s.이메일)}</div></div>
       <div class="spacer"></div><div class="stat" style="text-align:right"><div class="k">졸업인증 확정 점수</div><div class="v num" style="font-size:22px">${sc.confirmed}<small>/ ${sc.required}</small></div></div></div></div>
      <div class="grid g2">${block || '<div class="card empty">아직 등록된 활동이 없습니다.</div>'}</div>`;
  }

  /* =========================================================
   * 진로정보 (열람 전용)
   * ========================================================= */
  function viewCareers() {
    const g = DB.all("진로가이드"), l = DB.all("진로리스트");
    return top("예공 진로정보", "예술공학부 진로가이드와 직무 리스트를 열람할 수 있습니다.") +
      `<h3 style="font-size:16px;margin-bottom:10px">진로가이드</h3>
      <div class="grid g3">${g.map((x) => `<div class="card career"><h4>${esc(x.진로분야)}</h4><div class="muted small">${esc(x.진로설명)}</div>
        <dl class="kv mt"><dt>관련직무</dt><dd>${esc(x.관련직무)}</dd><dt>관련정보</dt><dd>${esc(x.관련정보)}</dd></dl></div>`).join("")}</div>
      <div class="card mt2"><h3>진로리스트 <span class="right"><input id="career-q" placeholder="직무 검색" style="border:1px solid #d6dce8;border-radius:8px;padding:6px 10px"></span></h3>
      <div class="tbl-wrap"><table><thead><tr><th>직무명</th><th>분야</th><th>설명</th><th>관련정보</th></tr></thead><tbody id="career-body">
      ${l.map((x) => `<tr data-q="${esc((x.직무명 + x.직무분야 + x.직무설명 + x.관련정보).toLowerCase())}"><td><b>${esc(x.직무명)}</b></td><td><span class="tag">${esc(x.직무분야)}</span></td><td>${esc(x.직무설명)}</td><td class="small muted">${esc(x.관련정보)}</td></tr>`).join("")}
      </tbody></table></div></div>`;
  }

  /* =========================================================
   * 지도교수
   * ========================================================= */
  function myAdvisees() { return DB.where("학생", (s) => s.지도교수ID === profId()); }

  function viewReview() {
    const ids = new Set(myAdvisees().map((s) => s.학생ID));
    const pend = DB.where("졸업인증신청", (a) => a.신청상태 === "제출" && ids.has(a.학생ID));
    const done = DB.where("졸업인증신청", (a) => a.신청상태 !== "제출" && ids.has(a.학생ID)).sort((a, b) => b.신청ID - a.신청ID);
    return top("심사 대기", "지도학생의 졸업인증 신청을 검토합니다. 승인하면 학생 화면에 임시 점수가 표시됩니다.") +
      `<div class="grid">${pend.map((a) => appCard(a, { reviewer: "prof" })).join("") || '<div class="card empty">대기 중인 신청이 없습니다.</div>'}</div>
      ${done.length ? `<h3 class="mt2" style="font-size:16px;margin-bottom:10px">처리한 신청</h3><div class="grid">${done.map((a) => appCard(a)).join("")}</div>` : ""}`;
  }

  function viewAdvisees() {
    const list = myAdvisees();
    if (!ui.profStudent || !list.find((s) => s.학생ID === ui.profStudent)) ui.profStudent = list[0]?.학생ID;
    const table = `<div class="card"><div class="tbl-wrap"><table><thead><tr><th>학생</th><th>학번</th><th>전공</th><th>취득학점</th><th>평점</th><th>인증(확정/임시)</th><th></th></tr></thead><tbody>
      ${list.map((s) => { const m = L.majorsOf(s.학생ID); const st = m[0] ? L.requirementStatus(m[0]) : null; const sc = L.scores(s.학생ID);
        return `<tr><td><b>${esc(s.이름)}</b></td><td>${esc(s.학번)}</td><td class="small">${m.map((x) => esc(DB.get("전공", x.전공ID)?.전공명 + " " + x.전공구분)).join(", ")}</td>
        <td class="num">${st?.total ?? 0}</td><td class="num">${fmt(L.gpa(s.학생ID), 2)}</td><td class="num">${sc.confirmed} / ${sc.provisional}</td>
        <td class="act"><button class="btn sm ${ui.profStudent === s.학생ID ? "pri" : ""}" data-pick-student="${s.학생ID}">상세 보기</button></td></tr>`; }).join("") || '<tr><td colspan="7" class="empty">지도학생이 없습니다.</td></tr>'}
      </tbody></table></div></div>`;
    const s = DB.get("학생", ui.profStudent);
    return top("지도학생 현황", "지도학생의 졸업 준비 상태를 확인합니다 (읽기 전용).") + table +
      (s ? `<h3 class="mt2" style="font-size:16px;margin-bottom:10px">${esc(s.이름)} 학생 졸업현황</h3>${studentDashboardHTML(s.학생ID, true)}` : "");
  }

  /* =========================================================
   * 학부 사무실
   * ========================================================= */
  function viewConfirm() {
    const pend = DB.where("졸업인증신청", (a) => a.신청상태 === "교수승인");
    return top("최종 확인", "지도교수가 승인한 신청을 최종 확인합니다. 확인이 끝난 점수만 확정 점수로 반영됩니다.") +
      `<div class="grid">${pend.map((a) => appCard(a, { reviewer: "office" })).join("") || '<div class="card empty">최종 확인 대기 중인 신청이 없습니다.</div>'}</div>`;
  }

  function viewAllApps() {
    const apps = DB.all("졸업인증신청").slice().sort((a, b) => b.신청ID - a.신청ID);
    const students = DB.all("학생");
    return top("전체 신청 현황", "모든 학생의 졸업인증 신청과 점수 현황입니다.") +
      `<div class="card"><h3>학생별 졸업인증 점수</h3><div class="tbl-wrap"><table><thead><tr><th>학생</th><th>학번</th><th>지도교수</th><th>확정</th><th>임시</th><th>심사중</th><th>요구</th><th>상태</th></tr></thead><tbody>
      ${students.map((s) => { const sc = L.scores(s.학생ID); return `<tr><td><b>${esc(s.이름)}</b></td><td>${esc(s.학번)}</td><td>${esc(DB.get("교수", s.지도교수ID)?.교수명 || "-")}</td>
        <td class="num">${sc.confirmed}</td><td class="num">${sc.provisional}</td><td class="num">${sc.pending}</td><td class="num">${sc.required}</td>
        <td>${sc.confirmed >= sc.required ? '<span class="tag ok">충족</span>' : '<span class="tag warn">미충족</span>'}</td></tr>`; }).join("")}</tbody></table></div></div>
      <div class="card mt"><h3>신청 목록</h3><div class="tbl-wrap"><table><thead><tr><th>#</th><th>학생</th><th>신청일</th><th>활동 수</th><th>신청점수</th><th>상태</th><th>최종확인일</th><th></th></tr></thead><tbody>
      ${apps.map((a) => { const s = DB.get("학생", a.학생ID); const it = DB.where("신청활동", (x) => x.신청ID === a.신청ID);
        return `<tr><td>${a.신청ID}</td><td>${esc(s?.이름)}</td><td>${esc(a.신청일)}</td><td class="num">${it.length}</td><td class="num">${it.reduce((t, x) => t + x.신청점수, 0)}</td><td>${tag(a.신청상태)}</td><td>${esc(a.최종확인일 || "-")}</td>
        <td class="act"><button class="btn sm" data-app-detail="${a.신청ID}">상세</button></td></tr>`; }).join("")}</tbody></table></div></div>`;
  }

  function viewCriteria() {
    const crits = DB.all("졸업인증기준");
    return top("졸업인증 기준 관리", "기준·인증항목·인정규칙을 수정하면 이후 신청부터 적용됩니다.") +
      crits.map((c) => {
        const items = DB.where("졸업인증항목", (i) => i.기준ID === c.기준ID);
        return `<div class="card" style="margin-bottom:16px"><h3>${esc(c.기준명)} ${tag(c.기준상태 === "적용중" ? "확정" : "등록").replace("확정", "적용중")}
          <span class="right"><button class="btn sm" data-edit-crit="${c.기준ID}">기준 수정</button> <button class="btn sm pri" data-add-item="${c.기준ID}">＋ 항목 추가</button></span></h3>
          <div class="small muted" style="margin-bottom:10px">적용 대상 ${esc(c.적용전공구분)} · 요구총점 <b>${c.요구총점}점</b> · ${esc(c.적용시작일)} ~ ${esc(c.적용종료일 || "")}</div>
          <div class="tbl-wrap"><table><thead><tr><th>인증항목</th><th>유형</th><th>기본점수</th><th>최대 횟수</th><th>최대 점수</th><th>인정조건</th><th>활성</th><th></th></tr></thead><tbody>
          ${items.map((i) => { const r = L.ruleFor(i.인증항목ID);
            return `<tr class="${i.활성화여부 ? "" : "dim"}"><td><b>${esc(i.항목명)}</b><div class="small faint">${esc(i.항목설명)}</div></td><td class="small">${esc(i.유형)}</td><td class="num">${i.기본인정점수}</td>
            <td class="num">${r?.최대인정횟수 ?? "-"}</td><td class="num">${r?.최대인정점수 ?? "-"}</td><td class="small">${esc(r?.인정조건 || "")}</td><td>${i.활성화여부 ? "✓" : "—"}</td>
            <td class="act"><button class="btn sm" data-edit-item="${i.인증항목ID}">수정</button></td></tr>`; }).join("")}
          </tbody></table></div></div>`;
      }).join("");
  }

  function itemForm(itemId, 기준ID) {
    const i = itemId ? DB.get("졸업인증항목", itemId) : { 기준ID, 항목명: "", 유형: "대외활동", 항목설명: "", 기본인정점수: 10, 활성화여부: true };
    const r = itemId ? (L.ruleFor(itemId) || {}) : { 최대인정횟수: 1, 최대인정점수: 10, 인정조건: "", 적용시작일: L.today(), 적용종료일: "" };
    modal({
      title: itemId ? "인증항목·인정규칙 수정" : "인증항목 추가",
      body: `<div class="form" id="it-form">${field("항목명", "항목명", i.항목명)}${select("상세 유형", "유형", ["연구실적", "수상실적", "대외활동", "자격증", "인턴십", "프로젝트", "기타"].map((x) => [x, x]), i.유형)}
        ${field("항목설명", "항목설명", i.항목설명, "text", "full")}${field("기본인정점수", "기본인정점수", i.기본인정점수, "number", 'min="0"')}
        <div class="field"><label>활성화</label><label class="check"><input type="checkbox" name="활성화여부" ${i.활성화여부 ? "checked" : ""}> 학생 등록 허용</label></div>
        <div class="fs">인정규칙</div>${field("최대인정횟수", "최대인정횟수", r.최대인정횟수, "number", 'min="0"')}${field("최대인정점수", "최대인정점수", r.최대인정점수, "number", 'min="0"')}
        ${field("인정조건", "인정조건", r.인정조건, "text", "full")}${field("적용시작일", "적용시작일", r.적용시작일, "date")}${field("적용종료일", "적용종료일", r.적용종료일, "date")}</div>`,
      foot: `<button class="btn" data-close>취소</button><button class="btn pri" id="it-save">저장</button>`,
      onMount: (m) => $("#it-save", m).onclick = () => {
        const d = formData($("#it-form", m));
        if (!d.항목명) return toast("항목명을 입력하세요.");
        const ip = { 항목명: d.항목명, 유형: d.유형, 항목설명: d.항목설명, 기본인정점수: d.기본인정점수 || 0, 활성화여부: d.활성화여부 };
        const rp = { 최대인정횟수: d.최대인정횟수 || 0, 최대인정점수: d.최대인정점수 || 0, 인정조건: d.인정조건, 적용시작일: d.적용시작일, 적용종료일: d.적용종료일 };
        let id = itemId;
        if (id) DB.update("졸업인증항목", id, ip); else id = DB.insert("졸업인증항목", { ...ip, 기준ID }).인증항목ID;
        if (r.규칙ID) DB.update("인정규칙", r.규칙ID, rp); else DB.insert("인정규칙", { ...rp, 인증항목ID: id });
        closeModal(); toast("저장했습니다."); render();
      },
    });
  }

  function critForm(id) {
    const c = DB.get("졸업인증기준", id);
    modal({
      title: "졸업인증 기준 수정",
      body: `<div class="form" id="cr-form">${field("기준명", "기준명", c.기준명, "text", "full")}
        ${select("적용전공구분", "적용전공구분", ["주전공", "복수전공", "부전공", "다중전공", "전체"].map((x) => [x, x]), c.적용전공구분)}
        ${field("요구총점", "요구총점", c.요구총점, "number", 'min="0"')}${field("적용시작일", "적용시작일", c.적용시작일, "date")}${field("적용종료일", "적용종료일", c.적용종료일, "date")}
        ${select("기준상태", "기준상태", [["적용중", "적용중"], ["중지", "중지"]], c.기준상태)}</div>`,
      foot: `<button class="btn" data-close>취소</button><button class="btn pri" id="cr-save">저장</button>`,
      onMount: (m) => $("#cr-save", m).onclick = () => { DB.update("졸업인증기준", id, formData($("#cr-form", m))); closeModal(); toast("저장했습니다."); render(); },
    });
  }

  /* ---------------- 심사 처리 ---------------- */
  function reviewerAction(appId, kind) {
    const app = DB.get("졸업인증신청", appId);
    const comment = ($(`#cm-${appId}`)?.value || "").trim();
    const items = DB.where("신청활동", (x) => x.신청ID === appId);
    const stage = user.사용자유형 === "지도교수" ? "지도교수" : "학부사무실";
    if (kind === "reject") {
      if (!comment) return toast("반려 사유를 입력하세요.");
      confirmBox("이 신청을 반려할까요? 포함된 활동은 다시 수정·신청할 수 있게 됩니다.", () => {
        DB.update("졸업인증신청", appId, { 신청상태: "반려" });
        for (const x of items) {
          DB.update("신청활동", x.신청활동ID, { 인정상태: "불인정", 임시인정점수: null, 확정인정점수: null });
          DB.update("졸업인정활동", x.활동ID, { 활동상태: "반려" });
        }
        DB.insert("심사이력", { 신청ID: appId, 심사자ID: user.사용자ID, 심사단계: stage, 심사결과: "반려", 심사의견: comment, 심사일: L.today() });
        toast("반려했습니다."); render();
      });
      return;
    }
    const scoreOf = (x) => { const el = document.querySelector(`[data-score="${x.신청활동ID}"]`); return el ? Math.max(0, Number(el.value) || 0) : 0; };
    if (kind === "approve") {
      for (const x of items) {
        const v = scoreOf(x);
        DB.update("신청활동", x.신청활동ID, { 임시인정점수: v, 인정상태: v > 0 ? "임시" : "불인정" });
      }
      DB.update("졸업인증신청", appId, { 신청상태: "교수승인" });
      DB.insert("심사이력", { 신청ID: appId, 심사자ID: user.사용자ID, 심사단계: stage, 심사결과: "승인", 심사의견: comment, 심사일: L.today() });
      toast("승인했습니다. 학생에게 임시 점수가 표시됩니다.");
    } else if (kind === "finalize") {
      for (const x of items) {
        if (x.인정상태 === "불인정") { DB.update("졸업인정활동", x.활동ID, { 활동상태: "반려" }); continue; }
        const v = scoreOf(x);
        DB.update("신청활동", x.신청활동ID, { 확정인정점수: v, 인정상태: v > 0 ? "확정" : "불인정" });
        DB.update("졸업인정활동", x.활동ID, { 활동상태: v > 0 ? "확정" : "반려" });
      }
      DB.update("졸업인증신청", appId, { 신청상태: "최종확인", 최종확인일: L.today() });
      DB.insert("심사이력", { 신청ID: appId, 심사자ID: user.사용자ID, 심사단계: stage, 심사결과: "승인", 심사의견: comment, 심사일: L.today() });
      toast("최종 확인했습니다. 확정 점수로 반영되었습니다.");
    }
    render();
  }

  /* =========================================================
   * ERD · 데이터 관리 (공통)
   * ========================================================= */
  const ERD_GROUPS = [
    ["학생 및 대학 기본정보", ["학생", "학과", "전공", "학생전공", "교수", "연구실", "사용자"]],
    ["강의 및 학점", ["강의", "교육과정", "이수요건", "강의편성", "수강내역"]],
    ["졸업인증 기준·활동", ["졸업인증기준", "졸업인증항목", "인정규칙", "졸업인정활동", "증빙자료"]],
    ["활동 유형별 상세", ["연구실적", "수상실적", "대외활동", "자격증", "기관", "인턴십", "프로젝트", "프로젝트참여"]],
    ["졸업인증 신청·심사", ["졸업인증신청", "신청활동", "심사이력"]],
    ["포트폴리오·진로정보", ["포트폴리오", "진로가이드", "진로리스트"]],
  ];
  function viewERD() {
    return top("E-R 다이어그램", "Chen 표기법 ERD — 이미지를 클릭하면 확대됩니다.", `<a class="btn" href="assets/erd.png" target="_blank" rel="noopener">원본 이미지 열기</a>`) +
      `<div class="erd-box ${ui.erdZoom ? "zoom" : ""}" id="erd-box"><img src="assets/erd.png" alt="졸업관리 통합 서비스 E-R 다이어그램"></div>
      <div class="grid g3 mt">${ERD_GROUPS.map(([g, ts]) => `<div class="card"><h3>${esc(g)}</h3>${ts.map((t) =>
        `<div class="row small" style="padding:4px 0;border-bottom:1px dashed var(--line)"><button class="link" data-goto-table="${t}">${esc(t === "기관" ? "기업·기관" : t === "강의편성" ? "전공별 강의 편성" : t)}</button><span class="spacer"></span><span class="faint num">${DB.all(t).length}행</span></div>`).join("")}</div>`).join("")}</div>`;
  }

  function viewData() {
    const t = ui.dataTable;
    const rows = DB.all(t);
    const cols = [...new Set(rows.flatMap((r) => Object.keys(r)))];
    const pk = DB.PK[t];
    return top("데이터 관리", "ERD의 각 엔티티 테이블을 그대로 확인할 수 있습니다. 데이터는 이 브라우저(localStorage)에 저장됩니다.",
      `<button class="btn" id="exp">JSON 내보내기</button><label class="btn" style="margin:0">JSON 가져오기<input type="file" id="imp" accept=".json,application/json" hidden></label><button class="btn bad" id="reset">초기 데이터로 되돌리기</button>`) +
      `<div class="card"><div class="row" style="margin-bottom:12px"><div class="field" style="min-width:240px"><label>엔티티(테이블)</label><select id="tbl-sel">${ERD_GROUPS.map(([g, ts]) =>
        `<optgroup label="${esc(g)}">${ts.map((x) => `<option value="${x}" ${x === t ? "selected" : ""}>${esc(x)} (${DB.all(x).length})</option>`).join("")}</optgroup>`).join("")}</select></div>
        <div class="small faint" style="align-self:flex-end">PK: <b>${esc(pk || "복합키(프로젝트ID, 학생ID)")}</b> · ${rows.length}행</div></div>
      <div class="tbl-wrap"><table><thead><tr>${cols.map((c) => `<th>${esc(c)}${c === pk ? " 🔑" : c.endsWith("ID") && c !== pk ? " ↗" : ""}</th>`).join("")}</tr></thead>
      <tbody>${rows.map((r) => `<tr>${cols.map((c) => `<td class="small">${esc(typeof r[c] === "boolean" ? (r[c] ? "true" : "false") : r[c] ?? "")}</td>`).join("")}</tr>`).join("") || `<tr><td class="empty">데이터 없음</td></tr>`}</tbody></table></div>
      <div class="small faint mt">🔑 기본키 · ↗ 외래키</div></div>
      <div class="notice mt">GitHub Pages는 정적 호스팅이라 데이터가 방문자 각자의 브라우저에 따로 저장됩니다. 여러 사람이 같은 데이터를 공유하려면 서버 DB(예: Supabase, Firebase)를 연결해야 합니다.</div>`;
  }

  /* =========================================================
   * 라우터
   * ========================================================= */
  const ROUTES = {
    dashboard: [viewDashboard, ["학생"]], courses: [viewCourses, ["학생"]], activities: [viewActivities, ["학생"]],
    applications: [viewApplications, ["학생"]], portfolio: [viewPortfolio, ["학생"]],
    review: [viewReview, ["지도교수"]], advisees: [viewAdvisees, ["지도교수"]],
    confirm: [viewConfirm, ["학부사무실"]], allapps: [viewAllApps, ["학부사무실"]], criteria: [viewCriteria, ["학부사무실"]],
    careers: [viewCareers, null], erd: [viewERD, null], data: [viewData, null],
  };
  const HOME = { 학생: "dashboard", 지도교수: "review", 학부사무실: "confirm" };

  function render() {
    const root = $("#root");
    const uid = DB.session.get();
    user = uid ? DB.get("사용자", uid) : null;
    if (!user) { root.innerHTML = viewLogin(); return; }
    let route = (location.hash.replace(/^#\/?/, "") || HOME[user.사용자유형]).split("?")[0];
    const r = ROUTES[route];
    if (!r || (r[1] && !r[1].includes(user.사용자유형))) { route = HOME[user.사용자유형]; if (location.hash !== "#/" + route) { location.hash = "#/" + route; return; } }
    const y = window.scrollY;
    root.innerHTML = shell(route, ROUTES[route][0]());
    window.scrollTo(0, y);
  }

  /* ---------------- 이벤트 (위임) ---------------- */
  document.addEventListener("click", (e) => {
    const t = e.target.closest("button,[data-login],#erd-box,a");
    if (!t) return;
    const d = t.dataset;
    if (d.login) { DB.session.set(Number(d.login)); location.hash = ""; ui.majorTab = 0; render(); return; }
    if (t.id === "logout") { DB.session.clear(); location.hash = ""; render(); return; }
    if (t.id === "menu-btn") { $("#side").classList.toggle("open"); return; }
    if (t.closest(".nav a")) { $("#side")?.classList.remove("open"); }
    if (d.major != null) { ui.majorTab = Number(d.major); render(); return; }
    if (t.id === "erd-box") { ui.erdZoom = !ui.erdZoom; t.classList.toggle("zoom"); return; }
    // 수강
    if (t.id === "add-enr") return enrollmentForm(null);
    if (d.editEnr) return enrollmentForm(DB.get("수강내역", Number(d.editEnr)));
    if (d.delEnr) return confirmBox("이 수강내역을 삭제할까요?", () => {
      const id = Number(d.delEnr);
      DB.where("수강내역", (r) => r.이전수강ID === id).forEach((r) => DB.update("수강내역", r.수강ID, { 이전수강ID: null, 재수강여부: false }));
      DB.remove("수강내역", (r) => r.수강ID === id); toast("삭제했습니다."); render(); });
    // 활동
    if (t.id === "add-act") return activityForm(null);
    if (d.editAct) return activityForm(DB.get("졸업인정활동", Number(d.editAct)));
    if (d.viewAct) return activityDetail(Number(d.viewAct));
    if (d.delAct) return confirmBox("이 활동을 삭제할까요? 기록은 보존되며 나중에 복구할 수 있습니다.", () => {
      DB.update("졸업인정활동", Number(d.delAct), { 삭제일: L.today() }); toast("삭제했습니다."); render(); });
    if (d.restoreAct) { DB.update("졸업인정활동", Number(d.restoreAct), { 삭제일: null }); toast("복구했습니다."); render(); return; }
    // 신청
    if (t.id === "new-app") return newApplication();
    if (d.approve) return reviewerAction(Number(d.approve), "approve");
    if (d.finalize) return reviewerAction(Number(d.finalize), "finalize");
    if (d.reject) return reviewerAction(Number(d.reject), "reject");
    if (d.appDetail) { modal({ title: "신청 상세", body: appCard(DB.get("졸업인증신청", Number(d.appDetail))), foot: `<button class="btn" data-close>닫기</button>`, wide: true }); return; }
    if (d.pickStudent) { ui.profStudent = Number(d.pickStudent); ui.majorTab = 0; render(); return; }
    // 기준
    if (d.editItem) return itemForm(Number(d.editItem));
    if (d.addItem) return itemForm(null, Number(d.addItem));
    if (d.editCrit) return critForm(Number(d.editCrit));
    // 데이터
    if (d.gotoTable) { ui.dataTable = d.gotoTable; location.hash = "#/data"; return; }
    if (t.id === "exp") {
      const blob = new Blob([DB.export()], { type: "application/json" });
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `yegong-grad-data-${L.today()}.json`; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000); return;
    }
    if (t.id === "reset") return confirmBox("모든 변경 내용을 지우고 초기 예시 데이터로 되돌릴까요?", () => { DB.reset(); DB.session.clear(); location.hash = ""; render(); toast("초기화했습니다."); });
  });
  document.addEventListener("change", (e) => {
    if (e.target.id === "tbl-sel") { ui.dataTable = e.target.value; render(); }
    if (e.target.id === "imp" && e.target.files[0]) {
      const fr = new FileReader();
      fr.onload = () => { try { DB.import(fr.result); toast("가져왔습니다."); render(); } catch (err) { toast("가져오기 실패: " + err.message); } };
      fr.readAsText(e.target.files[0]);
    }
  });
  document.addEventListener("input", (e) => {
    if (e.target.id === "career-q") {
      const q = e.target.value.trim().toLowerCase();
      document.querySelectorAll("#career-body tr").forEach((tr) => tr.style.display = !q || tr.dataset.q.includes(q) ? "" : "none");
    }
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeModal(); });
  window.addEventListener("hashchange", () => { closeModal(); window.scrollTo(0, 0); render(); });

  render();
})();
