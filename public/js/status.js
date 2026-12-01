document.addEventListener('DOMContentLoaded', () => {
    // --- Data States ---
    let churches = [];
    let parishes = [];
    let districts = [];
    let allSermons = []; // meetings with type '외부설교'
    let churchPhotosMap = {};
    let selectedNode = null; // { type: 'church'|'parish'|'district', id: Number, name: String, parentId: Number }

    // --- DOM Elements ---
    const treeContainer = document.getElementById('treeContainer');
    const treeSearchInput = document.getElementById('treeSearchInput');
    const onlySermonChecked = document.getElementById('onlySermonChecked');
    const noSelectionAlert = document.getElementById('noSelectionAlert');
    const detailDashboard = document.getElementById('detailDashboard');
    const nodeTypeBadge = document.getElementById('nodeTypeBadge');
    const nodeParentHierarchy = document.getElementById('nodeParentHierarchy');
    const nodeTitle = document.getElementById('nodeTitle');
    const tabOrgBtn = document.getElementById('tabOrgBtn');
    const tabSermonBtn = document.getElementById('tabSermonBtn');
    const tabOrgPanel = document.getElementById('tabOrgPanel');
    const tabSermonPanel = document.getElementById('tabSermonPanel');
    const sermonBadgeCount = document.getElementById('sermonBadgeCount');
    
    // Metrics
    const metricMemberCount = document.getElementById('metricMemberCount');
    const metricSubOrgCard = document.getElementById('metricSubOrgCard');
    const metricSubOrgTitle = document.getElementById('metricSubOrgTitle');
    const metricSubOrgCount = document.getElementById('metricSubOrgCount');
    const metricOfficerRatio = document.getElementById('metricOfficerRatio');
    
    // Inner Table
    const tableSectionTitle = document.getElementById('tableSectionTitle');
    const addSubOrgBtn = document.getElementById('addSubOrgBtn');
    const tableListContainer = document.getElementById('tableListContainer');
    
    // Sermons
    const sermonStatTotal = document.getElementById('sermonStatTotal');
    const sermonStatLast = document.getElementById('sermonStatLast');
    const sermonTimelineContainer = document.getElementById('sermonTimelineContainer');
    
    // Node Modal & Form
    const nodeModal = document.getElementById('nodeModal');
    const nodeForm = document.getElementById('nodeForm');
    const nodeFormAction = document.getElementById('nodeFormAction');
    const nodeFormType = document.getElementById('nodeFormType');
    const nodeFormParentId = document.getElementById('nodeFormParentId');
    const nodeFormTargetId = document.getElementById('nodeFormTargetId');
    const nodeFormName = document.getElementById('nodeFormName');
    const nodeFormParishNo = document.getElementById('nodeFormParishNo');
    const modalTitle = document.getElementById('modalTitle');
    const inputLabel = document.getElementById('inputLabel');
    const nodeAddressContainer = document.getElementById('nodeAddressContainer');
    const nodeAddress = document.getElementById('nodeAddress');
    const churchAddressSection = document.getElementById('churchAddressSection');
    const nodeFormAddress = document.getElementById('nodeFormAddress');
    const churchPhotoThumbWrap = document.getElementById('churchPhotoThumbWrap');
    const churchPhotoThumb = document.getElementById('churchPhotoThumb');
    const churchPhotoEmptyHint = document.getElementById('churchPhotoEmptyHint');
    const churchPhotoZoomBadge = document.getElementById('churchPhotoZoomBadge');
    const nodeFormPhotoUrl = document.getElementById('nodeFormPhotoUrl');
    const nodeFormPhotoFile = document.getElementById('nodeFormPhotoFile');
    const nodeFormPhotoPreviewWrap = document.getElementById('nodeFormPhotoPreviewWrap');
    const nodeFormPhotoPreview = document.getElementById('nodeFormPhotoPreview');
    const clearChurchPhotoBtn = document.getElementById('clearChurchPhotoBtn');
    const churchPhotoLightbox = document.getElementById('churchPhotoLightbox');
    const churchPhotoLightboxImg = document.getElementById('churchPhotoLightboxImg');
    const churchPhotoLightboxCaption = document.getElementById('churchPhotoLightboxCaption');
    const closeChurchPhotoLightbox = document.getElementById('closeChurchPhotoLightbox');
    
    // Map links modal elements
    const mapModal = document.getElementById('mapModal');
    const mapModalAddress = document.getElementById('mapModalAddress');
    const modalTmapLink = document.getElementById('modalTmapLink');
    const modalKakaomapLink = document.getElementById('modalKakaomapLink');
    const modalNavermapLink = document.getElementById('modalNavermapLink');
    const modalCopyAddressBtn = document.getElementById('modalCopyAddressBtn');
    const closeMapModal = document.getElementById('closeMapModal');
    const closeMapModalBtn = document.getElementById('closeMapModalBtn');

    // Buttons
    const addChurchBtn = document.getElementById('addChurchBtn');
    const editNodeBtn = document.getElementById('editNodeBtn');
    const deleteNodeBtn = document.getElementById('deleteNodeBtn');

    // Header Selectors
    const headerChurch = document.getElementById('headerChurchSelect');
    const headerParish = document.getElementById('headerParishSelect');

    // --- Premium HRM UX Styling Helpers ---
    function getAvatarHtml(name) {
        if (!name) return '';
        const char = name.trim().charAt(0);
        const colors = [
            'bg-blue-50 text-blue-600 border-blue-100/70 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-900/50',
            'bg-indigo-50 text-indigo-600 border-indigo-100/70 dark:bg-indigo-950/40 dark:text-indigo-400 dark:border-indigo-900/50',
            'bg-purple-50 text-purple-600 border-purple-100/70 dark:bg-purple-950/40 dark:text-purple-400 dark:border-purple-900/50',
            'bg-rose-50 text-rose-600 border-rose-100/70 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-900/50',
            'bg-emerald-50 text-emerald-600 border-emerald-100/70 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-900/50',
            'bg-amber-50 text-amber-600 border-amber-100/70 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-900/50',
            'bg-sky-50 text-sky-600 border-sky-100/70 dark:bg-sky-950/40 dark:text-sky-400 dark:border-sky-900/50'
        ];
        // Simple hash for consistent color assignment
        let hash = 0;
        for (let i = 0; i < name.length; i++) {
            hash = name.charCodeAt(i) + ((hash << 5) - hash);
        }
        const color = colors[Math.abs(hash) % colors.length];
        return `<div class="w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs border ${color} shadow-sm flex-shrink-0">${char}</div>`;
    }

    function getPositionBadgeHtml(position) {
        if (!position || position === '-') return '<span class="text-gray-400 dark:text-gray-600 font-medium">-</span>';
        let colorClass = 'bg-slate-50 text-slate-600 border-slate-200/60 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700/80';
        if (position.includes('목사') || position.includes('전도사')) {
            colorClass = 'bg-violet-50 text-violet-700 border-violet-200/60 dark:bg-violet-950/40 dark:text-violet-400 dark:border-violet-900/50';
        } else if (position.includes('장로') || position.includes('권사')) {
            colorClass = 'bg-amber-50 text-amber-700 border-amber-200/60 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-900/50';
        } else if (position.includes('집사')) {
            colorClass = 'bg-sky-50 text-sky-700 border-sky-200/60 dark:bg-sky-950/40 dark:text-sky-400 dark:border-sky-900/50';
        }
        return `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold border ${colorClass}">${position}</span>`;
    }

    function getCategoryBadgeHtml(cat) {
        if (!cat || cat === '-') return '<span class="text-gray-400 dark:text-gray-600 font-medium">-</span>';
        let colorClass = 'bg-blue-50 text-blue-700 border-blue-200/60 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-900/50';
        if (cat.includes('봉사회')) colorClass = 'bg-indigo-50 text-indigo-700 border-indigo-200/60 dark:bg-indigo-950/40 dark:text-indigo-400 dark:border-indigo-900/50';
        else if (cat.includes('어머니회')) colorClass = 'bg-rose-50 text-rose-700 border-rose-200/60 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-900/50';
        else if (cat.includes('청년회') || cat.includes('대학부')) colorClass = 'bg-emerald-50 text-emerald-700 border-emerald-200/60 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-900/50';
        else if (cat.includes('중고등부') || cat.includes('초등부')) colorClass = 'bg-amber-50 text-amber-700 border-amber-200/60 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-900/50';
        return `<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold border ${colorClass}">${cat}</span>`;
    }

    // --- API Fetchers ---
    async function fetchChurches() { const res = await fetch('/api/churches/all'); return await res.json(); }
    async function fetchParishes(churchId) { const res = await fetch(`/api/parishes?church_id=${churchId}`); return await res.json(); }
    async function fetchDistricts(parishId) { const res = await fetch(`/api/districts?parish_id=${parishId}`); return await res.json(); }
    async function fetchMeetings() { const res = await fetch('/api/meetings'); return await res.json(); }

    // --- Load & Prepare Data ---
    async function initData() {
        try {
            // 강효근 프로필과 기본 데이터를 병렬로 모두 가져옴
            const [profileRes, parishesRes, districtsRes, meetingsData, photosRes] = await Promise.all([
                fetch('/api/users/default-profile'),
                fetch('/api/parishes?church_id=all'),
                fetch('/api/districts?parish_id=all'),
                fetchMeetings(),
                fetch('/api/churches/photos').catch(() => null)
            ]);
            if (photosRes && photosRes.ok) {
                churchPhotosMap = await photosRes.json().catch(() => ({}));
            }

            churches = await fetchChurches();
            parishes = await parishesRes.json();
            districts = await districtsRes.json();
            allSermons = meetingsData.filter(m => m.type === '외부설교');

            const profile = await profileRes.json();
            console.log('[AutoSelect] User Profile:', profile);

            renderTree();

            // 강효근의 현재 소속 교회 자동 선택
            if (profile && profile.church) {
                const targetChurch = churches.find(c => c.name.trim() === profile.church.trim());
                console.log('[AutoSelect] Target Church:', targetChurch);

                if (targetChurch) {
                    // renderTree()가 동기적으로 DOM을 생성했으므로 바로 선택 처리
                    const subContainer = treeContainer.querySelector(`#sub-c-${targetChurch.id}`);
                    const chevron = treeContainer.querySelector(`#chevron-c-${targetChurch.id}`);

                    // 대시보드 상세 패널 활성화
                    await selectNode('church', targetChurch.id, targetChurch.name, null, false);

                    // 최초 히스토리 상태를 replaceState로 등록
                    history.replaceState({ type: 'church', id: targetChurch.id, name: targetChurch.name, parentId: null }, '', `?type=church&id=${targetChurch.id}`);

                    // 하위 교구 트리 펼치기
                    if (subContainer && chevron) {
                        subContainer.classList.remove('hidden');
                        chevron.classList.add('rotate-90');
                        renderParishNodes(targetChurch.id, subContainer);
                    }
                }
            }
        } catch (err) {
            console.error('Data Loading Error:', err);
            treeContainer.innerHTML = `<div class="text-red-500 font-bold p-4 text-center text-xs">오류가 발생했습니다: ${err.message}</div>`;
        }
    }

    // --- Tab Switching Logic ---
    function switchTab(target) {
        if (target === 'org') {
            tabOrgBtn.className = "border-b-2 border-blue-600 text-blue-600 pb-3 px-1 text-sm font-black flex items-center gap-2";
            tabSermonBtn.className = "border-b-2 border-transparent text-gray-500 hover:text-gray-700 pb-3 px-1 text-sm font-bold flex items-center gap-2 transition";
            tabOrgPanel.classList.remove('hidden');
            tabSermonPanel.classList.add('hidden');
        } else {
            tabSermonBtn.className = "border-b-2 border-blue-600 text-blue-600 pb-3 px-1 text-sm font-black flex items-center gap-2";
            tabOrgBtn.className = "border-b-2 border-transparent text-gray-500 hover:text-gray-700 pb-3 px-1 text-sm font-bold flex items-center gap-2 transition";
            tabSermonPanel.classList.remove('hidden');
            tabOrgPanel.classList.add('hidden');
        }
    }

    tabOrgBtn.addEventListener('click', () => switchTab('org'));
    tabSermonBtn.addEventListener('click', () => switchTab('sermon'));

    // --- Collapsible Tree Rendering ---
    function renderTree() {
        const searchQuery = treeSearchInput.value.trim().toLowerCase();
        const showOnlySermon = onlySermonChecked.checked;
        treeContainer.innerHTML = '';

        // 외부설교 횟수 캐싱
        const sermonCountsByChurch = {};
        allSermons.forEach(s => {
            if (s.church) {
                const name = s.church.trim();
                sermonCountsByChurch[name] = (sermonCountsByChurch[name] || 0) + 1;
            }
        });

        const filteredChurches = churches.filter(c => {
            const hasSermon = !!sermonCountsByChurch[c.name.trim()];
            if (showOnlySermon && !hasSermon) return false;
            
            if (searchQuery) {
                // 검색어 매칭: 교회명 또는 하위 교구/구역명이 매칭되는지 확인
                const matchChurch = c.name.toLowerCase().includes(searchQuery);
                const matchParish = parishes.some(p => p.church_id === c.id && p.name.toLowerCase().includes(searchQuery));
                const matchDistrict = districts.some(d => {
                    const p = parishes.find(pa => pa.id === d.parish_id);
                    return p && p.church_id === c.id && d.name.toLowerCase().includes(searchQuery);
                });
                return matchChurch || matchParish || matchDistrict;
            }
            return true;
        });

        if (filteredChurches.length === 0) {
            treeContainer.innerHTML = `<div class="text-gray-400 text-xs italic p-4 text-center">검색 결과가 없습니다.</div>`;
            return;
        }

        filteredChurches.forEach(c => {
            const isSeoul = c.name.includes('서울중앙교회');
            const cSermonCount = sermonCountsByChurch[c.name.trim()] || 0;
            const churchEl = document.createElement('div');
            churchEl.className = 'select-none mb-1';
            
            // Render Church Node
            const isNodeActive = selectedNode && selectedNode.type === 'church' && selectedNode.id === c.id;
            const hasSermonIcon = cSermonCount > 0 ? `<span class="bg-purple-100 text-purple-700 text-[10px] px-1.5 py-0.5 rounded-full font-bold ml-1.5"><i class="fa-solid fa-microphone text-[8px] mr-0.5"></i>${cSermonCount}회</span>` : '';
            
            // 서울중앙교회는 특별 아이콘(fa-hotel), 타교회는 일반교회 아이콘(fa-place-of-worship)
            const iconClass = isSeoul ? 'fa-hotel text-blue-600' : 'fa-place-of-worship text-gray-400';
            
            churchEl.innerHTML = `
                <div class="flex items-center justify-between p-2 rounded-xl cursor-pointer hover:bg-gray-100 transition duration-200 group text-sm font-bold text-gray-700 ${isNodeActive ? 'tree-node-active' : ''}" data-type="church" data-id="${c.id}" data-name="${c.name}">
                    <div class="flex items-center gap-2 min-w-0">
                        <i class="fa-solid ${iconClass} flex-shrink-0"></i>
                        <span class="truncate">${c.name}</span>
                        ${hasSermonIcon}
                    </div>
                    <i class="fa-solid fa-chevron-right text-gray-400 text-[10px] transition-transform duration-200 flex-shrink-0" id="chevron-c-${c.id}"></i>
                </div>
                <div id="sub-c-${c.id}" class="pl-4 border-l border-gray-100 ml-3.5 mt-1 space-y-1 hidden"></div>
            `;
            
            const churchNode = churchEl.querySelector('[data-type="church"]');
            churchNode.addEventListener('click', (e) => {
                e.stopPropagation();
                selectNode('church', c.id, c.name, null);
                
                const subContainer = churchEl.querySelector(`#sub-c-${c.id}`);
                const chevron = churchEl.querySelector(`#chevron-c-${c.id}`);
                const isHidden = subContainer.classList.contains('hidden');
                
                if (isHidden) {
                    subContainer.classList.remove('hidden');
                    chevron.classList.add('rotate-90');
                    renderParishNodes(c.id, subContainer);
                } else {
                    subContainer.classList.add('hidden');
                    chevron.classList.remove('rotate-90');
                }
            });

            treeContainer.appendChild(churchEl);
        });
    }

    // --- Render Parish Nodes (Seoul Central Only) ---
    function renderParishNodes(churchId, container) {
        container.innerHTML = '';
        const searchQuery = treeSearchInput.value.trim().toLowerCase();

        const filteredParishes = parishes.filter(p => {
            if (p.church_id !== churchId) return false;
            if (searchQuery) {
                const matchParish = p.name.toLowerCase().includes(searchQuery);
                const matchDistrict = districts.some(d => d.parish_id === p.id && d.name.toLowerCase().includes(searchQuery));
                return matchParish || matchDistrict;
            }
            return true;
        });

        filteredParishes.forEach(p => {
            const parishEl = document.createElement('div');
            parishEl.className = 'select-none mb-1';
            
            const isNodeActive = selectedNode && selectedNode.type === 'parish' && selectedNode.id === p.id;
            
            parishEl.innerHTML = `
                <div class="flex items-center justify-between p-2 rounded-xl cursor-pointer hover:bg-gray-100 transition duration-200 group text-xs font-bold text-gray-600 ${isNodeActive ? 'tree-node-active' : ''}" data-type="parish" data-id="${p.id}" data-name="${p.name}">
                    <div class="flex items-center gap-2 min-w-0">
                        <i class="fa-solid fa-people-roof text-indigo-500 flex-shrink-0"></i>
                        <span class="truncate">${p.name}</span>
                    </div>
                    <i class="fa-solid fa-chevron-right text-gray-400 text-[9px] transition-transform duration-200 flex-shrink-0" id="chevron-p-${p.id}"></i>
                </div>
                <div id="sub-p-${p.id}" class="pl-4 border-l border-gray-100 ml-3 mt-1 space-y-1 hidden"></div>
            `;
            
            const parishNode = parishEl.querySelector('[data-type="parish"]');
            parishNode.addEventListener('click', (e) => {
                e.stopPropagation();
                selectNode('parish', p.id, p.name, churchId);
                const subContainer = parishEl.querySelector(`#sub-p-${p.id}`);
                const chevron = parishEl.querySelector(`#chevron-p-${p.id}`);
                const isHidden = subContainer.classList.contains('hidden');
                
                if (isHidden) {
                    subContainer.classList.remove('hidden');
                    chevron.classList.add('rotate-90');
                    renderDistrictNodes(p.id, subContainer);
                } else {
                    subContainer.classList.add('hidden');
                    chevron.classList.remove('rotate-90');
                }
            });
            
            container.appendChild(parishEl);
        });
    }

    // --- Render District Nodes ---
    function renderDistrictNodes(parishId, container) {
        container.innerHTML = '';
        const searchQuery = treeSearchInput.value.trim().toLowerCase();

        const filteredDistricts = districts.filter(d => {
            if (searchQuery) {
                return d.name.toLowerCase().includes(searchQuery);
            }
            return true;
        });

        filteredDistricts.filter(d => d.parish_id === parishId).forEach(d => {
            const distEl = document.createElement('div');
            distEl.className = 'select-none';
            
            const isNodeActive = selectedNode && selectedNode.type === 'district' && selectedNode.id === d.id;
            
            distEl.innerHTML = `
                <div class="flex items-center p-2 rounded-xl cursor-pointer hover:bg-gray-100 transition duration-200 group text-xs font-bold text-gray-500 ${isNodeActive ? 'tree-node-active' : ''}" data-type="district" data-id="${d.id}" data-name="${d.name}">
                    <i class="fa-solid fa-house-chimney text-emerald-500 mr-2 flex-shrink-0"></i>
                    <span class="truncate">${d.name}</span>
                </div>
            `;
            
            distEl.querySelector('[data-type="district"]').addEventListener('click', (e) => {
                e.stopPropagation();
                selectNode('district', d.id, d.name, parishId);
            });
            
            container.appendChild(distEl);
        });
    }

    // --- Select Node Actions ---
    // ============================================================
    // [2026-09-27] 전도인 현황 (교회 안내 공개 페이지 → 서버가 주 1회 자동 갱신)
    // ============================================================
    const churchStaffPanel = document.getElementById('churchStaffPanel');
    const churchStaffBody = document.getElementById('churchStaffBody');
    const churchStaffCount = document.getElementById('churchStaffCount');
    const churchStaffSyncedAt = document.getElementById('churchStaffSyncedAt');
    const churchStaffSyncBtn = document.getElementById('churchStaffSyncBtn');
    const churchStaffNotice = document.getElementById('churchStaffNotice');
    const churchStaffChanges = document.getElementById('churchStaffChanges');
    const churchStaffSource = document.getElementById('churchStaffSource');
    let churchStaffReqSeq = 0;
    let isGuestUser = false;
    fetch('/api/session').then(r => r.ok ? r.json() : null).then(s => { isGuestUser = !!(s && s.role === 'guest'); }).catch(() => {});

    const escStaff = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
    const fmtStaffDate = (iso) => {
        if (!iso) return '';
        const d = new Date(iso);
        return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
    };

    function hideChurchStaff() {
        churchStaffReqSeq++;
        churchStaffPanel.classList.add('hidden');
    }

    function renderChurchStaff(data) {
        const staff = data.staff || [];
        churchStaffCount.textContent = staff.length ? `${staff.length}명` : '';
        churchStaffSyncedAt.textContent = data.synced_at ? `${fmtStaffDate(data.synced_at)} 기준` : '';
        churchStaffSyncBtn.classList.toggle('hidden', isGuestUser || !data.jbch_ch_id);

        if (data.source_url) {
            churchStaffSource.href = data.source_url;
            churchStaffSource.innerHTML = `출처: ${escStaff(data.source_url)} <i class="fa-solid fa-arrow-up-right-from-square text-xs"></i>`;
            churchStaffSource.classList.remove('hidden');
            churchStaffSource.classList.add('inline-flex');
        } else {
            churchStaffSource.classList.add('hidden');
            churchStaffSource.classList.remove('inline-flex');
        }

        let notice = '';
        if (!data.jbch_ch_id) notice = '이 교회는 교회 안내 사이트와 아직 연결되지 않았습니다.';
        else if (data.sync_error) notice = `최근 업데이트 실패: ${data.sync_error}${staff.length ? ' (아래는 마지막으로 가져온 명단입니다)' : ''}`;
        churchStaffNotice.textContent = notice;
        churchStaffNotice.className = notice
            ? 'mb-3 text-xs md:text-sm font-semibold rounded-lg px-3 py-2 bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/30'
            : 'hidden';

        const changes = data.changes || [];
        if (changes.length) {
            const label = (c) => c.change_type === 'added' ? `부임 · ${escStaff(c.new_role)}`
                : c.change_type === 'removed' ? `이임 · ${escStaff(c.old_role)}`
                : `${escStaff(c.old_role)} → ${escStaff(c.new_role)}`;
            const color = (c) => c.change_type === 'added' ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/30'
                : c.change_type === 'removed' ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:border-rose-500/30'
                : 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/10 dark:text-blue-300 dark:border-blue-500/30';
            churchStaffChanges.innerHTML = `
                <div class="text-xs font-black text-slate-500 dark:text-slate-400 mb-1.5">최근 인사이동 (6개월)</div>
                <div class="flex flex-wrap gap-1.5">
                    ${changes.map(c => `<span class="text-xs font-bold px-2.5 py-1 rounded-md border ${color(c)}">${fmtStaffDate(c.detected_at)} ${escStaff(c.name)} ${escStaff(c.title || '')} · ${label(c)}</span>`).join('')}
                </div>`;
            churchStaffChanges.classList.remove('hidden');
        } else {
            churchStaffChanges.classList.add('hidden');
            churchStaffChanges.innerHTML = '';
        }

        if (!staff.length) {
            churchStaffBody.innerHTML = `<div class="text-sm text-slate-400 italic py-2">표시할 전도인 정보가 없습니다.</div>`;
            return;
        }
        const roles = [];
        staff.forEach(s => { if (!roles.includes(s.role)) roles.push(s.role); });
        // 인원이 많은 직분(예: 서울중앙교회 부목사 21명)은 접어두고, 담임목사와 소수 직분만 펼쳐서 화면이 길어지지 않게 한다.
        const avatar = (s) => `
            <div class="relative w-11 h-11 rounded-full overflow-hidden bg-slate-200 dark:bg-slate-700 flex-shrink-0 flex items-center justify-center text-sm font-black text-slate-500">
                <span>${escStaff((s.name || '').slice(0, 1))}</span>
                ${s.photo_url ? `<img src="${escStaff(s.photo_url)}" alt="" loading="lazy" referrerpolicy="no-referrer" class="absolute inset-0 w-full h-full object-cover" onerror="this.remove()">` : ''}
            </div>`;
        const card = (s, role) => `
            <div class="flex items-start gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 min-w-0">
                ${avatar(s)}
                <div class="min-w-0">
                    <div class="text-[15px] font-black text-slate-800 dark:text-slate-100 truncate">${escStaff(s.name)} <span class="text-[13px] font-bold text-slate-400">${escStaff(s.title || '')}</span></div>
                    ${s.duties && s.duties !== role ? `<div class="text-[13px] text-slate-500 dark:text-slate-400 leading-relaxed break-keep mt-0.5">${escStaff(s.duties)}</div>` : ''}
                </div>
            </div>`;
        churchStaffBody.innerHTML = roles.map((role, idx) => {
            const list = staff.filter(s => s.role === role);
            const open = idx === 0 || list.length <= 6;
            return `
                <details class="group" ${open ? 'open' : ''}>
                    <summary class="list-none [&::-webkit-details-marker]:hidden cursor-pointer select-none flex items-center gap-1.5 text-sm font-black text-blue-600 dark:text-blue-400 mb-2">
                        <i class="fa-solid fa-chevron-right text-[10px] transition-transform group-open:rotate-90"></i>
                        ${escStaff(role)} <span class="text-slate-400 font-bold">${list.length}명</span>
                        ${open ? '' : `<span class="text-slate-400 font-semibold text-xs md:text-sm group-open:hidden">· ${list.slice(0, 3).map(s => escStaff(s.name)).join(', ')}${list.length > 3 ? ' 외' : ''}</span>`}
                    </summary>
                    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                        ${list.map(s => card(s, role)).join('')}
                    </div>
                </details>`;
        }).join('');
    }

    async function loadChurchStaff(churchId, { forceSync = false } = {}) {
        const seq = ++churchStaffReqSeq;
        churchStaffPanel.classList.remove('hidden');
        churchStaffBody.innerHTML = `<div class="text-xs text-slate-400 italic py-2"><i class="fa-solid fa-spinner animate-spin mr-1.5"></i>${forceSync ? '교회 안내 사이트에서 최신 명단을 가져오는 중...' : '전도인 현황을 불러오는 중...'}</div>`;
        try {
            const res = forceSync
                ? await fetch(`/api/churches/${churchId}/staff/sync`, { method: 'POST' })
                : await fetch(`/api/churches/${churchId}/staff`);
            const data = await res.json();
            if (seq !== churchStaffReqSeq) return; // 그 사이 다른 교회를 눌렀으면 무시
            if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
            renderChurchStaff(data);
        } catch (e) {
            if (seq !== churchStaffReqSeq) return;
            churchStaffBody.innerHTML = `<div class="text-xs text-rose-500 py-2">전도인 현황을 불러오지 못했습니다: ${escStaff(e.message)}</div>`;
        }
    }

    churchStaffSyncBtn.addEventListener('click', () => {
        if (selectedNode && selectedNode.type === 'church') loadChurchStaff(selectedNode.id, { forceSync: true });
    });

    async function selectNode(type, id, name, parentId, shouldPushHistory = true) {
        selectedNode = { type, id, name, parentId };
        
        // UI Visual Update (Re-apply active background highlighting)
        document.querySelectorAll('[data-type]').forEach(el => {
            el.classList.remove('tree-node-active');
            if (el.dataset.type === type && parseInt(el.dataset.id) === id) {
                el.classList.add('tree-node-active');
            }
        });
        
        noSelectionAlert.classList.add('hidden');
        detailDashboard.classList.remove('hidden');
        
        // Set Header labels
        nodeTitle.textContent = name;
        nodeTypeBadge.textContent = type === 'church' ? '교회' : type === 'parish' ? '교구' : '구역';

        if (shouldPushHistory) {
            history.pushState({ type, id, name, parentId }, '', `?type=${type}&id=${id}`);
        }
        
        const syncAllPhotosBtnEl = document.getElementById('syncAllPhotosBtn');
        if (syncAllPhotosBtnEl) syncAllPhotosBtnEl.classList.toggle('hidden', type !== 'church' || isGuestUser);

        if (type === 'church') {
            nodeParentHierarchy.textContent = '';
            metricSubOrgCard.classList.remove('hidden');
            metricSubOrgTitle.textContent = '하위 교구 수';
            tableSectionTitle.textContent = '하위 교구 리스트';
            editNodeBtn.innerHTML = '<i class="fa-solid fa-pen-to-square"></i> 교회 정보 수정';
            addSubOrgBtn.classList.remove('hidden');
            
            // 주소 정보 렌더링
            const curChurch = churches.find(c => c.id === id);
            if (curChurch && curChurch.address) {
                const addr = curChurch.address.trim();
                nodeAddress.textContent = addr;
                nodeAddressContainer.classList.remove('hidden');
            } else {
                nodeAddressContainer.classList.add('hidden');
            }

            // 교회 사진 썸네일 렌더링 (등록 전에도 카메라 슬롯 표시 → 클릭 시 바로 등록)
            const applyChurchPhoto = (url) => {
                if (!churchPhotoThumbWrap || !churchPhotoThumb) return;
                churchPhotoThumbWrap.classList.remove('hidden');
                if (url) {
                    churchPhotoThumb.src = url;
                    churchPhotoThumb.classList.remove('hidden');
                    if (churchPhotoEmptyHint) churchPhotoEmptyHint.classList.add('hidden');
                    if (churchPhotoZoomBadge) churchPhotoZoomBadge.classList.remove('hidden');
                    churchPhotoThumbWrap.classList.remove('border-dashed', 'border-white/25');
                    churchPhotoThumbWrap.classList.add('border-white/20');
                } else {
                    churchPhotoThumb.src = '';
                    churchPhotoThumb.classList.add('hidden');
                    if (churchPhotoEmptyHint) churchPhotoEmptyHint.classList.remove('hidden');
                    if (churchPhotoZoomBadge) churchPhotoZoomBadge.classList.add('hidden');
                    churchPhotoThumbWrap.classList.add('border-dashed', 'border-white/25');
                    churchPhotoThumbWrap.classList.remove('border-white/20');
                }
            };
            const photoUrl = churchPhotosMap[String(id)] || (curChurch && curChurch.photo_url) || '';
            applyChurchPhoto(photoUrl);
            if (!photoUrl) {
                // 교회 안내 공개 페이지에서 자동으로 가져오기 (있을 때만 표시)
                fetch(`/api/churches/${id}/photo`).then(r => r.ok ? r.json() : null).then(d => {
                    if (d && d.photo_url && selectedNode && selectedNode.type === 'church' && selectedNode.id === id) {
                        churchPhotosMap[String(id)] = d.photo_url;
                        applyChurchPhoto(d.photo_url);
                    }
                }).catch(() => {});
            }
            
            // 외부설교 탭 활성화 & 카운트 노출
            const churchSermons = allSermons.filter(s => s.church && s.church.trim() === name.trim());
            sermonBadgeCount.textContent = churchSermons.length;
            sermonBadgeCount.classList.remove('hidden');
            tabSermonBtn.classList.remove('hidden');
            
            renderSermonTimeline(name, churchSermons);

            // [2026-09-27] 전도인 현황 (응답을 기다리지 않고 하위 교구 목록과 동시에 불러옴)
            loadChurchStaff(id);
        } else if (type === 'parish') {
            nodeAddressContainer.classList.add('hidden');
            if (churchPhotoThumbWrap) churchPhotoThumbWrap.classList.add('hidden');
            hideChurchStaff();
            const ch = churches.find(c => c.id === parentId);
            nodeParentHierarchy.textContent = `${ch ? ch.name : ''} >`;
            metricSubOrgCard.classList.remove('hidden');
            metricSubOrgTitle.textContent = '하위 구역 수';
            tableSectionTitle.textContent = '하위 구역 리스트';
            editNodeBtn.innerHTML = '<i class="fa-solid fa-pen-to-square"></i> 교구 정보 수정';
            addSubOrgBtn.classList.remove('hidden');
            
            sermonBadgeCount.classList.add('hidden');
            tabSermonBtn.classList.add('hidden'); // 교구 단위 외부설교 불가
            switchTab('org');
        } else {
            nodeAddressContainer.classList.add('hidden');
            if (churchPhotoThumbWrap) churchPhotoThumbWrap.classList.add('hidden');
            hideChurchStaff();
            const p = parishes.find(pa => pa.id === parentId);
            const ch = p ? churches.find(c => c.id === p.church_id) : null;
            nodeParentHierarchy.textContent = `${ch ? ch.name : ''} > ${p ? p.name : ''} >`;
            metricSubOrgCard.classList.add('hidden');
            tableSectionTitle.textContent = '소속 성도 명단';
            editNodeBtn.innerHTML = '<i class="fa-solid fa-pen-to-square"></i> 구역명 변경';
            addSubOrgBtn.classList.add('hidden'); // 구역 아래는 하위 조직 없음
            
            sermonBadgeCount.classList.add('hidden');
            tabSermonBtn.classList.add('hidden');
            switchTab('org');
        }
        
        await loadDetails();
    }

    // --- Load Detail Metrics and Sub-Organ list ---
    async function loadDetails() {
        const { type, id, name, parentId } = selectedNode;
        tableListContainer.innerHTML = `<div class="text-gray-400 text-xs italic text-center py-6"><i class="fa-solid fa-spinner animate-spin mr-2"></i>상세 정보를 불러오는 중...</div>`;
        
        try {
            let memberUrl = '';
            if (type === 'church') {
                memberUrl = `/api/members/search?parish=all&status=all`; // 전체 교회 조회
            } else if (type === 'parish') {
                memberUrl = `/api/members/search?parish=${encodeURIComponent(name)}&status=all`;
            } else {
                memberUrl = `/api/members/search?district=${encodeURIComponent(name)}&status=all`;
            }
            
            const mRes = await fetch(memberUrl);
            let members = await mRes.json();
            
            // 교회 단위 필터링 (서울중앙교회는 소속 parish가 '부곡교구' 등인 인원만, 타교회는 m.church 또는 m.parish가 타교회인 인원)
            if (type === 'church') {
                if (name.includes('서울중앙교회')) {
                    members = members.filter(m => m.parish && m.parish !== '타 교구');
                } else {
                    members = members.filter(m => m.church === name);
                }
            }
            
            // 통계 계산
            const totalCount = members.length;
            const activeCount = members.filter(m => m.status === 'active').length;
            const officerCount = members.filter(m => m.position && m.position.trim().length > 0).length;
            const officerRatio = totalCount > 0 ? Math.round((officerCount / totalCount) * 100) : 0;
            
            metricMemberCount.textContent = `${activeCount}명 (총 ${totalCount}명)`;
            metricOfficerRatio.textContent = `${officerRatio}%`;
            
            // 하위 노드 수 및 리스트 렌더링
            if (type === 'church') {
                const churchParishes = parishes.filter(p => p.church_id === id);
                const subCount = churchParishes.length;
                metricSubOrgCount.textContent = `${subCount}개`;
                
                const isDark = document.documentElement.classList.contains('dark');
                const tblBg = isDark ? '#131B2E' : '#ffffff';
                const tblBorder = isDark ? '#1e293b' : '#f1f5f9';
                const theadBg = isDark ? 'rgba(30,41,59,0.5)' : 'rgba(248,250,252,0.8)';
                const theadText = isDark ? '#94a3b8' : '#64748b';
                const rowDivider = isDark ? '#1e293b' : '#f1f5f9';
                const cellNameText = isDark ? '#f8fafc' : '#0f172a';
                const cellMonoText = isDark ? '#94a3b8' : '#94a3b8';
                const cellCountText = isDark ? '#e2e8f0' : '#334155';
                
                tableListContainer.innerHTML = `
                    <div style="overflow:hidden;border-radius:0.75rem;border:1px solid ${tblBorder};">
                        <table style="width:100%;font-size:0.875rem;text-align:left;border-collapse:collapse;background-color:${tblBg};">
                            <thead>
                                <tr style="background-color:${theadBg};border-bottom:1px solid ${tblBorder};color:${theadText};font-weight:700;text-transform:uppercase;letter-spacing:0.05em;font-size:12px;">
                                    <th style="padding:0.875rem;">교구 명칭</th>
                                    <th style="padding:0.875rem;">교구 코드</th>
                                    <th style="padding:0.875rem;text-align:right;">구역 수</th>
                                    <th style="padding:0.875rem;text-align:center;width:3.5rem;">관리</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${churchParishes.map(p => {
                                    const dCount = districts.filter(d => d.parish_id === p.id).length;
                                    return `
                                        <tr style="border-top:1px solid ${rowDivider};cursor:pointer;transition:background 0.15s;" 
                                            onmouseover="this.style.backgroundColor='${isDark ? 'rgba(30,41,59,0.4)' : 'rgba(248,250,252,0.6)'}'"
                                            onmouseout="this.style.backgroundColor=''"
                                            onclick="selectNode('parish', ${p.id}, '${p.name}', ${id})">
                                            <td style="padding:0.875rem;font-weight:700;color:${cellNameText};display:flex;align-items:center;gap:0.5rem;">
                                                <i class="fa-solid fa-people-roof" style="color:#6366f1;font-size:13px;"></i>
                                                <span>${p.name}</span>
                                            </td>
                                            <td style="padding:0.875rem;font-weight:600;color:${cellMonoText};font-family:monospace;">${p.parish_no || '-'}번 교구</td>
                                            <td style="padding:0.875rem;text-align:right;color:${cellCountText};font-weight:700;">${dCount}개 구역</td>
                                            <td style="padding:0.875rem;text-align:center;" onclick="event.stopPropagation(); deleteNodeDirectly('parish', ${p.id}, '${p.name}')">
                                                <button style="width:1.75rem;height:1.75rem;border-radius:0.5rem;color:#f43f5e;display:flex;align-items:center;justify-content:center;margin:auto;transition:background 0.15s;border:none;background:transparent;cursor:pointer;"
                                                    onmouseover="this.style.backgroundColor='${isDark ? 'rgba(244,63,94,0.15)' : 'rgba(255,228,230,0.8)'}'"
                                                    onmouseout="this.style.backgroundColor='transparent'">
                                                    <i class="fa-solid fa-trash-can" style="font-size:11px;"></i>
                                                </button>
                                            </td>
                                        </tr>
                                    `;
                                }).join('')}
                            </tbody>
                        </table>
                    </div>
                `;
            } else if (type === 'parish') {
                const subDists = districts.filter(d => d.parish_id === id);
                metricSubOrgCount.textContent = `${subDists.length}개`;
                
                const isDark = document.documentElement.classList.contains('dark');
                const tblBg = isDark ? '#131B2E' : '#ffffff';
                const tblBorder = isDark ? '#1e293b' : '#f1f5f9';
                const theadBg = isDark ? 'rgba(30,41,59,0.5)' : 'rgba(248,250,252,0.8)';
                const theadText = isDark ? '#94a3b8' : '#64748b';
                const rowDivider = isDark ? '#1e293b' : '#f1f5f9';
                const cellNameText = isDark ? '#f8fafc' : '#0f172a';
                const cellSubText = isDark ? '#94a3b8' : '#64748b';
                
                tableListContainer.innerHTML = `
                    <div style="overflow:hidden;border-radius:0.75rem;border:1px solid ${tblBorder};">
                        <table style="width:100%;font-size:0.875rem;text-align:left;border-collapse:collapse;background-color:${tblBg};">
                            <thead>
                                <tr style="background-color:${theadBg};border-bottom:1px solid ${tblBorder};color:${theadText};font-weight:700;text-transform:uppercase;letter-spacing:0.05em;font-size:12px;">
                                    <th style="padding:0.875rem;">구역 명칭</th>
                                    <th style="padding:0.875rem;text-align:right;">등록 인원</th>
                                    <th style="padding:0.875rem;text-align:center;width:3.5rem;">관리</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${subDists.map(d => {
                                    return `
                                        <tr style="border-top:1px solid ${rowDivider};cursor:pointer;transition:background 0.15s;"
                                            onmouseover="this.style.backgroundColor='${isDark ? 'rgba(30,41,59,0.4)' : 'rgba(248,250,252,0.6)'}'"
                                            onmouseout="this.style.backgroundColor=''"
                                            onclick="selectNode('district', ${d.id}, '${d.name}', ${id})">
                                            <td style="padding:0.875rem;font-weight:700;color:${cellNameText};display:flex;align-items:center;gap:0.5rem;">
                                                <i class="fa-solid fa-house-chimney" style="color:#10b981;font-size:12px;"></i>
                                                <span>${d.name}</span>
                                            </td>
                                            <td style="padding:0.875rem;text-align:right;color:${cellSubText};font-weight:500;">조회 가능</td>
                                            <td style="padding:0.875rem;text-align:center;" onclick="event.stopPropagation(); deleteNodeDirectly('district', ${d.id}, '${d.name}')">
                                                <button style="width:1.75rem;height:1.75rem;border-radius:0.5rem;color:#f43f5e;display:flex;align-items:center;justify-content:center;margin:auto;transition:background 0.15s;border:none;background:transparent;cursor:pointer;"
                                                    onmouseover="this.style.backgroundColor='${isDark ? 'rgba(244,63,94,0.15)' : 'rgba(255,228,230,0.8)'}'"
                                                    onmouseout="this.style.backgroundColor='transparent'">
                                                    <i class="fa-solid fa-trash-can" style="font-size:11px;"></i>
                                                </button>
                                            </td>
                                        </tr>
                                    `;
                                }).join('')}
                            </tbody>
                        </table>
                    </div>
                `;
            } else {
                // 구역 상세: 소속 성도 명단 테이블화 (Premium HRM 스타일)
                const isDark = document.documentElement.classList.contains('dark');
                const tblBg = isDark ? '#131B2E' : '#ffffff';
                const tblBorder = isDark ? '#1e293b' : '#f1f5f9';
                const theadBg = isDark ? 'rgba(30,41,59,0.5)' : 'rgba(248,250,252,0.8)';
                const theadText = isDark ? '#94a3b8' : '#64748b';
                const rowDivider = isDark ? '#1e293b' : '#f1f5f9';
                const cellNameText = isDark ? '#f8fafc' : '#0f172a';
                const cellMonoText = isDark ? '#94a3b8' : '#64748b';
                const emptyBg = isDark ? 'rgba(30,41,59,0.3)' : 'rgba(248,250,252,0.3)';
                const emptyText = isDark ? '#94a3b8' : '#94a3b8';
                const emptyIcon = isDark ? '#cbd5e1' : '#cbd5e1';
                
                tableListContainer.innerHTML = `
                    <div style="overflow:hidden;border-radius:0.75rem;border:1px solid ${tblBorder};">
                        <table style="width:100%;font-size:0.75rem;text-align:left;border-collapse:collapse;background-color:${tblBg};white-space:nowrap;">
                            <thead>
                                <tr style="background-color:${theadBg};border-bottom:1px solid ${tblBorder};color:${theadText};font-weight:700;text-transform:uppercase;letter-spacing:0.05em;font-size:10px;">
                                    <th style="padding:0.875rem;">성명</th>
                                    <th style="padding:0.875rem;">소속회</th>
                                    <th style="padding:0.875rem;">생년</th>
                                    <th style="padding:0.875rem;">직분</th>
                                    <th style="padding:0.875rem;">상태</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${members.map(m => {
                                    const statusStyle = m.status === 'active'
                                        ? (isDark ? 'background:rgba(16,185,129,0.15);color:#34d399;border:1px solid rgba(16,185,129,0.3);' : 'background:rgba(209,250,229,0.8);color:#065f46;border:1px solid rgba(167,243,208,0.5);')
                                        : (isDark ? 'background:rgba(244,63,94,0.15);color:#fb7185;border:1px solid rgba(244,63,94,0.3);' : 'background:rgba(255,228,230,0.8);color:#9f1239;border:1px solid rgba(253,164,175,0.5);');
                                    return `
                                        <tr style="border-top:1px solid ${rowDivider};transition:background 0.15s;"
                                            onmouseover="this.style.backgroundColor='${isDark ? 'rgba(30,41,59,0.3)' : 'rgba(248,250,252,0.5)'}'"
                                            onmouseout="this.style.backgroundColor=''"
                                        >
                                            <td style="padding:0.875rem;font-weight:700;color:${cellNameText};display:flex;align-items:center;gap:0.625rem;">
                                                ${getAvatarHtml(m.name)}
                                                <span>${m.name}</span>
                                            </td>
                                            <td style="padding:0.875rem;">${getCategoryBadgeHtml(m.category)}</td>
                                            <td style="padding:0.875rem;color:${cellMonoText};font-weight:600;font-family:monospace;font-size:11px;">${m.birth_year || '-'}년</td>
                                            <td style="padding:0.875rem;">${getPositionBadgeHtml(m.position)}</td>
                                            <td style="padding:0.875rem;">
                                                <span style="padding:0.125rem 0.5rem;border-radius:9999px;font-size:10px;font-weight:700;${statusStyle}">
                                                    ${m.status === 'active' ? '교제중' : '쉬는중'}
                                                </span>
                                            </td>
                                        </tr>
                                    `;
                                }).join('') || `<tr><td colspan="5" style="padding:2rem;text-align:center;color:${emptyText};font-style:italic;font-weight:500;background-color:${emptyBg};"><i class="fa-solid fa-user-slash" style="font-size:1.125rem;display:block;margin-bottom:0.5rem;color:${emptyIcon};"></i>등록된 성도가 없습니다.</td></tr>`}
                            </tbody>
                        </table>
                    </div>
                `;
            }
        } catch (err) {
            console.error(err);
            tableListContainer.innerHTML = `<div class="text-red-500 font-bold p-4 text-center text-xs">정보 로드 실패: ${err.message}</div>`;
        }
    }

    // --- Render External Sermon Timeline (🎤) ---
    function renderSermonTimeline(churchName, sermons) {
        sermonStatTotal.textContent = `${surn(sermons.length)}회`;
        
        if (sermons.length === 0) {
            sermonStatLast.textContent = '기록 없음';
            sermonTimelineContainer.innerHTML = `
                <div class="flex flex-col items-center justify-center py-10 text-gray-400">
                    <i class="fa-solid fa-microphone-slash text-4xl mb-3 text-gray-200"></i>
                    <p class="text-xs italic font-medium text-slate-400">'${churchName}'으로 다녀온 외부설교 기록이 아직 등록되어 있지 않습니다.</p>
                </div>
            `;
            return;
        }

        // 시간 기준 역순 정렬
        sermons.sort((a, b) => new Date(b.date) - new Date(a.date));
        
        // 마지막 설교 계산
        const last = sermons[0];
        const lastDate = new Date(last.date);
        const today = new Date();
        const diffTime = Math.abs(today - lastDate);
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        sermonStatLast.textContent = `${last.date} (약 ${diffDays}일 전)`;

        sermonTimelineContainer.innerHTML = sermons.map((s, idx) => {
            return `
                <div class="relative pl-2 group">
                    <!-- Timeline node dot -->
                    <span class="absolute -left-[23px] top-2.5 w-3.5 h-3.5 rounded-full ${idx === 0 ? 'bg-purple-500 ring-4 ring-purple-100/80 border border-purple-300' : 'bg-slate-300 border-2 border-white'} transition-all duration-200 group-hover:scale-110 z-10"></span>
                    <div class="bg-white border border-slate-100 rounded-xl p-4 shadow-sm group-hover:shadow-md transition-all duration-200">
                        <div class="flex justify-between items-center mb-1.5 flex-wrap gap-2">
                            <span class="text-[10px] font-bold text-purple-700 bg-purple-50 border border-purple-100/60 px-2 py-0.5 rounded-full">${s.date}</span>
                            <span class="text-[9px] text-slate-450 font-bold tracking-wider uppercase"><i class="fa-solid fa-microphone-lines mr-1 text-[10px] text-purple-400"></i>외부설교</span>
                        </div>
                        <h4 class="font-extrabold text-slate-900 text-sm mb-1.5 leading-snug">${s.title}</h4>
                        ${s.sermon_title ? `<div class="text-[11px] text-amber-800 bg-amber-50/70 px-2.5 py-1.5 rounded-lg border border-amber-100/60 font-semibold mb-2 flex items-center gap-1.5"><i class="fa-solid fa-book-open text-amber-500 text-[10px]"></i><span>설교 본문: ${s.sermon_title}</span></div>` : ''}
                        ${s.memo ? `<p class="text-xs text-slate-600 whitespace-pre-wrap leading-relaxed bg-slate-50/50 p-2.5 rounded-lg border border-slate-100">${s.memo}</p>` : '<p class="text-xs text-slate-400 italic">설교 내용 메모 없음</p>'}
                    </div>
                </div>
            `;
        }).join('');
    }

    function surn(v) { return isNaN(v) ? 0 : v; }

    // --- Modal Management (Add/Edit Nodes) ---
    function openModal(action, type, parentId = null, targetId = null, currentName = '', parishNo = '') {
        nodeFormAction.value = action;
        nodeFormType.value = type;
        nodeFormParentId.value = parentId || '';
        nodeFormTargetId.value = targetId || '';
        nodeFormName.value = currentName;
        nodeFormParishNo.value = parishNo;
        
        parishLeaderSection.classList.add('hidden');
        churchAddressSection.classList.add('hidden');
        nodeFormAddress.value = '';
        if (nodeFormPhotoUrl) nodeFormPhotoUrl.value = '';
        if (nodeFormPhotoFile) nodeFormPhotoFile.value = '';
        if (nodeFormPhotoPreviewWrap) nodeFormPhotoPreviewWrap.classList.add('hidden');
        if (nodeFormPhotoPreview) nodeFormPhotoPreview.src = '';

        function updateModalPhotoPreview(urlVal) {
            const clean = String(urlVal || '').trim();
            if (!nodeFormPhotoPreviewWrap || !nodeFormPhotoPreview) return;
            if (clean) {
                nodeFormPhotoPreview.src = clean;
                nodeFormPhotoPreviewWrap.classList.remove('hidden');
            } else {
                nodeFormPhotoPreview.src = '';
                nodeFormPhotoPreviewWrap.classList.add('hidden');
            }
        }

        if (action === 'create') {
            if (type === 'church') {
                modalTitle.textContent = '새 외부 교회 등록';
                inputLabel.textContent = '교회 명칭';
                nodeFormName.placeholder = '교회 명칭 입력 (예: 파주교회)';
                churchAddressSection.classList.remove('hidden');
            } else if (type === 'parish') {
                modalTitle.textContent = '교구 신설';
                inputLabel.textContent = '교구 명칭';
                nodeFormName.placeholder = '교구 명칭 입력 (예: 58교구)';
                parishLeaderSection.classList.remove('hidden');
            } else {
                modalTitle.textContent = '구역 생성';
                inputLabel.textContent = '구역 명칭';
                nodeFormName.placeholder = '구역 명칭 입력 (예: 584구역)';
            }
        } else { // Edit
            modalTitle.textContent = `'${currentName}' 정보 수정`;
            inputLabel.textContent = '변경할 명칭';
            if (type === 'church') {
                churchAddressSection.classList.remove('hidden');
                const cur = churches.find(c => c.id === targetId);
                nodeFormAddress.value = cur ? (cur.address || '') : '';
                const existingPhoto = churchPhotosMap[String(targetId)] || (cur && cur.photo_url) || '';
                if (nodeFormPhotoUrl) nodeFormPhotoUrl.value = existingPhoto;
                updateModalPhotoPreview(existingPhoto);
            } else if (type === 'parish') {
                parishLeaderSection.classList.remove('hidden');
            }
        }

        nodeModal.classList.remove('hidden');
    }

    function closeModal() {
        nodeModal.classList.add('hidden');
        nodeForm.reset();
    }

    document.querySelectorAll('.close-modal').forEach(b => b.addEventListener('click', closeModal));

    // 교회 사진 URL 입력 / 파일 리사이즈 업로드 / 삭제 / 크게 보기 라이트박스
    function setModalPhotoPreview(urlVal) {
        const clean = String(urlVal || '').trim();
        if (!nodeFormPhotoPreviewWrap || !nodeFormPhotoPreview) return;
        if (clean) {
            nodeFormPhotoPreview.src = clean;
            nodeFormPhotoPreviewWrap.classList.remove('hidden');
        } else {
            nodeFormPhotoPreview.src = '';
            nodeFormPhotoPreviewWrap.classList.add('hidden');
        }
    }

    if (nodeFormPhotoUrl) {
        nodeFormPhotoUrl.addEventListener('input', () => setModalPhotoPreview(nodeFormPhotoUrl.value));
    }

    if (nodeFormPhotoFile) {
        nodeFormPhotoFile.addEventListener('change', () => {
            const file = nodeFormPhotoFile.files && nodeFormPhotoFile.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = (ev) => {
                const img = new Image();
                img.onload = () => {
                    const maxDim = 900;
                    let w = img.width;
                    let h = img.height;
                    if (w > maxDim || h > maxDim) {
                        if (w >= h) { h = Math.round((h * maxDim) / w); w = maxDim; }
                        else { w = Math.round((w * maxDim) / h); h = maxDim; }
                    }
                    const canvas = document.createElement('canvas');
                    canvas.width = w;
                    canvas.height = h;
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0, w, h);
                    const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
                    if (nodeFormPhotoUrl) nodeFormPhotoUrl.value = dataUrl;
                    setModalPhotoPreview(dataUrl);
                };
                img.src = ev.target.result;
            };
            reader.readAsDataURL(file);
        });
    }

    if (clearChurchPhotoBtn) {
        clearChurchPhotoBtn.addEventListener('click', () => {
            if (nodeFormPhotoUrl) nodeFormPhotoUrl.value = '';
            if (nodeFormPhotoFile) nodeFormPhotoFile.value = '';
            setModalPhotoPreview('');
        });
    }

    // 교회 사진 크게 보기: 다른 레이어/컨테이너에 가려지지 않도록 body 최상단에 직접 오버레이를 만든다.
    function openChurchPhotoViewer(url, title) {
        if (!url) return;
        const old = document.getElementById('churchPhotoViewerOverlay');
        if (old) old.remove();
        const overlay = document.createElement('div');
        overlay.id = 'churchPhotoViewerOverlay';
        overlay.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.88);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:16px;cursor:zoom-out;';
        const img = document.createElement('img');
        img.src = url;
        img.alt = title || '교회 사진';
        img.style.cssText = 'max-width:96vw;max-height:84vh;width:auto;height:auto;object-fit:contain;border-radius:14px;box-shadow:0 20px 60px rgba(0,0,0,.6);';
        const cap = document.createElement('div');
        cap.textContent = (title || '') + '  ·  화면을 누르면 닫힙니다';
        cap.style.cssText = 'margin-top:12px;color:rgba(255,255,255,.9);font-weight:700;font-size:14px;';
        const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey); };
        const onKey = (ev) => { if (ev.key === 'Escape') close(); };
        overlay.addEventListener('click', close);
        document.addEventListener('keydown', onKey);
        overlay.appendChild(img);
        overlay.appendChild(cap);
        document.body.appendChild(overlay);
    }

    const syncAllPhotosBtn = document.getElementById('syncAllPhotosBtn');
    if (syncAllPhotosBtn) {
        syncAllPhotosBtn.addEventListener('click', async () => {
            if (!confirm('안내 사이트와 연결된 모든 교회의 사진을 한 번에 가져옵니다. 1~2분 걸릴 수 있습니다. 진행할까요?')) return;
            const origHtml = syncAllPhotosBtn.innerHTML;
            syncAllPhotosBtn.disabled = true;
            syncAllPhotosBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> 가져오는 중...';
            try {
                let offset = 0, found = 0, none = 0, total = 0;
                while (offset !== null) {
                    syncAllPhotosBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> 가져오는 중... (${offset}/${total || '?'})`;
                    const res = await fetch(`/api/churches/photos/sync-all?offset=${offset}&limit=30`, { method: 'POST' });
                    const data = await res.json().catch(() => ({}));
                    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
                    total = data.total; found += data.found; none += data.none;
                    offset = data.next;
                }
                const photosRes = await fetch('/api/churches/photos');
                if (photosRes.ok) churchPhotosMap = await photosRes.json().catch(() => churchPhotosMap);
                alert(`완료: 전체 ${total}곳 중 사진 ${found}곳을 가져왔고, ${none}곳은 사진이 없습니다.`);
                if (selectedNode && selectedNode.type === 'church') {
                    selectNode('church', selectedNode.id, selectedNode.name, null, false);
                }
            } catch (err) {
                alert(`사진 일괄 가져오기 실패: ${err.message}`);
            } finally {
                syncAllPhotosBtn.disabled = false;
                syncAllPhotosBtn.innerHTML = origHtml;
            }
        });
    }

    if (churchPhotoThumbWrap) {
        churchPhotoThumbWrap.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const hasPhoto = churchPhotoThumb && !churchPhotoThumb.classList.contains('hidden') && churchPhotoThumb.getAttribute('src');
            if (!hasPhoto) {
                if (editNodeBtn) editNodeBtn.click();
                return;
            }
            openChurchPhotoViewer(churchPhotoThumb.src, nodeTitle ? nodeTitle.textContent : '');
        });
    }

    if (closeChurchPhotoLightbox && churchPhotoLightbox) {
        closeChurchPhotoLightbox.addEventListener('click', () => churchPhotoLightbox.classList.add('hidden'));
        churchPhotoLightbox.addEventListener('click', (e) => {
            if (e.target === churchPhotoLightbox) churchPhotoLightbox.classList.add('hidden');
        });
    }

    // Button Click Binds
    addChurchBtn.addEventListener('click', () => openModal('create', 'church'));
    
    addSubOrgBtn.addEventListener('click', () => {
        if (!selectedNode) return;
        const { type, id } = selectedNode;
        if (type === 'church') {
            openModal('create', 'parish', id);
        } else if (type === 'parish') {
            openModal('create', 'district', id);
        }
    });

    editNodeBtn.addEventListener('click', () => {
        if (!selectedNode) return;
        const { type, id, name, parentId } = selectedNode;
        let pNo = '';
        if (type === 'parish') {
            const pObj = parishes.find(pa => pa.id === id);
            pNo = pObj ? pObj.parish_no : '';
        }
        openModal('edit', type, parentId, id, name, pNo);
    });

    // Delete Node Handler
    async function deleteNode(type, id, name) {
        let confirmMsg = `'${name}'을 삭제하시겠습니까?\n삭제하면 되돌릴 수 없습니다.`;
        if (type === 'church' && name.includes('서울중앙교회')) {
            return alert('서울중앙교회 본교는 삭제할 수 없습니다.');
        }
        
        if (confirm(confirmMsg)) {
            try {
                let url = '';
                if (type === 'church') url = `/api/churches/${id}`;
                else if (type === 'parish') url = `/api/parishes/${id}`;
                else url = `/api/districts/${id}`;
                
                const res = await fetch(url, { method: 'DELETE' });
                const reply = await res.json();
                
                if (res.ok) {
                    alert('성공적으로 삭제되었습니다.');
                    if (selectedNode && selectedNode.type === type && selectedNode.id === id) {
                        selectedNode = null;
                        detailDashboard.classList.add('hidden');
                        noSelectionAlert.classList.remove('hidden');
                    }
                    await initData();
                } else {
                    alert(`삭제 실패: ${reply.error || '알 수 없는 오류'}`);
                }
            } catch (err) {
                alert(`통신 오류: ${err.message}`);
            }
        }
    }

    deleteNodeBtn.addEventListener('click', () => {
        if (!selectedNode) return;
        deleteNode(selectedNode.type, selectedNode.id, selectedNode.name);
    });

    // Submit Node Form (Add / Edit)
    nodeForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const action = nodeFormAction.value;
        const type = nodeFormType.value;
        const parentId = nodeFormParentId.value;
        const targetId = nodeFormTargetId.value;
        const name = nodeFormName.value.trim();
        const parishNo = nodeFormParishNo.value;

        if (!name) return;

        try {
            let url = '';
            let method = 'POST';
            const bodyData = { name };
            
            if (type === 'church') {
                bodyData.address = nodeFormAddress.value.trim();
            } else if (type === 'parish') {
                bodyData.church_id = parentId;
                if (parishNo) bodyData.parish_no = parseInt(parishNo);
            } else if (type === 'district') {
                bodyData.parish_id = parentId;
            }

            if (action === 'create') {
                if (type === 'church') url = '/api/churches';
                else if (type === 'parish') url = '/api/parishes';
                else url = '/api/districts';
            } else { // edit
                method = 'PUT';
                if (type === 'church') url = `/api/churches/${targetId}`;
                else if (type === 'parish') {
                    url = `/api/parishes/${targetId}`;
                    if (parishNo) bodyData.parish_no = parseInt(parishNo);
                }
                else url = `/api/districts/${targetId}`;
            }

            const res = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(bodyData)
            });
            const reply = await res.json();

            if (res.ok) {
                if (type === 'church' && nodeFormPhotoUrl) {
                    const savedChurchId = action === 'create' ? reply.id : targetId;
                    const photoVal = nodeFormPhotoUrl.value.trim();
                    if (savedChurchId) {
                        const pRes = await fetch(`/api/churches/${savedChurchId}/photo`, {
                            method: 'PUT',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ photo_url: photoVal })
                        }).catch(() => null);
                        if (pRes && pRes.ok) {
                            if (photoVal) churchPhotosMap[String(savedChurchId)] = photoVal;
                            else delete churchPhotosMap[String(savedChurchId)];
                        }
                    }
                }
                closeModal();
                await initData();
                if (action === 'edit') {
                    // 선택된 명칭 최신화
                    selectNode(type, parseInt(targetId), name, parentId ? parseInt(parentId) : null);
                }
            } else {
                alert(`실패: ${reply.error || '알 수 없는 오류'}`);
            }
        } catch (err) {
            alert(`통신 실패: ${err.message}`);
        }
    });

    // --- Search Input and Filter Binding ---
    treeSearchInput.addEventListener('input', renderTree);
    onlySermonChecked.addEventListener('change', renderTree);

    // --- Setup Header Org Selectors ( localStorage sync ) ---
    async function updateHeaderParishOptions(churchId, targetParishId = null) {
        if (!headerParish) return;
        if (!churchId) return;
        const parishes = await fetchParishes(churchId);
        if (parishes.length > 0) {
            headerParish.innerHTML = parishes.map(p => `<option value="${p.id}" data-name="${p.name}">${p.name}</option>`).join('');
            headerParish.style.display = 'inline-block';
            
            if (targetParishId) {
                const exists = parishes.some(p => p.id == targetParishId);
                if (exists) headerParish.value = targetParishId;
                else headerParish.value = parishes[0].id;
            } else {
                headerParish.value = parishes[0].id;
            }
        } else {
            headerParish.innerHTML = '<option value="">교구 없음</option>';
        }
    }

    async function initHeaderSelectors() {
        if (!headerChurch || !headerParish) return;

        const allChurches = await fetchChurches();
        headerChurch.innerHTML = allChurches.map(c => `<option value="${c.id}">${c.name}</option>`).join('');

        let savedChurchId = localStorage.getItem('activeChurchId');
        let savedParishId = localStorage.getItem('activeParishId');

        if (!savedChurchId) {
            const sc = allChurches.find(c => c.name.includes('서울중앙교회'));
            if (sc) savedChurchId = sc.id;
        }

        if (savedChurchId) {
            headerChurch.value = savedChurchId;
        }

        await updateHeaderParishOptions(headerChurch.value, savedParishId);

        headerChurch.addEventListener('change', async () => {
            localStorage.setItem('activeChurchId', headerChurch.value);
            await updateHeaderParishOptions(headerChurch.value);
            localStorage.setItem('activeParishId', headerParish.value);
        });

        headerParish.addEventListener('change', () => {
            localStorage.setItem('activeParishId', headerParish.value);
        });
    }

    // --- Map Links & Modal Logic (User Friendly / Prevents overlap) ---
    nodeAddressContainer.addEventListener('click', (e) => {
        e.stopPropagation();
        const addressText = nodeAddress.textContent;
        if (!addressText) return;
        
        mapModalAddress.textContent = addressText;
        modalTmapLink.href = `tmap://search?name=${encodeURIComponent(addressText)}`;
        modalKakaomapLink.href = `https://map.kakao.com/?q=${encodeURIComponent(addressText)}`;
        modalNavermapLink.href = `https://map.naver.com/v5/search/${encodeURIComponent(addressText)}`;
        
        mapModal.classList.remove('hidden');
    });

    function hideMapModal() {
        mapModal.classList.add('hidden');
    }

    closeMapModal.addEventListener('click', hideMapModal);
    closeMapModalBtn.addEventListener('click', hideMapModal);

    // Close when clicking backdrop
    mapModal.addEventListener('click', (e) => {
        if (e.target === mapModal) {
            hideMapModal();
        }
    });

    // Copy to clipboard from modal
    modalCopyAddressBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const addressText = mapModalAddress.textContent;
        if (addressText) {
            navigator.clipboard.writeText(addressText)
                .then(() => {
                    alert('주소가 클립보드에 복사되었습니다.');
                    hideMapModal();
                })
                .catch(err => {
                    console.error('Copy failed:', err);
                });
        }
    });

    // --- Popstate listener for browser history (Back button support) ---
    window.addEventListener('popstate', async (event) => {
        if (event.state && event.state.type) {
            const { type, id, name, parentId } = event.state;
            
            // 노드 선택 (추가로 history에 pushState하지 않음)
            await selectNode(type, id, name, parentId, false);
            
            // 트리가 닫혀있다면 부모 노드들을 순차적으로 열어서 동기화
            if (type === 'parish' && parentId) {
                const subContainer = document.getElementById(`sub-c-${parentId}`);
                const chevron = document.getElementById(`chevron-c-${parentId}`);
                if (subContainer && subContainer.classList.contains('hidden')) {
                    subContainer.classList.remove('hidden');
                    chevron?.classList.add('rotate-90');
                    await renderParishNodes(parentId, subContainer);
                }
            } else if (type === 'district' && parentId) {
                const parish = parishes.find(p => p.id === parentId);
                if (parish) {
                    const churchId = parish.church_id;
                    // 부모 교회 노드 펼치기
                    const cSubContainer = document.getElementById(`sub-c-${churchId}`);
                    const cChevron = document.getElementById(`chevron-c-${churchId}`);
                    if (cSubContainer && cSubContainer.classList.contains('hidden')) {
                        cSubContainer.classList.remove('hidden');
                        cChevron?.classList.add('rotate-90');
                        await renderParishNodes(churchId, cSubContainer);
                    }
                    // 부모 교구 노드 펼치기
                    const pSubContainer = document.getElementById(`sub-p-${parentId}`);
                    const pChevron = document.getElementById(`chevron-p-${parentId}`);
                    if (pSubContainer && pSubContainer.classList.contains('hidden')) {
                        pSubContainer.classList.remove('hidden');
                        pChevron?.classList.add('rotate-90');
                        await renderDistrictNodes(parentId, pSubContainer);
                    }
                }
            }
        }
    });

    // --- Final Execution ---
    window.selectNode = selectNode;
    window.deleteNodeDirectly = deleteNode;

    initHeaderSelectors();
    initData();
});
