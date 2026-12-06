document.addEventListener('DOMContentLoaded', () => {
    let allYouth = [];
    let allHistory = [];
    let currentView = 'all';

    const esc = (v) => String(v || '').replace(/[&<>"']/g, ch => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));

    function compressImageToDataUrl(file, maxDim = 600) {
        return new Promise((resolve, reject) => {
            if (!file) return resolve('');
            const reader = new FileReader();
            reader.onerror = reject;
            reader.onload = (ev) => {
                const img = new Image();
                img.onerror = reject;
                img.onload = () => {
                    let w = img.width, h = img.height;
                    if (w > maxDim || h > maxDim) {
                        if (w >= h) { h = Math.round((h * maxDim) / w); w = maxDim; }
                        else { w = Math.round((w * maxDim) / h); h = maxDim; }
                    }
                    const canvas = document.createElement('canvas');
                    canvas.width = w;
                    canvas.height = h;
                    canvas.getContext('2d').drawImage(img, 0, 0, w, h);
                    resolve(canvas.toDataURL('image/jpeg', 0.8));
                };
                img.src = ev.target.result;
            };
            reader.readAsDataURL(file);
        });
    }

    function openPhotoViewer(url, caption) {
        if (!url) return;
        const old = document.getElementById('etcPhotoViewerOverlay');
        if (old) old.remove();
        const ov = document.createElement('div');
        ov.id = 'etcPhotoViewerOverlay';
        ov.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.88);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:16px;cursor:zoom-out;';
        const img = document.createElement('img');
        img.src = url;
        img.alt = caption || '사진';
        img.style.cssText = 'max-width:94vw;max-height:84vh;object-fit:contain;border-radius:14px;box-shadow:0 20px 60px rgba(0,0,0,.6);';
        const cap = document.createElement('div');
        cap.textContent = (caption ? caption + '  ·  ' : '') + '화면을 누르면 닫힙니다';
        cap.style.cssText = 'margin-top:10px;color:rgba(255,255,255,.9);font-weight:700;font-size:13px;';
        const close = () => { ov.remove(); document.removeEventListener('keydown', onKey); };
        const onKey = (ev) => { if (ev.key === 'Escape') close(); };
        ov.addEventListener('click', close);
        document.addEventListener('keydown', onKey);
        ov.appendChild(img);
        ov.appendChild(cap);
        document.body.appendChild(ov);
    }

    const getTodayKst = () => {
        const now = new Date(Date.now() + 9 * 60 * 60 * 1000);
        return now.toISOString().split('T')[0];
    };

    const getAgeLabel = (birthYear) => {
        const by = parseInt(birthYear, 10);
        if (isNaN(by) || by < 1940 || by > 2020) return '';
        const age = 2026 - by + 1;
        return `${String(by).slice(-2)}년생 (${age}세)`;
    };

    const getAffilLabel = (y, includeDistrict = false) => {
        const parts = [];
        if (y.church && y.church !== '서울중앙교회') parts.push(y.church);
        if (y.parish && y.parish !== '교구정보없음') parts.push(y.parish);
        if (includeDistrict && y.district && y.district !== '구역정보없음') parts.push(y.district);
        return parts.join(' ') || '소속 미입력';
    };

    const statusBadgeClass = (st) => {
        if (st === '성사') return 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60';
        if (st === '교제중') return 'bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/60';
        if (st === '만남중') return 'bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800/60';
        if (st === '마무리') return 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700';
        return 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60';
    };

    function getHistoryForYouth(y) {
        return allHistory.filter(h =>
            (y.bs === 'B' && (h.brother_id === y.id || (!h.brother_id && h.brother_name === y.name))) ||
            (y.bs === 'S' && (h.sister_id === y.id || (!h.sister_id && h.sister_name === y.name)))
        );
    }

    async function loadOverview() {
        try {
            const res = await fetch('/api/etc/overview?_t=' + Date.now(), { cache: 'no-store' });
            if (res.status === 403) {
                document.querySelector('main').innerHTML = '<div class="p-10 text-center font-bold text-rose-600">관리자 전용 메뉴입니다.</div>';
                return;
            }
            if (!res.ok) throw new Error('데이터 조회 실패');
            const data = await res.json();
            allYouth = Array.isArray(data.youth) ? data.youth : [];
            allHistory = Array.isArray(data.history) ? data.history : [];
            renderAll();
        } catch (err) {
            console.error(err);
            alert('데이터를 불러오는 중 오류가 발생했습니다.');
        }
    }

    function renderAll() {
        const q = (document.getElementById('etcSearchInput')?.value || '').trim().toLowerCase();
        const sourceFilter = document.getElementById('etcSourceFilter')?.value || 'all';
        const showHidden = !!document.getElementById('etcShowHidden')?.checked;

        const visibleBase = allYouth.filter(y => showHidden || !y.excluded);
        const filtered = visibleBase.filter(y => {
            const myHist = getHistoryForYouth(y);
            if (sourceFilter === 'internal' && y.source !== 'internal') return false;
            if (sourceFilter === 'external' && y.source !== 'external') return false;
            if (sourceFilter === 'has_history' && myHist.length === 0) return false;
            if (q) {
                const hay = `${y.name} ${y.church} ${y.parish} ${y.district} ${y.church_service} ${y.job} ${y.region} ${y.memo} ${myHist.map(h => `${h.brother_name} ${h.sister_name} ${h.memo}`).join(' ')}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });

        const sortByAgeDesc = (a, b) => {
            const ya = parseInt(a.birth_year, 10);
            const yb = parseInt(b.birth_year, 10);
            const va = !isNaN(ya) && ya >= 1940 && ya <= 2020 ? ya : 9999;
            const vb = !isNaN(yb) && yb >= 1940 && yb <= 2020 ? yb : 9999;
            if (va !== vb) return va - vb; // 출생연도가 작을수록 나이가 많음
            return String(a.name || '').localeCompare(String(b.name || ''), 'ko');
        };
        const brothers = filtered.filter(y => y.bs === 'B').sort(sortByAgeDesc);
        const sisters = filtered.filter(y => y.bs === 'S').sort(sortByAgeDesc);

        document.getElementById('statTotal').textContent = visibleBase.length;
        document.getElementById('statBrother').textContent = visibleBase.filter(y => y.bs === 'B').length;
        document.getElementById('statSister').textContent = visibleBase.filter(y => y.bs === 'S').length;
        document.getElementById('statExternal').textContent = visibleBase.filter(y => y.source === 'external').length;
        document.getElementById('statHistory').textContent = allHistory.length;

        document.getElementById('brothersColCount').textContent = `${brothers.length}명`;
        document.getElementById('sistersColCount').textContent = `${sisters.length}명`;

        renderYouthList('brothersList', brothers);
        renderYouthList('sistersList', sisters);
        renderHistoryList(q);
        applyViewTabs();
    }

    function renderYouthList(containerId, list) {
        const el = document.getElementById(containerId);
        if (!el) return;
        if (list.length === 0) {
            el.innerHTML = '<div class="col-span-full py-8 text-center text-xs text-slate-400 italic">해당하는 청년이 없습니다.</div>';
            return;
        }
        el.innerHTML = list.map(y => {
            const ageStr = getAgeLabel(y.birth_year);
            const affil = getAffilLabel(y);
            const myHist = getHistoryForYouth(y);
            const latest = myHist[0];
            const isDating = latest && latest.status === '교제중';
            const partnerName = latest ? (y.bs === 'B' ? latest.sister_name : latest.brother_name) : '';
            const details = [y.church_service, y.job, y.region, y.salvation_year ? `구원 ${y.salvation_year}` : ''].filter(Boolean).join(' · ');

            const cardToneCls = y.excluded
                ? 'opacity-45 border-dashed border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-[#0B0F19]/40'
                : (isDating
                    ? 'opacity-55 hover:opacity-85 saturate-50 border-slate-200/60 dark:border-slate-800/60 bg-slate-100/70 dark:bg-slate-900/40'
                    : 'border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-[#0B0F19]/40 hover:border-blue-400/60');

            return `
                <div class="etc-youth-card p-2 rounded-xl border ${cardToneCls} transition flex flex-col justify-between gap-1.5" data-id="${esc(y.id)}">
                    <div class="space-y-1">
                        <div class="flex items-start gap-1.5 min-w-0">
                            ${y.photo_url
                                ? `<button type="button" class="etc-photo-zoom w-14 h-14 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 shrink-0 cursor-zoom-in shadow-sm" data-photo="${esc(y.photo_url)}" data-name="${esc(y.name)}"><img src="${esc(y.photo_url)}" alt="${esc(y.name)}" class="w-full h-full object-cover"></button>`
                                : `<div class="w-14 h-14 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-800/80 flex items-center justify-center shrink-0 font-black text-base ${y.bs === 'B' ? 'text-blue-600 dark:text-blue-400' : 'text-rose-600 dark:text-rose-400'}">${esc(String(y.name || '?').slice(0, 1))}</div>`
                            }
                            <div class="min-w-0 flex-1">
                                <div class="flex items-center gap-1 flex-wrap leading-tight">
                                    <span class="font-black text-xs text-slate-800 dark:text-slate-100 truncate">${esc(y.name)}</span>
                                    ${ageStr ? `<span class="text-[10px] font-bold text-slate-500 dark:text-slate-400 whitespace-nowrap">${esc(ageStr)}</span>` : ''}
                                </div>
                                <div class="flex flex-wrap items-center gap-1 mt-0.5">
                                    <span class="px-1.5 py-0.2 rounded text-[9px] font-bold truncate max-w-full ${y.source === 'external' ? 'bg-purple-100 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300' : 'bg-slate-200/70 text-slate-700 dark:bg-slate-800 dark:text-slate-300'}">${esc(affil)}</span>
                                    ${y.excluded ? '<span class="px-1 py-0.2 rounded bg-rose-100 text-rose-600 text-[9px] font-black">숨김</span>' : ''}
                                </div>
                            </div>
                        </div>
                        ${details ? `<div class="text-[10px] font-semibold text-slate-600 dark:text-slate-300 truncate">${esc(details)}</div>` : ''}
                        ${y.memo ? `<p class="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-1 leading-snug">${esc(y.memo)}</p>` : ''}
                        ${latest ? `
                            <div class="flex items-center gap-1 text-[10px] truncate">
                                <span class="px-1 py-0.2 rounded border text-[9px] font-black shrink-0 ${statusBadgeClass(latest.status)}">${esc(latest.status)}</span>
                                <span class="font-bold text-slate-600 dark:text-slate-300 truncate">${myHist.length}건 · ${esc(partnerName)}</span>
                            </div>
                        ` : ''}
                    </div>
                    <div class="flex items-center justify-end gap-1 pt-1 border-t border-slate-200/60 dark:border-slate-800/70">
                        <button type="button" class="etc-add-hist-btn px-1.5 py-0.5 rounded bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-[10px] font-black cursor-pointer" data-id="${esc(y.id)}">+이력</button>
                        <button type="button" class="etc-edit-youth-btn px-1.5 py-0.5 rounded bg-white hover:bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 text-[10px] font-bold cursor-pointer" data-id="${esc(y.id)}">상세</button>
                        <button type="button" class="etc-toggle-exclude-btn px-1.5 py-0.5 rounded ${y.excluded ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300' : 'bg-rose-50 hover:bg-rose-100 text-rose-600 dark:bg-rose-950/30 dark:text-rose-300'} text-[10px] font-bold cursor-pointer" data-id="${esc(y.id)}">${y.excluded ? '복구' : '제외'}</button>
                    </div>
                </div>
            `;
        }).join('');
    }

    function renderHistoryList(q) {
        const el = document.getElementById('historyList');
        const countEl = document.getElementById('historyListCount');
        if (!el) return;
        const list = q
            ? allHistory.filter(h => `${h.date} ${h.brother_name} ${h.brother_info} ${h.sister_name} ${h.sister_info} ${h.status} ${h.memo}`.toLowerCase().includes(q))
            : allHistory;
        if (countEl) countEl.textContent = `${list.length}건`;
        if (list.length === 0) {
            el.innerHTML = '<div class="py-10 text-center text-xs text-slate-400 italic">아직 기록된 소개 이력이 없습니다.</div>';
            return;
        }
        el.innerHTML = list.map(h => `
            <div class="p-3.5 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition flex flex-wrap items-start justify-between gap-3">
                <div class="space-y-1 min-w-0 flex-1">
                    <div class="flex flex-wrap items-center gap-2">
                        <span class="text-xs font-black text-slate-500 dark:text-slate-400">${esc(h.date)}</span>
                        <span class="px-2 py-0.5 rounded-full border text-[10px] font-black ${statusBadgeClass(h.status)}">${esc(h.status)}</span>
                        <span class="text-sm font-black text-blue-700 dark:text-blue-300">${esc(h.brother_name)}</span>
                        ${h.brother_info ? `<span class="text-[11px] text-slate-400">(${esc(h.brother_info)})</span>` : ''}
                        <span class="text-xs font-black text-slate-400">↔</span>
                        <span class="text-sm font-black text-rose-700 dark:text-rose-300">${esc(h.sister_name)}</span>
                        ${h.sister_info ? `<span class="text-[11px] text-slate-400">(${esc(h.sister_info)})</span>` : ''}
                    </div>
                    ${h.memo ? `<p class="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">${esc(h.memo)}</p>` : ''}
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                    <button type="button" class="etc-edit-hist-btn px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 cursor-pointer" data-id="${h.id}">수정</button>
                    <button type="button" class="etc-del-hist-btn px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 text-[11px] font-bold cursor-pointer" data-id="${h.id}">삭제</button>
                </div>
            </div>
        `).join('');
    }

    function applyViewTabs() {
        const board = document.getElementById('etcBoardSection');
        const bCol = document.getElementById('brothersCol');
        const sCol = document.getElementById('sistersCol');
        const hist = document.getElementById('etcHistorySection');
        if (currentView === 'all') {
            board.classList.remove('hidden');
            bCol.classList.remove('hidden');
            sCol.classList.remove('hidden');
            hist.classList.remove('hidden');
        } else if (currentView === 'brothers') {
            board.classList.remove('hidden');
            bCol.classList.remove('hidden');
            sCol.classList.add('hidden');
            hist.classList.add('hidden');
        } else if (currentView === 'sisters') {
            board.classList.remove('hidden');
            bCol.classList.add('hidden');
            sCol.classList.remove('hidden');
            hist.classList.add('hidden');
        } else if (currentView === 'history') {
            board.classList.add('hidden');
            hist.classList.remove('hidden');
        }
    }

    // ---- Youth Modal ----
    const youthModal = document.getElementById('etcYouthModal');
    const youthForm = document.getElementById('etcYouthForm');

    function openYouthModal(youthObj = null) {
        const isEdit = !!youthObj;
        const isInternal = isEdit && youthObj.source === 'internal';
        document.getElementById('etcYouthModalTitle').textContent = isEdit
            ? `${youthObj.name} (${isInternal ? '우리 교구' : '타교구·타교회'})`
            : '타교구 / 타교회 청년 등록';
        document.getElementById('youthFormId').value = isEdit ? youthObj.id : '';
        document.getElementById('youthFormSource').value = isEdit ? youthObj.source : 'external';

        document.getElementById('youthName').value = youthObj?.name || '';
        document.getElementById('youthBs').value = youthObj?.bs || 'B';
        document.getElementById('youthBirthYear').value = youthObj?.birth_year || '';
        document.getElementById('youthChurch').value = youthObj?.church || '서울중앙교회';
        document.getElementById('youthParish').value = youthObj?.parish || '';
        document.getElementById('youthDistrict').value = youthObj?.district || youthObj?.phone || '';

        ['youthName', 'youthBs', 'youthChurch', 'youthParish', 'youthDistrict'].forEach(id => {
            const inp = document.getElementById(id);
            if (inp) inp.disabled = isInternal;
        });
        const birthInp = document.getElementById('youthBirthYear');
        if (birthInp) birthInp.disabled = false;

        document.getElementById('youthChurchService').value = youthObj?.church_service || '';
        document.getElementById('youthJob').value = youthObj?.job || '';
        document.getElementById('youthRegion').value = youthObj?.region || '';
        document.getElementById('youthSalvationYear').value = youthObj?.salvation_year || '';
        document.getElementById('youthHeight').value = youthObj?.height || '';
        document.getElementById('youthMemo').value = youthObj?.memo || '';
        setYouthModalPhoto(youthObj?.photo_url || '');

        const exclWrap = document.getElementById('youthExcludedWrap');
        const exclChk = document.getElementById('youthExcluded');
        if (isEdit) {
            exclWrap.classList.remove('hidden');
            exclChk.checked = !!youthObj.excluded;
        } else {
            exclWrap.classList.add('hidden');
            exclChk.checked = false;
        }

        const delBtn = document.getElementById('deleteEtcYouthBtn');
        delBtn.classList.toggle('hidden', !isEdit || isInternal);

        const histWrap = document.getElementById('youthPersonalHistoryWrap');
        const histList = document.getElementById('youthPersonalHistoryList');
        if (isEdit) {
            histWrap.classList.remove('hidden');
            const myHist = getHistoryForYouth(youthObj);
            histList.innerHTML = myHist.length > 0
                ? myHist.map(h => `
                    <div class="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 flex items-start justify-between gap-2">
                        <div class="min-w-0 flex-1">
                            <div>
                                <span class="font-bold text-slate-500">${esc(h.date)}</span>
                                <span class="px-1.5 py-0.5 rounded border text-[10px] font-black ml-1 ${statusBadgeClass(h.status)}">${esc(h.status)}</span>
                                <span class="font-black ml-1">${esc(youthObj.bs === 'B' ? h.sister_name : h.brother_name)}</span>
                            </div>
                            ${h.memo ? `<div class="text-slate-600 dark:text-slate-300 mt-1 whitespace-pre-wrap">${esc(h.memo)}</div>` : ''}
                        </div>
                        <div class="flex items-center gap-1 shrink-0">
                            <button type="button" class="etc-edit-hist-btn px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 text-[10px] font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 cursor-pointer" data-id="${h.id}">수정</button>
                            <button type="button" class="etc-del-hist-btn px-2 py-0.5 rounded-md bg-rose-50 hover:bg-rose-100 text-rose-600 text-[10px] font-bold cursor-pointer" data-id="${h.id}">삭제</button>
                        </div>
                    </div>
                `).join('')
                : '<p class="text-slate-400 italic">기록된 소개 이력이 없습니다.</p>';
        } else {
            histWrap.classList.add('hidden');
        }

        youthModal.classList.remove('hidden');
    }

    function setYouthModalPhoto(url) {
        const clean = String(url || '').trim();
        const urlInp = document.getElementById('youthPhotoUrl');
        const img = document.getElementById('youthPhotoPreview');
        const ph = document.getElementById('youthPhotoPlaceholder');
        const clr = document.getElementById('clearYouthPhotoBtn');
        const fileInp = document.getElementById('youthPhotoFile');
        if (urlInp) urlInp.value = clean;
        if (fileInp) fileInp.value = '';
        if (img && ph && clr) {
            if (clean) {
                img.src = clean;
                img.classList.remove('hidden');
                ph.classList.add('hidden');
                clr.classList.remove('hidden');
            } else {
                img.src = '';
                img.classList.add('hidden');
                ph.classList.remove('hidden');
                clr.classList.add('hidden');
            }
        }
    }

    document.getElementById('youthPhotoFile')?.addEventListener('change', async (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        const dataUrl = await compressImageToDataUrl(f, 600);
        setYouthModalPhoto(dataUrl);
    });
    document.getElementById('clearYouthPhotoBtn')?.addEventListener('click', () => setYouthModalPhoto(''));

    function setManualHistoryPhoto(side, url) {
        const clean = String(url || '').trim();
        const prefix = side === 'B' ? 'Brother' : 'Sister';
        const inp = document.getElementById(`history${prefix}ManualPhoto`);
        const img = document.getElementById(`history${prefix}ManualPhotoPreview`);
        const clr = document.getElementById(`clear${prefix}ManualPhoto`);
        const fileInp = document.getElementById(`history${prefix}ManualPhotoFile`);
        if (inp) inp.value = clean;
        if (fileInp) fileInp.value = '';
        if (img && clr) {
            if (clean) { img.src = clean; img.classList.remove('hidden'); clr.classList.remove('hidden'); }
            else { img.src = ''; img.classList.add('hidden'); clr.classList.add('hidden'); }
        }
    }

    document.getElementById('historyBrotherManualPhotoFile')?.addEventListener('change', async (e) => {
        const f = e.target.files?.[0];
        if (f) setManualHistoryPhoto('B', await compressImageToDataUrl(f, 600));
    });
    document.getElementById('clearBrotherManualPhoto')?.addEventListener('click', () => setManualHistoryPhoto('B', ''));
    document.getElementById('historySisterManualPhotoFile')?.addEventListener('change', async (e) => {
        const f = e.target.files?.[0];
        if (f) setManualHistoryPhoto('S', await compressImageToDataUrl(f, 600));
    });
    document.getElementById('clearSisterManualPhoto')?.addEventListener('click', () => setManualHistoryPhoto('S', ''));

    // 클립보드 이미지 읽기 헬퍼 (버튼 클릭용 + Ctrl+V 붙여넣기용)
    async function readClipboardImageFile() {
        if (!navigator.clipboard || !navigator.clipboard.read) {
            alert('이 브라우저에서는 버튼 읽기가 제한됩니다. 창이 열린 상태에서 Ctrl+V(또는 Cmd+V)를 눌러 붙여넣기 해 주세요.');
            return null;
        }
        try {
            const items = await navigator.clipboard.read();
            for (const item of items) {
                const imgType = (item.types || []).find(t => t.startsWith('image/'));
                if (imgType) {
                    const blob = await item.getType(imgType);
                    return blob;
                }
            }
            alert('클립보드에 복사된 이미지가 없습니다. 화면 캡처(Win+Shift+S) 후 다시 시도해 주세요.');
        } catch (err) {
            alert('클립보드 접근 권한이 필요하거나 지원되지 않습니다. Ctrl+V(또는 Cmd+V)로 바로 붙여넣기 해 주세요.');
        }
        return null;
    }

    document.getElementById('pasteYouthPhotoBtn')?.addEventListener('click', async () => {
        const blob = await readClipboardImageFile();
        if (blob) setYouthModalPhoto(await compressImageToDataUrl(blob, 600));
    });
    document.getElementById('pasteBrotherManualPhoto')?.addEventListener('click', async () => {
        const blob = await readClipboardImageFile();
        if (blob) setManualHistoryPhoto('B', await compressImageToDataUrl(blob, 600));
    });
    document.getElementById('pasteSisterManualPhoto')?.addEventListener('click', async () => {
        const blob = await readClipboardImageFile();
        if (blob) setManualHistoryPhoto('S', await compressImageToDataUrl(blob, 600));
    });

    // 모달이 열려 있을 때 Ctrl+V / Cmd+V 로 이미지 바로 붙여넣기
    document.addEventListener('paste', async (e) => {
        const items = e.clipboardData?.items;
        if (!items) return;
        let imageFile = null;
        for (const item of items) {
            if (item.type && item.type.startsWith('image/')) {
                imageFile = item.getAsFile();
                break;
            }
        }
        if (!imageFile) return;

        if (!historyModal.classList.contains('hidden')) {
            const bOpen = !document.getElementById('historyBrotherManualWrap')?.classList.contains('hidden');
            const sOpen = !document.getElementById('historySisterManualWrap')?.classList.contains('hidden');
            if (!bOpen && !sOpen) return;
            e.preventDefault();
            const dataUrl = await compressImageToDataUrl(imageFile, 600);
            const activeEl = document.activeElement;
            if (sOpen && (!bOpen || document.getElementById('historySisterManualWrap')?.contains(activeEl) || activeEl?.id === 'historySisterSelect')) {
                setManualHistoryPhoto('S', dataUrl);
            } else if (bOpen) {
                setManualHistoryPhoto('B', dataUrl);
            }
            return;
        }

        if (!youthModal.classList.contains('hidden')) {
            e.preventDefault();
            const dataUrl = await compressImageToDataUrl(imageFile, 600);
            setYouthModalPhoto(dataUrl);
        }
    });

    if (youthForm) {
        youthForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const id = document.getElementById('youthFormId').value;
            const source = document.getElementById('youthFormSource').value;
            const payload = {
                birth_year: document.getElementById('youthBirthYear')?.value.trim() || '',
                church_service: document.getElementById('youthChurchService')?.value.trim() || '',
                job: document.getElementById('youthJob').value.trim(),
                region: document.getElementById('youthRegion').value.trim(),
                salvation_year: document.getElementById('youthSalvationYear').value.trim(),
                height: document.getElementById('youthHeight').value.trim(),
                photo_url: document.getElementById('youthPhotoUrl')?.value.trim() || '',
                memo: document.getElementById('youthMemo').value.trim(),
                excluded: document.getElementById('youthExcluded').checked
            };
            if (source === 'external') {
                payload.name = document.getElementById('youthName').value.trim();
                payload.bs = document.getElementById('youthBs').value;
                payload.birth_year = document.getElementById('youthBirthYear').value.trim();
                payload.church = document.getElementById('youthChurch').value.trim();
                payload.parish = document.getElementById('youthParish').value.trim();
                payload.district = document.getElementById('youthDistrict').value.trim();
            }
            const url = id ? `/api/etc/youth/${encodeURIComponent(id)}` : '/api/etc/youth';
            const method = id ? 'PUT' : 'POST';
            const res = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                return alert(err.error || '저장에 실패했습니다.');
            }
            youthModal.classList.add('hidden');
            await loadOverview();
        });
    }

    document.getElementById('deleteEtcYouthBtn')?.addEventListener('click', async () => {
        const id = document.getElementById('youthFormId').value;
        if (!id || !confirm('이 외부 청년 정보를 삭제할까요?')) return;
        const res = await fetch(`/api/etc/youth/${encodeURIComponent(id)}`, { method: 'DELETE' });
        if (res.ok) {
            youthModal.classList.add('hidden');
            await loadOverview();
        }
    });

    document.getElementById('youthModalAddHistoryBtn')?.addEventListener('click', () => {
        const id = document.getElementById('youthFormId').value;
        const y = allYouth.find(x => x.id === id);
        youthModal.classList.add('hidden');
        openHistoryModal(null, y || null);
    });

    // ---- History Modal ----
    const historyModal = document.getElementById('etcHistoryModal');
    const historyForm = document.getElementById('etcHistoryForm');

    function populateYouthSelect(selectId, list, selectedId) {
        const sel = document.getElementById(selectId);
        if (!sel) return;
        const sorted = [...list].sort((a, b) => {
            const ya = parseInt(a.birth_year, 10);
            const yb = parseInt(b.birth_year, 10);
            const va = !isNaN(ya) && ya >= 1940 && ya <= 2020 ? ya : 9999;
            const vb = !isNaN(yb) && yb >= 1940 && yb <= 2020 ? yb : 9999;
            if (va !== vb) return va - vb;
            return String(a.name || '').localeCompare(String(b.name || ''), 'ko');
        });
        sel.innerHTML = `<option value="">선택하세요</option><option value="__manual__">+ 직접 입력 (DB 미등록)</option>` + sorted.map(y => {
            const label = `${y.name} (${getAgeLabel(y.birth_year) || '나이?'} · ${getAffilLabel(y)})`;
            return `<option value="${esc(y.id)}">${esc(label)}</option>`;
        }).join('');
        sel.value = selectedId || '';
    }

    function syncManualPairInputs() {
        const bVal = document.getElementById('historyBrotherSelect')?.value;
        const sVal = document.getElementById('historySisterSelect')?.value;
        document.getElementById('historyBrotherManualWrap')?.classList.toggle('hidden', bVal !== '__manual__');
        document.getElementById('historySisterManualWrap')?.classList.toggle('hidden', sVal !== '__manual__');
    }

    document.getElementById('historyBrotherSelect')?.addEventListener('change', syncManualPairInputs);
    document.getElementById('historySisterSelect')?.addEventListener('change', syncManualPairInputs);

    function openHistoryModal(existingHist = null, preselectYouth = null) {
        const isEdit = !!existingHist;
        document.getElementById('etcHistoryModalTitle').textContent = isEdit ? '소개 이력 수정' : '소개 이력 기록';
        document.getElementById('historyFormId').value = isEdit ? existingHist.id : '';
        document.getElementById('historyDate').value = isEdit ? existingHist.date : getTodayKst();
        const stVal = isEdit && existingHist.status === '교제중' ? '교제중' : '-';
        document.getElementById('historyStatus').value = stVal;
        document.getElementById('historyMemo').value = isEdit ? (existingHist.memo || '') : '';

        const pairBox = document.getElementById('historyPairSelectors');
        pairBox.classList.remove('hidden');
        const brothers = allYouth.filter(y => y.bs === 'B');
        const sisters = allYouth.filter(y => y.bs === 'S');

        const fillPairSide = (side, list, existingId, existingName, existingInfo, existingPhoto, preselectObj) => {
            const prefix = side === 'B' ? 'Brother' : 'Sister';
            const selId = `history${prefix}Select`;
            if (isEdit) {
                const matched = existingId ? list.find(y => y.id === existingId) : list.find(y => y.name === existingName);
                if (matched) {
                    populateYouthSelect(selId, list, matched.id);
                    document.getElementById(`history${prefix}ManualName`).value = '';
                    document.getElementById(`history${prefix}ManualChurch`).value = '';
                    document.getElementById(`history${prefix}ManualBirth`).value = '';
                    setManualHistoryPhoto(side, '');
                } else {
                    populateYouthSelect(selId, list, '__manual__');
                    document.getElementById(`history${prefix}ManualName`).value = existingName || '';
                    const parts = String(existingInfo || '').split('·').map(s => s.trim());
                    document.getElementById(`history${prefix}ManualChurch`).value = parts[0] || '';
                    document.getElementById(`history${prefix}ManualBirth`).value = parts[1] || '';
                    setManualHistoryPhoto(side, existingPhoto || '');
                }
            } else {
                populateYouthSelect(selId, list, preselectObj?.bs === side ? preselectObj.id : '');
                document.getElementById(`history${prefix}ManualName`).value = '';
                document.getElementById(`history${prefix}ManualChurch`).value = '';
                document.getElementById(`history${prefix}ManualBirth`).value = '';
                setManualHistoryPhoto(side, '');
            }
        };

        fillPairSide('B', brothers, existingHist?.brother_id, existingHist?.brother_name, existingHist?.brother_info, existingHist?.brother_photo, preselectYouth);
        fillPairSide('S', sisters, existingHist?.sister_id, existingHist?.sister_name, existingHist?.sister_info, existingHist?.sister_photo, preselectYouth);
        syncManualPairInputs();
        historyModal.classList.remove('hidden');
    }

    if (historyForm) {
        historyForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const id = document.getElementById('historyFormId').value;
            const date = document.getElementById('historyDate').value;
            const status = document.getElementById('historyStatus').value;
            const memo = document.getElementById('historyMemo').value.trim();

            const bId = document.getElementById('historyBrotherSelect').value;
            const sId = document.getElementById('historySisterSelect').value;
            const bObj = bId && bId !== '__manual__' ? allYouth.find(y => y.id === bId) : null;
            const sObj = sId && sId !== '__manual__' ? allYouth.find(y => y.id === sId) : null;

            const formatManualInfo = (prefix) => {
                const ch = (document.getElementById(`history${prefix}ManualChurch`)?.value || '').trim();
                const by = (document.getElementById(`history${prefix}ManualBirth`)?.value || '').trim();
                const byLabel = by ? (by.length === 4 ? `${by.slice(-2)}년` : (by.endsWith('년') || by.endsWith('세') ? by : `${by}년`)) : '';
                return [ch, byLabel].filter(Boolean).join(' · ');
            };

            const brother_name = bId === '__manual__'
                ? (document.getElementById('historyBrotherManualName')?.value || '').trim()
                : (bObj?.name || '');
            const brother_info = bId === '__manual__'
                ? formatManualInfo('Brother')
                : (bObj ? `${getAffilLabel(bObj)}${bObj.birth_year ? ' · ' + String(bObj.birth_year).slice(-2) + '년' : ''}` : '');
            const brother_photo = bId === '__manual__'
                ? (document.getElementById('historyBrotherManualPhoto')?.value || '').trim()
                : (bObj?.photo_url || '');

            const sister_name = sId === '__manual__'
                ? (document.getElementById('historySisterManualName')?.value || '').trim()
                : (sObj?.name || '');
            const sister_info = sId === '__manual__'
                ? formatManualInfo('Sister')
                : (sObj ? `${getAffilLabel(sObj)}${sObj.birth_year ? ' · ' + String(sObj.birth_year).slice(-2) + '년' : ''}` : '');
            const sister_photo = sId === '__manual__'
                ? (document.getElementById('historySisterManualPhoto')?.value || '').trim()
                : (sObj?.photo_url || '');

            if (!brother_name || !sister_name) return alert('형제와 자매 이름을 모두 입력해 주세요.');

            const payload = {
                date,
                status,
                memo,
                brother_id: bObj ? bObj.id : '',
                brother_name,
                brother_info,
                brother_photo,
                sister_id: sObj ? sObj.id : '',
                sister_name,
                sister_info,
                sister_photo
            };

            const res = await fetch(id ? `/api/etc/history/${id}` : '/api/etc/history', {
                method: id ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            if (!res.ok) return alert(id ? '수정에 실패했습니다.' : '등록에 실패했습니다.');
            historyModal.classList.add('hidden');
            await loadOverview();
            if (!youthModal.classList.contains('hidden')) {
                const openYId = document.getElementById('youthFormId')?.value;
                const openY = allYouth.find(x => x.id === openYId);
                if (openY) openYouthModal(openY);
            }
        });
    }

    // ---- Events ----
    document.getElementById('openAddYouthBtn')?.addEventListener('click', () => openYouthModal(null));
    document.getElementById('openAddHistoryBtn')?.addEventListener('click', () => openHistoryModal(null, null));
    document.getElementById('closeEtcYouthModal')?.addEventListener('click', () => youthModal.classList.add('hidden'));
    document.getElementById('cancelEtcYouthBtn')?.addEventListener('click', () => youthModal.classList.add('hidden'));
    document.getElementById('closeEtcHistoryModal')?.addEventListener('click', () => historyModal.classList.add('hidden'));
    document.getElementById('cancelEtcHistoryBtn')?.addEventListener('click', () => historyModal.classList.add('hidden'));

    document.getElementById('etcSearchInput')?.addEventListener('input', renderAll);
    document.getElementById('etcSourceFilter')?.addEventListener('change', renderAll);
    document.getElementById('etcShowHidden')?.addEventListener('change', renderAll);

    document.querySelectorAll('.etc-view-tab').forEach(btn => {
        btn.addEventListener('click', () => {
            currentView = btn.dataset.view;
            document.querySelectorAll('.etc-view-tab').forEach(b => {
                const active = b.dataset.view === currentView;
                b.className = active
                    ? 'etc-view-tab px-3.5 py-2 rounded-xl text-xs font-black bg-slate-800 text-white dark:bg-blue-600 transition cursor-pointer'
                    : 'etc-view-tab px-3.5 py-2 rounded-xl text-xs font-bold bg-white dark:bg-[#131B2E] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 transition cursor-pointer';
            });
            applyViewTabs();
        });
    });

    document.addEventListener('click', async (e) => {
        const zoomBtn = e.target.closest('.etc-photo-zoom');
        if (zoomBtn) {
            openPhotoViewer(zoomBtn.dataset.photo, zoomBtn.dataset.name);
            return;
        }
        const editYouthBtn = e.target.closest('.etc-edit-youth-btn');
        if (editYouthBtn) {
            const y = allYouth.find(x => x.id === editYouthBtn.dataset.id);
            if (y) openYouthModal(y);
            return;
        }
        const toggleExclBtn = e.target.closest('.etc-toggle-exclude-btn');
        if (toggleExclBtn) {
            const y = allYouth.find(x => x.id === toggleExclBtn.dataset.id);
            if (!y) return;
            const nextExcluded = !y.excluded;
            y.excluded = nextExcluded;
            renderAll();
            const res = await fetch(`/api/etc/youth/${encodeURIComponent(y.id)}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ excluded: nextExcluded })
            });
            if (!res.ok) {
                y.excluded = !nextExcluded;
                renderAll();
                alert('처리에 실패했습니다.');
            }
            return;
        }
        const addHistBtn = e.target.closest('.etc-add-hist-btn');
        if (addHistBtn) {
            const y = allYouth.find(x => x.id === addHistBtn.dataset.id);
            if (y) openHistoryModal(null, y);
            return;
        }
        const editHistBtn = e.target.closest('.etc-edit-hist-btn');
        if (editHistBtn) {
            const h = allHistory.find(x => String(x.id) === editHistBtn.dataset.id);
            if (h) openHistoryModal(h);
            return;
        }
        const delHistBtn = e.target.closest('.etc-del-hist-btn');
        if (delHistBtn) {
            if (!confirm('이 소개 이력을 삭제할까요?')) return;
            const res = await fetch(`/api/etc/history/${delHistBtn.dataset.id}`, { method: 'DELETE' });
            if (res.ok) {
                await loadOverview();
                if (!youthModal.classList.contains('hidden')) {
                    const openYId = document.getElementById('youthFormId')?.value;
                    const openY = allYouth.find(x => x.id === openYId);
                    if (openY) openYouthModal(openY);
                }
            }
        }
    });

    loadOverview();
});
