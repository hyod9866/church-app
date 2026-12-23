/* ===== 출석/간증 2단계 모드 공용 헬퍼 (ATT-MODE-UX) =====
   - '출석 체크' 모드: 이름만 컴팩트 그리드, 탭하면 출석 토글
   - '간증 입력' 모드: 출석자만 표시, 탭하면 하단 패널에서 간증 입력 (이전/다음 순차 이동)
   - index.html(app.js)과 다른 페이지(meeting_editor.js) 양쪽에서 공유 */
(function () {
    if (window.__attModeUXLoaded) return;
    window.__attModeUXLoaded = true;

    window.__attMode = 'check';
    window.__attCurrentRowId = null;
    window.__attMeetingId = null; // 간증 즉시 저장용 (반복 일정 인스턴스 편집 시엔 null)

    const $id = (id) => document.getElementById(id);
    const mainRows = () => Array.from(document.querySelectorAll('#attendanceList .attendance-row'));
    const presentRows = () => mainRows().filter(r => r.dataset.present === 'true');
    const rowTestInput = (row) => row.querySelector('.testimony-input');

    // ── 간증 즉시 저장 ──
    // 저장하기 버튼을 안 누르고 모달을 닫아도 간증이 유실되지 않도록,
    // 입력 후 잠시 쉬거나 다른 사람으로 이동/패널 닫기 시 서버에 바로 반영한다.
    let panelBaseline = '';   // 패널 오픈(또는 마지막 저장) 시점 값 — 변경 감지용
    let autoSaveTimer = null;

    function flushTestimonyAutoSave() {
        if (autoSaveTimer) { clearTimeout(autoSaveTimer); autoSaveTimer = null; }
        const rowId = window.__attCurrentRowId;
        const mid = window.__attMeetingId;
        if (!rowId || !mid) return;
        const row = mainRows().find(r => r.dataset.id === rowId);
        if (!row) return;
        const t = rowTestInput(row);
        if (!t) return;
        const val = t.value.trim();
        if (val === panelBaseline) return; // 변경 없음
        panelBaseline = val;
        fetch('/api/attendance/testimony', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ member_id: parseInt(rowId, 10), meeting_id: mid, testimony: val })
        }).then(r => {
            const s = $id('testimonyPanelSaved');
            if (s && r.ok && window.__attCurrentRowId === rowId) s.classList.remove('hidden');
        }).catch(() => { /* 실패해도 숨은 input에 값이 남아 있어 저장하기 버튼으로 복구 가능 */ });
    }

    const TAB_ACTIVE = ['bg-white', 'dark:bg-slate-700', 'text-blue-600', 'dark:text-blue-400', 'shadow-sm'];
    const TAB_INACTIVE = ['text-slate-500', 'dark:text-slate-400'];

    // 간증 유무 점(dot) 표시 갱신
    window.attUpdateDot = function (row) {
        if (!row) return;
        const dot = row.querySelector('.testimony-dot');
        const inp = rowTestInput(row);
        if (dot && inp) dot.classList.toggle('hidden', !inp.value.trim());
    };

    // 현재 모드에 맞춰 행 표시/숨김 적용 (간증 모드 = 출석자만)
    window.attApplyModeFilter = function () {
        const mode = window.__attMode;
        const rows = mainRows();
        rows.forEach(r => r.classList.toggle('hidden', mode === 'testimony' && r.dataset.present !== 'true'));
        // 구역 그룹: 보이는 행이 하나도 없는 그룹은 헤더째 숨김
        document.querySelectorAll('#attendanceList .att-district-group').forEach(g => {
            const anyVisible = Array.from(g.querySelectorAll('.attendance-row')).some(r => !r.classList.contains('hidden'));
            g.classList.toggle('hidden', !anyVisible);
        });
        const hint = $id('testimonyModeHint');
        if (hint) {
            const showHint = mode === 'testimony' && presentRows().length === 0;
            hint.classList.toggle('hidden', !showHint);
        }
    };

    window.attSetMode = function (mode) {
        window.__attMode = mode;
        const checkBtn = $id('attModeCheckBtn');
        const testBtn = $id('attModeTestimonyBtn');
        if (checkBtn && testBtn) {
            const on = mode === 'check' ? checkBtn : testBtn;
            const off = mode === 'check' ? testBtn : checkBtn;
            on.classList.add(...TAB_ACTIVE); on.classList.remove(...TAB_INACTIVE);
            off.classList.remove(...TAB_ACTIVE); off.classList.add(...TAB_INACTIVE);
        }
        window.attApplyModeFilter();
        if (mode === 'check') window.attCloseTestimonyPanel();
    };

    // 간증 입력칸(textarea): 기본 3줄, 내용이 길어지면 최대 높이까지 자동 확장
    window.attAutoGrowTestimony = function (el) {
        if (!el || el.tagName !== 'TEXTAREA') return;
        el.style.height = 'auto';
        const max = 208; // 13rem
        el.style.height = Math.min(Math.max(el.scrollHeight, 88), max) + 'px';
    };

    window.attOpenTestimonyPanel = function (row) {
        const panel = $id('testimonyPanel');
        if (!panel || !row) return;
        flushTestimonyAutoSave(); // 이전 사람 간증 즉시 저장
        document.querySelectorAll('#attendanceList .attend-chip.att-editing')
            .forEach(c => c.classList.remove('att-editing', 'ring-2', 'ring-amber-400'));
        window.__attCurrentRowId = row.dataset.id;
        const chip = row.querySelector('.attend-chip');
        if (chip) chip.classList.add('att-editing', 'ring-2', 'ring-amber-400');
        const nameEl = row.querySelector('.att-name');
        const nEl = $id('testimonyPanelName'); if (nEl) nEl.textContent = nameEl ? nameEl.textContent : '';
        const distEl = row.querySelector('.attend-district');
        const dEl = $id('testimonyPanelDistrict'); if (dEl) dEl.textContent = row.dataset.district || (distEl ? distEl.textContent : '');
        const list = presentRows();
        const idx = list.indexOf(row);
        const pEl = $id('testimonyPanelPos'); if (pEl) pEl.textContent = idx >= 0 ? `${idx + 1}/${list.length}` : '';
        const input = $id('testimonyPanelInput');
        const t = rowTestInput(row);
        if (input) { input.value = t ? t.value : ''; window.attAutoGrowTestimony(input); }
        panelBaseline = (t ? t.value : '').trim();
        const savedEl = $id('testimonyPanelSaved');
        if (savedEl) savedEl.classList.add('hidden');
        panel.classList.remove('hidden');
        if (input) input.focus();
        row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    };

    window.attCloseTestimonyPanel = function () {
        flushTestimonyAutoSave(); // 닫기 전 즉시 저장
        const panel = $id('testimonyPanel');
        if (panel) panel.classList.add('hidden');
        window.__attCurrentRowId = null;
        document.querySelectorAll('#attendanceList .attend-chip.att-editing')
            .forEach(c => c.classList.remove('att-editing', 'ring-2', 'ring-amber-400'));
    };

    // 이전/다음 출석자로 이동 (dir: -1 | 1, 끝에서 순환)
    window.attNav = function (dir) {
        const list = presentRows();
        if (!list.length) return;
        let idx = list.findIndex(r => r.dataset.id === window.__attCurrentRowId);
        idx = idx === -1 ? 0 : (idx + dir + list.length) % list.length;
        window.attOpenTestimonyPanel(list[idx]);
    };

    // ── 저장 안 된 변경 감지 (모달 닫기 가드) ──
    // 메모/출석 체크가 저장 없이 닫히며 유실되는 사고 방지.
    // 간증은 자동 저장되므로(__attMeetingId 있을 때) 비교에서 제외한다.
    function computeModalState() {
        const memoEl = $id('meetingMemo');
        const titleEl = $id('meetingTitle');
        const sermonEl = $id('meetingSermon');
        const includeTestimony = !window.__attMeetingId;
        const rows = Array.from(document.querySelectorAll('.attendance-row')).map(r => {
            const t = r.querySelector('.testimony-input');
            return `${r.dataset.id}:${r.dataset.present}${includeTestimony ? ':' + (t ? t.value : '') : ''}`;
        }).join('|');
        return [memoEl ? memoEl.value : '', titleEl ? titleEl.value : '', sermonEl ? sermonEl.value : '', rows].join('¶');
    }

    window.attSnapshotModalState = function () {
        window.__attModalSnapshot = computeModalState();
    };

    window.attModalDirty = function () {
        const modal = $id('meetingModal');
        if (!modal || modal.classList.contains('hidden')) return false;
        if (window.__attModalSnapshot == null) return false;
        return computeModalState() !== window.__attModalSnapshot;
    };

    // 닫기 핸들러가 두 모듈(app.js/meeting_editor.js)에서 같은 클릭에 연달아 불려도 confirm은 한 번만.
    // 같은 이벤트 디스패치 내 핸들러들은 동기 실행되므로 setTimeout(0)으로 클릭 단위 래치를 건다.
    window.attConfirmDiscardIfDirty = function () {
        if (!window.attModalDirty()) return true;
        if (window.__attDiscardPending) return window.__attDiscardPending.ok;
        const ok = confirm('저장하지 않은 변경사항이 있습니다.\n저장하지 않고 닫을까요?');
        window.__attDiscardPending = { ok };
        setTimeout(() => { window.__attDiscardPending = null; }, 0);
        return ok;
    };

    // 탭/패널 이벤트 바인딩 (onclick 대입이라 중복 호출해도 안전)
    window.initAttendanceModeUX = function () {
        const checkBtn = $id('attModeCheckBtn');
        const testBtn = $id('attModeTestimonyBtn');
        if (checkBtn) checkBtn.onclick = () => window.attSetMode('check');
        if (testBtn) testBtn.onclick = () => window.attSetMode('testimony');
        const input = $id('testimonyPanelInput');
        if (input) {
            input.oninput = () => {
                window.attAutoGrowTestimony(input);
                const row = mainRows().find(r => r.dataset.id === window.__attCurrentRowId);
                if (!row) return;
                const t = rowTestInput(row);
                if (t) t.value = input.value;
                window.attUpdateDot(row);
                const savedEl = $id('testimonyPanelSaved');
                if (savedEl) savedEl.classList.add('hidden');
                if (window.__attMeetingId) {
                    if (autoSaveTimer) clearTimeout(autoSaveTimer);
                    autoSaveTimer = setTimeout(flushTestimonyAutoSave, 1200); // 입력 멈추면 자동 저장
                }
            };
            input.onblur = () => flushTestimonyAutoSave();
            input.onkeydown = (e) => {
                // 한글 조합 중 Enter(조합 확정)는 "다음 사람"으로 넘기지 않는다. Shift+Enter는 줄바꿈.
                if (e.isComposing || e.keyCode === 229) return;
                if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); window.attNav(1); }
            };
        }
        const prev = $id('testimonyPrevBtn');
        const next = $id('testimonyNextBtn');
        const close = $id('testimonyPanelClose');
        if (prev) prev.onclick = () => window.attNav(-1);
        if (next) next.onclick = () => window.attNav(1);
        if (close) close.onclick = () => window.attCloseTestimonyPanel();
    };
})();
/* ===== /ATT-MODE-UX ===== */

(function() {
// Global Meeting Editor Module
// Provides the exact same edit modal UX as index.html for all pages

let currentMeetingId = null;
let extraAttendees = [];
let selectedChurch = '';
let currentSermonTagsList = [];
let currentMeetingData = null;
let clickedInstanceDate = null;
let editorSaveCallback = null;
let editorDeleteCallback = null;
// [2026-08-27] 구분="심방"일 때 "+ 성도 검색"으로 대상자를 고르면 모임 명칭에 "OOO 심방"으로
// 자동 채워주기 위한 플래그. 사용자가 모임 명칭을 직접 수정하면 더 이상 자동으로 덮어쓰지 않는다.
let titleManuallyEdited = false;

// HTML Elements Injection
function injectEditorElements() {
    // 1. Inject meetingModal into meetingPanelsContainer if not exists
    const container = document.getElementById('meetingPanelsContainer');
    if (container && !document.getElementById('meetingModal')) {
        const modalHTML = `
        <!-- Add/Edit Meeting Panel -->
        <div id="meetingModal" class="flex-1 flex flex-col h-full min-h-0 overflow-hidden hidden">
            <div class="p-4 bg-gradient-to-r from-slate-800 to-slate-900 text-white flex justify-between items-center shadow-md">
                <h3 id="modalTitle" class="font-black text-sm md:text-base">새 모임 만들기</h3>
                <button id="closeModal" class="text-slate-400 hover:text-white transition-colors duration-150 cursor-pointer"><svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg></button>
            </div>
            <div class="flex-1 overflow-y-auto p-5 space-y-5 no-scrollbar bg-slate-50/20 dark:bg-[#0B0F19]/60">
                <div class="grid grid-cols-2 gap-4">
                    <div class="col-span-2" id="meetingTitleField"><label class="text-[10px] font-black text-slate-400 block mb-1 uppercase tracking-wider">모임 명칭</label><input type="text" id="meetingTitle" class="w-full border-b border-slate-300 dark:border-slate-700/60 focus:border-blue-500 bg-transparent outline-none py-1.5 text-base md:text-lg font-black transition-colors dark:text-slate-100 dark:placeholder-slate-500" placeholder="예: 741구역모임"></div>
                    <div>
                        <label id="meetingDateLabel" class="text-[10px] font-black text-slate-400 block mb-1 uppercase tracking-wider">날짜</label>
                        <input type="date" id="meetingDate" class="w-full h-10 border border-slate-200 dark:border-slate-700/60 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 rounded-xl px-3 py-2 text-xs md:text-sm font-bold bg-white dark:bg-slate-800 shadow-sm outline-none transition duration-150 dark:text-slate-100 dark:focus:ring-blue-500/30">
                    </div>
                    <!-- [2026-09-04] index.html 쪽과 동일한 이유로 h-10 고정: select가 input[type=date/time]보다
                         기본 렌더링 높이가 낮아서(iOS Safari에서 특히 차이가 큼) 같은 줄의 박스 아래쪽 끝이 서로
                         어긋나 보이던 문제를 막는다. -->
                    <div><label class="text-[10px] font-black text-slate-400 block mb-1 uppercase tracking-wider">구분</label><div class="flex gap-1.5"><select id="meetingCategory" class="flex-1 min-w-0 h-10 border border-slate-200 dark:border-slate-700/60 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 rounded-xl px-2.5 py-2 text-xs md:text-sm font-bold bg-white dark:bg-slate-800 shadow-sm outline-none cursor-pointer transition duration-150 dark:text-slate-100 dark:focus:ring-blue-500/30"></select><select id="meetingNumber" aria-label="번호" class="hidden w-20 shrink-0 h-10 border border-slate-200 dark:border-slate-700/60 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 rounded-xl px-2.5 py-2 text-xs md:text-sm font-bold bg-white dark:bg-slate-800 shadow-sm outline-none cursor-pointer transition duration-150 dark:text-slate-100 dark:focus:ring-blue-500/30"></select></div><input type="hidden" id="meetingType" value=""></div>
                    <div id="sermonTagsField" class="col-span-2 hidden">
                        <label class="text-[10px] font-black text-slate-450 block mb-1.5 uppercase tracking-wider">설교 구분 태그</label>
                        <div class="flex flex-wrap gap-1.5" id="sermonTagsList">
                            <button type="button" class="sermon-tag px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700/60 transition duration-150 cursor-pointer" data-value="청년회토요교제">#청년회토요교제</button>
                            <button type="button" class="sermon-tag px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700/60 transition duration-150 cursor-pointer" data-value="교회학교공과">#교회학교공과</button>
                            <button type="button" class="sermon-tag px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700/60 transition duration-150 cursor-pointer" data-value="시설부">#시설부</button>
                            <button type="button" class="sermon-tag px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700/60 transition duration-150 cursor-pointer" data-value="직장인모임">#직장인모임</button>
                            <button type="button" class="sermon-tag px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700/60 transition duration-150 cursor-pointer" data-value="새신자말씀">#새신자말씀</button>
                            <button type="button" class="sermon-tag px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700/60 transition duration-150 cursor-pointer" data-value="새신자부봉사자말씀">#새신자부봉사자말씀</button>
                            <button type="button" class="sermon-tag px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700/60 transition duration-150 cursor-pointer" data-value="직접입력">#직접입력</button>
                        </div>
                    </div>
                    <div>
                        <div class="flex justify-between items-center mb-1">
                            <label class="text-[10px] font-black text-slate-400 block uppercase tracking-wider">시작 시간</label>
                            <label class="flex items-center gap-1.5 text-[10px] font-black text-blue-600 cursor-pointer">
                                <input type="checkbox" id="isAllDayEvent" class="w-3.5 h-3.5 rounded text-blue-600 focus:ring-blue-500/25 border-slate-300"> 종일
                            </label>
                        </div>
                        <input type="time" id="meetingStartTime" class="w-full h-10 border border-slate-200 dark:border-slate-700/60 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 rounded-xl px-3 py-2 text-xs md:text-sm font-bold bg-white dark:bg-slate-800 shadow-sm outline-none transition duration-150 dark:text-slate-100 dark:focus:ring-blue-500/30">
                    </div>
                    <div id="meetingEndTimeField">
                        <label class="text-[10px] font-black text-slate-400 block mb-1 uppercase tracking-wider">종료 시간</label>
                        <input type="time" id="meetingEndTime" class="w-full h-10 border border-slate-200 dark:border-slate-700/60 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 rounded-xl px-3 py-2 text-xs md:text-sm font-bold bg-white dark:bg-slate-800 shadow-sm outline-none transition duration-150 dark:text-slate-100 dark:focus:ring-blue-500/30">
                    </div>
                    <div id="meetingEndDateField" class="hidden col-span-2">
                        <div class="flex justify-between items-center mb-1">
                            <label class="text-[10px] font-black text-slate-400 block uppercase tracking-wider">종료일</label>
                            <label class="flex items-center gap-1.5 text-[10px] font-black text-blue-600 cursor-pointer">
                                <input type="checkbox" id="isSameDayEvent" class="w-3.5 h-3.5 rounded text-blue-600 focus:ring-blue-500/25 border-slate-300"> 당일행사
                            </label>
                        </div>
                        <input type="date" id="meetingEndDate" class="w-full h-10 border border-slate-200 dark:border-slate-700/60 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 rounded-xl px-3 py-2 text-xs md:text-sm font-bold bg-white dark:bg-slate-800 shadow-sm outline-none transition duration-150 dark:text-slate-100 dark:focus:ring-blue-500/30">
                    </div>
                    <div id="meetingRecurrenceSection" class="col-span-2 grid grid-cols-2 gap-4 border-t border-slate-100 dark:border-slate-800/80 pt-3">
                        <div>
                            <label class="text-[10px] font-black text-slate-400 block mb-1 uppercase tracking-wider">반복 설정</label>
                            <select id="meetingRecurrence" class="w-full h-10 border border-slate-200 dark:border-slate-700/60 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 rounded-xl px-2.5 py-2 text-xs md:text-sm font-bold bg-white dark:bg-slate-800 shadow-sm outline-none cursor-pointer transition duration-150 dark:text-slate-100 dark:focus:ring-blue-500/30">
                                <option value="none">반복 안함</option>
                                <option value="weekly">매주 반복</option>
                                <option value="monthly">매월 반복</option>
                                <option value="yearly">매년 반복</option>
                            </select>
                        </div>
                        <div id="recurrenceEndDateField" class="hidden">
                            <label class="text-[10px] font-black text-slate-400 block mb-1 uppercase tracking-wider">반복 종료일</label>
                            <input type="date" id="meetingRecurrenceEndDate" class="w-full h-10 border border-slate-200 dark:border-slate-700/60 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 rounded-xl px-3 py-2 text-xs md:text-sm font-bold bg-white dark:bg-slate-800 shadow-sm outline-none transition duration-150 dark:text-slate-100 dark:focus:ring-blue-500/30">
                        </div>
                    </div>
                </div>
                <div id="sermonSection">
                <div>
                    <div class="flex items-center justify-between mb-1">
                        <label class="text-[10px] font-black text-slate-400 uppercase tracking-wider">설교 제목</label>
                        <a id="modalObsidianBtn" href="#" target="_blank" class="hidden inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-50 hover:bg-purple-100 dark:bg-purple-950/40 dark:hover:bg-purple-900/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 text-[11px] font-black transition-all shadow-sm" title="내 PC의 옵시디언 앱에서 설교 원고 열기">
                            <span>🟣</span> 옵시디언 원고 열기
                        </a>
                    </div>
                    <input type="text" id="meetingSermon" placeholder="설교 제목을 입력하세요..." class="w-full border border-slate-200 dark:border-slate-700/60 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 rounded-xl px-3 py-2 text-xs md:text-sm font-bold bg-amber-50/50 dark:bg-slate-800 shadow-sm outline-none transition duration-150 dark:text-slate-100 dark:focus:ring-blue-500/30" autocomplete="off">
                </div>
                <div class="grid grid-cols-2 gap-4 mt-3">
                    <div>
                        <label class="text-[10px] font-black text-slate-400 block mb-1 uppercase tracking-wider">본문 성경</label>
                        <div class="relative">
                            <input type="text" id="meetingSermonBible" placeholder="성경 검색 (예: 창세, 마태)..." class="w-full border border-slate-200 dark:border-slate-700/60 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 rounded-xl px-3 py-2 text-xs md:text-sm font-bold bg-amber-50/50 dark:bg-slate-800 shadow-sm outline-none transition duration-150 dark:text-slate-100 dark:focus:ring-blue-500/30" autocomplete="off">
                            <div id="meetingSermonBibleResults" class="absolute left-0 right-0 mt-1 max-h-40 overflow-y-auto bg-white dark:bg-[#131B2E] border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg z-50 hidden no-scrollbar"></div>
                        </div>
                    </div>
                    <div>
                        <label class="text-[10px] font-black text-slate-400 block mb-1 uppercase tracking-wider">주제 태그 (엔터로 추가)</label>
                        <div id="sermonTagsContainer" class="flex flex-wrap gap-1.5 items-center w-full border border-slate-200 dark:border-slate-700/60 focus-within:ring-2 focus-within:ring-blue-500/20 focus-within:border-blue-500 rounded-xl px-3 py-1.5 min-h-[38px] bg-amber-50/50 dark:bg-slate-800 shadow-sm transition duration-150 cursor-text">
                            <div id="sermonTagBadgesList" class="flex flex-wrap gap-1.5"></div>
                            <input type="text" id="meetingSermonTags" placeholder="태그 입력..." class="flex-1 min-w-[60px] border-none outline-none text-xs md:text-sm font-bold bg-transparent dark:text-slate-100 dark:placeholder-slate-500" autocomplete="off">
                        </div>
                    </div>
                </div>
                <div id="directSermonTagField" class="hidden"><label class="text-[10px] font-black text-slate-400 block mb-1 uppercase tracking-wider">설교 태그 (직접 입력)</label><input type="text" id="directSermonTag" placeholder="태그를 직접 입력하세요..." class="w-full border border-slate-200 dark:border-slate-700/60 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 rounded-xl px-3 py-2 text-xs md:text-sm font-bold bg-amber-50/50 dark:bg-slate-800 shadow-sm outline-none transition duration-150 dark:text-slate-100 dark:focus:ring-blue-500/30" autocomplete="off"></div>
                </div>
                <div id="memoField" class="hidden"><label class="text-[10px] font-black text-slate-400 block mb-1 uppercase tracking-wider">메모</label><textarea id="meetingMemo" class="w-full border border-slate-200 dark:border-slate-700/60 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 rounded-xl px-3 py-2 text-xs md:text-sm h-24 bg-white dark:bg-slate-800 shadow-sm outline-none transition duration-150 dark:text-slate-100 dark:focus:ring-blue-500/30"></textarea></div>
                
                <!-- 외부설교 시 교회 검색 섹션 -->
                <div id="churchSearchSection" class="hidden">
                    <label class="text-[10px] font-black text-slate-400 block mb-1 uppercase tracking-wider">외부 교회 검색</label>
                    <div class="relative">
                        <input type="text" id="churchSearchInput" class="w-full border border-slate-200 dark:border-slate-700/60 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 rounded-xl px-3 py-2 text-xs md:text-sm font-bold bg-white dark:bg-slate-800 shadow-sm outline-none transition duration-150 dark:text-slate-100 dark:focus:ring-blue-500/30" placeholder="교회 이름 입력 (예: 파주)..." autocomplete="off">
                        <div id="churchSearchResults" class="absolute left-0 right-0 mt-1.5 max-h-40 overflow-y-auto bg-white dark:bg-[#131B2E] border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg z-50 hidden no-scrollbar"></div>
                    </div>
                    <div id="selectedChurchContainer" class="mt-2.5 text-xs font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/20 px-3 py-2 rounded-xl border border-blue-100 dark:border-blue-900/30 flex items-center justify-between hidden">
                        <span>선택된 교회: <span id="selectedChurchName">없음</span></span>
                        <button type="button" id="clearSelectedChurch" class="text-red-500 hover:text-red-700 font-bold">✕</button>
                    </div>
                </div>

                <div id="defaultAttendanceSection" class="min-h-[200px]"><div class="flex justify-between items-center mb-2.5"><div id="attModeTabs" class="flex items-center bg-slate-100 dark:bg-slate-800 rounded-xl p-0.5"><button type="button" id="attModeCheckBtn" class="px-3 py-1.5 rounded-[10px] text-[11px] font-black transition-all">출석 체크</button><button type="button" id="attModeTestimonyBtn" class="px-3 py-1.5 rounded-[10px] text-[11px] font-black transition-all">간증 입력</button></div><span id="attendanceCount" class="text-[10px] font-black text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900/30 px-2 py-0.5 rounded-full">0명 선택됨</span></div><p id="testimonyModeHint" class="hidden text-slate-400 italic text-xs text-center py-4 bg-slate-50/50 dark:bg-slate-900/30 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 dark:text-slate-500 mb-2">아직 출석 체크된 사람이 없습니다.<br>'출석 체크' 탭에서 먼저 체크해 주세요.</p><div id="attendanceList" class="space-y-2 max-h-[600px] overflow-y-auto no-scrollbar"></div></div>
                <div id="extraAttendeesSection" class="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 border-dashed"><div class="flex justify-between items-center mb-2.5"><h4 class="font-extrabold text-emerald-800 dark:text-emerald-450 text-sm">추가 인원</h4><button id="openExtraMemberSearch" class="text-[10px] font-black text-white bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-700 dark:hover:bg-emerald-600 active:scale-[0.98] transition-all px-2.5 py-1.5 rounded-xl shadow-sm">+ 성도 검색</button></div><div id="extraAttendanceList" class="space-y-2"><p class="text-slate-400 italic text-xs text-center py-4 bg-slate-50/50 dark:bg-slate-900/30 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 dark:text-slate-500">없음</p></div></div>
                 <div id="counselingPanel" class="hidden space-y-4">
    <div class="relative">
        <div class="flex justify-between items-center mb-1.5">
            <label class="text-[10px] font-black text-indigo-500 dark:text-indigo-400 block uppercase tracking-wider">상담 대상자 *</label>
            <label class="inline-flex items-center gap-1 cursor-pointer">
                <input type="checkbox" id="modalAnonymousCheck" class="rounded text-indigo-600 focus:ring-indigo-500 border-slate-350 w-3.5 h-3.5">
                <span class="text-[10px] font-bold text-slate-500 dark:text-slate-400">익명으로 등록</span>
            </label>
        </div>
        <input type="text" id="modalCounselingName" class="w-full border border-slate-200 dark:border-slate-700/60 rounded-xl px-3 py-2.5 text-sm font-bold bg-white dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-slate-700 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500" placeholder="이름을 입력하세요..." autocomplete="off">
        <div id="modalCounselingSuggestions" class="absolute left-0 right-0 mt-1 bg-white dark:bg-[#131B2E] border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl z-50 max-h-48 overflow-y-auto hidden no-scrollbar"></div>
        <input type="hidden" id="modalCounselingMemberId" value="">
    </div>
    <div class="bg-slate-50 dark:bg-slate-800/50 rounded-xl p-3.5 border border-slate-200 dark:border-slate-700/40 space-y-3">
        <span class="block text-[10px] font-black text-indigo-500 dark:text-indigo-400 uppercase tracking-wider">성도 구분</span>
        <div>
            <span class="block text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-1.5">소속</span>
            <div class="flex flex-wrap gap-1.5" id="modalCategoryBtns">
                <button type="button" data-val="봉사회" class="modal-cat-btn px-2.5 py-1 rounded-lg text-[11px] font-bold border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-300 transition-all">봉사회</button>
                <button type="button" data-val="청년회" class="modal-cat-btn px-2.5 py-1 rounded-lg text-[11px] font-bold border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-300 transition-all">청년회</button>
                <button type="button" data-val="어머니회" class="modal-cat-btn px-2.5 py-1 rounded-lg text-[11px] font-bold border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-300 transition-all">어머니회</button>
                <button type="button" data-val="은장회" class="modal-cat-btn px-2.5 py-1 rounded-lg text-[11px] font-bold border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-300 transition-all">은장회</button>
                <button type="button" data-val="모름" class="modal-cat-btn px-2.5 py-1 rounded-lg text-[11px] font-bold border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-300 transition-all">모름</button>
            </div>
            <input type="hidden" id="modalCounselingCategory" value="">
        </div>
        <div class="grid grid-cols-3 gap-3">
            <div>
                <span class="block text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-1.5" id="modalBsLabel">성별(형제/자매)</span>
                <div class="flex gap-1" id="modalBsBtns">
                    <button type="button" data-val="B" class="modal-bs-btn flex-1 py-1 rounded-lg text-[11px] font-bold border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-300 transition-all text-center">형제</button>
                    <button type="button" data-val="S" class="modal-bs-btn flex-1 py-1 rounded-lg text-[11px] font-bold border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-300 transition-all text-center">자매</button>
                </div>
                <input type="hidden" id="modalCounselingBs" value="">
            </div>
            <div>
                <span class="block text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-1.5">상태</span>
                <div class="flex gap-1" id="modalMemberStatusBtns">
                    <button type="button" data-val="member" class="modal-status-btn flex-1 py-1 rounded-lg text-[11px] font-bold border border-emerald-400 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:border-emerald-800/60 dark:text-emerald-400 transition-all text-center">성도</button>
                    <button type="button" data-val="evangelism" class="modal-status-btn flex-1 py-1 rounded-lg text-[11px] font-bold border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-300 transition-all text-center">전도대상</button>
                </div>
                <input type="hidden" id="modalCounselingMemberStatus" value="member">
            </div>
            <div>
                <span class="block text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-1.5">상담 방식</span>
                <div class="flex gap-1" id="modalCounselMethodBtns">
                    <button type="button" data-val="대면" class="modal-method-btn flex-1 py-1 rounded-lg text-[11px] font-bold border border-indigo-500 bg-indigo-600 text-white transition-all text-center">대면</button>
                    <button type="button" data-val="전화" class="modal-method-btn flex-1 py-1 rounded-lg text-[11px] font-bold border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-300 transition-all text-center">전화</button>
                </div>
                <input type="hidden" id="modalCounselingMethod" value="대면">
            </div>
        </div>
    </div>
    <div class="bg-indigo-50/60 dark:bg-indigo-950/20 rounded-xl p-3.5 border border-indigo-100 dark:border-indigo-900/30">
        <label class="block text-[10px] font-black text-indigo-500 dark:text-indigo-400 uppercase tracking-wider mb-2">상담 주제 태그 (복수 선택)</label>
        <div class="flex flex-wrap gap-1.5 mb-2.5" id="modalCounselTagBtns">
            <button type="button" data-tag="전도상담" class="mcounsel-tag-btn px-2.5 py-1 rounded-lg text-[11px] font-bold border border-indigo-200 dark:border-indigo-800/60 bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 transition-all">#전도상담</button>
            <button type="button" data-tag="구원확신/의심" class="mcounsel-tag-btn px-2.5 py-1 rounded-lg text-[11px] font-bold border border-indigo-200 dark:border-indigo-800/60 bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 transition-all">#구원확신/의심</button>
            <button type="button" data-tag="진로" class="mcounsel-tag-btn px-2.5 py-1 rounded-lg text-[11px] font-bold border border-indigo-200 dark:border-indigo-800/60 bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 transition-all">#진로</button>
            <button type="button" data-tag="이성" class="mcounsel-tag-btn px-2.5 py-1 rounded-lg text-[11px] font-bold border border-indigo-200 dark:border-indigo-800/60 bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 transition-all">#이성</button>
            <button type="button" data-tag="죄" class="mcounsel-tag-btn px-2.5 py-1 rounded-lg text-[11px] font-bold border border-indigo-200 dark:border-indigo-800/60 bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 transition-all">#죄</button>
            <button type="button" data-tag="자녀" class="mcounsel-tag-btn px-2.5 py-1 rounded-lg text-[11px] font-bold border border-indigo-200 dark:border-indigo-800/60 bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 transition-all">#자녀</button>
            <button type="button" data-tag="부부관계" class="mcounsel-tag-btn px-2.5 py-1 rounded-lg text-[11px] font-bold border border-indigo-200 dark:border-indigo-800/60 bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 transition-all">#부부관계</button>
            <button type="button" data-tag="가족" class="mcounsel-tag-btn px-2.5 py-1 rounded-lg text-[11px] font-bold border border-indigo-200 dark:border-indigo-800/60 bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 transition-all">#가족</button>
            <button type="button" data-tag="성경질문" class="mcounsel-tag-btn px-2.5 py-1 rounded-lg text-[11px] font-bold border border-indigo-200 dark:border-indigo-800/60 bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 transition-all">#성경질문</button>
            <button type="button" data-tag="이단" class="mcounsel-tag-btn px-2.5 py-1 rounded-lg text-[11px] font-bold border border-indigo-200 dark:border-indigo-800/60 bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 transition-all">#이단</button>
            <button type="button" data-tag="직장생활" class="mcounsel-tag-btn px-2.5 py-1 rounded-lg text-[11px] font-bold border border-indigo-200 dark:border-indigo-800/60 bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 transition-all">#직장생활</button>
            <button type="button" data-tag="결혼" class="mcounsel-tag-btn px-2.5 py-1 rounded-lg text-[11px] font-bold border border-indigo-200 dark:border-indigo-800/60 bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 transition-all">#결혼</button>
        </div>
        <div class="flex gap-2 items-center">
            <input type="text" id="modalCounselTagInput" class="flex-1 border border-slate-200 dark:border-slate-700/60 rounded-xl px-3 py-2 text-xs font-bold bg-white dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-slate-700 dark:text-slate-200 placeholder-slate-400" placeholder="직접 입력 (예: 재정, 직장 등)">
            <button type="button" id="modalAddCounselTag" class="px-3 py-2 rounded-xl text-xs font-bold bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-700 transition-all whitespace-nowrap">+ 추가</button>
        </div>
        <div id="modalCounselTagsPreview" class="mt-2 flex flex-wrap gap-1.5 min-h-[20px]"></div>
        <input type="hidden" id="modalCounselingTags" value="">
    </div>
    <div>
        <label class="text-[10px] font-black text-slate-400 dark:text-slate-400 block mb-1.5 uppercase tracking-wider">상담 내용 *</label>
        <textarea id="modalCounselingContent" rows="5" class="w-full border border-slate-200 dark:border-slate-700/60 rounded-xl px-3 py-2.5 text-sm font-medium bg-white dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-slate-700 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500" placeholder="상담한 핵심 내용을 작성하세요..."></textarea>
    </div>
    <div>
        <label class="text-[10px] font-black text-slate-400 dark:text-slate-400 block mb-1.5 uppercase tracking-wider">비고 / 기타 메모</label>
        <input type="text" id="modalCounselingRemark" class="w-full border border-slate-200 dark:border-slate-700/60 rounded-xl px-3 py-2.5 text-sm font-medium bg-white dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-slate-700 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500" placeholder="기타 특이사항이나 비고를 입력하세요...">
    </div>
    <div class="bg-indigo-50/40 dark:bg-indigo-950/10 rounded-xl p-3 border border-indigo-100/60 dark:border-indigo-900/20 space-y-3 mt-2">
        <div class="flex flex-wrap gap-x-4 gap-y-1.5">
            <label class="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" id="modalCounselingSalvationCheck" class="rounded text-indigo-650 focus:ring-indigo-500 border-slate-350 w-4 h-4">
                <span class="text-xs font-black text-indigo-750 dark:text-indigo-400">구원받음 처리</span>
            </label>
            <label class="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" id="modalCounselingAssignCheck" class="rounded text-indigo-650 focus:ring-indigo-500 border-slate-350 w-4 h-4">
                <span class="text-xs font-black text-indigo-750 dark:text-indigo-400">교구/구역편입 처리</span>
            </label>
        </div>
        <div id="modalCounselingAssignSubPanel" class="hidden grid grid-cols-2 gap-2.5 mt-1.5 pt-2 border-t border-indigo-100/60 dark:border-indigo-900/30">
            <div class="col-span-2">
                <span class="block text-[10px] font-bold text-slate-400 mb-1">소속 교회</span>
                <input type="text" id="modalCounselingAssignChurch" class="w-full border border-slate-200 dark:border-slate-700/60 rounded-lg px-2.5 py-1.5 text-xs font-bold bg-gray-50 dark:bg-slate-800 dark:text-slate-200 outline-none" value="서울중앙교회" readonly>
            </div>
            <div>
                <span class="block text-[10px] font-bold text-slate-400 mb-1">편입 교구</span>
                <select id="modalCounselingAssignParish" class="w-full border border-slate-200 dark:border-slate-700/60 rounded-lg px-2 py-1.5 text-xs font-bold bg-white dark:bg-slate-800 dark:text-slate-200 focus:outline-none"></select>
            </div>
            <div>
                <span class="block text-[10px] font-bold text-slate-400 mb-1">편입 구역</span>
                <select id="modalCounselingAssignDistrict" class="w-full border border-slate-200 dark:border-slate-700/60 rounded-lg px-2 py-1.5 text-xs font-bold bg-white dark:bg-slate-800 dark:text-slate-200 focus:outline-none"></select>
            </div>
        </div>
    </div>
</div>
            </div>
            <div id="testimonyPanel" class="hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B2E] px-4 pt-3 pb-2 shadow-[0_-6px_16px_rgba(0,0,0,0.08)]">
                <div class="flex items-center justify-between mb-2">
                    <div class="flex items-center gap-2 min-w-0">
                        <span id="testimonyPanelName" class="font-black text-sm text-slate-800 dark:text-slate-100 truncate"></span>
                        <span id="testimonyPanelDistrict" class="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400 flex-shrink-0"></span>
                        <span id="testimonyPanelPos" class="text-[10px] font-bold text-slate-400 dark:text-slate-500 flex-shrink-0"></span>
                        <span id="testimonyPanelSaved" class="hidden text-[9px] font-black text-emerald-500 flex-shrink-0">✓ 자동저장</span>
                    </div>
                    <div class="flex items-center gap-1.5 flex-shrink-0">
                        <button type="button" id="testimonyPrevBtn" class="px-2.5 py-1.5 rounded-lg text-[11px] font-black bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 active:scale-95 transition-all">◀ 이전</button>
                        <button type="button" id="testimonyNextBtn" class="px-2.5 py-1.5 rounded-lg text-[11px] font-black bg-blue-600 text-white active:scale-95 transition-all">다음 ▶</button>
                        <button type="button" id="testimonyPanelClose" class="w-7 h-7 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 font-bold">✕</button>
                    </div>
                </div>
                <textarea id="testimonyPanelInput" rows="3" class="w-full border border-slate-200 dark:border-slate-700/60 rounded-xl px-3 py-2.5 text-sm md:text-base leading-relaxed text-slate-800 dark:text-slate-100 bg-slate-50 dark:bg-[#1b253b] focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-500 resize-none" style="min-height:5.5rem;max-height:13rem" placeholder="간증/기록 입력 (Enter: 다음 사람, Shift+Enter: 줄바꿈)" autocomplete="off"></textarea>
            </div>
            <div class="p-4 pb-6 md:pb-4 bg-slate-50 dark:bg-[#131B2E] border-t border-slate-100 dark:border-slate-800/50 flex gap-2.5"><button id="deleteMeeting" class="w-14 h-12 flex items-center justify-center bg-red-50 hover:bg-red-100 dark:bg-red-950/20 dark:hover:bg-red-900/35 active:scale-[0.98] text-red-500 dark:text-red-400 rounded-xl transition-all hidden"><svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg></button><button id="cancelMeeting" class="flex-1 bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-750 border border-slate-200 dark:border-slate-700/60 py-3 rounded-xl font-bold text-sm text-slate-700 dark:text-slate-300 active:scale-[0.98] transition-all">취소</button><button id="saveMeeting" class="flex-[2] bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white py-3 rounded-xl font-black text-sm shadow-md active:scale-[0.98] transition-all">저장하기</button></div>
        </div>
        `;
        container.insertAdjacentHTML('beforeend', modalHTML);
    }

    initMeetingPopupMode();

    // 2. Inject extraMemberSearchModal if not exists
    if (!document.getElementById('extraMemberSearchModal')) {
        const extraModalHTML = `
        <!-- Extra Member Search -->
        <div id="extraMemberSearchModal" class="fixed inset-0 bg-slate-900/60 backdrop-blur-sm hidden z-[100] flex items-center justify-center p-4">
            <div class="bg-white w-full max-w-md rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-slate-100">
                <div class="p-4 bg-gradient-to-r from-emerald-600 to-teal-700 text-white flex justify-between items-center shadow-md">
                    <h4 class="font-extrabold text-sm">추가 검색</h4>
                    <button id="closeExtraMemberModal" class="text-white/80 hover:text-white transition-colors duration-150 text-xl font-bold">×</button>
                </div>
                <div class="p-5 bg-slate-50/50">
                    <input type="text" id="extraMemberSearchInput" class="w-full border border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 rounded-xl px-4 py-3 font-bold text-sm shadow-sm outline-none transition duration-150" placeholder="이름 입력...">
                    <div id="extraSearchResults" class="mt-4 max-h-60 overflow-y-auto space-y-2 no-scrollbar"></div>
                </div>
            </div>
        </div>
        `;
        document.body.insertAdjacentHTML('beforeend', extraModalHTML);
    }

    // 3. Inject recurrenceConfirmModal if not exists
    if (!document.getElementById('recurrenceConfirmModal')) {
        const recConfirmHTML = `
        <!-- Recurring Event Action Confirm Modal -->
        <div id="recurrenceConfirmModal" class="fixed inset-0 bg-slate-900/60 backdrop-blur-sm hidden z-[200] flex items-center justify-center p-4">
            <div class="bg-white w-full max-w-sm rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-slate-100 transform scale-95 transition-all duration-200">
                <div class="p-5 text-center">
                    <div class="w-12 h-12 rounded-full bg-blue-50 dark:bg-blue-950/25 text-blue-600 flex items-center justify-center mx-auto mb-4">
                        <i class="fa-solid fa-arrows-spin text-xl"></i>
                    </div>
                    <h4 id="recurrenceModalTitle" class="text-base font-extrabold text-slate-800 mb-2">반복 일정 수정</h4>
                    <p id="recurrenceModalDesc" class="text-xs text-slate-500 mb-6 leading-relaxed">이 일정은 반복되는 모임의 일부입니다.<br>어떤 일정을 변경하시겠습니까?</p>
                    <div class="space-y-2.5">
                        <button id="recurrenceActionSingle" type="button" class="w-full bg-slate-800 hover:bg-slate-900 text-white font-bold py-3 rounded-xl text-sm transition-all duration-150 active:scale-[0.98]">이 일정만 적용</button>
                        <button id="recurrenceActionAll" type="button" class="w-full bg-blue-600 hover:bg-blue-700 text-white font-black py-3 rounded-xl text-sm transition-all duration-150 active:scale-[0.98]">전체 일정 적용</button>
                        <button id="recurrenceActionCancel" type="button" class="w-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-400 font-bold py-2.5 rounded-xl text-xs transition-all duration-150">취소</button>
                    </div>
                </div>
            </div>
        </div>
        `;
        document.body.insertAdjacentHTML('beforeend', recConfirmHTML);
    }
}

// ===== 기록 수정/등록 팝업 모드 (달력 화면, 아이패드 출석·간증 입력 편의) =====
// 달력(index.html)에서만: 우측 450px 슬라이드 패널 대신 화면 중앙의 큰 팝업으로 표시한다.
// 상세보기 패널(meetingDetailPanel)은 기존 슬라이드 그대로 두고, 편집 모달(meetingModal)이 열려 있을 때만 적용.
function initMeetingPopupMode() {
    const p = window.location.pathname;
    const isCalendarPage = (p === '/' || p.endsWith('/index.html'));
    if (!isCalendarPage) return;
    const container = document.getElementById('meetingPanelsContainer');
    const modal = document.getElementById('meetingModal');
    if (!container || !modal || container._popupModeBound) return;
    container._popupModeBound = true;

    if (!document.getElementById('meetingPopupModeStyle')) {
        const st = document.createElement('style');
        st.id = 'meetingPopupModeStyle';
        st.textContent = `
            #meetingPanelsContainer.meeting-popup-mode:not(.hidden) {
                position: fixed !important; inset: 0 !important; width: 100% !important; height: 100% !important;
                transform: none !important; transition: none !important;
                display: flex !important; align-items: center; justify-content: center;
                padding: 16px; border: none !important; box-shadow: none !important;
                background: rgba(15, 23, 42, 0.55) !important; backdrop-filter: blur(3px);
                z-index: 70;
            }
            #meetingPanelsContainer.meeting-popup-mode > #meetingModal {
                flex: none !important; width: min(860px, 94vw); height: min(90vh, 860px);
                background: #ffffff; border-radius: 20px; overflow: hidden;
                box-shadow: 0 25px 60px rgba(0, 0, 0, 0.35);
            }
            .dark #meetingPanelsContainer.meeting-popup-mode > #meetingModal { background: #131B2E; }
            #meetingPanelsContainer.meeting-popup-mode #attendanceList .grid-cols-5 {
                grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px;
            }
            #meetingPanelsContainer.meeting-popup-mode #attendanceList .attend-chip {
                min-height: 36px; border-radius: 10px; padding: 6px 8px;
            }
            #meetingPanelsContainer.meeting-popup-mode #attendanceList .att-name { font-size: 13px; }
            #meetingPanelsContainer.meeting-popup-mode #attendanceList { max-height: none !important; }
            #meetingPanelsContainer.meeting-popup-mode #testimonyPanel { padding: 12px 18px 10px; }
            #meetingPanelsContainer.meeting-popup-mode #testimonyPanelInput { font-size: 14px; line-height: 1.55; }
            body:has(#meetingPanelsContainer:not(.hidden)) #aiAssistantFab {
                opacity: 0; pointer-events: none; transform: scale(0.85);
            }
            @media (max-width: 640px) {
                #meetingPanelsContainer.meeting-popup-mode:not(.hidden) { padding: 0; }
                #meetingPanelsContainer.meeting-popup-mode > #meetingModal {
                    width: 100vw; height: 100vh; border-radius: 0;
                }
                #meetingPanelsContainer.meeting-popup-mode #attendanceList .grid-cols-5 {
                    grid-template-columns: repeat(4, minmax(0, 1fr));
                }
            }
        `;
        document.head.appendChild(st);
    }

    const sync = () => {
        container.classList.toggle('meeting-popup-mode', !modal.classList.contains('hidden'));
    };
    new MutationObserver(sync).observe(modal, { attributes: true, attributeFilter: ['class'] });
    sync();

    // 팝업 바깥(어두운 배경) 클릭 시 닫기 — 저장 안 된 변경이 있으면 기존 확인창이 뜬다
    container.addEventListener('click', (e) => {
        if (e.target === container && container.classList.contains('meeting-popup-mode')) {
            const cancelBtn = document.getElementById('cancelMeeting');
            if (cancelBtn) cancelBtn.click();
        }
    });
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initMeetingPopupMode);
} else {
    initMeetingPopupMode();
}

// Helpers
async function fetchChurches() { const res = await fetch('/api/churches/all'); return await res.json(); }

// 페이지 로드 즉시 전체 교회 목록을 전역 캐시에 미리 로드 (타이밍 문제 근본 해결)
window.__allChurchesCache = [];
(async () => {
    try {
        const data = await fetchChurches();
        window.__allChurchesCache = data || [];
        console.log('[DEBUG][INIT] 교회 전역 캐시 사전 로드 완료. 개수:', window.__allChurchesCache.length);
    } catch (e) {
        console.error('[DEBUG][INIT] 교회 전역 캐시 로드 실패:', e);
    }
})();

// Render sermon tags list inside meetingModal
function renderSermonTagBadges() {
    const list = document.getElementById('sermonTagBadgesList');
    if (!list) return;
    list.innerHTML = currentSermonTagsList.map((t, idx) => `
        <span class="px-2 py-1 bg-blue-100 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 rounded text-[11px] font-bold flex items-center gap-1">
            #${t}
            <button type="button" onclick="removeSermonTag(${idx})" class="text-red-500 hover:text-red-700 font-black cursor-pointer text-[10px]">✕</button>
        </span>
    `).join('');
}

window.removeSermonTag = function(idx) {
    currentSermonTagsList.splice(idx, 1);
    renderSermonTagBadges();
};

function renderExtras() {
    const list = document.getElementById('extraAttendanceList');
    if (!list) return;
    if (!extraAttendees.length) { list.innerHTML = '<p class="text-gray-400 italic text-xs text-center py-4 bg-slate-50/50 dark:bg-slate-900/30 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 dark:text-slate-500">없음</p>'; return; }
    const EX_CHECK_SVG = `<svg class="w-2.5 h-2.5 text-emerald-600" fill="currentColor" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd"/></svg>`;
    list.innerHTML = extraAttendees.map(m => {
        const isP = !!m.is_present;
        const test = (m.testimony_snapshot || '').replace(/"/g, '&quot;');
        const chipCls = isP
            ? 'bg-emerald-600 border-emerald-600 text-white'
            : 'bg-white dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300';
        const dotCls = isP ? 'bg-white border-white' : 'border-slate-300 dark:border-slate-600 opacity-50';
        const distCls = isP ? 'bg-emerald-500/70 text-emerald-50' : 'bg-slate-100 dark:bg-slate-700 text-slate-400 dark:text-slate-500';
        return `<div class="attendance-row mb-1" data-id="${m.id}" data-present="${isP}" data-extra="true">
            <div class="flex items-center gap-2">
                <button type="button" class="attend-chip flex-1 flex items-center gap-2.5 px-3 py-2.5 rounded-xl border-2 transition-all duration-150 active:scale-[0.98] ${chipCls}">
                    <span class="attend-dot w-4 h-4 rounded-full border-2 flex-shrink-0 flex items-center justify-center ${dotCls}">${isP ? EX_CHECK_SVG : ''}</span>
                    <span class="font-extrabold text-sm flex-1 text-left">${m.name}</span>
                    <span class="attend-district text-[10px] font-bold px-2 py-0.5 rounded-lg ${distCls}">${m.district || ''}</span>
                </button>
                <button type="button" class="w-9 h-9 flex items-center justify-center rounded-xl bg-red-50 dark:bg-red-950/20 text-red-400 hover:bg-red-100 dark:hover:bg-red-900/30 border border-red-100 dark:border-red-900/30 transition-all flex-shrink-0" onclick="removeExtra(${m.id})">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
                </button>
            </div>
            <div class="testimony-wrap ${isP ? '' : 'hidden'} px-1 pt-1.5 pb-0.5">
                <input type="text" class="testimony-input w-full border border-slate-200 dark:border-slate-700/60 rounded-xl px-3 py-1.5 text-xs text-slate-800 dark:text-slate-100 bg-white dark:bg-[#1b253b] focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:focus:ring-blue-500/30 focus:border-blue-500" placeholder="간증/기록 입력..." value="${test}">
            </div>
        </div>`;
    }).join('');
    // 추가인원 칩 클릭 토글
    list.onclick = (e) => {
        if (e.target.closest('button[onclick]')) return; // 삭제 버튼 제외
        const chip = e.target.closest('.attend-chip');
        if (!chip) return;
        const row = chip.closest('.attendance-row');
        const nowPresent = row.dataset.present !== 'true';
        row.dataset.present = String(nowPresent);
        const dot = chip.querySelector('.attend-dot');
        const dist = chip.querySelector('.attend-district');
        const wrap = row.querySelector('.testimony-wrap');
        const EX_SVG = `<svg class="w-2.5 h-2.5 text-emerald-600" fill="currentColor" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd"/></svg>`;
        if (nowPresent) {
            chip.classList.remove('bg-white', 'border-slate-200', 'text-slate-700');
            chip.classList.add('bg-emerald-600', 'border-emerald-600', 'text-white');
            dot.classList.remove('border-slate-300', 'opacity-50');
            dot.classList.add('bg-white', 'border-white');
            dot.innerHTML = EX_SVG;
            dist.classList.remove('bg-slate-100', 'text-slate-400');
            dist.classList.add('bg-emerald-500/70', 'text-emerald-50');
            wrap.classList.remove('hidden');
        } else {
            chip.classList.remove('bg-emerald-600', 'border-emerald-600', 'text-white');
            chip.classList.add('bg-white', 'border-slate-200', 'text-slate-700');
            dot.classList.remove('bg-white', 'border-white');
            dot.classList.add('border-slate-300', 'opacity-50');
            dot.innerHTML = '';
            dist.classList.remove('bg-emerald-500/70', 'text-emerald-50');
            dist.classList.add('bg-slate-100', 'text-slate-400');
            wrap.classList.add('hidden');
        }
    };
}

window.removeExtra = (id) => { extraAttendees = extraAttendees.filter(x => x.id !== id); renderExtras(); };

function updateSermonTagActiveState(tagVal) {
    const tags = document.querySelectorAll('.sermon-tag');
    let matched = false;
    
    tags.forEach(tag => {
        const val = tag.getAttribute('data-value');
        if (val !== '직접입력' && val === tagVal) {
            tag.classList.remove('bg-slate-100', 'text-slate-800');
            tag.classList.add('bg-blue-600', 'text-white', 'border-blue-600');
            matched = true;
        } else {
            tag.classList.remove('bg-blue-600', 'text-white', 'border-blue-600');
            tag.classList.add('bg-slate-100', 'text-slate-800');
        }
    });

    const directInputTag = Array.from(tags).find(t => t.getAttribute('data-value') === '직접입력');
    const directTagField = document.getElementById('directSermonTagField');
    const directTagInput = document.getElementById('directSermonTag');

    if (directInputTag) {
        if (tagVal === '직접입력' || (!matched && tagVal && tagVal.trim() !== '')) {
            directInputTag.classList.remove('bg-slate-100', 'text-slate-800');
            directInputTag.classList.add('bg-blue-600', 'text-white', 'border-blue-600');
            if (directTagField) directTagField.classList.remove('hidden');
            if (directTagInput && tagVal !== '직접입력') directTagInput.value = tagVal;
        } else {
            directInputTag.classList.remove('bg-blue-600', 'text-white', 'border-blue-600');
            directInputTag.classList.add('bg-slate-100', 'text-slate-800');
            if (directTagField) directTagField.classList.add('hidden');
            if (directTagInput && !tagVal) directTagInput.value = '';
        }
    }
}

// 개인상담 패널 프리셋 태그 (모듈 스코프 — resetCounselingPanel/openMeetingModal 등 어디서든 호출 가능)
let MODAL_MEMBER_PRESET_TAGS = ['전도상담','구원확신/의심','진로','이성','죄','자녀','부부관계','가족','성경질문','이단','직장생활','결혼','신앙생활'];
let MODAL_EVANGELISM_PRESET_TAGS = ['전도상담', '성경', '인생', '하나님', '1일차 전체', '2일차 전체', '3일차 전체', '4일차 전체', '성경강연회', '구원'];

async function syncEditorPresetTags() {
    if (window.CounselingTagManager) {
        try {
            const mTags = await window.CounselingTagManager.getMemberTags();
            const eTags = await window.CounselingTagManager.getEvangelismTags();
            if (Array.isArray(mTags) && mTags.length > 0) MODAL_MEMBER_PRESET_TAGS = mTags;
            if (Array.isArray(eTags) && eTags.length > 0) MODAL_EVANGELISM_PRESET_TAGS = eTags;
        } catch (e) {
            console.warn('[MEETING EDITOR] syncEditorPresetTags error:', e);
        }
    }
}

function updateModalPresetTags(status) {
    const container = document.getElementById('modalCounselTagBtns');
    if (!container) return;

    container.querySelectorAll('.mcounsel-tag-btn:not(.custom-counsel-tag)').forEach(b => b.remove());

    const isEv = (status === 'evangelism');
    const tags = isEv
        ? (window.CounselingTagManager?.cache?.evangelismTags || MODAL_EVANGELISM_PRESET_TAGS)
        : (window.CounselingTagManager?.cache?.memberTags || MODAL_MEMBER_PRESET_TAGS);

    const borderCls = isEv
        ? 'border-orange-200 dark:border-orange-800/60 text-orange-600 dark:text-orange-400 hover:bg-orange-500 hover:text-white hover:border-orange-500'
        : 'border-indigo-200 dark:border-indigo-800/60 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-650 hover:text-white hover:border-indigo-650';

    const fragment = document.createDocumentFragment();
    tags.forEach(t => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.dataset.tag = t;
        btn.className = `mcounsel-tag-btn px-2.5 py-1 rounded-lg text-[11px] font-bold border bg-white dark:bg-slate-800 transition-all cursor-pointer ${borderCls}`;
        btn.textContent = '#' + t;
        fragment.appendChild(btn);
    });

    container.insertBefore(fragment, container.firstChild);

    if (typeof renderModalCounselTags === 'function') {
        renderModalCounselTags();
    }
}

// 태그 프리셋 변경 시 실시간 반영 이벤트 리스너 등록
window.addEventListener('counselingTagsUpdated', (e) => {
    if (e.detail?.memberTags) MODAL_MEMBER_PRESET_TAGS = e.detail.memberTags;
    if (e.detail?.evangelismTags) MODAL_EVANGELISM_PRESET_TAGS = e.detail.evangelismTags;
    const curStatus = document.getElementById('modalCounselingMemberStatus')?.value || 'member';
    updateModalPresetTags(curStatus);
});

// 초기화 시 비동기로 태그 프리셋 동기화
if (typeof window !== 'undefined') {
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            syncEditorPresetTags().then(() => {
                const curStatus = document.getElementById('modalCounselingMemberStatus')?.value || 'member';
                updateModalPresetTags(curStatus);
            });
        });
    } else {
        syncEditorPresetTags().then(() => {
            const curStatus = document.getElementById('modalCounselingMemberStatus')?.value || 'member';
            updateModalPresetTags(curStatus);
        });
    }
}

// Bind all events inside meetingModal. Only run once.
function bindEditorEvents() {
    const modal = document.getElementById('meetingModal');
    if (!modal || modal._eventsBound) return;
    
    // Close / Cancel modal
    const closeBtn = document.getElementById('closeModal');
    const cancelBtn = document.getElementById('cancelMeeting');
    const handleClose = () => {
        if (window.attConfirmDiscardIfDirty && !window.attConfirmDiscardIfDirty()) return;
        modal.classList.add('hidden');
        const detailPanel = document.getElementById('meetingDetailPanel');
        if (detailPanel) detailPanel.classList.remove('hidden');
    };
    if (closeBtn) closeBtn.onclick = handleClose;
    if (cancelBtn) cancelBtn.onclick = handleClose;

    // Recurrence handler
    const recurrenceSelect = document.getElementById('meetingRecurrence');
    const recEndDateField = document.getElementById('recurrenceEndDateField');
    if (recurrenceSelect && recEndDateField) {
        recurrenceSelect.addEventListener('change', (e) => {
            if (e.target.value !== 'none') {
                recEndDateField.classList.remove('hidden');
                if (!document.getElementById('meetingRecurrenceEndDate').value) {
                    const startDateVal = document.getElementById('meetingDate').value;
                    if (startDateVal) {
                        const d = new Date(startDateVal);
                        d.setMonth(d.getMonth() + 3);
                        document.getElementById('meetingRecurrenceEndDate').value = d.toISOString().split('T')[0];
                    }
                }
            } else {
                recEndDateField.classList.add('hidden');
                document.getElementById('meetingRecurrenceEndDate').value = '';
            }
        });
    }

    // Sermon tagbadges inputs
    const tagsInput = document.getElementById('meetingSermonTags');
    const tagsContainer = document.getElementById('sermonTagsContainer');
    if (tagsContainer && tagsInput) {
        tagsContainer.onclick = (e) => {
            // ✕ 버튼(removeSermonTag) 클릭 시 전파 차단 — focus() 호출 방지
            if (e.target.closest('button[onclick^="removeSermonTag"]')) return;
            if (e.target === tagsContainer || e.target === document.getElementById('sermonTagBadgesList')) {
                tagsInput.focus();
            }
        };
        function flushTagInput() {
            const tagVal = tagsInput.value.replace(/[#,\s]/g, '').trim();
            if (tagVal && !currentSermonTagsList.includes(tagVal)) {
                currentSermonTagsList.push(tagVal);
                tagsInput.value = '';
                renderSermonTagBadges();
            } else if (tagVal) {
                tagsInput.value = '';
            }
        }
        tagsInput.onkeydown = (e) => {
            if (e.key === 'Enter' || e.key === ',' || e.key === ' ') {
                e.preventDefault();
                flushTagInput();
            } else if (e.key === 'Backspace' && !tagsInput.value) {
                currentSermonTagsList.pop();
                renderSermonTagBadges();
            }
        };
        tagsInput.addEventListener('keyup', (e) => {
            if (e.key === 'Enter' || e.key === ',') {
                flushTagInput();
            }
        });
        let _tagBlurSkip = false;
        tagsInput.addEventListener('blur', () => {
            if (_tagBlurSkip) { _tagBlurSkip = false; return; }
            flushTagInput();
        });
        // ✕ 버튼 mousedown 시 blur가 먼저 발생하는 것 방지
        tagsContainer.addEventListener('mousedown', (e) => {
            if (e.target.closest('button[onclick^="removeSermonTag"]')) {
                _tagBlurSkip = true;
            }
        });
    }

    // 개인상담 패널 이벤트 바인딩
    // 이름 자동완성
    const modalNameInput = document.getElementById('modalCounselingName');
    const modalSuggestions = document.getElementById('modalCounselingSuggestions');
    const modalMemberIdInput = document.getElementById('modalCounselingMemberId');
    if (modalNameInput && modalSuggestions) {
        modalNameInput.addEventListener('input', async () => {
            const val = modalNameInput.value.trim();
            if (val.length < 1) { modalSuggestions.classList.add('hidden'); modalMemberIdInput.value = ''; return; }
            try {
                const res = await fetch(`/api/members/search?q=${encodeURIComponent(val)}&status=active&member_status=all`);
                const list = await res.json();
                if (!list.length) { modalSuggestions.classList.add('hidden'); return; }
                modalSuggestions.innerHTML = list.slice(0, 8).map(m => `
                    <div class="px-3 py-2.5 cursor-pointer hover:bg-indigo-50 dark:hover:bg-indigo-950/30 text-sm font-bold text-slate-700 dark:text-slate-200 flex items-center justify-between"
                        data-id="${m.id}" data-name="${m.name}" data-category="${m.category || ''}" data-bs="${m.bs || ''}" data-member-status="${m.member_status || 'member'}">
                        <span>${m.name}</span>
                        <span class="text-[10px] text-slate-400 font-normal">${m.category || ''} ${m.district || ''}</span>
                    </div>`).join('');
                modalSuggestions.classList.remove('hidden');
            } catch(e) { modalSuggestions.classList.add('hidden'); }
        });
        modalSuggestions.addEventListener('click', (e) => {
            const item = e.target.closest('[data-id]');
            if (!item) return;
            modalNameInput.value = item.dataset.name;
            modalMemberIdInput.value = item.dataset.id;
            modalSuggestions.classList.add('hidden');
            // 소속/성별 자동 세팅
            if (item.dataset.category) {
                document.getElementById('modalCounselingCategory').value = item.dataset.category;
                document.querySelectorAll('.modal-cat-btn').forEach(b => {
                    const isActive = b.dataset.val === item.dataset.category;
                    b.classList.toggle('bg-indigo-600', isActive);
                    b.classList.toggle('text-white', isActive);
                    b.classList.toggle('border-indigo-600', isActive);
                    b.classList.toggle('bg-white', !isActive);
                    b.classList.toggle('dark:bg-slate-700', !isActive);
                    b.classList.toggle('text-slate-600', !isActive);
                    b.classList.toggle('dark:text-slate-300', !isActive);
                });
            }
            if (item.dataset.bs) {
                document.getElementById('modalCounselingBs').value = item.dataset.bs;
                document.querySelectorAll('.modal-bs-btn').forEach(b => {
                    const isActive = b.dataset.val === item.dataset.bs;
                    const isBrother = b.dataset.val === 'B';
                    b.classList.toggle('bg-blue-600', isActive && isBrother);
                    b.classList.toggle('bg-pink-500', isActive && !isBrother);
                    b.classList.toggle('text-white', isActive);
                    b.classList.toggle('border-blue-600', isActive && isBrother);
                    b.classList.toggle('border-pink-500', isActive && !isBrother);
                    b.classList.toggle('bg-white', !isActive);
                    b.classList.toggle('dark:bg-slate-700', !isActive);
                    b.classList.toggle('text-slate-600', !isActive);
                    b.classList.toggle('dark:text-slate-300', !isActive);
                });
            }
            if (item.dataset.memberStatus) {
                const val = item.dataset.memberStatus;
                // [2026-09-01] 이 간단 등록 패널(#counselingPanel, 메인화면 "신규 일정 등록"에서
                // 구분=개인상담일 때)에는 성도/전도대상을 표시하는 #modalCounselingMemberStatus
                // 히든 필드와 .modal-status-btn 버튼이 애초에 이 화면에 존재하지 않는다(상담관리
                // 화면의 더 완전한 등록 모달에만 있음). 그런데도 여기서 무조건 값을 채우려다 보니
                // 민공기님처럼 전도대상으로 등록된 분을 자동완성에서 선택할 때마다
                // "Cannot set properties of null" 오류로 등록 자체가 막혔었다.
                // 이 화면엔 원래 그 UI가 없으므로, 있으면 채우고 없으면 조용히 건너뛰도록 방어한다.
                // (선택한 분은 이미 DB에 있는 기존 성도/전도대상이라 member_id로 저장되고, 서버가
                // 기존 기록의 성도/전도대상 상태를 그대로 사용하므로 저장 자체엔 문제가 없다.)
                const memberStatusInput = document.getElementById('modalCounselingMemberStatus');
                if (memberStatusInput) memberStatusInput.value = val;
                document.querySelectorAll('.modal-status-btn').forEach(b => {
                    const isActive = b.dataset.val === val;
                    b.className = `modal-status-btn flex-1 py-1 rounded-lg text-[11px] font-bold border transition-all text-center ${
                        isActive
                            ? (val === 'member' ? 'bg-emerald-50 border-emerald-400 text-emerald-700 dark:bg-emerald-950/30 dark:border-emerald-800/60 dark:text-emerald-400 ring-2 ring-offset-1 ring-emerald-400' : 'bg-orange-50 border-orange-400 text-orange-700 dark:bg-orange-950/30 dark:border-orange-800/60 dark:text-orange-400 ring-2 ring-offset-1 ring-orange-400')
                            : 'bg-white border-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-350'
                    }`;
                });
                const isEv = val === 'evangelism';
                const bsLabel = document.getElementById('modalBsLabel');
                if (bsLabel) bsLabel.textContent = isEv ? '성별(남자/여자)' : '성별(형제/자매)';
                document.querySelectorAll('.modal-bs-btn').forEach(b => {
                    const bVal = b.dataset.val;
                    if (bVal === 'B') b.textContent = isEv ? '남자' : '형제';
                    if (bVal === 'S') b.textContent = isEv ? '여자' : '자매';
                });
                if (typeof updateModalPresetTags === 'function') updateModalPresetTags(val);
            }
        });
        document.addEventListener('click', (e) => {
            if (!modalNameInput.contains(e.target) && !modalSuggestions.contains(e.target)) {
                modalSuggestions.classList.add('hidden');
            }
        });
    }

    // 소속 버튼
    document.getElementById('modalCategoryBtns')?.addEventListener('click', (e) => {
        const btn = e.target.closest('.modal-cat-btn');
        if (!btn) return;
        const val = btn.dataset.val;
        document.getElementById('modalCounselingCategory').value = val;
        document.querySelectorAll('.modal-cat-btn').forEach(b => {
            const isActive = b.dataset.val === val;
            b.classList.toggle('bg-indigo-600', isActive);
            b.classList.toggle('text-white', isActive);
            b.classList.toggle('border-indigo-600', isActive);
            b.classList.toggle('bg-white', !isActive);
            b.classList.toggle('dark:bg-slate-700', !isActive);
            b.classList.toggle('text-slate-600', !isActive);
            b.classList.toggle('dark:text-slate-300', !isActive);
        });
    });

    // 성별 버튼
    document.getElementById('modalBsBtns')?.addEventListener('click', (e) => {
        const btn = e.target.closest('.modal-bs-btn');
        if (!btn) return;
        const val = btn.dataset.val;
        document.getElementById('modalCounselingBs').value = val;
        document.querySelectorAll('.modal-bs-btn').forEach(b => {
            const isActive = b.dataset.val === val;
            const isBrother = b.dataset.val === 'B';
            b.classList.toggle('bg-blue-600', isActive && isBrother);
            b.classList.toggle('bg-pink-500', isActive && !isBrother);
            b.classList.toggle('text-white', isActive);
            b.classList.toggle('border-blue-600', isActive && isBrother);
            b.classList.toggle('border-pink-500', isActive && !isBrother);
            b.classList.toggle('bg-white', !isActive);
            b.classList.toggle('dark:bg-slate-700', !isActive);
            b.classList.toggle('text-slate-600', !isActive);
            b.classList.toggle('dark:text-slate-300', !isActive);
        });
    });

    // 상담 방식 버튼 (대면/전화)
    document.getElementById('modalCounselMethodBtns')?.addEventListener('click', (e) => {
        const btn = e.target.closest('.modal-method-btn');
        if (!btn) return;
        const val = btn.dataset.val;
        document.getElementById('modalCounselingMethod').value = val;
        document.querySelectorAll('.modal-method-btn').forEach(b => {
            const isActive = b.dataset.val === val;
            b.classList.toggle('bg-indigo-600', isActive);
            b.classList.toggle('border-indigo-500', isActive);
            b.classList.toggle('text-white', isActive);
            b.classList.toggle('bg-white', !isActive);
            b.classList.toggle('dark:bg-slate-700', !isActive);
            b.classList.toggle('text-slate-600', !isActive);
            b.classList.toggle('dark:text-slate-300', !isActive);
            b.classList.toggle('border-slate-200', !isActive);
            b.classList.toggle('dark:border-slate-600', !isActive);
        });
    });

    // 익명 체크박스
    document.getElementById('modalAnonymousCheck')?.addEventListener('change', (e) => {
        const nameInput = document.getElementById('modalCounselingName');
        const sugg = document.getElementById('modalCounselingSuggestions');
        if (!nameInput) return;
        if (e.target.checked) {
            nameInput.value = '익명';
            nameInput.disabled = true;
            nameInput.classList.add('opacity-50', 'cursor-not-allowed');
            if (sugg) sugg.classList.add('hidden');
        } else {
            nameInput.value = '';
            nameInput.disabled = false;
            nameInput.classList.remove('opacity-50', 'cursor-not-allowed');
        }
    });

    // 성도/전도대상 구분 토글
    document.getElementById('modalMemberStatusBtns')?.addEventListener('click', (e) => {
        const btn = e.target.closest('.modal-status-btn');
        if (!btn) return;
        const val = btn.dataset.val;
        document.getElementById('modalCounselingMemberStatus').value = val;
        document.querySelectorAll('.modal-status-btn').forEach(b => {
            const isActive = b.dataset.val === val;
            b.className = `modal-status-btn flex-1 py-1 rounded-lg text-[11px] font-bold border transition-all text-center ${
                isActive 
                    ? (val === 'member' ? 'bg-emerald-50 border-emerald-400 text-emerald-700 dark:bg-emerald-950/30 dark:border-emerald-800/60 dark:text-emerald-400 ring-2 ring-offset-1 ring-emerald-400' : 'bg-orange-50 border-orange-400 text-orange-700 dark:bg-orange-950/30 dark:border-orange-800/60 dark:text-orange-400 ring-2 ring-offset-1 ring-orange-400')
                    : 'bg-white border-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-350'
            }`;
        });
        
        const isEv = val === 'evangelism';
        const bsLabel = document.getElementById('modalBsLabel');
        if (bsLabel) bsLabel.textContent = isEv ? '성별(남자/여자)' : '성별(형제/자매)';
        document.querySelectorAll('.modal-bs-btn').forEach(b => {
            const bVal = b.dataset.val;
            if (bVal === 'B') b.textContent = isEv ? '남자' : '형제';
            if (bVal === 'S') b.textContent = isEv ? '여자' : '자매';
        });

        updateModalPresetTags(val);
        const hiddenInput = document.getElementById('modalCounselingTags');
        if (hiddenInput) hiddenInput.value = '';
        renderModalCounselTags();
    });

    // --- 상담 태그 프리셋 버튼 ---
    document.getElementById('modalCounselTagBtns')?.addEventListener('click', (e) => {
        // × 삭제 버튼 처리 (커스텀 태그 삭제)
        const delSpan = e.target.closest('.counsel-tag-del');
        if (delSpan) {
            e.stopPropagation();
            const tag = delSpan.dataset.deltag;
            removeCustomCounselTagFromLS(tag);
            delSpan.closest('button').remove();
            const hiddenInput = document.getElementById('modalCounselingTags');
            let tags = hiddenInput.value ? hiddenInput.value.split(/\s+/).filter(t => t.startsWith('#') && t.length > 1) : [];
            tags = tags.filter(t => t !== '#' + tag);
            hiddenInput.value = tags.join(' ');
            renderModalCounselTags();
            return;
        }
        const btn = e.target.closest('.mcounsel-tag-btn');
        if (!btn) return;
        const tag = '#' + btn.dataset.tag;
        const hiddenInput = document.getElementById('modalCounselingTags');
        let tags = hiddenInput.value ? hiddenInput.value.split(/\s+/).filter(t => t.startsWith('#') && t.length > 1) : [];
        if (tags.includes(tag)) {
            tags = tags.filter(t => t !== tag);
        } else {
            tags.push(tag);
        }
        hiddenInput.value = tags.join(' ');
        renderModalCounselTags();
    });

    // --- 커스텀 태그 관리 (localStorage) ---
    const COUNSEL_TAG_LS_KEY = 'church_counsel_custom_tags';

    function getCustomCounselTags() {
        try { return JSON.parse(localStorage.getItem(COUNSEL_TAG_LS_KEY) || '[]'); } catch { return []; }
    }
    function saveCustomCounselTagToLS(tag) {
        const tags = getCustomCounselTags();
        if (!tags.includes(tag)) { tags.push(tag); localStorage.setItem(COUNSEL_TAG_LS_KEY, JSON.stringify(tags)); }
    }
    function removeCustomCounselTagFromLS(tag) {
        localStorage.setItem(COUNSEL_TAG_LS_KEY, JSON.stringify(getCustomCounselTags().filter(t => t !== tag)));
    }
    function appendCustomCounselTagBtn(tag) {
        const container = document.getElementById('modalCounselTagBtns');
        if (!container || container.querySelector(`[data-tag="${CSS.escape(tag)}"]`)) return;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.dataset.tag = tag;
        btn.className = 'mcounsel-tag-btn custom-counsel-tag flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border border-indigo-200 dark:border-indigo-800/60 bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 transition-all';
        btn.innerHTML = `#${tag}<span class="counsel-tag-del ml-0.5 text-red-400 hover:text-red-500 font-black text-[11px] leading-none" data-deltag="${tag}">×</span>`;
        container.appendChild(btn);
    }
    function loadCustomCounselTags() {
        getCustomCounselTags().forEach(tag => appendCustomCounselTagBtn(tag));
    }

    function addModalCustomTag() {
        const input = document.getElementById('modalCounselTagInput');
        if (!input) return;
        const val = input.value.replace(/[#\s,]/g, '').trim();
        if (!val) return;
        // 프리셋으로 저장 & 버튼 추가
        saveCustomCounselTagToLS(val);
        appendCustomCounselTagBtn(val);
        // 선택 상태에도 추가
        const hiddenInput = document.getElementById('modalCounselingTags');
        let tags = hiddenInput.value ? hiddenInput.value.split(/\s+/).filter(t => t.startsWith('#') && t.length > 1) : [];
        const tag = '#' + val;
        if (!tags.includes(tag)) tags.push(tag);
        hiddenInput.value = tags.join(' ');
        input.value = '';
        renderModalCounselTags();
    }
    document.getElementById('modalAddCounselTag')?.addEventListener('click', addModalCustomTag);
    document.getElementById('modalCounselTagInput')?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addModalCustomTag(); }
    });

    // 저장된 커스텀 태그 초기 로드
    loadCustomCounselTags();

    // Type Change -> Load attendance
    const meetingTypeEl = document.getElementById('meetingType');
    if (meetingTypeEl) {
        meetingTypeEl.addEventListener('change', () => {
            refreshAttendanceList();
            
            const typeVal = meetingTypeEl.value || '';
            const isAllDayEvent = document.getElementById('isAllDayEvent');
            const startTimeEl = document.getElementById('meetingStartTime');
            const endTimeEl = document.getElementById('meetingEndTime');
            const endTimeField = document.getElementById('meetingEndTimeField');
            
            if (isAllDayEvent && startTimeEl && endTimeEl && endTimeField) {
                if (typeVal.includes('구역모임')) {
                    isAllDayEvent.checked = false;
                    startTimeEl.classList.remove('hidden');
                    endTimeField.classList.remove('hidden');
                    startTimeEl.value = '19:30';
                    endTimeEl.value = '21:30';
                } else if (typeVal.includes('조모임')) {
                    isAllDayEvent.checked = false;
                    startTimeEl.classList.remove('hidden');
                    endTimeField.classList.remove('hidden');
                    startTimeEl.value = '10:30';
                    endTimeEl.value = '14:00';
                }
            }
        });
    }

    // All day checkbox
    const isAllDayEvent = document.getElementById('isAllDayEvent');
    const startTimeEl = document.getElementById('meetingStartTime');
    const endTimeEl = document.getElementById('meetingEndTime');
    const endTimeField = document.getElementById('meetingEndTimeField');
    if (isAllDayEvent && startTimeEl && endTimeEl && endTimeField) {
        isAllDayEvent.addEventListener('change', (e) => {
            if (e.target.checked) {
                startTimeEl.classList.add('hidden');
                endTimeField.classList.add('hidden');
                startTimeEl.value = '';
                endTimeEl.value = '';
            } else {
                startTimeEl.classList.remove('hidden');
                endTimeField.classList.remove('hidden');
                startTimeEl.value = '09:00';
                endTimeEl.value = '10:00';
            }
        });

        startTimeEl.addEventListener('change', (e) => {
            const val = e.target.value;
            if (val) {
                const [h, m] = val.split(':').map(Number);
                const nextHour = (h + 1) % 24;
                endTimeEl.value = `${String(nextHour).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
            }
        });
    }

    // Same day / end date binding
    const isSameDayEvent = document.getElementById('isSameDayEvent');
    const meetingEndDate = document.getElementById('meetingEndDate');
    const meetingDate = document.getElementById('meetingDate');
    if (isSameDayEvent && meetingEndDate && meetingDate) {
        const updateEndDateState = () => {
            if (isSameDayEvent.checked) {
                meetingEndDate.value = meetingDate.value;
                meetingEndDate.disabled = true;
                meetingEndDate.classList.add('bg-gray-100', 'text-gray-400', 'cursor-not-allowed');
            } else {
                meetingEndDate.disabled = false;
                meetingEndDate.classList.remove('bg-gray-100', 'text-gray-400', 'cursor-not-allowed');
            }
        };
        isSameDayEvent.onchange = updateEndDateState;
        meetingDate.oninput = updateEndDateState;
        meetingDate.addEventListener('change', () => {
            if (typeof refreshAttendanceList === 'function') {
                refreshAttendanceList();
            }
        });
    }

    // External church search
    const churchSearchInput = document.getElementById('churchSearchInput');
    const churchSearchResults = document.getElementById('churchSearchResults');
    const clearSelectedChurch = document.getElementById('clearSelectedChurch');
    if (churchSearchInput && churchSearchResults && clearSelectedChurch) {
        let allChurches = [];
        console.log('[DEBUG] 외부 교회 목록 조회 API 호출 시도...');
        // 초기 로드 시도 (실패해도 oninput에서 직접 fetch하므로 괜찮음)
        fetchChurches().then(data => { allChurches = data || []; }).catch(() => {});

        let churchSearchTimer = null;
        churchSearchInput.oninput = () => {
            const val = churchSearchInput.value.trim();
            if (!val) {
                churchSearchResults.innerHTML = '';
                churchSearchResults.classList.add('hidden');
                return;
            }

            clearTimeout(churchSearchTimer);
            churchSearchTimer = setTimeout(async () => {
                // 캐시 또는 전역 캐시에 데이터가 있으면 사용, 없으면 API 직접 호출
                let churches = (window.__allChurchesCache && window.__allChurchesCache.length > 0)
                    ? window.__allChurchesCache
                    : allChurches;

                if (!churches || churches.length === 0) {
                    try {
                        const res = await fetch('/api/churches/all');
                        churches = await res.json();
                        window.__allChurchesCache = churches;
                        allChurches = churches;
                    } catch (e) {
                        churches = [];
                    }
                }

                const keyword = val.trim().toLowerCase();
                const filtered = (churches || []).filter(c => c.name && c.name.toLowerCase().includes(keyword));

                if (filtered.length === 0) {
                    churchSearchResults.innerHTML = '<div class="p-2 text-xs text-gray-500 italic">검색 결과가 없습니다.</div>';
                    churchSearchResults.classList.remove('hidden');
                    return;
                }

                churchSearchResults.innerHTML = filtered.map(c => `
                    <div class="church-search-item p-2 hover:bg-blue-50 cursor-pointer font-bold text-sm text-gray-700 border-b border-gray-100" data-name="${c.name}">
                        ${c.name}
                    </div>
                `).join('');
                churchSearchResults.classList.remove('hidden');

                document.querySelectorAll('.church-search-item').forEach(item => {
                    item.onclick = () => {
                        selectedChurch = item.getAttribute('data-name');
                        updateSelectedChurchUI();
                        churchSearchInput.value = '';
                        churchSearchResults.innerHTML = '';
                        churchSearchResults.classList.add('hidden');
                    };
                });
            }, 200);
        };

        clearSelectedChurch.onclick = () => {
            selectedChurch = '';
            updateSelectedChurchUI();
        };

        document.addEventListener('click', (e) => {
            if (churchSearchInput && !churchSearchInput.contains(e.target) && !churchSearchResults.contains(e.target)) {
                churchSearchResults.classList.add('hidden');
            }
        });
    }

    // Bible Books autocomplete
    const bibleBooks = [
        "창세기", "출애굽기", "레위기", "민수기", "신명기", "여호수아", "사사기", "룻기", "사무엘상", "사무엘하",
        "열왕기상", "열왕기하", "역대상", "역대하", "에스라", "느헤미야", "에스더", "욥기", "시편", "잠언",
        "전도서", "아가", "이사야", "예레미야", "예레미야애가", "에스겔", "다니엘", "호세아", "요엘", "아모스",
        "오바댜", "요나", "미가", "나훔", "하박국", "스바냐", "학개", "스가랴", "말라기",
        "마태복음", "마가복음", "누가복음", "요한복음", "사도행전", "로마서", "고린도전서", "고린도후서", "갈라디아서", "에베소서",
        "빌립보서", "골로새서", "데살로니가전서", "데살로니가후서", "디모데전서", "디모데후서", "디도서", "빌레몬서", "히브리서", "야고보서",
        "베드로전서", "베드로후서", "요한1서", "요한2서", "요한3서", "유다서", "요한계시록"
    ];
    const bibleInput = document.getElementById('meetingSermonBible');
    const bibleResults = document.getElementById('meetingSermonBibleResults');
    if (bibleInput && bibleResults) {
        let currentFocus = -1;
        bibleInput.oninput = () => {
            currentFocus = -1;
            const val = bibleInput.value.trim().toLowerCase();
            if (!val) {
                bibleResults.innerHTML = '';
                bibleResults.classList.add('hidden');
                return;
            }

            const filtered = bibleBooks.filter(b => b.toLowerCase().includes(val));
            if (filtered.length === 0) {
                bibleResults.innerHTML = '<div class="p-2 text-xs text-gray-500 italic">검색 결과가 없습니다.</div>';
                bibleResults.classList.remove('hidden');
                return;
            }

            bibleResults.innerHTML = filtered.map(b => `
                <div class="bible-search-item p-2 hover:bg-blue-50 dark:hover:bg-slate-800 cursor-pointer font-bold text-sm text-gray-700 dark:text-slate-300 border-b border-gray-100 dark:border-slate-800/80" data-name="${b}">
                    ${b}
                </div>
            `).join('');
            bibleResults.classList.remove('hidden');

            document.querySelectorAll('.bible-search-item').forEach(item => {
                item.onclick = () => {
                    bibleInput.value = item.getAttribute('data-name');
                    bibleResults.innerHTML = '';
                    bibleResults.classList.add('hidden');
                };
            });
        };

        bibleInput.onkeydown = (e) => {
            const items = bibleResults.querySelectorAll('.bible-search-item');
            if (e.key === 'ArrowDown') {
                currentFocus++;
                addActive(items);
                e.preventDefault();
            } else if (e.key === 'ArrowUp') {
                currentFocus--;
                addActive(items);
                e.preventDefault();
            } else if (e.key === 'Enter') {
                e.preventDefault();
                if (currentFocus > -1) {
                    if (items && items[currentFocus]) items[currentFocus].click();
                } else if (items.length > 0) {
                    items[0].click();
                }
            }
        };

        function addActive(items) {
            if (!items) return false;
            removeActive(items);
            if (currentFocus >= items.length) currentFocus = 0;
            if (currentFocus < 0) currentFocus = (items.length - 1);
            items[currentFocus].classList.add('bg-blue-100', 'dark:bg-slate-700');
        }
        function removeActive(items) {
            for (let i = 0; i < items.length; i++) {
                items[i].classList.remove('bg-blue-100', 'dark:bg-slate-700');
            }
        }
        document.addEventListener('click', (e) => {
            if (bibleInput && !bibleInput.contains(e.target) && !bibleResults.contains(e.target)) {
                bibleResults.classList.add('hidden');
            }
        });
    }

    // 옵시디언 설교 원고 검색 & 연결 UI (제목과 별개로 DB 캐시 원고 목록에서 선택 연결)
    (function initObsidianSermonPicker() {
        const sermonSection = document.getElementById('sermonSection');
        if (!sermonSection || document.getElementById('obsidianSermonPicker')) return;

        const escObs = (v) => String(v || '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
        const extractFileFromUri = (uri) => {
            if (!uri) return '';
            const m = String(uri).match(/[?&]file=([^&]+)/);
            if (m) {
                try { return decodeURIComponent(m[1]).split('/').pop(); } catch (e) { return m[1]; }
            }
            return '';
        };

        const pickerWrap = document.createElement('div');
        pickerWrap.id = 'obsidianSermonPicker';
        pickerWrap.className = 'mt-3 pt-3 border-t border-slate-200/70 dark:border-slate-800/80';
        pickerWrap.innerHTML = `
            <div class="flex items-center justify-between mb-1">
                <label class="text-[10px] font-black text-purple-600 dark:text-purple-400 uppercase tracking-wider flex items-center gap-1">
                    <span>🟣</span> 옵시디언 설교 원고 연결
                </label>
                <span id="obsidianIndexCountBadge" class="text-[10px] font-bold text-slate-400 dark:text-slate-500"></span>
            </div>
            <input type="hidden" id="meetingObsidianUri" value="">
            <input type="hidden" id="meetingObsidianFile" value="">
            <div id="obsidianLinkedBox" class="hidden mb-2 flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800/60">
                <div class="flex items-center gap-1.5 min-w-0">
                    <span class="text-xs shrink-0">🟣</span>
                    <span id="obsidianLinkedLabel" class="text-xs font-bold text-purple-800 dark:text-purple-200 truncate"></span>
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                    <a id="obsidianLinkedOpen" href="#" target="_blank" class="px-2 py-0.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-[11px] font-black transition">열기</a>
                    <button type="button" id="obsidianUnlinkBtn" class="px-2 py-0.5 rounded-lg bg-white dark:bg-slate-800 hover:bg-red-50 text-slate-500 hover:text-red-600 border border-slate-200 dark:border-slate-700 text-[11px] font-bold transition cursor-pointer">해제</button>
                </div>
            </div>
            <div class="relative">
                <input type="text" id="obsidianSermonSearch" placeholder="원고 검색 (제목·성경·날짜·코드 예: 요한, mcs)..." class="w-full border border-slate-200 dark:border-slate-700/60 focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 rounded-xl px-3 py-2 text-xs md:text-sm font-bold bg-white dark:bg-slate-800 shadow-sm outline-none transition duration-150 dark:text-slate-100" autocomplete="off">
                <div id="obsidianSermonResults" class="absolute left-0 right-0 mt-1 max-h-56 overflow-y-auto bg-white dark:bg-[#131B2E] border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl z-50 hidden no-scrollbar"></div>
            </div>
        `;
        const memoField = document.getElementById('memoField');
        if (memoField && memoField.parentElement === sermonSection) {
            sermonSection.insertBefore(pickerWrap, memoField);
        } else {
            sermonSection.appendChild(pickerWrap);
        }

        const uriInput = document.getElementById('meetingObsidianUri');
        const fileInput = document.getElementById('meetingObsidianFile');
        const linkedBox = document.getElementById('obsidianLinkedBox');
        const linkedLabel = document.getElementById('obsidianLinkedLabel');
        const linkedOpen = document.getElementById('obsidianLinkedOpen');
        const unlinkBtn = document.getElementById('obsidianUnlinkBtn');
        const searchInput = document.getElementById('obsidianSermonSearch');
        const resultsEl = document.getElementById('obsidianSermonResults');
        const countBadge = document.getElementById('obsidianIndexCountBadge');

        window.syncObsidianPickerDisplay = function(uri, file) {
            const cleanUri = String(uri || '').trim();
            const cleanFile = String(file || '').trim() || extractFileFromUri(cleanUri);
            if (uriInput) uriInput.value = cleanUri;
            if (fileInput) fileInput.value = cleanFile;
            const modalObsidianBtn = document.getElementById('modalObsidianBtn');
            if (modalObsidianBtn) {
                if (cleanUri) {
                    modalObsidianBtn.href = cleanUri;
                    modalObsidianBtn.classList.remove('hidden');
                } else {
                    modalObsidianBtn.classList.add('hidden');
                }
            }
            if (linkedBox && linkedLabel && linkedOpen) {
                if (cleanUri) {
                    linkedLabel.textContent = cleanFile || cleanUri;
                    linkedOpen.href = cleanUri;
                    linkedBox.classList.remove('hidden');
                } else {
                    linkedLabel.textContent = '';
                    linkedOpen.href = '#';
                    linkedBox.classList.add('hidden');
                }
            }
        };

        async function loadObsidianCache() {
            if (Array.isArray(window.__obsidianSermonsCache)) return window.__obsidianSermonsCache;
            try {
                const res = await fetch('/api/obsidian/sermons');
                if (res.ok) {
                    const data = await res.json();
                    window.__obsidianSermonsCache = Array.isArray(data.sermons) ? data.sermons : [];
                    if (countBadge && window.__obsidianSermonsCache.length > 0) {
                        countBadge.textContent = `원고 ${window.__obsidianSermonsCache.length}개`;
                    }
                    return window.__obsidianSermonsCache;
                }
            } catch (e) {}
            return [];
        }

        function renderObsidianResults(list) {
            if (!resultsEl) return;
            const q = (searchInput.value || '').trim().toLowerCase();
            if (!list || list.length === 0) {
                resultsEl.innerHTML = '<div class="p-3 text-xs text-slate-500 dark:text-slate-400">캐시된 원고 목록이 없습니다. PC에서 <b>옵시디언 동기화</b>를 한 번 실행해 주세요.</div>';
                resultsEl.classList.remove('hidden');
                return;
            }
            const tokens = q.split(/\s+/).filter(Boolean);
            let matched = tokens.length === 0
                ? [...list].sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 20)
                : list.filter(s => {
                    const hay = `${s.filename || ''} ${s.title || ''} ${s.coreTitle || ''} ${s.bible || ''} ${s.bibleBook || ''} ${s.categoryCode || ''} ${s.date || ''} ${(s.tags || []).join(' ')}`.toLowerCase();
                    return tokens.every(tk => hay.includes(tk));
                }).sort((a, b) => {
                    const dateCmp = (b.date || '').localeCompare(a.date || '');
                    if (dateCmp !== 0) return dateCmp;
                    return (a.filename || '').localeCompare(b.filename || '', 'ko');
                }).slice(0, 40);

            if (matched.length === 0) {
                resultsEl.innerHTML = '<div class="p-3 text-xs text-slate-400 italic">일치하는 옵시디언 원고가 없습니다.</div>';
                resultsEl.classList.remove('hidden');
                return;
            }

            resultsEl.innerHTML = matched.map((s, idx) => {
                const displayTitle = s.coreTitle || s.title || '';
                const showSubTitle = displayTitle && s.filename && !s.filename.includes(displayTitle);
                return `
                <button type="button" class="obs-sermon-item w-full text-left px-3 py-2 hover:bg-purple-50 dark:hover:bg-purple-950/30 border-b border-slate-100 dark:border-slate-800/80 last:border-b-0 transition cursor-pointer" data-idx="${idx}">
                    <div class="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">${escObs(s.filename || s.title)}</div>
                    ${showSubTitle ? `<div class="text-[11px] font-semibold text-purple-600 dark:text-purple-400 truncate mt-0.5">${escObs(displayTitle)}</div>` : ''}
                    <div class="flex flex-wrap items-center gap-1.5 mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                        ${s.bible ? `<span class="px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 font-bold">📖 ${escObs(s.bible)}</span>` : ''}
                        ${s.date ? `<span>${escObs(s.date)}</span>` : ''}
                        ${s.categoryCode ? `<span class="uppercase font-black text-purple-600 dark:text-purple-400">${escObs(s.categoryCode)}</span>` : ''}
                    </div>
                </button>
            `;
            }).join('');
            resultsEl.classList.remove('hidden');
            resultsEl._currentMatches = matched;
        }

        if (resultsEl) {
            resultsEl.addEventListener('click', (e) => {
                const btn = e.target.closest('.obs-sermon-item');
                if (!btn) return;
                const s = (resultsEl._currentMatches || [])[Number(btn.dataset.idx)];
                if (!s) return;
                window.syncObsidianPickerDisplay(s.obsidianUri, s.filename);
                const bibleEl = document.getElementById('meetingSermonBible');
                if (bibleEl && !bibleEl.value.trim() && s.bible) bibleEl.value = s.bible;
                const sermonEl = document.getElementById('meetingSermon');
                if (sermonEl && !sermonEl.value.trim()) sermonEl.value = s.coreTitle || s.title || '';
                if (searchInput) searchInput.value = '';
                resultsEl.classList.add('hidden');
            });
        }

        if (searchInput) {
            searchInput.addEventListener('focus', async () => {
                const list = await loadObsidianCache();
                renderObsidianResults(list);
            });
            searchInput.addEventListener('input', async () => {
                const list = await loadObsidianCache();
                renderObsidianResults(list);
            });
        }
        if (unlinkBtn) {
            unlinkBtn.addEventListener('click', () => {
                window.syncObsidianPickerDisplay('', '');
            });
        }
        document.addEventListener('click', (e) => {
            if (pickerWrap && !pickerWrap.contains(e.target) && resultsEl) {
                resultsEl.classList.add('hidden');
            }
        });
    })();

    // Extra member search modal event
    const openExtraSearch = document.getElementById('openExtraMemberSearch');
    const closeExtraSearch = document.getElementById('closeExtraMemberModal');
    const extraSearchInput = document.getElementById('extraMemberSearchInput');
    const extraSearchModal = document.getElementById('extraMemberSearchModal');
    if (openExtraSearch && extraSearchModal) {
        openExtraSearch.onclick = () => extraSearchModal.classList.remove('hidden');
    }
    if (closeExtraSearch && extraSearchModal) {
        closeExtraSearch.onclick = () => extraSearchModal.classList.add('hidden');
    }
    if (extraSearchInput) {
        extraSearchInput.addEventListener('input', async (e) => {
            const q = e.target.value.trim(); if (q.length < 1) return;
            const res = await fetch(`/api/members/search?q=${encodeURIComponent(q)}&status=active`);
            const ms = await res.json();
            document.getElementById('extraSearchResults').innerHTML = ms.map(m => `<div class="p-3 bg-white dark:bg-slate-800 border dark:border-slate-700/80 rounded hover:bg-blue-50 dark:hover:bg-slate-700 cursor-pointer font-bold dark:text-slate-200" onclick="addExtraAttendee(${m.id}, '${m.name}', '${m.district}')">${m.name} (${m.district})</div>`).join('');
        });
    }

    window.addExtraAttendee = (id, name, district) => {
        if (!extraAttendees.some(x => x.id === id)) {
            extraAttendees.push({ id, name, district, is_present: true, testimony_snapshot: '' });
            renderExtras();
        }
        extraSearchModal.classList.add('hidden');
        extraSearchInput.value = '';

        // [2026-08-27] 구분="심방"인 신규 등록에서 성도 검색으로 대상자를 고르면
        // 모임 명칭에 "OOO 심방"을 자동으로 채운다. 수정 중이거나(기존 명칭 보존),
        // 사용자가 이미 모임 명칭을 직접 고쳐둔 경우에는 자동으로 덮어쓰지 않는다.
        const currentType = document.getElementById('meetingType')?.value || '';
        const titleInput = document.getElementById('meetingTitle');
        if (!currentMeetingId && currentType === '심방' && titleInput && !titleManuallyEdited) {
            titleInput.value = `${name} 심방`;
        }
    };

    // 사용자가 모임 명칭을 직접 타이핑하면, 이후로는 성도 검색으로 자동 채우지 않는다
    // (프로그램적으로 .value를 설정하는 경우엔 input 이벤트가 발생하지 않으므로 자동 채움과 충돌하지 않음)
    const titleInputEl = document.getElementById('meetingTitle');
    if (titleInputEl) {
        titleInputEl.addEventListener('input', () => { titleManuallyEdited = true; });
    }

    // Sermon preset tags click listener
    const SERMON_TAG_DEFAULT_TIMES = {
        '청년회토요교제': { start: '19:00', end: '21:30' },
        '교회학교공과': { start: '11:00', end: '11:45' },
        '시설부': { start: '09:25', end: '10:00' },
        '새신자말씀': { start: '14:00', end: '15:00' },
        '새신자부봉사자말씀': { start: '15:00', end: '16:30' }
    };
    const tagsListContainer = document.getElementById('sermonTagsList');
    if (tagsListContainer) {
        tagsListContainer.addEventListener('click', (e) => {
            const btn = e.target.closest('.sermon-tag');
            if (!btn) return;
            
            const val = btn.getAttribute('data-value');
            const directTagField = document.getElementById('directSermonTagField');
            const directTagInput = document.getElementById('directSermonTag');
            
            if (val === '직접입력') {
                if (directTagField) directTagField.classList.remove('hidden');
                if (directTagInput) {
                    directTagInput.value = '';
                    directTagInput.focus();
                }
                updateSermonTagActiveState('직접입력');
            } else {
                if (directTagField) directTagField.classList.add('hidden');
                updateSermonTagActiveState(val);
                const preset = SERMON_TAG_DEFAULT_TIMES[val];
                if (preset) {
                    const stEl = document.getElementById('meetingStartTime');
                    const etEl = document.getElementById('meetingEndTime');
                    const allDayEl = document.getElementById('isAllDayEvent');
                    if (allDayEl && allDayEl.checked) {
                        allDayEl.checked = false;
                        allDayEl.dispatchEvent(new Event('change'));
                    }
                    if (!currentMeetingId || (stEl && !stEl.value && etEl && !etEl.value)) {
                        if (stEl) stEl.value = preset.start;
                        if (etEl) etEl.value = preset.end;
                    }
                }
            }
        });
    }

    // Save action button
    const saveBtn = document.getElementById('saveMeeting');
    if (saveBtn) {
        saveBtn.onclick = handleSaveMeeting;
    }

    // Delete action button
    const deleteBtn = document.getElementById('deleteMeeting');
    if (deleteBtn) {
        deleteBtn.onclick = handleDeleteMeeting;
    }

    // ----------------------------------------------------
    // 구원 및 구역편입 연동 패널 이벤트 처리
    // ----------------------------------------------------
    const salvationCheck = document.getElementById('modalCounselingSalvationCheck');
    const assignCheck = document.getElementById('modalCounselingAssignCheck');
    const assignSubPanel = document.getElementById('modalCounselingAssignSubPanel');
    const assignParish = document.getElementById('modalCounselingAssignParish');
    const assignDistrict = document.getElementById('modalCounselingAssignDistrict');

    if (salvationCheck) {
        salvationCheck.addEventListener('change', (e) => {
            if (e.target.checked) {
                // 구원 처리 시, 성도 구분을 강제로 '성도'로 변경하고 UI 동기화
                const statusInput = document.getElementById('modalCounselingMemberStatus');
                if (statusInput) statusInput.value = 'member';
                document.querySelectorAll('.modal-status-btn').forEach(b => {
                    const isActive = b.dataset.val === 'member';
                    b.className = `modal-status-btn flex-1 py-1 rounded-lg text-[11px] font-bold border transition-all text-center ${
                        isActive 
                            ? 'bg-emerald-50 border-emerald-400 text-emerald-700 dark:bg-emerald-950/30 dark:border-emerald-800/60 dark:text-emerald-400 ring-2 ring-offset-1 ring-emerald-400'
                            : 'bg-white border-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-350'
                    }`;
                });
                const bsLabel = document.getElementById('modalBsLabel');
                if (bsLabel) bsLabel.textContent = '성별(형제/자매)';
                document.querySelectorAll('.modal-bs-btn').forEach(b => {
                    const bVal = b.dataset.val;
                    if (bVal === 'B') b.textContent = '형제';
                    if (bVal === 'S') b.textContent = '자매';
                });
            }
        });
    }

    if (assignCheck && assignSubPanel) {
        assignCheck.addEventListener('change', async (e) => {
            if (e.target.checked) {
                assignSubPanel.classList.remove('hidden');
                
                if (assignParish && assignParish.options.length === 0) {
                    try {
                        const pRes = await fetch('/api/parishes?church_id=1');
                        const parishes = await pRes.json();
                        assignParish.innerHTML = parishes.map(p => `<option value="${p.id}" data-name="${p.name}">${p.name}</option>`).join('');
                        
                        const uRes = await fetch('/api/users/default-profile');
                        const profile = await uRes.json();
                        if (profile && profile.parish) {
                            const matchedOpt = Array.from(assignParish.options).find(opt => opt.dataset.name === profile.parish);
                            if (matchedOpt) {
                                assignParish.value = matchedOpt.value;
                            }
                        }
                        
                        triggerDistrictLoad();
                    } catch (err) {
                        console.error('교구 로드 실패:', err);
                    }
                }
            } else {
                assignSubPanel.classList.add('hidden');
            }
        });

        if (assignParish) {
            assignParish.addEventListener('change', triggerDistrictLoad);
        }

        async function triggerDistrictLoad() {
            if (!assignParish.value || !assignDistrict) return;
            try {
                const dRes = await fetch(`/api/districts?parish_id=${assignParish.value}`);
                const districts = await dRes.json();
                assignDistrict.innerHTML = districts.map(d => `<option value="${d.name}">${d.name}</option>`).join('');

                const uRes = await fetch('/api/users/default-profile');
                const profile = await uRes.json();
                if (profile && profile.districts && profile.districts.length > 0) {
                    const firstDistrictName = profile.districts[0] + '구역';
                    const matchedOpt = Array.from(assignDistrict.options).find(opt => opt.value === firstDistrictName);
                    if (matchedOpt) {
                        assignDistrict.value = matchedOpt.value;
                    }
                }
            } catch (err) {
                console.error('구역 로드 실패:', err);
            }
        }
    }

    modal._eventsBound = true;
}

function updateSelectedChurchUI() {
    const container = document.getElementById('selectedChurchContainer');
    const nameSpan = document.getElementById('selectedChurchName');
    if (!container || !nameSpan) return;
    if (selectedChurch) {
        nameSpan.textContent = selectedChurch;
        container.classList.remove('hidden');
        container.classList.add('flex');
    } else {
        nameSpan.textContent = '없음';
        container.classList.add('hidden');
        container.classList.remove('flex');
    }
}

// ===== 교구전체모임(전체조모임) 대상자 공통 필터 =====
// 규칙: 강효근이 서울중앙교회 소속이면 '해당 교회 + 소속 교구' 성도가 대상,
//       다른 교회로 발령 나면 '그 교회 전체' 성도가 대상.
// 이 필터로 상담으로만 등록된 인원(익명, 타교회, '교회정보없음' 등)은 자연스럽게 제외된다.
// (app.js / meeting_dashboard.js / sermon_history.js 에서 공유)
//
// snapshot 인자: 기존 모임을 다시 열람/수정할 때는 그 모임에 저장된
// { church: leader_church_snapshot, parish: leader_parish_snapshot }를 넘겨서,
// "지금" admin_settings가 아니라 "그 모임이 만들어졌을 때" 소속 기준으로 대상자를 계산한다.
// (발령으로 관리자 소속이 바뀌어도 과거 모임의 대상자 명단이 흔들리지 않도록 하기 위함)
// 신규 모임을 만드는 중이라 아직 스냅샷이 없으면 인자를 생략 — 현재 admin_settings를 그대로 사용한다.
window.applyParishWideTargetFilter = async function(targetParams, snapshot) {
    try {
        let prof = null;
        if (snapshot && snapshot.church) {
            prof = snapshot;
        } else {
            const profRes = await fetch('/api/users/default-profile');
            prof = profRes.ok ? await profRes.json() : null;
        }
        if (!prof || !prof.church) return;
        targetParams.append('church', prof.church);
        if (prof.church.trim() === '서울중앙교회' && prof.parish) {
            targetParams.append('parish', prof.parish);
        }
    } catch (e) {
        console.warn('default-profile 조회 실패 (교구전체모임 필터 미적용):', e);
    }
};

// 모임 대상자 공통 후처리: 전도대상(상담 전용 인원) 제외
window.filterMeetingTargets = function(members) {
    return (members || []).filter(m => m.member_status !== 'evangelism');
};

// 모임 날짜 시점·구분·리더 스냅샷 기반 출석 대상자 공통 조회 헬퍼 (app.js / meeting_editor.js / meeting_dashboard.js / sermon_history.js 공유)
window.fetchMeetingTargets = async function({ type, title = '', date = '', snapshot = null } = {}) {
    const typeStr = (type || '').trim();
    if (!typeStr || ['설교', '외부설교', '심방', '기타', '상담', '교회행사'].includes(typeStr)) {
        return [];
    }
    const params = new URLSearchParams({ type: typeStr });
    if (title) params.append('title', title);
    if (date) params.append('date', date);
    if (snapshot && snapshot.church) {
        params.append('leader_church', snapshot.church);
        if (snapshot.parish) params.append('leader_parish', snapshot.parish);
    }
    const res = await fetch(`/api/meetings/targets?${params.toString()}`);
    if (!res.ok) return [];
    const list = await res.json();
    return Array.isArray(list) ? list : [];
};

// ===== 관리자 설정 (강효근 관리 교회/교구/구역) =====
// /api/users/default-profile 이 { church, parish, district, managed_districts, districts: ['581','582',...] } 를 반환.
// 번호 드롭다운·기본 모임 구분이 모두 이 설정을 따른다. (하드코딩 581~583 fallback 제거)
let _adminSettingsCache = null;
let _adminSettingsCacheAt = 0;
window.getAdminSettings = async function(force = false) {
    // 관리자 설정 화면에서 저장하면 localStorage 타임스탬프가 갱신됨 → 캐시 무효화
    let updatedAt = 0;
    try { updatedAt = parseInt(localStorage.getItem('adminSettingsUpdatedAt') || '0', 10) || 0; } catch (e) {}
    if (_adminSettingsCache && !force && updatedAt <= _adminSettingsCacheAt) return _adminSettingsCache;
    try {
        const res = await fetch('/api/users/default-profile');
        _adminSettingsCache = res.ok ? await res.json() : null;
        _adminSettingsCacheAt = Date.now();
    } catch (e) {
        console.warn('관리자 설정(default-profile) 조회 실패:', e);
        _adminSettingsCache = null;
    }
    return _adminSettingsCache;
};
window.invalidateAdminSettings = function() { _adminSettingsCache = null; };

// 관리 구역 번호 목록 (예: ['581','582','583'])
window.getManagedDistricts = async function() {
    const s = await window.getAdminSettings();
    return (s && Array.isArray(s.districts)) ? s.districts : [];
};

// 신규 일정 기본 구분: 첫 관리 구역의 구역모임
window.getDefaultMeetingType = async function() {
    const ds = await window.getManagedDistricts();
    return ds.length > 0 ? `${ds[0]}구역모임` : '구역모임';
};

// ===== 모임 구분 UI (A안: 구분 셀렉트 + 번호 셀렉트, 저장 포맷은 "581구역모임" 결합 문자열 유지) =====
const MEETING_CATEGORIES = [
    { value: '구역모임', label: '구역모임', numbered: true },
    { value: '조모임', label: '조모임', numbered: true },
    { value: '교구전체모임', label: '교구전체모임' },
    { value: '교구형제모임', label: '교구형제모임' },
    { value: '전체조모임', label: '전체조모임' },
    { value: '교구청년모임', label: '교구청년모임' },
    { value: '교구임원모임', label: '교구임원모임' },
    { value: '심방', label: '심방' },
    { value: '상담', label: '개인상담' },
    { value: '설교', label: '내부설교' },
    { value: '외부설교', label: '외부설교' },
    { value: '교회행사', label: '교회행사' },
    { value: '기타', label: '기타 모임' }
];

function isNumberedCategory(cat) {
    const def = MEETING_CATEGORIES.find(c => c.value === cat);
    return def ? !!def.numbered : /^(구역모임|조모임)$/.test(cat);
}

function ensureCategoryOptions() {
    const cat = document.getElementById('meetingCategory');
    if (cat && cat.options.length === 0) {
        cat.innerHTML = MEETING_CATEGORIES.map(o => `<option value="${o.value}">${o.label}</option>`).join('');
    }
}

// 구분+번호 → 결합 문자열 ("581" + "구역모임" → "581구역모임")
function composeMeetingType() {
    const cat = document.getElementById('meetingCategory');
    const num = document.getElementById('meetingNumber');
    if (!cat) return '';
    if (isNumberedCategory(cat.value) && num && num.value) return `${num.value}${cat.value}`;
    return cat.value;
}

// 셀렉트 변경 → 숨은 #meetingType 값 갱신 + change 이벤트 전파 (기존 리스너 그대로 동작)
function syncMeetingTypeFromSelectors() {
    const cat = document.getElementById('meetingCategory');
    const num = document.getElementById('meetingNumber');
    const hidden = document.getElementById('meetingType');
    const numbered = cat ? isNumberedCategory(cat.value) : false;
    if (num) num.classList.toggle('hidden', !numbered || num.options.length === 0);
    if (!hidden) return;
    const newVal = composeMeetingType();
    if (hidden.value !== newVal) {
        hidden.value = newVal;
        hidden.dispatchEvent(new Event('change'));
    }
}

// 구분/번호 셀렉트 초기화: 카테고리 옵션 채우고, 번호 옵션을 관리자 설정에서 로드
window.initMeetingTypeSelectors = async function() {
    const cat = document.getElementById('meetingCategory');
    const num = document.getElementById('meetingNumber');
    if (!cat || !num) return;
    ensureCategoryOptions();

    const districts = await window.getManagedDistricts();
    const prev = num.value;
    num.innerHTML = districts.map(d => `<option value="${d}">${d}</option>`).join('');
    if (prev && districts.includes(prev)) num.value = prev;

    if (!cat._syncBound) {
        cat.addEventListener('change', syncMeetingTypeFromSelectors);
        num.addEventListener('change', syncMeetingTypeFromSelectors);
        cat._syncBound = true;
    }
};

// 결합 문자열 → 구분/번호 셀렉트 + 숨은 input 세팅 (change 이벤트는 발생시키지 않음: 기존 select.value = type 과 동일 동작)
window.setMeetingTypeValue = function(type) {
    const t = (type || '').trim();
    const cat = document.getElementById('meetingCategory');
    const num = document.getElementById('meetingNumber');
    const hidden = document.getElementById('meetingType');
    ensureCategoryOptions();

    let catVal = t, numVal = '';
    const m = t.match(/^(\d+)\s*(구역모임|조모임)$/);
    if (m) { numVal = m[1]; catVal = m[2]; }
    if (catVal === '개인상담') catVal = '상담';

    if (cat && catVal) {
        if (![...cat.options].some(o => o.value === catVal)) {
            // 목록에 없는 레거시 구분값도 편집 시 그대로 보존
            cat.insertAdjacentHTML('beforeend', `<option value="${catVal}">${catVal}</option>`);
        }
        cat.value = catVal;
    }
    if (num && numVal) {
        if (![...num.options].some(o => o.value === numVal)) {
            // 관리 목록에 없는 번호(과거 데이터)도 편집 시 보존
            num.insertAdjacentHTML('beforeend', `<option value="${numVal}">${numVal}</option>`);
        }
        num.value = numVal;
    }
    const numbered = isNumberedCategory(catVal);
    if (num) num.classList.toggle('hidden', !numbered || num.options.length === 0);
    if (hidden) hidden.value = t;
};

// Populate UI for attendance list
async function refreshAttendanceList() {
    const currentType = document.getElementById('meetingType').value;

    // 개인상담 모드 전환
    const counselingPanel = document.getElementById('counselingPanel');
    const titleField = document.getElementById('meetingTitleField');
    const recurrenceSection = document.getElementById('meetingRecurrenceSection');
    const sermonSectionEl = document.getElementById('sermonSection');
    const extraAttendeesSection = document.getElementById('extraAttendeesSection');

    if (currentType === '상담' || currentType === '개인상담') {
        if (counselingPanel) counselingPanel.classList.remove('hidden');
        if (titleField) titleField.classList.add('hidden');
        if (recurrenceSection) recurrenceSection.classList.add('hidden');
        if (sermonSectionEl) sermonSectionEl.classList.add('hidden');
        if (extraAttendeesSection) extraAttendeesSection.classList.add('hidden');
        const defaultAttSec2 = document.getElementById('defaultAttendanceSection');
        if (defaultAttSec2) defaultAttSec2.classList.add('hidden');
        const memoField2 = document.getElementById('memoField');
        if (memoField2) memoField2.classList.add('hidden');
        // 기존 상담 또는 심방 -> 개인상담 전환 시 데이터 로드/복원
        if (currentMeetingId) {
            try {
                const aRes = await fetch(`/api/meetings/${currentMeetingId}/attendance`);
                const att = await aRes.json();
                const nameEl = document.getElementById('modalCounselingName');
                const memberIdEl = document.getElementById('modalCounselingMemberId');
                let person = att.length > 0 ? att[0] : null;

                // 출석 기록이 없지만 UI의 추가 참석자(extraAttendees)나 제목("OOO 심방")에 이름이 있는 경우 자동 추출
                if (!person && Array.isArray(extraAttendees) && extraAttendees.length > 0) {
                    person = extraAttendees[0];
                }
                if (!person) {
                    const rawTitle = (document.getElementById('meetingTitle')?.value || '').trim();
                    const extractedName = rawTitle.replace(/\s*(개인상담|상담|심방)\s*$/, '').trim();
                    if (extractedName && extractedName !== '심방' && extractedName !== '개인상담' && extractedName !== '상담') {
                        person = { name: extractedName };
                        try {
                            const mRes = await fetch(`/api/members/search?q=${encodeURIComponent(extractedName)}`);
                            if (mRes.ok) {
                                const mList = await mRes.json();
                                const exact = mList.find(m => m.name === extractedName) || mList[0];
                                if (exact) {
                                    person.member_id = exact.id;
                                    person.category = exact.category;
                                    person.bs = exact.bs;
                                    person.member_status = (exact.status === 'evangelism' || exact.category === '전도대상') ? 'evangelism' : 'member';
                                }
                            }
                        } catch (ignore) {}
                    }
                }

                if (person) {
                    if (nameEl && !nameEl.value) nameEl.value = person.name || '';
                    if (memberIdEl && !memberIdEl.value) memberIdEl.value = person.member_id || person.id || '';

                    // 익명 체크박스 복원
                    const isAnon = person.name === '익명';
                    const anonCheck = document.getElementById('modalAnonymousCheck');
                    if (anonCheck) {
                        anonCheck.checked = isAnon;
                        if (isAnon && nameEl) {
                            nameEl.disabled = true;
                            nameEl.classList.add('opacity-50', 'cursor-not-allowed');
                        }
                    }

                    // 구분/성별/상태 버튼 복원
                    const val = person.member_status || 'member';
                    const statusInput = document.getElementById('modalCounselingMemberStatus');
                    if (statusInput) statusInput.value = val;
                    document.querySelectorAll('.modal-status-btn').forEach(b => {
                        const isActive = b.dataset.val === val;
                        b.className = `modal-status-btn flex-1 py-1 rounded-lg text-[11px] font-bold border transition-all text-center ${
                            isActive 
                                ? (val === 'member' ? 'bg-emerald-50 border-emerald-400 text-emerald-700 dark:bg-emerald-950/30 dark:border-emerald-800/60 dark:text-emerald-400 ring-2 ring-offset-1 ring-emerald-400' : 'bg-orange-50 border-orange-400 text-orange-700 dark:bg-orange-950/30 dark:border-orange-800/60 dark:text-orange-400 ring-2 ring-offset-1 ring-orange-400')
                                : 'bg-white border-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-350'
                        }`;
                    });

                    // 성별 라벨명 및 텍스트 동기화
                    const isEv = val === 'evangelism';
                    const bsLabel = document.getElementById('modalBsLabel');
                    if (bsLabel) bsLabel.textContent = isEv ? '성별(남자/여자)' : '성별(형제/자매)';
                    document.querySelectorAll('.modal-bs-btn').forEach(b => {
                        const bVal = b.dataset.val;
                        if (bVal === 'B') b.textContent = isEv ? '남자' : '형제';
                        if (bVal === 'S') b.textContent = isEv ? '여자' : '자매';
                    });

                    // 소속 버튼 복원
                    if (person.category) {
                        document.getElementById('modalCounselingCategory').value = person.category;
                        document.querySelectorAll('.modal-cat-btn').forEach(b => {
                            const isActive = b.dataset.val === person.category;
                            b.classList.toggle('bg-indigo-600', isActive);
                            b.classList.toggle('text-white', isActive);
                            b.classList.toggle('border-indigo-600', isActive);
                            b.classList.toggle('bg-white', !isActive);
                            b.classList.toggle('dark:bg-slate-700', !isActive);
                            b.classList.toggle('text-slate-600', !isActive);
                            b.classList.toggle('dark:text-slate-300', !isActive);
                        });
                    }

                    // 성별 버튼 복원
                    if (person.bs) {
                        document.getElementById('modalCounselingBs').value = person.bs;
                        document.querySelectorAll('.modal-bs-btn').forEach(b => {
                            const isActive = b.dataset.val === person.bs;
                            const isBrother = b.dataset.val === 'B';
                            b.classList.toggle('bg-blue-600', isActive && isBrother);
                            b.classList.toggle('bg-pink-500', isActive && !isBrother);
                            b.classList.toggle('text-white', isActive);
                            b.classList.toggle('border-blue-600', isActive && isBrother);
                            b.classList.toggle('border-pink-500', isActive && !isBrother);
                            b.classList.toggle('bg-white', !isActive);
                            b.classList.toggle('dark:bg-slate-700', !isActive);
                            b.classList.toggle('text-slate-600', !isActive);
                            b.classList.toggle('dark:text-slate-300', !isActive);
                        });
                    }

                    updateModalPresetTags(val);

                    // testimony_snapshot: "태그들\n내용" 또는 "[설교] ... [상담] ..." 형식으로 저장됨
                    let snap = (person.testimony_snapshot || '').trim();
                    if (snap.includes('[상담]')) {
                        snap = snap.split('[상담]').pop().trim();
                    } else if (snap.startsWith('[설교]')) {
                        snap = snap.replace(/^\[설교\]\s*/, '').trim();
                    }
                    const firstNL = snap.indexOf('\n');
                    let loadedTags = '', loadedContent = '';
                    if (firstNL > -1 && snap.substring(0, firstNL).includes('#')) {
                        loadedTags = snap.substring(0, firstNL).trim();
                        loadedContent = snap.substring(firstNL + 1).trim();
                    } else {
                        loadedContent = snap;
                    }
                    const memoVal = (document.getElementById('meetingMemo')?.value || '').trim();
                    const contentEl = document.getElementById('modalCounselingContent');
                    if (contentEl && !contentEl.value) {
                        // 심방에서 개인상담으로 변경 시: 간증 스냅샷이 비어있고 메모가 있으면 메모를 상담내용으로 자동 채움
                        contentEl.value = loadedContent || memoVal || '';
                    }
                    if (loadedTags) {
                        document.getElementById('modalCounselingTags').value = loadedTags;
                        renderModalCounselTags();
                    }
                    // 메모 = remark (단, 상담내용으로 이미 복사된 경우는 중복 방지)
                    const remarkEl = document.getElementById('modalCounselingRemark');
                    if (remarkEl && !remarkEl.value && loadedContent && memoVal) {
                        remarkEl.value = memoVal;
                    }
                }
            } catch(e) { console.warn('counseling load err', e); }
        }
        return;
    }

    // 개인상담이 아닌 경우: 상담 패널 숨기고 일반 UI 복원
    if (counselingPanel) counselingPanel.classList.add('hidden');
    if (titleField) titleField.classList.remove('hidden');
    if (recurrenceSection) recurrenceSection.classList.remove('hidden');
    if (sermonSectionEl) sermonSectionEl.classList.remove('hidden');
    if (extraAttendeesSection) extraAttendeesSection.classList.remove('hidden');

    // 개인상담 -> 심방으로 전환 시 제목 자동 보정 ("OOO 개인상담" -> "OOO 심방")
    if (currentType === '심방') {
        const titleInputEl = document.getElementById('meetingTitle');
        const cNameVal = (document.getElementById('modalCounselingName')?.value || '').trim();
        if (titleInputEl) {
            const curTitle = (titleInputEl.value || '').trim();
            if (!curTitle && cNameVal) {
                titleInputEl.value = `${cNameVal} 심방`;
            } else if (/(개인상담|상담)$/.test(curTitle)) {
                titleInputEl.value = curTitle.replace(/\s*(개인상담|상담)$/, ' 심방').trim();
            }
        }
    }

    let targetParams = new URLSearchParams({ status: 'active' });
    
    const endDateField = document.getElementById('meetingEndDateField');
    const dateLabel = document.getElementById('meetingDateLabel');
    const defaultAttSec = document.getElementById('defaultAttendanceSection');
    const extraAttSec = document.getElementById('openExtraMemberSearch')?.closest('.border-t');
    const memoField = document.getElementById('memoField');
    
    const sermonTagsField = document.getElementById('sermonTagsField');
    if (sermonTagsField) {
        if (currentType === '설교') {
            sermonTagsField.classList.remove('hidden');
        } else {
            sermonTagsField.classList.add('hidden');
        }
    }

    if (currentType === '교회행사') {
        if (endDateField) endDateField.classList.remove('hidden');
        if (dateLabel) dateLabel.textContent = '시작일';
        if (defaultAttSec) defaultAttSec.classList.add('hidden');
        if (extraAttSec) extraAttSec.classList.add('hidden');
        if (memoField) memoField.classList.remove('hidden');
        const attListChurch = document.getElementById('attendanceList');
        attListChurch.className = 'space-y-2 max-h-[600px] overflow-y-auto no-scrollbar';
        attListChurch.innerHTML = '<p class="text-gray-400 italic text-xs text-center py-4">교회 행사는 참석 체크 대상자가 없습니다.</p>';
        if (window.attSetMode) window.attSetMode('check');
        
        const searchSection = document.getElementById('churchSearchSection');
        if (searchSection) {
            searchSection.classList.add('hidden');
            searchSection.style.display = 'none';
        }
        window.attSnapshotModalState();
        return;
    } else {
        if (endDateField) endDateField.classList.add('hidden');
        if (dateLabel) dateLabel.textContent = '날짜';
        if (defaultAttSec) defaultAttSec.classList.remove('hidden');
        if (extraAttSec) extraAttSec.classList.remove('hidden');
        
        if (['심방', '외부설교', '기타', '설교'].includes(currentType) || currentType.includes('모임')) {
            if (memoField) memoField.classList.remove('hidden');
        } else {
            if (memoField) memoField.classList.add('hidden');
        }

        // [2026-08-27] 구분="심방"이면, 아래 "추가 인원 > 성도 검색"으로 대상자를 고르면
        // 모임 명칭이 자동으로 채워진다는 걸 placeholder로 안내 (신규 등록일 때만)
        const titleInputForHint = document.getElementById('meetingTitle');
        if (titleInputForHint) {
            titleInputForHint.placeholder = (currentType === '심방' && !currentMeetingId)
                ? '아래 "성도 검색"으로 자동 입력되거나 직접 입력하세요'
                : '예: 741구역모임';
        }
    }
    
    const searchSection = document.getElementById('churchSearchSection');
    if (currentType === '외부설교') {
        // 교회 검색 섹션을 완전히 새로 생성하여 교체 (이벤트 바인딩 문제 완전 차단)
        const newSection = document.createElement('div');
        newSection.id = 'churchSearchSection';
        newSection.innerHTML = `
            <label class="text-[10px] font-black text-slate-400 block mb-1 uppercase tracking-wider">외부 교회 검색</label>
            <div class="relative">
                <input type="text" id="churchSearchInput"
                    class="w-full border border-slate-200 dark:border-slate-700/60 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 rounded-xl px-3 py-2 text-xs md:text-sm font-bold bg-white dark:bg-slate-800 shadow-sm outline-none transition duration-150 dark:text-slate-100 dark:focus:ring-blue-500/30"
                    placeholder="교회 이름 입력 (예: 파주)..." autocomplete="off">
                <div id="churchSearchResults"
                    class="absolute left-0 right-0 mt-1.5 max-h-40 overflow-y-auto bg-white dark:bg-[#131B2E] border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg z-50 hidden no-scrollbar">
                </div>
            </div>
            <div id="selectedChurchContainer"
                class="mt-2.5 text-xs font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/20 px-3 py-2 rounded-xl border border-blue-100 dark:border-blue-900/30 flex items-center justify-between hidden">
                <span>선택된 교회: <span id="selectedChurchName">없음</span></span>
                <button type="button" id="clearSelectedChurch" class="text-red-500 hover:text-red-700 font-bold">✕</button>
            </div>
        `;
        if (searchSection) {
            searchSection.replaceWith(newSection);
        }
        newSection.style.display = 'block';

        // 새로 만든 input/results에 직접 핸들러 연결
        const inp = document.getElementById('churchSearchInput');
        const res = document.getElementById('churchSearchResults');
        const clrBtn = document.getElementById('clearSelectedChurch');

        if (clrBtn) clrBtn.onclick = () => { selectedChurch = ''; updateSelectedChurchUI(); };

        let timer = null;
        inp.addEventListener('input', () => {
            const val = inp.value.trim();
            if (!val) { res.innerHTML = ''; res.classList.add('hidden'); return; }
            clearTimeout(timer);
            timer = setTimeout(async () => {
                let churches = (window.__allChurchesCache && window.__allChurchesCache.length > 0)
                    ? window.__allChurchesCache : [];
                if (churches.length === 0) {
                    try {
                        const r = await fetch('/api/churches/all');
                        churches = await r.json();
                        window.__allChurchesCache = Array.isArray(churches) ? churches : [];
                    } catch (e) { churches = []; }
                }
                const kw = val.toLowerCase();
                const filtered = churches.filter(c => c.name && c.name.toLowerCase().includes(kw));
                if (filtered.length === 0) {
                    res.innerHTML = '<div class="p-2 text-xs text-gray-500 italic">검색 결과가 없습니다.</div>';
                    res.classList.remove('hidden');
                    return;
                }
                res.innerHTML = filtered.map(c =>
                    `<div class="church-item p-2 hover:bg-blue-50 dark:hover:bg-slate-700 cursor-pointer font-bold text-sm text-gray-700 dark:text-slate-200 border-b border-gray-100 dark:border-slate-700" data-name="${c.name}">${c.name}</div>`
                ).join('');
                res.classList.remove('hidden');
                res.querySelectorAll('.church-item').forEach(item => {
                    item.onclick = () => {
                        selectedChurch = item.dataset.name;
                        updateSelectedChurchUI();
                        inp.value = '';
                        res.innerHTML = '';
                        res.classList.add('hidden');
                    };
                });
            }, 200);
        });

        // 외부 클릭 시 결과 닫기
        document.addEventListener('click', function closeResults(e) {
            if (!inp.contains(e.target) && !res.contains(e.target)) {
                res.classList.add('hidden');
                document.removeEventListener('click', closeResults);
            }
        });

    } else {
        if (searchSection) {
            searchSection.classList.add('hidden');
            searchSection.style.display = 'none';
        }
        if (selectedChurch) {
            selectedChurch = '';
            updateSelectedChurchUI();
        }
    }
    
    if (['설교', '외부설교', '심방', '기타'].includes(currentType)) {
        const attListNone = document.getElementById('attendanceList');
        attListNone.className = 'space-y-2 max-h-[600px] overflow-y-auto no-scrollbar';
        attListNone.innerHTML = '<p class="text-gray-400 italic text-xs text-center py-4">대상자가 없습니다. 직접 검색하여 추가해 주세요.</p>';
        if (window.attSetMode) window.attSetMode('check');
        if (currentMeetingId) {
            const aRes = await fetch(`/api/meetings/${currentMeetingId}/attendance`);
            const att = await aRes.json();
            extraAttendees = att.map(e => ({ id: e.member_id, name: e.name, district: e.district, is_present: e.is_present, testimony_snapshot: e.testimony_snapshot }));
            renderExtras();
        } else {
            extraAttendees = [];
            renderExtras();
        }
        window.attSnapshotModalState();
        return;
    }

    // 모임 날짜 시점 기준으로 전출·구역변경이 반영된 대상자 목록 조회 (구분 + 날짜 + 스냅샷 통합 처리)
    const meetingDateVal = document.getElementById('meetingDate')?.value || '';
    const meetingTitleVal = document.getElementById('meetingTitle')?.value || '';
    const snap = currentMeetingData ? { church: currentMeetingData.leader_church_snapshot, parish: currentMeetingData.leader_parish_snapshot } : null;
    const members = await window.fetchMeetingTargets({
        type: currentType,
        title: meetingTitleVal,
        date: meetingDateVal,
        snapshot: snap
    });

    let att = []; 
    if (currentMeetingId) { 
        const aRes = await fetch(`/api/meetings/${currentMeetingId}/attendance`); 
        att = await aRes.json(); 
    }
    
    const renderRow = (m) => {
        const a = att.find(x => x.member_id === m.id);
        const isP = a ? !!a.is_present : false;
        const test = (a ? (a.testimony_snapshot || '') : '').replace(/"/g, '&quot;');
        const chipCls = isP
            ? 'bg-blue-600 border-blue-600 text-white'
            : 'bg-white dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300';
        return `<div class="attendance-row relative" data-id="${m.id}" data-present="${isP}" data-district="${m.district || ''}">
            <button type="button" class="attend-chip w-full flex items-center justify-center px-2 py-1 rounded-lg border transition-all duration-150 active:scale-[0.97] ${chipCls}">
                <span class="att-name font-black text-xs leading-tight truncate">${m.name}</span>
            </button>
            <span class="testimony-dot absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-amber-400 shadow ${test ? '' : 'hidden'}"></span>
            <input type="hidden" class="testimony-input" value="${test}">
        </div>`;
    };

    // 구역별 그룹핑 (같은 구역끼리 묶어 헤더 한 번만 표시, 단일 구역이면 헤더 생략)
    const renderGrouped = (list) => {
        const groups = new Map();
        list.forEach(m => {
            const key = m.district || '기타';
            if (!groups.has(key)) groups.set(key, []);
            groups.get(key).push(m);
        });
        const single = groups.size <= 1;
        return Array.from(groups.entries()).map(([dist, arr]) => `
            <div class="att-district-group" data-district="${dist}">
                ${single ? '' : `<div class="flex items-center gap-2 mb-1.5 mt-0.5"><span class="text-[10px] font-black text-blue-500/90 dark:text-blue-400/90 tracking-wider">${dist}</span><span class="flex-1 border-t border-dashed border-slate-200 dark:border-slate-800"></span><span class="text-[9px] font-bold text-slate-300 dark:text-slate-600">${arr.length}명</span></div>`}
                <div class="grid grid-cols-5 gap-1">${arr.map(renderRow).join('')}</div>
            </div>`).join('');
    };

    function updateAttendCount() {
        const total = document.querySelectorAll('.attendance-row[data-present="true"]').length;
        const countEl = document.getElementById('attendanceCount');
        if (countEl) countEl.textContent = `${total}명 선택됨`;
    }

    function toggleAttendChip(row) {
        const nowPresent = row.dataset.present !== 'true';
        row.dataset.present = String(nowPresent);
        const chip = row.querySelector('.attend-chip');
        if (nowPresent) {
            chip.classList.remove('bg-white', 'dark:bg-slate-800/50', 'border-slate-200', 'dark:border-slate-700', 'text-slate-700', 'dark:text-slate-300');
            chip.classList.add('bg-blue-600', 'border-blue-600', 'text-white');
        } else {
            chip.classList.remove('bg-blue-600', 'border-blue-600', 'text-white');
            chip.classList.add('bg-white', 'dark:bg-slate-800/50', 'border-slate-200', 'dark:border-slate-700', 'text-slate-700', 'dark:text-slate-300');
        }
        updateAttendCount();
    }

    const attListEl = document.getElementById('attendanceList');
    attListEl.className = 'space-y-3 max-h-[600px] overflow-y-auto no-scrollbar';
    attListEl.innerHTML = renderGrouped(members);
    attListEl.onclick = (e) => {
        const chip = e.target.closest('.attend-chip');
        if (!chip) return;
        const row = chip.closest('.attendance-row');
        if (window.__attMode === 'testimony') { window.attOpenTestimonyPanel(row); return; }
        toggleAttendChip(row);
    };
    updateAttendCount();
    window.initAttendanceModeUX();
    // 간증 즉시 저장용 모임 ID — 반복 일정은 인스턴스 저장 시 새 모임이 생성되므로(부모 오염 방지) 비활성
    const isRecurringMeeting = currentMeetingData && currentMeetingData.rrule_type && currentMeetingData.rrule_type !== 'none';
    window.__attMeetingId = (currentMeetingId && !isRecurringMeeting) ? currentMeetingId : null;
    // 기존 모임 수정(기록 수정)이고 이미 출석자가 있으면 간증 모드로 바로 진입
    const hasSavedPresent = att.some(a => a.is_present);
    window.attSetMode(currentMeetingId && hasSavedPresent ? 'testimony' : 'check');
    
    if (currentMeetingId) {
        const memberIds = members.map(m => m.id);
        const extras = att.filter(a => !memberIds.includes(a.member_id) && a.is_present === 1);
        extraAttendees = extras.map(e => ({ id: e.member_id, name: e.name, district: e.district, is_present: e.is_present, testimony_snapshot: e.testimony_snapshot }));
        renderExtras();
    } else {
        extraAttendees = [];
        renderExtras();
    }
    window.attSnapshotModalState(); // 닫기 가드용 기준 상태 저장
}

// 상담 태그 렌더링
function renderModalCounselTags() {
    const hiddenInput = document.getElementById('modalCounselingTags');
    const preview = document.getElementById('modalCounselTagsPreview');
    if (!hiddenInput || !preview) return;
    const tagsStr = hiddenInput.value;
    const tags = tagsStr ? tagsStr.split(/\s+/).filter(t => t.startsWith('#') && t.length > 1) : [];

    // Sync active state on preset buttons
    document.querySelectorAll('.mcounsel-tag-btn').forEach(btn => {
        const tag = '#' + btn.dataset.tag;
        if (tags.includes(tag)) {
            btn.classList.add('bg-indigo-600', 'text-white', 'border-indigo-600');
            btn.classList.remove('bg-white', 'dark:bg-slate-800', 'text-indigo-600', 'dark:text-indigo-400');
        } else {
            btn.classList.remove('bg-indigo-600', 'text-white', 'border-indigo-600');
            btn.classList.add('bg-white', 'dark:bg-slate-800', 'text-indigo-600', 'dark:text-indigo-400');
        }
    });

    preview.innerHTML = tags.map((t, i) => `<span class="px-2 py-0.5 bg-indigo-100 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 rounded text-[11px] font-bold flex items-center gap-1">${t}<button type="button" onclick="removeModalCounselTag(${i})" class="text-red-400 hover:text-red-600 font-black text-[10px]">✕</button></span>`).join('');
}

window.removeModalCounselTag = function(idx) {
    const hiddenInput = document.getElementById('modalCounselingTags');
    if (!hiddenInput) return;
    const tags = hiddenInput.value ? hiddenInput.value.split(/\s+/).filter(t => t.startsWith('#') && t.length > 1) : [];
    tags.splice(idx, 1);
    hiddenInput.value = tags.join(' ');
    renderModalCounselTags();
};

function resetCounselingPanel() {
    const fields = ['modalCounselingName', 'modalCounselingMemberId', 'modalCounselingCategory',
                    'modalCounselingBs', 'modalCounselingTags', 'modalCounselingContent', 'modalCounselingRemark', 'modalCounselingMethod'];
    fields.forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
    const preview = document.getElementById('modalCounselTagsPreview');
    if (preview) preview.innerHTML = '';
    
    // Reset category/bs buttons
    document.querySelectorAll('.modal-cat-btn').forEach(b => {
        b.classList.remove('bg-indigo-600', 'text-white', 'border-indigo-600');
        b.classList.add('bg-white', 'dark:bg-slate-700', 'text-slate-600', 'dark:text-slate-300');
    });
    document.querySelectorAll('.modal-bs-btn').forEach(b => {
        b.classList.remove('bg-blue-600', 'bg-pink-500', 'text-white', 'border-blue-600', 'border-pink-500');
        b.classList.add('bg-white', 'dark:bg-slate-700', 'text-slate-600', 'dark:text-slate-300');
    });
    // Reset method buttons — 대면 기본값으로
    document.querySelectorAll('.modal-method-btn').forEach(b => {
        const isDaemyeon = b.dataset.val === '대면';
        b.classList.toggle('bg-indigo-600', isDaemyeon);
        b.classList.toggle('border-indigo-500', isDaemyeon);
        b.classList.toggle('text-white', isDaemyeon);
        b.classList.toggle('bg-white', !isDaemyeon);
        b.classList.toggle('dark:bg-slate-700', !isDaemyeon);
        b.classList.toggle('text-slate-600', !isDaemyeon);
        b.classList.toggle('dark:text-slate-300', !isDaemyeon);
        b.classList.toggle('border-slate-200', !isDaemyeon);
        b.classList.toggle('dark:border-slate-600', !isDaemyeon);
    });
    const methodInput = document.getElementById('modalCounselingMethod');
    if (methodInput) methodInput.value = '대면';

    document.querySelectorAll('.mcounsel-tag-btn').forEach(b => {
        b.classList.remove('bg-indigo-600', 'text-white', 'border-indigo-600');
        b.classList.add('bg-white', 'dark:bg-slate-800', 'text-indigo-600', 'dark:text-indigo-400');
    });
    const sugg = document.getElementById('modalCounselingSuggestions');
    if (sugg) sugg.classList.add('hidden');

    // 익명 체크 리셋
    const anonCheck = document.getElementById('modalAnonymousCheck');
    if (anonCheck) anonCheck.checked = false;
    const nameInput = document.getElementById('modalCounselingName');
    if (nameInput) { nameInput.disabled = false; nameInput.classList.remove('opacity-50', 'cursor-not-allowed'); }

    // 성도/전도대상 구분 리셋
    const statusInput = document.getElementById('modalCounselingMemberStatus');
    if (statusInput) statusInput.value = 'member';
    document.querySelectorAll('.modal-status-btn').forEach(b => {
        const isActive = b.dataset.val === 'member';
        b.className = `modal-status-btn flex-1 py-1 rounded-lg text-[11px] font-bold border transition-all text-center ${
            isActive 
                ? 'bg-emerald-50 border-emerald-400 text-emerald-700 dark:bg-emerald-950/30 dark:border-emerald-800/60 dark:text-emerald-400 ring-2 ring-offset-1 ring-emerald-400'
                : 'bg-white border-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-350'
        }`;
    });
    const bsLabel = document.getElementById('modalBsLabel');
    if (bsLabel) bsLabel.textContent = '성별(형제/자매)';
    document.querySelectorAll('.modal-bs-btn').forEach(b => {
        const bVal = b.dataset.val;
        if (bVal === 'B') b.textContent = '형제';
        if (bVal === 'S') b.textContent = '자매';
    });

    updateModalPresetTags('member');

    // 구원 및 구역편입 체크박스 리셋
    const salvationCheck = document.getElementById('modalCounselingSalvationCheck');
    if (salvationCheck) salvationCheck.checked = false;
    const assignCheck = document.getElementById('modalCounselingAssignCheck');
    if (assignCheck) assignCheck.checked = false;
    const assignSubPanel = document.getElementById('modalCounselingAssignSubPanel');
    if (assignSubPanel) assignSubPanel.classList.add('hidden');
}

// 개인상담 저장
async function handleSaveCounseling() {
    const name = (document.getElementById('modalCounselingName')?.value || '').trim();
    const memberId = document.getElementById('modalCounselingMemberId')?.value || '';
    const date = document.getElementById('meetingDate')?.value || '';
    // [2026-09-01] 개인상담도 다른 일정처럼 시작/종료 시간 입력란(#meetingStartTime/#meetingEndTime)이
    // 화면에 그대로 노출되어 있고 실제로 입력도 가능한데, 이 함수가 여태 그 값을 읽어서
    // 서버로 보내지 않았다. 그래서 시간을 넣고 저장해도 meetings 테이블엔 start_time이 비어
    // 종일 일정으로 취급되고, 달력에도 "10:30" 같은 시간이 표시되지 않았다(제목만 표시됨).
    const startTime = document.getElementById('meetingStartTime')?.value || '';
    const endTime = document.getElementById('meetingEndTime')?.value || '';
    const content = (document.getElementById('modalCounselingContent')?.value || '').trim();
    const remark = (document.getElementById('modalCounselingRemark')?.value || '').trim();
    const tags = (document.getElementById('modalCounselingTags')?.value || '').trim();
    const category = document.getElementById('modalCounselingCategory')?.value || '';
    const bs = document.getElementById('modalCounselingBs')?.value || '';
    const method = document.getElementById('modalCounselingMethod')?.value || '대면';
    const memberStatus = document.getElementById('modalCounselingMemberStatus')?.value || 'member';
    const isAnonymous = document.getElementById('modalAnonymousCheck')?.checked || false;
    const finalName = isAnonymous ? '익명' : name;

    const salvationCheck = document.getElementById('modalCounselingSalvationCheck');
    const isSalvationChecked = salvationCheck ? salvationCheck.checked : false;

    const assignCheck = document.getElementById('modalCounselingAssignCheck');
    const isAssignChecked = assignCheck ? assignCheck.checked : false;
    let assignParishName = '';
    const assignParishEl = document.getElementById('modalCounselingAssignParish');
    if (assignParishEl && assignParishEl.selectedIndex > -1) {
        assignParishName = assignParishEl.options[assignParishEl.selectedIndex].dataset.name || '';
    }
    const assignDistrictName = document.getElementById('modalCounselingAssignDistrict')?.value || '';

    if (!finalName) return alert('상담 대상자 이름을 입력하세요.');
    if (!date) return alert('날짜를 입력하세요.');

    const saveBtn = document.getElementById('saveMeeting');
    if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = '저장 중...'; }

    const statusLabel = memberStatus === 'evangelism' ? '전도대상' : '성도';

    try {
        if (currentMeetingId) {
            // 수정: PUT /api/counseling/:sessionId
            let fullContent = '';
            if (tags) fullContent = tags + '\n';
            fullContent += content;
            const editRemark = `[${method}상담][${statusLabel}]${remark ? ' ' + remark : ''}`;
            // currentMeetingId는 캘린더 진입 시(openGlobalMeetingEditor) meetings 테이블의
            // 원본 숫자 id로 세팅된다. /api/counseling/:sessionId는 'm_'(meetings 기반) 또는
            // 'r_'(레거시 member_records 기반) 접두어가 없으면 아무 것도 갱신하지 않고
            // {success:true}만 반환하므로, 접두어가 없는 경우 여기서 'm_'을 붙여준다.
            const rawId = String(currentMeetingId);
            const sessionId = /^(m_|r_)/.test(rawId) ? rawId : `m_${rawId}`;
            const res = await fetch(`/api/counseling/${sessionId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: finalName,
                    date,
                    start_time: startTime || null,
                    end_time: endTime || null,
                    content: fullContent,
                    tags,
                    remark_memo: editRemark,
                    member_status: (isSalvationChecked || isAssignChecked) ? 'member' : memberStatus,
                    counseling_method: method,
                    category: document.getElementById('modalCounselingCategory')?.value || null,
                    bs: document.getElementById('modalCounselingBs')?.value || null,
                    member_id: document.getElementById('modalCounselingMemberId')?.value
                        ? parseInt(document.getElementById('modalCounselingMemberId').value) : null,
                    is_salvation_checked: isSalvationChecked,
                    is_assign_checked: isAssignChecked,
                    church: isAssignChecked ? '서울중앙교회' : null,
                    parish: isAssignChecked ? assignParishName : null,
                    district: isAssignChecked ? assignDistrictName : null
                })
            });
            if (!res.ok) throw new Error('수정 실패');
        } else {
            // 신규: POST /api/counseling
            const res = await fetch('/api/counseling', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    member_id: ( (isSalvationChecked || isAssignChecked || memberStatus === 'member') && memberId ) ? parseInt(memberId) : null,
                    name: finalName, date, content,
                    start_time: startTime || null,
                    end_time: endTime || null,
                    tags: tags || null,
                    remark_memo: `[${method}상담][${statusLabel}]${remark ? ' ' + remark : ''}`,
                    category: category || null,
                    bs: bs || null,
                    member_status: (isSalvationChecked || isAssignChecked) ? 'member' : memberStatus,
                    is_salvation_checked: isSalvationChecked,
                    is_assign_checked: isAssignChecked,
                    church: isAssignChecked ? '서울중앙교회' : null,
                    parish: isAssignChecked ? assignParishName : null,
                    district: isAssignChecked ? assignDistrictName : null
                })
            });
            if (!res.ok) throw new Error('저장 실패');
        }

        // 저장 후 모달 및 상세 패널 닫기, 캘린더 새로고침
        document.getElementById('meetingModal').classList.add('hidden');
        const panelsCont = document.getElementById('meetingPanelsContainer');
        if (panelsCont) panelsCont.classList.add('hidden');
        const detailPanelEl = document.getElementById('meetingDetailPanel');
        if (detailPanelEl) detailPanelEl.classList.add('hidden');
        if (typeof editorSaveCallback === 'function') editorSaveCallback();
        if (typeof window.refetchEvents === 'function') window.refetchEvents();
        if (typeof calendar !== 'undefined' && calendar && typeof calendar.refetchEvents === 'function') calendar.refetchEvents();
    } catch(err) {
        console.error('counseling save error', err);
        alert('상담 저장 중 오류가 발생했습니다.');
    } finally {
        if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = '저장하기'; }
    }
}

// Handle Save
async function handleSaveMeeting() {
    // [중복 저장 방지] index.html에서는 app.js(addEventListener)와 meeting_editor.js(onclick)가
    // 같은 저장 버튼에 동시에 바인딩될 수 있다. 모달을 마지막으로 연 모듈(owner)만 저장을 수행한다.
    // (교구전체모임 이중 생성/출석 카운트 오염 버그의 원인)
    if (window.__meetingModalOwner && window.__meetingModalOwner !== 'editor') return;

    // 저장 전 입력 중인 주제 태그 텍스트 자동 추가 (모바일에서 엔터 없이 저장하는 경우 대비)
    const tagsInputEl = document.getElementById('meetingSermonTags');
    if (tagsInputEl && tagsInputEl.value) {
        const tagVal = tagsInputEl.value.replace(/[#,\s]/g, '').trim();
        if (tagVal && !currentSermonTagsList.includes(tagVal)) {
            currentSermonTagsList.push(tagVal);
            tagsInputEl.value = '';
            renderSermonTagBadges();
        } else {
            tagsInputEl.value = '';
        }
    }

    const typeCheck = document.getElementById('meetingType').value;
    if (typeCheck === '상담' || typeCheck === '개인상담') {
        await handleSaveCounseling();
        return;
    }

    const title = document.getElementById('meetingTitle').value.trim();
    const date = document.getElementById('meetingDate').value;
    const startTime = document.getElementById('meetingStartTime').value;
    const endTime = document.getElementById('meetingEndTime').value;
    const endDate = document.getElementById('meetingEndDate').value;
    const type = document.getElementById('meetingType').value;
    const sermon = document.getElementById('meetingSermon').value.trim();
    const memo = document.getElementById('meetingMemo').value.trim();
    const sermon_bible = document.getElementById('meetingSermonBible').value.trim();
    const sermon_tags = currentSermonTagsList.map(t => `#${t}`).join(' ');
    const obsidian_uri = (document.getElementById('meetingObsidianUri')?.value || '').trim();
    const obsidian_file = (document.getElementById('meetingObsidianFile')?.value || '').trim();
    
    const rrule_type = document.getElementById('meetingRecurrence').value;
    const rrule_end_date = document.getElementById('meetingRecurrenceEndDate').value || null;

    if (!title || !date) return alert('제목과 날짜를 입력하세요.');

    let finalSermon = sermon;
    if (type === '설교') {
        const activeTagBtn = document.querySelector('.sermon-tag.bg-blue-600');
        let tagVal = '';
        if (activeTagBtn) {
            const val = activeTagBtn.getAttribute('data-value');
            if (val === '직접입력') {
                const directTagInput = document.getElementById('directSermonTag');
                tagVal = directTagInput ? directTagInput.value.trim() : '';
            } else {
                tagVal = val;
            }
        }
        if (tagVal) {
            finalSermon = `${sermon} (${tagVal})`;
        }
    }

    const executeSave = async (isSingleOnly = false) => {
        // [2026-07-06] 저장 버튼 연타 가드 — 빠르게 두 번 누르면 모임이 2개 생기거나
        // 출석 저장이 겹쳐 중복 행이 생기던 문제 방지
        if (window.__meetingSaveInProgress) return;
        window.__meetingSaveInProgress = true;
        try {
            let finalMemo = memo;
            if (rrule_type && rrule_type !== 'none') {
                const meta = {
                    rrule_type,
                    rrule_end_date,
                    exdates: isSingleOnly ? (currentMeetingData.exdates || null) : (currentMeetingId ? (currentMeetingData.exdates || null) : null)
                };
                finalMemo = `__RECURRING__:${JSON.stringify(meta)}\n${memo}`;
            }

            let savedMeetingId = null;
            if (isSingleOnly) {
                let newExdates = currentMeetingData.exdates ? `${currentMeetingData.exdates},${clickedInstanceDate}` : clickedInstanceDate;
                const parentMeta = {
                    rrule_type: currentMeetingData.rrule_type,
                    rrule_end_date: currentMeetingData.rrule_end_date,
                    exdates: newExdates
                };
                const parentMemo = `__RECURRING__:${JSON.stringify(parentMeta)}\n${currentMeetingData.memo}`;

                const parentRes = await fetch(`/api/meetings/${currentMeetingId}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        title: currentMeetingData.title,
                        date: currentMeetingData.date,
                        end_date: currentMeetingData.end_date,
                        type: currentMeetingData.type,
                        sermon_title: currentMeetingData.sermon_title,
                        memo: parentMemo,
                        church: currentMeetingData.church,
                        start_time: currentMeetingData.start_time,
                        end_time: currentMeetingData.end_time
                    })
                });
                if (!parentRes.ok) throw new Error('반복 모임 원본 저장에 실패했습니다.');

                const newRes = await fetch('/api/meetings', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        title,
                        date: clickedInstanceDate,
                        end_date: endDate || null,
                        type,
                        sermon_title: finalSermon,
                        memo,
                        church: selectedChurch,
                        start_time: startTime || null,
                        end_time: endTime || null,
                        sermon_bible,
                        sermon_tags,
                        obsidian_uri,
                        obsidian_file
                    })
                });
                if (!newRes.ok) throw new Error('모임 저장에 실패했습니다.');
                const { id } = await newRes.json();

                const attData = Array.from(document.querySelectorAll('.attendance-row')).map(row => ({
                    member_id: parseInt(row.dataset.id),
                    is_present: row.dataset.present === 'true' ? 1 : 0,
                    testimony_snapshot: row.querySelector('.testimony-input').value.trim()
                }));
                // [2026-07-06] 응답 성공 여부 확인 — 예전엔 서버가 500을 반환해도
                // 저장된 것처럼 모달이 닫혀서 출석 유실을 알아챌 수 없었음
                const attRes = await fetch('/api/attendance', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ meeting_id: id, attendance_data: attData }) });
                if (!attRes.ok) throw new Error('출석 기록 저장에 실패했습니다.');
            } else {
                const url = currentMeetingId ? `/api/meetings/${currentMeetingId}` : '/api/meetings';
                const res = await fetch(url, {
                    method: currentMeetingId ? 'PUT' : 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        title,
                        date,
                        end_date: endDate || null,
                        type,
                        sermon_title: finalSermon,
                        memo: finalMemo,
                        church: selectedChurch,
                        start_time: startTime || null,
                        end_time: endTime || null,
                        sermon_bible,
                        sermon_tags,
                        obsidian_uri,
                        obsidian_file
                    })
                });
                if (!res.ok) throw new Error('모임 저장에 실패했습니다.');
                const { id } = await res.json();
                const mid = currentMeetingId || id;
                savedMeetingId = currentMeetingId ? currentMeetingId : null;

                const attData = Array.from(document.querySelectorAll('.attendance-row')).map(row => ({
                    member_id: parseInt(row.dataset.id),
                    is_present: row.dataset.present === 'true' ? 1 : 0,
                    testimony_snapshot: row.querySelector('.testimony-input').value.trim()
                }));
                // [2026-07-06] 응답 성공 여부 확인 (위와 동일한 이유)
                const attRes = await fetch('/api/attendance', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ meeting_id: mid, attendance_data: attData }) });
                if (!attRes.ok) throw new Error('출석 기록 저장에 실패했습니다.');
            }

            // 서버 재조회(수 초 소요) 전에 달력에 저장 내용을 먼저 즉시 반영
            if (savedMeetingId && typeof window.applyLocalMeetingUpdate === 'function') {
                const presentCnt = document.querySelectorAll('.attendance-row[data-present="true"]').length;
                window.applyLocalMeetingUpdate(savedMeetingId, {
                    title,
                    sermon_title: finalSermon,
                    memo,
                    obsidian_uri,
                    attendee_count: presentCnt + (Array.isArray(extraAttendees) ? extraAttendees.filter(e => e && e.is_present).length : 0)
                });
            }

            document.getElementById('meetingModal').classList.add('hidden');
            const panelCon = document.getElementById('meetingPanelsContainer');
            if (panelCon) {
                // Keep overlay slide-out state
                if (!window.location.pathname.includes('meeting_dashboard') && !window.location.pathname.includes('sermon_history')) {
                    panelCon.classList.add('translate-x-full');
                    setTimeout(() => { panelCon.classList.add('hidden'); }, 300);
                } else {
                    const detailPanel = document.getElementById('meetingDetailPanel');
                    if (detailPanel) detailPanel.classList.remove('hidden');
                }
            }

            if (editorSaveCallback) editorSaveCallback();

        } catch (err) {
            console.error(err);
            alert(err && err.message ? `저장 실패: ${err.message}\n모임 목록을 새로고침해 출석 기록을 확인해주세요.` : '저장 중 실패했습니다.');
        } finally {
            window.__meetingSaveInProgress = false;
        }
    };

    if (currentMeetingId && currentMeetingData && currentMeetingData.rrule_type && currentMeetingData.rrule_type !== 'none') {
        openRecurrenceConfirmModal(
            () => executeSave(true), // Single Only
            () => executeSave(false) // All
        );
    } else {
        executeSave(false);
    }
}

// Handle Delete
async function handleDeleteMeeting() {
    // [중복 삭제 방지] handleSaveMeeting과 동일한 owner 가드
    if (window.__meetingModalOwner && window.__meetingModalOwner !== 'editor') return;
    if (!currentMeetingId) return;

    const executeDelete = async (isSingleOnly = false) => {
        if (!confirm(isSingleOnly ? '이 모임 일정을 삭제하시겠습니까?' : '이 모임 일정을 전체 삭제하시겠습니까?')) return;
        try {
            if (isSingleOnly) {
                let newExdates = currentMeetingData.exdates ? `${currentMeetingData.exdates},${clickedInstanceDate}` : clickedInstanceDate;
                const parentMeta = {
                    rrule_type: currentMeetingData.rrule_type,
                    rrule_end_date: currentMeetingData.rrule_end_date,
                    exdates: newExdates
                };
                const parentMemo = `__RECURRING__:${JSON.stringify(parentMeta)}\n${currentMeetingData.memo}`;

                await fetch(`/api/meetings/${currentMeetingId}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        title: currentMeetingData.title,
                        date: currentMeetingData.date,
                        end_date: currentMeetingData.end_date,
                        type: currentMeetingData.type,
                        sermon_title: currentMeetingData.sermon_title,
                        memo: parentMemo,
                        church: currentMeetingData.church,
                        start_time: currentMeetingData.start_time,
                        end_time: currentMeetingData.end_time
                    })
                });
            } else {
                await fetch(`/api/meetings/${currentMeetingId}`, { method: 'DELETE' });
            }

            document.getElementById('meetingModal').classList.add('hidden');
            const panelCon = document.getElementById('meetingPanelsContainer');
            if (panelCon) {
                if (!window.location.pathname.includes('meeting_dashboard') && !window.location.pathname.includes('sermon_history')) {
                    panelCon.classList.add('translate-x-full');
                    setTimeout(() => { panelCon.classList.add('hidden'); }, 300);
                } else {
                    const detailPanel = document.getElementById('meetingDetailPanel');
                    if (detailPanel) detailPanel.classList.remove('hidden');
                    
                    // Trigger custom close panel on dashboard / history pages to reset overlay
                    const overlay = document.getElementById('detailPanelOverlay');
                    const singleContainer = document.getElementById('singleMeetingDetailContainer');
                    const meetingList = document.getElementById('detailMeetingList');
                    const editBtnCon = document.getElementById('editBtnContainer');
                    const backBtn = document.getElementById('backToMeetingListBtn');
                    
                    if (window.location.pathname.includes('meeting_dashboard')) {
                        if (backBtn && !backBtn.classList.contains('hidden')) {
                            backBtn.click(); // Reset list state
                        } else {
                            if (overlay) overlay.click();
                        }
                    } else if (window.location.pathname.includes('sermon_history')) {
                        const cancelEditBtn = document.getElementById('cancelEditBtn');
                        const cancelMobileBtn = document.getElementById('mobileCancelBtn');
                        if (cancelEditBtn) cancelEditBtn.click();
                        if (cancelMobileBtn) cancelMobileBtn.click();
                        // Hide bottom sheet on mobile
                        if (panelCon && !panelCon.classList.contains('translate-y-full')) {
                            panelCon.classList.add('translate-y-full');
                        }
                    }
                }
            }

            if (editorDeleteCallback) editorDeleteCallback();

        } catch (err) {
            console.error(err);
            alert('삭제 중 실패했습니다.');
        }
    };

    if (currentMeetingData && currentMeetingData.rrule_type && currentMeetingData.rrule_type !== 'none') {
        openRecurrenceConfirmModal(
            () => executeDelete(true), // Single Only
            () => executeDelete(false) // All
        );
    } else {
        executeDelete(false);
    }
}

function openRecurrenceConfirmModal(onSingle, onAll) {
    const modal = document.getElementById('recurrenceConfirmModal');
    if (!modal) return;
    modal.classList.remove('hidden');
    
    const btnSingle = document.getElementById('recurrenceActionSingle');
    const btnAll = document.getElementById('recurrenceActionAll');
    const btnCancel = document.getElementById('recurrenceActionCancel');
    
    btnSingle.onclick = () => { modal.classList.add('hidden'); onSingle(); };
    btnAll.onclick = () => { modal.classList.add('hidden'); onAll(); };
    btnCancel.onclick = () => { modal.classList.add('hidden'); };
}

// index.html의 app.js에서 접근 가능하도록 counseling 저장 함수 노출
window.handleSaveCounseling = handleSaveCounseling;

// 상담 기록 수정 전용 모달 열기
window.openCounselingEditModal = function(data) {
    // data = { sessionId, date, name, tags, content, memo, memberId, onSave }
    injectEditorElements();

    currentMeetingId = data.sessionId;
    window.__meetingModalOwner = 'editor'; // 저장/삭제 이중 실행 방지
    editorSaveCallback = data.onSave || null;

    // 모달 초기화
    resetCounselingPanel();

    // 타이틀
    const modalTitleEl = document.getElementById('modalTitle');
    if (modalTitleEl) modalTitleEl.textContent = '상담 기록 수정';

    // 일반 섹션 숨기고 counselingPanel 표시
    ['meetingTitleField','meetingRecurrenceSection','sermonSection','extraAttendeesSection','defaultAttendanceSection'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.add('hidden');
    });
    const counselingPanel = document.getElementById('counselingPanel');
    if (counselingPanel) counselingPanel.classList.remove('hidden');

    // meetingType (구분/번호 셀렉트 동기화 포함)
    window.setMeetingTypeValue('개인상담');

    // 삭제 버튼 숨김 (counseling_history에서 별도 처리)
    const deleteBtn = document.getElementById('deleteMeeting');
    if (deleteBtn) deleteBtn.classList.add('hidden');

    // 날짜
    const dateEl = document.getElementById('meetingDate');
    if (dateEl) dateEl.value = data.date || '';

    // 이름 / 익명 처리
    const isAnon = (data.name === '익명');
    const nameEl = document.getElementById('modalCounselingName');
    if (nameEl) {
        nameEl.value = data.name || '';
        nameEl.disabled = isAnon;
        nameEl.classList.toggle('opacity-50', isAnon);
        nameEl.classList.toggle('cursor-not-allowed', isAnon);
    }
    const anonEl = document.getElementById('modalAnonymousCheck');
    if (anonEl) anonEl.checked = isAnon;

    // memberId
    const memberIdEl = document.getElementById('modalCounselingMemberId');
    if (memberIdEl) memberIdEl.value = data.memberId || '';

    // memo 파싱 → 상담방식 + 대상유형 + 비고
    const memo = data.memo || '';
    const method = memo.includes('[전화상담]') ? '전화' : '대면';
    const counseleeType = memo.includes('[전도대상자]') ? '전도대상자' : '성도';
    const isSaint = counseleeType === '성도';

    // 비고: 접두어 제거
    const remarkStr = memo.replace(/\[(대면|전화)상담\]|\[(성도|전도대상자)\]/g, '').trim();
    const remarkEl = document.getElementById('modalCounselingRemark');
    if (remarkEl) remarkEl.value = remarkStr;

    // 상담방식 버튼
    const methodEl = document.getElementById('modalCounselingMethod');
    if (methodEl) methodEl.value = method;
    document.querySelectorAll('.modal-method-btn').forEach(b => {
        const isActive = b.dataset.val === method;
        b.classList.toggle('bg-indigo-600', isActive); b.classList.toggle('border-indigo-500', isActive); b.classList.toggle('text-white', isActive);
        b.classList.toggle('bg-white', !isActive); b.classList.toggle('dark:bg-slate-700', !isActive); b.classList.toggle('text-slate-600', !isActive);
        b.classList.toggle('dark:text-slate-300', !isActive); b.classList.toggle('border-slate-200', !isActive); b.classList.toggle('dark:border-slate-600', !isActive);
    });

    // 대상유형 버튼
    const ctypeEl = document.getElementById('modalCounseleeType');
    if (ctypeEl) ctypeEl.value = counseleeType;
    document.querySelectorAll('.modal-ctype-btn').forEach(b => {
        const isActive = b.dataset.val === counseleeType;
        b.classList.toggle('bg-indigo-600', isActive); b.classList.toggle('border-indigo-500', isActive); b.classList.toggle('text-white', isActive);
        b.classList.toggle('bg-white', !isActive); b.classList.toggle('dark:bg-slate-700', !isActive); b.classList.toggle('text-slate-600', !isActive);
        b.classList.toggle('dark:text-slate-300', !isActive); b.classList.toggle('border-slate-200', !isActive); b.classList.toggle('dark:border-slate-600', !isActive);
    });
    const saintSection = document.getElementById('modalSaintOnlySection');
    const saintPresets = document.getElementById('saintTagPresets');
    const evangelistPresets = document.getElementById('evangelistTagPresets');
    if (saintSection) saintSection.classList.toggle('hidden', !isSaint);
    if (saintPresets) saintPresets.classList.toggle('hidden', !isSaint);
    if (evangelistPresets) evangelistPresets.classList.toggle('hidden', isSaint);

    // 태그
    const tagsEl = document.getElementById('modalCounselingTags');
    if (tagsEl) tagsEl.value = data.tags || '';
    renderModalCounselTags();

    // 상담 내용
    const contentEl = document.getElementById('modalCounselingContent');
    if (contentEl) contentEl.value = data.content || '';

    // 모달 표시
    const modal = document.getElementById('meetingModal');
    if (modal) modal.classList.remove('hidden');
};

// Global Editor Entry Point
window.openGlobalMeetingEditor = async function(id, onSave, onDelete, defaultDate, defaultStartTime, defaultEndTime) {
    console.log("[DEBUG] openGlobalMeetingEditor called with id:", id);
    currentMeetingId = id;
    editorSaveCallback = onSave;
    editorDeleteCallback = onDelete;

    injectEditorElements();
    bindEditorEvents();

    // 교회 검색은 _eventsBound 가드와 무관하게 매번 새로 바인딩 (캐시/타이밍 문제 완전 차단)
    (function bindChurchSearch() {
        const churchSearchInput = document.getElementById('churchSearchInput');
        const churchSearchResults = document.getElementById('churchSearchResults');
        const clearSelectedChurchBtn = document.getElementById('clearSelectedChurch');
        if (!churchSearchInput || !churchSearchResults) return;

        let churchSearchTimer = null;
        // 기존 핸들러 제거 후 새로 등록
        churchSearchInput.oninput = null;
        churchSearchInput.oninput = () => {
            const val = churchSearchInput.value.trim();
            if (!val) {
                churchSearchResults.innerHTML = '';
                churchSearchResults.classList.add('hidden');
                return;
            }
            clearTimeout(churchSearchTimer);
            churchSearchTimer = setTimeout(async () => {
                let churches = (window.__allChurchesCache && window.__allChurchesCache.length > 0)
                    ? window.__allChurchesCache : [];
                if (churches.length === 0) {
                    try {
                        const res = await fetch('/api/churches/all');
                        churches = await res.json();
                        window.__allChurchesCache = Array.isArray(churches) ? churches : [];
                    } catch (e) { churches = []; }
                }
                const keyword = val.toLowerCase();
                const filtered = churches.filter(c => c.name && c.name.toLowerCase().includes(keyword));
                if (filtered.length === 0) {
                    churchSearchResults.innerHTML = '<div class="p-2 text-xs text-gray-500 italic">검색 결과가 없습니다.</div>';
                    churchSearchResults.classList.remove('hidden');
                    return;
                }
                churchSearchResults.innerHTML = filtered.map(c =>
                    `<div class="church-search-item p-2 hover:bg-blue-50 dark:hover:bg-slate-700 cursor-pointer font-bold text-sm text-gray-700 dark:text-slate-200 border-b border-gray-100 dark:border-slate-700" data-name="${c.name}">${c.name}</div>`
                ).join('');
                churchSearchResults.classList.remove('hidden');
                churchSearchResults.querySelectorAll('.church-search-item').forEach(item => {
                    item.onclick = () => {
                        selectedChurch = item.dataset.name;
                        updateSelectedChurchUI();
                        churchSearchInput.value = '';
                        churchSearchResults.innerHTML = '';
                        churchSearchResults.classList.add('hidden');
                    };
                });
            }, 200);
        };
        if (clearSelectedChurchBtn) {
            clearSelectedChurchBtn.onclick = () => { selectedChurch = ''; updateSelectedChurchUI(); };
        }
    })();

    if (!id) {
        console.log("[DEBUG] openGlobalMeetingEditor - No id, opening empty modal");
        const date = defaultDate || new Date().toISOString().split('T')[0];
        openMeetingModal(null, date);
        if (typeof window.syncObsidianPickerDisplay === 'function') {
            window.syncObsidianPickerDisplay('', '');
        }
        const obsSearchEl = document.getElementById('obsidianSermonSearch');
        if (obsSearchEl) obsSearchEl.value = '';
        // 기본 시작/종료 시간 세팅
        if (defaultStartTime) {
            const stEl = document.getElementById('meetingStartTime');
            if (stEl) stEl.value = defaultStartTime;
        }
        if (defaultEndTime) {
            const etEl = document.getElementById('meetingEndTime');
            if (etEl) etEl.value = defaultEndTime;
        }
        return;
    }

    // Fetch and populate details
    try {
        console.log("[DEBUG] openGlobalMeetingEditor - Fetching /api/meetings");
        const res = await fetch('/api/meetings?_=' + Date.now(), { cache: 'no-store' });
        const rawMs = await res.json();
        console.log("[DEBUG] openGlobalMeetingEditor - Fetched meetings count:", rawMs.length);
        
        const ms = rawMs.map(m => {
            let cleanMemo = m.memo || '';
            let rrule_type = 'none', rrule_end_date = '', exdates = '';
            if (cleanMemo.startsWith('__RECURRING__:')) {
                const parts = cleanMemo.split('\n');
                const jsonStr = parts[0].substring('__RECURRING__:'.length);
                cleanMemo = parts.slice(1).join('\n');
                try {
                    const parsed = JSON.parse(jsonStr);
                    rrule_type = parsed.rrule_type || 'none';
                    rrule_end_date = parsed.rrule_end_date || '';
                    exdates = parsed.exdates || '';
                } catch(e) {}
            }
            return {
                ...m,
                rrule_type,
                rrule_end_date,
                exdates,
                memo: cleanMemo
            };
        });

        const m = ms.find(x => x.id == id);
        console.log("[DEBUG] openGlobalMeetingEditor - Found meeting:", m);
        if (m) {
            currentMeetingData = m;
            clickedInstanceDate = m.date; 
            openMeetingModal(m.id, m.date, m.title, m.type, m.sermon_title, m.memo, m.church, m.end_date, m.start_time, m.end_time, m.rrule_type, m.rrule_end_date, m.sermon_bible, m.sermon_tags);
        } else {
            console.warn("[DEBUG] openGlobalMeetingEditor - No meeting found for id:", id);
        }
    } catch(err) {
        console.error(err);
        alert('모임 상세 정보를 가져오는 데 실패했습니다.');
    }
};

async function openMeetingModal(id, date, title = '', type = '', sermon = '', memo = '', church = '', end_date = '', startTime = '', endTime = '', rrule_type = 'none', rrule_end_date = '', sermon_bible = '', sermon_tags = '') {
    currentMeetingId = id; extraAttendees = [];
    titleManuallyEdited = false; // 새로 모달을 열 때마다 "심방 성도 검색 → 명칭 자동 채움" 상태 초기화
    window.__meetingModalOwner = 'editor'; // 저장/삭제 이중 실행 방지: 이 모듈이 모달 소유
    resetCounselingPanel();

    // 신규 등록 기본 구분: 관리자 설정의 첫 관리 구역 구역모임
    if (!type) type = await window.getDefaultMeetingType();

    document.getElementById('meetingRecurrence').value = rrule_type || 'none';
    document.getElementById('meetingRecurrenceEndDate').value = rrule_end_date || '';
    
    const recEndDateField = document.getElementById('recurrenceEndDateField');
    if (rrule_type && rrule_type !== 'none') {
        recEndDateField.classList.remove('hidden');
    } else {
        recEndDateField.classList.add('hidden');
    }
    
    const container = document.getElementById('meetingPanelsContainer');
    if (container) {
        container.classList.remove('hidden');
        setTimeout(() => { container.classList.remove('translate-x-full'); container.classList.add('translate-x-0'); }, 10);
    }

    document.getElementById('meetingModal').classList.remove('hidden'); 
    
    const detailPanel = document.getElementById('meetingDetailPanel');
    if (detailPanel) detailPanel.classList.add('hidden');
    
    document.getElementById('modalTitle').textContent = id ? '기록 수정' : '신규 일정 등록';
    document.getElementById('meetingTitle').value = title;
    document.getElementById('meetingDate').value = date;
    document.getElementById('meetingEndDate').value = end_date || '';
    document.getElementById('meetingSermonBible').value = sermon_bible || '';

    // 구분/번호 셀렉트 초기화 후 값 세팅 (번호 목록은 강효근 관리자 설정 기반, 저장 포맷은 결합 문자열 유지)
    await window.initMeetingTypeSelectors();
    window.setMeetingTypeValue(type);

    if (sermon_tags) {
        currentSermonTagsList = sermon_tags.split(/[,\s#]+/).map(t => t.trim()).filter(t => t.length > 0);
    } else {
        currentSermonTagsList = [];
    }
    renderSermonTagBadges();

    const tagsInput = document.getElementById('meetingSermonTags');
    if (tagsInput) tagsInput.value = '';

    let parsedSermonTitle = sermon || '';
    let parsedTag = '';
    if (type === '설교' && sermon) {
        const tagMatch = sermon.match(/^(.*?)\s*\(([^)]+)\)$/);
        if (tagMatch) {
            parsedSermonTitle = tagMatch[1].trim();
            parsedTag = tagMatch[2].trim();
        }
    }

    let cleanMemoForModal = memo || '';
    let modalObsidianUri = '';
    let modalObsidianFile = '';

    // 1. 메모 내 메타데이터 JSON 및 [obsidian:...] 링크 분리 추출
    if (cleanMemoForModal.startsWith('{')) {
        const firstLine = cleanMemoForModal.split(/\r?\n|\\n/)[0];
        try {
            if (firstLine.endsWith('}')) {
                const parsed = JSON.parse(firstLine);
                if (parsed.obsidian_uri) modalObsidianUri = parsed.obsidian_uri;
                if (parsed.obsidian_file) modalObsidianFile = parsed.obsidian_file;
                cleanMemoForModal = cleanMemoForModal.substring(firstLine.length).replace(/^(\r?\n|\\n)+/, '');
            }
        } catch(e) {}
    }
    const obsMatch = cleanMemoForModal.match(/\[obsidian:\s*(.*?)\]/);
    if (obsMatch) {
        if (!modalObsidianUri) modalObsidianUri = obsMatch[1].trim();
        cleanMemoForModal = cleanMemoForModal.replace(/\[obsidian:\s*.*?\]/g, '').trim();
    }
    if (!modalObsidianUri && currentMeetingData && currentMeetingData.obsidian_uri) {
        modalObsidianUri = currentMeetingData.obsidian_uri;
    }

    document.getElementById('meetingSermon').value = parsedSermonTitle;
    document.getElementById('meetingMemo').value = cleanMemoForModal;
    document.getElementById('deleteMeeting').classList.toggle('hidden', !id);

    if (typeof window.syncObsidianPickerDisplay === 'function') {
        window.syncObsidianPickerDisplay(modalObsidianUri, modalObsidianFile);
    } else {
        const modalObsidianBtn = document.getElementById('modalObsidianBtn');
        if (modalObsidianBtn) {
            if (modalObsidianUri) {
                modalObsidianBtn.href = modalObsidianUri;
                modalObsidianBtn.classList.remove('hidden');
            } else {
                modalObsidianBtn.classList.add('hidden');
            }
        }
    }

    const sermonTagsField = document.getElementById('sermonTagsField');
    if (sermonTagsField) {
        if (type === '설교') {
            sermonTagsField.classList.remove('hidden');
        } else {
            sermonTagsField.classList.add('hidden');
        }
    }
    const directTagInput = document.getElementById('directSermonTag');
    if (directTagInput) {
        directTagInput.value = parsedTag;
    }
    updateSermonTagActiveState(parsedTag);

    // Auto load sermon options
    try {
        const res = await fetch('/api/meetings');
        const ms = await res.json();
        const sermonTitles = [...new Set(ms
            .map(m => m.sermon_title)
            .filter(t => t && t.trim() !== '')
        )];
        const datalist = document.getElementById('sermonListOptions');
        if (datalist) {
            datalist.innerHTML = sermonTitles.map(t => `<option value="${t}"></option>`).join('');
        }
    } catch (err) {
        console.error(err);
    }

    // Time input recommend default hour
    const isAllDayEvent = document.getElementById('isAllDayEvent');
    const startTimeEl = document.getElementById('meetingStartTime');
    const endTimeEl = document.getElementById('meetingEndTime');
    const endTimeField = document.getElementById('meetingEndTimeField');
    if (isAllDayEvent && startTimeEl && endTimeEl) {
        let finalStartTime = startTime;
        let finalEndTime = endTime;

        if (!id && !startTime && type) {
            if (type.includes('구역모임')) { finalStartTime = '19:30'; finalEndTime = '21:30'; }
            else if (type.includes('조모임')) { finalStartTime = '10:30'; finalEndTime = '14:00'; }
        }

        const isAllDay = !finalStartTime;
        isAllDayEvent.checked = isAllDay;
        startTimeEl.value = finalStartTime || '';
        endTimeEl.value = finalEndTime || '';
        
        if (isAllDay) {
            startTimeEl.classList.add('hidden');
            endTimeField.classList.add('hidden');
        } else {
            startTimeEl.classList.remove('hidden');
            endTimeField.classList.remove('hidden');
        }
    }

    // Same day / end date binding
    const isSameDayEvent = document.getElementById('isSameDayEvent');
    const meetingEndDate = document.getElementById('meetingEndDate');
    const isSame = !end_date || date === end_date;
    if (isSameDayEvent && meetingEndDate) {
        isSameDayEvent.checked = isSame;
        if (isSame) {
            meetingEndDate.value = date;
            meetingEndDate.disabled = true;
            meetingEndDate.classList.add('bg-gray-100', 'text-gray-400', 'cursor-not-allowed');
        } else {
            meetingEndDate.value = end_date;
            meetingEndDate.disabled = false;
            meetingEndDate.classList.remove('bg-gray-100', 'text-gray-400', 'cursor-not-allowed');
        }
    }

    selectedChurch = church || '';
    updateSelectedChurchUI();

    await refreshAttendanceList();
}

function initSermonTags() {
    const tagsContainer = document.getElementById('sermonTagsList');
    if (tagsContainer) {
        updateSermonTagActiveState('');
    }
}
initSermonTags();

// =========================================================================
// 달력 화면(index.html)과 모임 현황(meeting_dashboard.html) 공통 상세 패널 렌더러
// =========================================================================
function buildLeadChipsShared(leadTarget, size) {
    const raw = (leadTarget || '').trim();
    if (!raw) return '';
    const px = size === 'md' ? 'text-[10px] px-2' : 'text-[9px] px-1.5';
    const tokens = raw.split(/\s+/).filter(Boolean);
    return tokens.map(tok => {
        if (tok.startsWith('@')) {
            const name = tok.slice(1).trim();
            if (!name) return '';
            if (name === '구원받음') {
                return `<span class="${px} py-0.5 rounded border font-black bg-pink-50 dark:bg-pink-950/20 text-pink-600 dark:text-pink-400 border-pink-200/80 dark:border-pink-900/50">🩷 ${name}</span>`;
            }
            const safe = name.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
            return `<span class="${px} py-0.5 rounded border font-black cursor-pointer hover:underline bg-amber-50 dark:bg-amber-955/20 text-amber-800 dark:text-amber-350 border-amber-200/80 dark:border-amber-900/50" onclick="event.stopPropagation(); if (typeof openMemberHistoryModalByName === 'function') openMemberHistoryModalByName('${safe}');">🤝 ${name}</span>`;
        }
        const name = tok.startsWith('#') ? tok.slice(1).trim() : tok.trim();
        if (!name) return '';
        return `<span class="${px} py-0.5 rounded border font-bold bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-450 border-slate-200 dark:border-slate-700/60">#${name}</span>`;
    }).filter(Boolean).join(' ');
}
if (!window.buildLeadChips) window.buildLeadChips = buildLeadChipsShared;

function getObsidianUriShared(sermon = '', memo = '', explicitUri = '') {
    if (explicitUri && typeof explicitUri === 'string' && explicitUri.trim()) {
        return explicitUri.trim();
    }
    if (memo && typeof memo === 'string') {
        if (memo.trim().startsWith('{')) {
            const firstLine = memo.trim().split(/\r?\n|\\n/)[0];
            try {
                if (firstLine.endsWith('}')) {
                    const meta = JSON.parse(firstLine);
                    if (meta.obsidian_uri) return meta.obsidian_uri.trim();
                }
            } catch (e) {}
        }
        const m = memo.match(/\[obsidian:\s*(.*?)\]/);
        if (m) return m[1].trim();
    }
    // 설교 제목 자체가 옵시디언 파일명 형식(성경번호/축약어/장절 또는 구분코드 mcs/mssm/mss/ms/nbs 포함)인 경우 폴백 지원
    if (sermon && typeof sermon === 'string' && sermon.trim()) {
        const cleanName = sermon.replace(/\.md$/i, '').trim();
        const isObsidianPattern = /^\d{1,2}\s+[가-힣]+/.test(cleanName) || /\b(mcs|mssm|mss|ms|nbs)\b/i.test(cleanName);
        if (isObsidianPattern && !/^\([^)]+\)$/.test(cleanName)) {
            // 부제나 괄호 태그(예: "(새신자말씀)", "(시설부)") 제거 후 원고 파일명으로 연결
            const fileNameOnly = cleanName.replace(/\s*\([^)]*\)$/, '').trim();
            return `obsidian://open?vault=KHG&file=${encodeURIComponent(fileNameOnly)}`;
        }
    }
    return '';
}
window.getObsidianUri = getObsidianUriShared;

function formatMeetingMemoContentShared(rawMemo) {
    if (!rawMemo) return '';
    let text = rawMemo.trim();

    if (text.startsWith('__RECURRING__:')) {
        text = text.split(/\r?\n/).slice(1).join('\n').trim();
    }

    // JSON 형식 메타데이터({"bible":...,"tags":...})는 화면 메모에 노출하지 않고 제거
    if (text.startsWith('{')) {
        const firstLine = text.split(/\r?\n|\\n/)[0];
        try {
            if (firstLine.endsWith('}')) {
                JSON.parse(firstLine);
                text = text.substring(firstLine.length).replace(/^(\r?\n|\\n)+/, '').trim();
            }
        } catch (e) {}
    }

    let leadTarget = '';
    let method = '';

    const leadMatches = [...text.matchAll(/\[lead:\s*(.*?)\]/g)];
    if (leadMatches.length > 0) {
        leadTarget = leadMatches.map(m => m[1].trim()).filter(Boolean).join(' ');
        text = text.replace(/\[lead:\s*.*?\]/g, '');
    }

    const methodMatches = [...text.matchAll(/\[method:\s*(.*?)\]/g)];
    if (methodMatches.length > 0) {
        method = methodMatches[methodMatches.length - 1][1].trim();
        text = text.replace(/\[method:\s*.*?\]/g, '');
    }

    // [obsidian:...] 딥링크는 설교 카드 상단 버튼에 표시되므로 메모 본문에서는 제거
    text = text.replace(/\[obsidian:\s*.*?\]/g, '');
    text = text.replace(/\[(대면상담|전화상담|성도|전도대상)\]/g, '');
    text = text.trim();

    let leadChipsHtml = '';
    if (leadTarget) {
        leadChipsHtml = (window.buildLeadChips || buildLeadChipsShared)(leadTarget, 'md');
    }

    let methodChipHtml = '';
    if (method && method !== '대면') {
        methodChipHtml = `<span class="text-[10px] font-bold bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 px-2 py-0.5 rounded border border-amber-200/60 dark:border-amber-700/40">${method}</span>`;
    }

    if (!leadChipsHtml && !methodChipHtml && !text) return '';

    return `
        <div class="mb-4">
            <h4 class="text-xs font-black text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg>
                메모
            </h4>
            <div class="space-y-2">
                ${(leadChipsHtml || methodChipHtml) ? `
                    <div class="flex flex-wrap gap-1.5 items-center">
                        ${methodChipHtml}
                        ${leadChipsHtml}
                    </div>
                ` : ''}
                ${text ? `<p class="text-sm font-medium text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed pl-3 border-l-2 border-slate-300 dark:border-slate-600">${text}</p>` : ''}
            </div>
        </div>
    `;
}
window.formatMeetingMemoContent = formatMeetingMemoContentShared;

function formatTestimonySnapshotShared(rawSnapshot, memberStatus) {
    if (!rawSnapshot) return '';
    let text = rawSnapshot.trim().replace(/^\[상담\]/g, '').trim();

    const tagMatches = text.match(/#\S+/g) || [];
    const uniqueTags = Array.from(new Set(tagMatches));

    let cleanContent = text.replace(/#\S+/g, '').trim();
    cleanContent = cleanContent.replace(/\s+/g, ' ');

    const isEv = memberStatus === 'evangelism';
    const tagBgClass = isEv
        ? 'bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-300 border-orange-200/60 dark:border-orange-700/40'
        : 'bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 border-indigo-200/60 dark:border-indigo-700/40';

    let tagsHtml = '';
    if (uniqueTags.length > 0) {
        tagsHtml = `<div class="flex flex-wrap gap-1 mb-2">${uniqueTags.map(t =>
            `<span class="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full border ${tagBgClass}">${t}</span>`
        ).join('')}</div>`;
    }

    return `
        ${tagsHtml}
        ${cleanContent ? `<p class="text-[13px] md:text-sm font-medium text-slate-700 dark:text-slate-200 pl-3 border-l-2 border-indigo-500 dark:border-indigo-400 leading-relaxed">${cleanContent}</p>` : ''}
    `;
}
window.formatTestimonySnapshot = formatTestimonySnapshotShared;

window.renderUnifiedMeetingDetailHTML = function({
    type = '',
    memo = '',
    church = '',
    sermon = '',
    sermonBible = '',
    sermonTags = '',
    obsidianUri = '',
    presentList = [],
    absenteesList = [],
    testimonyList = []
}) {
    const typeStr = type || '';
    const isCounselingType = (typeStr === '상담' || typeStr === '개인상담');

    // 메모 안에 JSON 메타데이터가 아직 분리되지 않은 경우 안전하게 추출
    let resolvedBible = sermonBible || '';
    let resolvedTags = sermonTags || '';
    let resolvedObsidianUri = obsidianUri || '';
    let cleanMemo = memo || '';

    if (cleanMemo.trim().startsWith('{')) {
        const firstLine = cleanMemo.trim().split(/\r?\n|\\n/)[0];
        try {
            if (firstLine.endsWith('}')) {
                const meta = JSON.parse(firstLine);
                if (!resolvedBible && meta.bible) resolvedBible = meta.bible;
                if (!resolvedTags && meta.tags) resolvedTags = meta.tags;
                if (!resolvedObsidianUri && meta.obsidian_uri) resolvedObsidianUri = meta.obsidian_uri;
                cleanMemo = cleanMemo.trim().substring(firstLine.length).replace(/^(\r?\n|\\n)+/, '');
            }
        } catch (e) {}
    }

    const finalObsidianUri = getObsidianUriShared(sermon, memo, resolvedObsidianUri);

    if (typeStr === '교회행사') {
        const displayMemo = cleanMemo.replace(/\[obsidian:\s*.*?\]/g, '').trim();
        if (displayMemo) {
            return `
                <div class="mb-4 bg-teal-50/50 dark:bg-teal-950/10 p-4.5 rounded-xl border border-teal-100/70 dark:border-teal-900/30 shadow-sm">
                    <h4 class="text-xs font-black text-teal-700 dark:text-teal-400 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                        <svg class="w-4 h-4 text-teal-600 dark:text-teal-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg>
                        행사 메모 / 안내 사항
                    </h4>
                    <p class="text-base text-slate-800 dark:text-slate-200 font-semibold whitespace-pre-wrap leading-relaxed">${displayMemo}</p>
                </div>
            `;
        }
        return `
            <div class="mb-4 bg-slate-50/50 dark:bg-slate-900/40 p-4.5 rounded-xl border border-slate-200 dark:border-slate-800/80 text-center">
                <p class="text-sm text-slate-400 italic py-2">등록된 행사 메모가 없습니다.</p>
            </div>
        `;
    }

    let absentHtml = '';
    if (absenteesList && absenteesList.length > 0) {
        absentHtml = `
            <div class="mt-6 pt-4 border-t border-dashed border-slate-200 dark:border-slate-800/80">
                <h4 class="text-xs font-black text-gray-400 dark:text-slate-500 mb-2 uppercase tracking-wider">미참석자 (${absenteesList.length}명)</h4>
                <div class="flex flex-wrap gap-1">
                    ${absenteesList.map(m => `<span class="px-2.5 py-1 bg-gray-100 dark:bg-slate-800/40 text-gray-500 dark:text-slate-400 rounded text-xs font-bold">${m.name || '성도'}</span>`).join('')}
                </div>
            </div>
        `;
    }

    let testimonyHtml = '';
    if (testimonyList && testimonyList.length > 0) {
        const testimonySectionTitle = isCounselingType ? '상담 내용' : `간증 (${testimonyList.length}명)`;
        testimonyHtml = `
            <div class="mt-6 pt-4 border-t border-dashed border-slate-200 dark:border-slate-800/80">
                <h4 class="text-xs font-black text-blue-700 dark:text-blue-400 mb-2 uppercase tracking-wider">${testimonySectionTitle}</h4>
                <div class="space-y-3">
                    ${testimonyList.map(a => `
                        <div class="p-3 bg-blue-50/70 dark:bg-blue-950/20 rounded-xl border border-blue-100 dark:border-blue-900/30">
                            <div class="font-bold text-blue-800 dark:text-blue-300 text-sm mb-1">${a.members?.name || a.name || '성도'}</div>
                            ${formatTestimonySnapshotShared(a.testimony_snapshot, a.member_status)}
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    }

    return `
        <div class="mb-4 bg-white dark:bg-[#1e293b] p-4.5 rounded-xl shadow-sm border border-slate-100 dark:border-slate-800/80 flex justify-between items-center">
            <span class="font-bold text-lg dark:text-slate-200">총 참석</span>
            <span class="text-3xl font-black text-blue-600 dark:text-blue-400">${presentList.length}명</span>
        </div>
        ${church ? `<div class="mb-4 bg-blue-50 dark:bg-blue-950/20 p-4 rounded-xl border border-blue-200 dark:border-blue-900/30"><h4 class="text-xs font-black text-blue-700 dark:text-blue-400">외부 교회</h4><p class="font-bold text-lg dark:text-slate-200">${church}</p></div>` : ''}
        ${sermon ? `
            <div class="mb-4 bg-yellow-50 dark:bg-amber-950/20 p-4 rounded-xl border border-yellow-200 dark:border-amber-900/30">
                <div class="flex items-center justify-between mb-1.5 flex-wrap gap-2">
                    <div class="flex items-center gap-2">
                        <h4 class="text-xs font-black text-yellow-700 dark:text-amber-400">설교</h4>
                        ${resolvedBible ? `<span class="px-2 py-0.5 bg-yellow-100 dark:bg-yellow-900/50 text-yellow-800 dark:text-yellow-200 rounded text-[11px] font-bold border border-yellow-300 dark:border-yellow-700/60">📖 ${resolvedBible}</span>` : ''}
                    </div>
                    ${finalObsidianUri ? `
                    <a href="${finalObsidianUri}" target="_blank" class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-purple-100 hover:bg-purple-200 dark:bg-purple-950/60 dark:hover:bg-purple-900/80 text-purple-800 dark:text-purple-300 border border-purple-300 dark:border-purple-800/80 text-xs font-black transition-all shadow-sm" title="내 PC의 옵시디언 앱에서 설교 원고 열기">
                        <span class="text-xs">🟣</span> 옵시디언 원고 열기
                    </a>
                    ` : `
                    <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800/60 text-slate-400 dark:text-slate-500 border border-slate-200 dark:border-slate-700/60 text-xs font-bold cursor-not-allowed select-none" title="연결된 옵시디언 설교 원고가 없습니다">
                        <span class="text-xs opacity-60">⚪</span> 옵시디언 원고 없음
                    </span>
                    `}
                </div>
                <p class="font-bold text-lg dark:text-slate-100">${sermon}</p>
            </div>
        ` : ''}
        ${(resolvedTags && typeof resolvedTags === 'string') ? `
            <div class="mb-4 flex flex-wrap gap-1.5">
                ${resolvedTags.split(/[,\s#]+/).map(t => t.trim()).filter(t => t.length > 0).map(t => `<span class="px-2 py-1 bg-amber-100/70 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 dark:border dark:border-amber-900/30 rounded-lg text-xs font-bold">#${t}</span>`).join('')}
            </div>
        ` : ''}
        ${formatMeetingMemoContentShared(cleanMemo)}

        ${isCounselingType ? '' : `
        <div class="mb-4">
            <h4 class="text-xs font-black text-blue-600 dark:text-blue-400 mb-2 uppercase tracking-wider">참석자</h4>
            <div class="flex flex-wrap gap-1">
                ${presentList.length > 0 ? presentList.map(a => `<span class="px-2.5 py-1.5 bg-blue-100 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 dark:border dark:border-blue-900/30 rounded text-xs font-bold">${a.members?.name || a.name || '성도'}</span>`).join('') : '<span class="text-xs text-slate-400">참석자가 없습니다.</span>'}
            </div>
        </div>
        `}

        ${absentHtml}
        ${testimonyHtml}
    `;
};

})();

