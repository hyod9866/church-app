/**
 * AI 사역 비서 (Smart Pastoral Assistant) Floating Widget
 * - 상시 플로팅 액션 버튼 (FAB) 및 대화형 챗봇
 * - 한국어 음성 인식 (Web Speech API) 및 텍스트 대화 지원
 * - 자연어 일정 등록 (일정 잡아줘), 결석 성도 확인, 출석 통계, 설교/기록 검색
 */

(function () {
    // 중복 로드 방지
    if (window.__aiAssistantInitialized) return;
    window.__aiAssistantInitialized = true;

    // DOM 생성 함수
    function initAiAssistant() {
        if (document.getElementById('aiAssistantFab')) return;

        // 1. 플로팅 버튼 및 모달 HTML 주입
        const container = document.createElement('div');
        container.id = 'aiAssistantContainer';
        container.innerHTML = `
            <!-- Floating Action Button -->
            <button id="aiAssistantFab" type="button" aria-label="AI 사역 비서 열기"
                style="position: fixed; bottom: 1.5rem; right: 1.5rem; z-index: 9999;"
                class="fixed bottom-6 right-6 z-[9999] w-14 h-14 md:w-16 md:h-16 rounded-full bg-gradient-to-tr from-purple-600 via-indigo-600 to-blue-500 text-white shadow-2xl flex items-center justify-center hover:scale-108 active:scale-95 transition-all duration-200 group cursor-pointer focus:outline-none ring-4 ring-purple-400/30">
                <span class="text-2xl md:text-3xl filter drop-shadow animate-pulse">✨</span>
                <span class="absolute -top-1 -right-1 w-3.5 h-3.5 bg-emerald-400 border-2 border-white dark:border-slate-900 rounded-full"></span>
                <!-- Tooltip -->
                <span class="absolute right-full mr-3 px-3 py-1.5 rounded-xl bg-slate-900/90 text-white text-xs font-bold whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none shadow-lg">
                    AI 사역 비서 (음성·일정·통계)
                </span>
            </button>

            <!-- Chat Modal Box -->
            <div id="aiAssistantModal"
                style="position: fixed; bottom: 6rem; right: 1.25rem; z-index: 9999; width: min(94vw, 420px); height: min(82vh, 600px);"
                class="fixed bottom-24 right-4 sm:right-6 w-[94vw] max-w-[420px] h-[600px] max-h-[82vh] bg-white dark:bg-[#131B2E] rounded-3xl shadow-2xl border border-slate-200/90 dark:border-slate-800 flex flex-col overflow-hidden z-[9999] transition-all duration-300 transform scale-95 opacity-0 pointer-events-none">
                
                <!-- Modal Header -->
                <div class="p-4 bg-gradient-to-r from-purple-700 via-indigo-700 to-blue-700 text-white flex justify-between items-center shadow-sm select-none">
                    <div class="flex items-center gap-2.5">
                        <div class="w-9 h-9 rounded-2xl bg-white/15 backdrop-blur flex items-center justify-center text-lg shadow-inner">
                            ✨
                        </div>
                        <div>
                            <div class="flex items-center gap-2">
                                <h3 class="font-black text-sm md:text-base leading-tight">AI 사역 비서</h3>
                                <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/20 text-white">Gemini</span>
                            </div>
                            <p class="text-[11px] text-purple-200/90 font-medium">일정 등록 · 구역/직분 변경 · 통계 조회</p>
                        </div>
                    </div>
                    <div class="flex items-center gap-1">
                        <button id="aiAssistantClearBtn" type="button" title="대화 지우기" class="text-white/80 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition cursor-pointer">
                            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path></svg>
                        </button>
                        <button id="aiAssistantCloseBtn" type="button" title="닫기" class="text-white/80 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition cursor-pointer">
                            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M6 18L18 6M6 6l12 12"></path></svg>
                        </button>
                    </div>
                </div>

                <!-- Chat Messages Body -->
                <div id="aiAssistantMessages" class="flex-1 p-4 overflow-y-auto space-y-3.5 bg-slate-50/50 dark:bg-[#0B0F19]/40 text-xs md:text-sm">
                    <!-- Welcome Bot Message -->
                    <div class="flex gap-2.5 items-start">
                        <div class="w-7 h-7 rounded-full bg-purple-600 text-white flex items-center justify-center text-xs font-bold shrink-0 shadow-sm">
                            AI
                        </div>
                        <div class="space-y-2 max-w-[85%]">
                            <div class="p-3 bg-white dark:bg-slate-800 rounded-2xl rounded-tl-sm shadow-sm border border-slate-100 dark:border-slate-700/60 text-slate-800 dark:text-slate-100 leading-relaxed">
                                안녕하세요, 전도사님! 무엇을 도와드릴까요?<br>
                                아래 추천 질문을 누르시거나, <strong>마이크 🎙️</strong>로 말씀하셔도 바로 처리해 드립니다.
                            </div>
                            <!-- Suggestion Chips -->
                            <div class="flex flex-wrap gap-1.5 pt-1">
                                <button type="button" class="ai-chip px-2.5 py-1 bg-purple-50 hover:bg-purple-100 dark:bg-purple-950/40 dark:hover:bg-purple-900/60 text-purple-700 dark:text-purple-300 rounded-xl text-[11px] font-bold border border-purple-200/80 dark:border-purple-800/60 transition cursor-pointer" data-prompt="다음 주 화요일 저녁 7시 30분에 741구역모임 일정 잡아줘">
                                    📅 화요일 구역모임 일정 잡기
                                </button>
                                <button type="button" class="ai-chip px-2.5 py-1 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:hover:bg-amber-900/60 text-amber-700 dark:text-amber-300 rounded-xl text-[11px] font-bold border border-amber-200/80 dark:border-amber-800/60 transition cursor-pointer" data-prompt="최근 모임에 결석이 잦은 성도들 누구야?">
                                    ⚠️ 결석 많은 성도 확인
                                </button>
                                <button type="button" class="ai-chip px-2.5 py-1 bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/40 dark:hover:bg-blue-900/60 text-blue-700 dark:text-blue-300 rounded-xl text-[11px] font-bold border border-blue-200/80 dark:border-blue-800/60 transition cursor-pointer" data-prompt="최근 모임 출석 현황과 통계 알려줘">
                                    📊 최근 출석 통계
                                </button>
                                <button type="button" class="ai-chip px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 rounded-xl text-[11px] font-bold border border-emerald-200/80 dark:border-emerald-800/60 transition cursor-pointer" data-prompt="최근 전한 설교 목록 검색해줘">
                                    📖 최근 설교 검색
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Voice Recording Indicator Banner -->
                <div id="aiVoiceRecordingBanner" class="hidden px-4 py-2 bg-rose-50 dark:bg-rose-950/40 border-t border-rose-200 dark:border-rose-900/40 flex items-center justify-between text-xs text-rose-600 dark:text-rose-300 font-bold animate-pulse">
                    <span class="flex items-center gap-2">
                        <span class="w-2.5 h-2.5 bg-rose-500 rounded-full animate-ping"></span>
                        음성을 듣고 있습니다... 말씀해 주세요.
                    </span>
                    <button type="button" id="aiStopVoiceBtn" class="text-[11px] underline cursor-pointer hover:text-rose-700">녹음 종료</button>
                </div>

                <!-- Input Area Footer -->
                <div class="p-3 bg-white dark:bg-[#131B2E] border-t border-slate-100 dark:border-slate-800 flex items-end gap-2">
                    <button id="aiAssistantMicBtn" type="button" title="음성으로 말하기"
                        class="p-2.5 rounded-2xl bg-slate-100 hover:bg-purple-50 text-slate-600 hover:text-purple-600 dark:bg-slate-800 dark:hover:bg-purple-950/40 dark:text-slate-300 dark:hover:text-purple-300 transition-all cursor-pointer focus:outline-none shrink-0">
                        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z"></path></svg>
                    </button>
                    <textarea id="aiAssistantInput" rows="1" placeholder="일정 등록(여러 건 가능), 결석자 조회, 질문 입력..."
                        style="max-height: 110px;"
                        class="flex-1 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 rounded-2xl px-3.5 py-2.5 text-xs md:text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-purple-500/30 focus:border-purple-500 transition resize-none overflow-y-auto leading-snug"></textarea>
                    <button id="aiAssistantSendBtn" type="button" title="전송"
                        class="p-2.5 rounded-2xl bg-purple-600 hover:bg-purple-700 text-white shadow-md active:scale-95 transition-all cursor-pointer focus:outline-none shrink-0">
                        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"></path></svg>
                    </button>
                </div>
            </div>
        `;
        document.body.appendChild(container);

        // 이벤트 리스너 바인딩
        setupAiAssistantEvents();
    }

    function setupAiAssistantEvents() {
        const fab = document.getElementById('aiAssistantFab');
        const modal = document.getElementById('aiAssistantModal');
        const closeBtn = document.getElementById('aiAssistantCloseBtn');
        const clearBtn = document.getElementById('aiAssistantClearBtn');
        const input = document.getElementById('aiAssistantInput');
        const sendBtn = document.getElementById('aiAssistantSendBtn');
        const micBtn = document.getElementById('aiAssistantMicBtn');
        const voiceBanner = document.getElementById('aiVoiceRecordingBanner');
        const stopVoiceBtn = document.getElementById('aiStopVoiceBtn');
        const messages = document.getElementById('aiAssistantMessages');

        let isModalOpen = false;
        let isRecording = false;
        let isSending = false;
        let recognition = null;
        let chatHistory = [];

        const resizeInput = () => {
            input.style.height = 'auto';
            input.style.height = Math.min(input.scrollHeight, 110) + 'px';
        };

        const getKstTodayStr = () => {
            try {
                return new Intl.DateTimeFormat('en-CA', {
                    timeZone: 'Asia/Seoul',
                    year: 'numeric',
                    month: '2-digit',
                    day: '2-digit'
                }).format(new Date());
            } catch (e) {
                const kst = new Date(Date.now() + 9 * 60 * 60 * 1000);
                return kst.toISOString().split('T')[0];
            }
        };

        // 모달 열기/닫기 토글
        const toggleModal = () => {
            isModalOpen = !isModalOpen;
            if (isModalOpen) {
                modal.classList.remove('scale-95', 'opacity-0', 'pointer-events-none');
                modal.classList.add('scale-100', 'opacity-100', 'pointer-events-auto');
                input.focus();
            } else {
                modal.classList.remove('scale-100', 'opacity-100', 'pointer-events-auto');
                modal.classList.add('scale-95', 'opacity-0', 'pointer-events-none');
                if (isRecording && recognition) recognition.stop();
            }
        };

        fab.addEventListener('click', toggleModal);
        closeBtn.addEventListener('click', toggleModal);

        // 추천 칩 클릭 이벤트
        containerClickHandler(messages, (promptText) => {
            input.value = promptText;
            resizeInput();
            sendMessage();
        });

        // 대화 지우기
        clearBtn.addEventListener('click', () => {
            chatHistory = [];
            const firstMsg = messages.children[0];
            messages.innerHTML = '';
            if (firstMsg) messages.appendChild(firstMsg);
        });

        // 텍스트 전송 (retryText가 있으면 사용자 말풍선을 중복 추가하지 않고 재시도)
        const sendMessage = async (retryText = null) => {
            if (isSending) return;
            const text = (typeof retryText === 'string' ? retryText : input.value).trim();
            if (!text) return;
            if (typeof retryText !== 'string') {
                input.value = '';
                resizeInput();
                appendUserMessage(text);
                scrollToBottom();
            }
            isSending = true;
            sendBtn.disabled = true;
            sendBtn.classList.add('opacity-50');

            // AI 로딩 상태 표시
            const loadingId = appendLoadingMessage();
            scrollToBottom();

            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 30000);

            try {
                const savedKey = localStorage.getItem('GEMINI_API_KEY') || '';
                const todayStr = getKstTodayStr();

                const res = await fetch('/api/ai/assistant', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'x-gemini-key': savedKey
                    },
                    signal: controller.signal,
                    body: JSON.stringify({
                        message: text,
                        history: chatHistory.slice(-10),
                        clientDate: todayStr
                    })
                });

                const contentType = res.headers.get('content-type') || '';
                if (!contentType.includes('application/json')) {
                    if (res.status === 504 || res.status === 502) {
                        throw new Error('서버 응답 시간이 초과되었습니다. 잠시 후 다시 시도해 주세요.');
                    }
                    throw new Error(`서버에서 올바른 응답을 받지 못했습니다 (HTTP ${res.status}).`);
                }

                let data;
                try {
                    data = await res.json();
                } catch (parseErr) {
                    throw new Error('응답 데이터를 해석하는 중 오류가 발생했습니다. 다시 시도해 주세요.');
                }
                removeLoadingMessage(loadingId);

                if (!res.ok || !data.success) {
                    if (data.error === 'NO_API_KEY') {
                        promptApiKeyModal();
                        return;
                    }
                    throw new Error(data.error || '답변 생성에 실패했습니다.');
                }

                // AI 메시지 렌더링
                appendBotMessage(data.reply, data.action, data.resultMeta);
                chatHistory.push({ role: 'user', text });
                const execNote = (Array.isArray(data.executionLogs) && data.executionLogs.length > 0)
                    ? `\n[시스템 실행 요약: ${data.executionLogs.join(' | ')}]`
                    : '';
                chatHistory.push({ role: 'model', text: `${data.reply}${execNote}` });

                // 일정이 등록·수정·삭제되었다면 FullCalendar 새로고침
                const meta = data.resultMeta || {};
                const hasCalendarChanges = (meta.createdMeetings && meta.createdMeetings.length > 0)
                    || !!meta.createdMeeting
                    || (meta.updatedMeetings && meta.updatedMeetings.length > 0)
                    || !!meta.updatedMeeting
                    || (meta.deletedMeetings && meta.deletedMeetings.length > 0);
                if (hasCalendarChanges && typeof calendar !== 'undefined' && calendar.refetchEvents) {
                    calendar.refetchEvents();
                }

                // 성도 개인 이력이 등록·삭제되었다면 열려 있는 목록/이벤트에 알림
                const hasMemberChanges = (meta.addedMemberRecords && meta.addedMemberRecords.length > 0)
                    || (meta.deletedMemberRecords && meta.deletedMemberRecords.length > 0);
                if (hasMemberChanges) {
                    try {
                        document.dispatchEvent(new CustomEvent('ai-assistant:members-updated', { detail: meta }));
                        if (typeof window.loadData === 'function') window.loadData();
                        if (typeof window.loadMemberList === 'function') window.loadMemberList();
                    } catch (e) {}
                }

            } catch (err) {
                removeLoadingMessage(loadingId);
                const msg = err.name === 'AbortError'
                    ? '응답이 없습니다(30초 초과). 네트워크 상태를 확인하고 다시 시도해 주세요.'
                    : (err.message || '요청 처리 중 오류가 발생했습니다.');
                appendErrorWithRetry(msg, text);
            } finally {
                clearTimeout(timeoutId);
                isSending = false;
                sendBtn.disabled = false;
                sendBtn.classList.remove('opacity-50');
            }

            scrollToBottom();
        };

        sendBtn.addEventListener('click', sendMessage);
        input.addEventListener('input', resizeInput);
        input.addEventListener('keydown', (e) => {
            if (e.isComposing || e.keyCode === 229) return;
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendMessage();
            }
        });

        // Web Speech API 음성 인식 지원
        const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (SpeechRec) {
            recognition = new SpeechRec();
            recognition.lang = 'ko-KR';
            recognition.continuous = false;
            recognition.interimResults = true;

            recognition.onstart = () => {
                isRecording = true;
                voiceBanner.classList.remove('hidden');
                micBtn.classList.add('bg-rose-500', 'text-white', 'animate-pulse');
            };

            recognition.onresult = (event) => {
                let interimTranscript = '';
                let finalTranscript = '';
                for (let i = event.resultIndex; i < event.results.length; ++i) {
                    if (event.results[i].isFinal) {
                        finalTranscript += event.results[i][0].transcript;
                    } else {
                        interimTranscript += event.results[i][0].transcript;
                    }
                }
                input.value = finalTranscript || interimTranscript;
                resizeInput();
            };

            recognition.onerror = (event) => {
                console.warn('Speech recognition error:', event.error);
                stopVoiceRecording();
            };

            recognition.onend = () => {
                stopVoiceRecording();
                if (input.value.trim().length > 0) {
                    // 음성 인식이 완료되면 자동으로 질문 전송
                    sendMessage();
                }
            };

            function stopVoiceRecording() {
                isRecording = false;
                voiceBanner.classList.add('hidden');
                micBtn.classList.remove('bg-rose-500', 'text-white', 'animate-pulse');
            }

            micBtn.addEventListener('click', () => {
                if (isRecording) {
                    recognition.stop();
                } else {
                    try {
                        recognition.start();
                    } catch (e) {
                        console.warn(e);
                    }
                }
            });

            stopVoiceBtn.addEventListener('click', () => {
                if (recognition) recognition.stop();
            });
        } else {
            micBtn.title = '이 브라우저는 음성 인식을 지원하지 않습니다 (Chrome 권장)';
            micBtn.classList.add('opacity-50', 'cursor-not-allowed');
            micBtn.addEventListener('click', () => {
                alert('사용 중이신 브라우저는 음성 인식을 지원하지 않습니다. Google Chrome 또는 Edge 브라우저를 이용해 주세요.');
            });
        }

        function appendUserMessage(text) {
            const div = document.createElement('div');
            div.className = 'flex justify-end';
            div.innerHTML = `
                <div class="p-3 bg-purple-600 text-white rounded-2xl rounded-tr-sm shadow-sm max-w-[85%] whitespace-pre-wrap leading-relaxed text-left break-keep" style="overflow-wrap: anywhere;">
                    ${escapeHtml(text)}
                </div>
            `;
            messages.appendChild(div);
        }

        function appendErrorWithRetry(errorMessage, retryText) {
            const div = document.createElement('div');
            div.className = 'flex gap-2.5 items-start';
            div.innerHTML = `
                <div class="w-7 h-7 rounded-full bg-rose-600 text-white flex items-center justify-center text-xs font-bold shrink-0 shadow-sm">!</div>
                <div class="space-y-2 max-w-[85%]">
                    <div class="p-3 bg-rose-50 dark:bg-rose-950/30 rounded-2xl rounded-tl-sm shadow-sm border border-rose-200 dark:border-rose-800/60 text-rose-800 dark:text-rose-200 leading-relaxed text-xs">
                        <p class="font-bold">⚠️ ${escapeHtml(errorMessage)}</p>
                        <button type="button" class="ai-retry-btn mt-2 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-[11px] transition cursor-pointer shadow-sm">
                            다시 시도
                        </button>
                    </div>
                </div>
            `;
            const btn = div.querySelector('.ai-retry-btn');
            if (btn) {
                btn.addEventListener('click', () => {
                    div.remove();
                    sendMessage(retryText);
                });
            }
            messages.appendChild(div);
        }

        function appendLoadingMessage() {
            const id = 'loading_' + Date.now();
            const div = document.createElement('div');
            div.id = id;
            div.className = 'flex gap-2.5 items-start';
            div.innerHTML = `
                <div class="w-7 h-7 rounded-full bg-purple-600 text-white flex items-center justify-center text-xs font-bold shrink-0">AI</div>
                <div class="p-3 bg-white dark:bg-slate-800 rounded-2xl rounded-tl-sm shadow-sm border border-slate-100 dark:border-slate-700/60 flex items-center gap-1.5 text-slate-400">
                    <span class="w-2 h-2 rounded-full bg-purple-500 animate-bounce"></span>
                    <span class="w-2 h-2 rounded-full bg-purple-500 animate-bounce [animation-delay:0.2s]"></span>
                    <span class="w-2 h-2 rounded-full bg-purple-500 animate-bounce [animation-delay:0.4s]"></span>
                </div>
            `;
            messages.appendChild(div);
            return id;
        }

        function removeLoadingMessage(id) {
            const el = document.getElementById(id);
            if (el) el.remove();
        }

        function appendBotMessage(replyText, action, meta) {
            const div = document.createElement('div');
            div.className = 'flex gap-2.5 items-start';

            // 마크다운 줄바꿈·볼드·인라인코드 간단 파싱
            let formattedReply = escapeHtml(replyText)
                .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                .replace(/`([^`]+)`/g, '<code class="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-[11px] font-mono">$1</code>')
                .replace(/\n/g, '<br>');

            const cardChunks = [];
            const createdList = Array.isArray(meta?.createdMeetings) && meta.createdMeetings.length > 0
                ? meta.createdMeetings
                : (meta?.createdMeeting ? [meta.createdMeeting] : []);
            const skippedList = Array.isArray(meta?.skippedMeetings) ? meta.skippedMeetings : [];

            // 1. 일정 등록 완료 카드 (단건 & 다건 일괄 지원)
            if (createdList.length > 0 || skippedList.length > 0) {
                cardChunks.push(`
                    <div class="mt-2.5 p-3 bg-emerald-50 dark:bg-emerald-950/30 rounded-xl border border-emerald-200 dark:border-emerald-800/60 text-xs text-emerald-800 dark:text-emerald-200">
                        <div class="font-black text-sm flex items-center gap-1.5 mb-1.5 text-emerald-700 dark:text-emerald-300">
                            <span>✅</span> 달력 일정 등록 완료 (${createdList.length}건)
                        </div>
                        ${createdList.length > 0 ? `
                            <div class="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                                ${createdList.map(m => `
                                    <div class="p-2 bg-white/90 dark:bg-slate-800/80 rounded-lg border border-emerald-100 dark:border-emerald-900/40">
                                        <div class="flex items-center justify-between gap-2">
                                            <span class="font-bold text-slate-800 dark:text-slate-100">${escapeHtml(m.title)}</span>
                                            <span class="text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 font-bold shrink-0">${escapeHtml(m.type || '')}</span>
                                        </div>
                                        <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">${escapeHtml(m.date)}${m.start_time ? ' ' + escapeHtml(m.start_time) : ''}${m.end_time ? ' ~ ' + escapeHtml(m.end_time) : ''}</p>
                                    </div>
                                `).join('')}
                            </div>
                        ` : '<p class="text-[11px] text-slate-500 dark:text-slate-400">신규 등록된 일정이 없습니다.</p>'}
                        ${skippedList.length > 0 ? `
                            <div class="mt-2 p-2 rounded-lg bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/50 text-[11px] text-amber-800 dark:text-amber-200">
                                <p class="font-bold mb-1">⏭️ 중복으로 건너뛴 일정 (${skippedList.length}건)</p>
                                <ul class="list-disc pl-4 space-y-0.5">
                                    ${skippedList.map(s => `<li>${escapeHtml(s.date)} ${escapeHtml(s.title)} (${escapeHtml(s.reason || '중복')})</li>`).join('')}
                                </ul>
                            </div>
                        ` : ''}
                        <div class="mt-2.5">
                            <a href="/" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] transition shadow-sm">
                                달력에서 확인하기 →
                            </a>
                        </div>
                    </div>
                `);
            }

            // 1-2. 모임/설교 수정 완료 카드 (단건 & 다건 지원)
            const updatedList = Array.isArray(meta?.updatedMeetings) && meta.updatedMeetings.length > 0
                ? meta.updatedMeetings
                : (meta?.updatedMeeting ? [meta.updatedMeeting] : []);
            if (updatedList.length > 0) {
                cardChunks.push(`
                    <div class="mt-2.5 p-3 bg-purple-50 dark:bg-purple-950/30 rounded-xl border border-purple-200 dark:border-purple-800/60 text-xs text-purple-900 dark:text-purple-200">
                        <div class="font-black text-sm flex items-center gap-1.5 mb-1.5 text-purple-700 dark:text-purple-300">
                            <span>🟣</span> 일정·설교 수정 완료 (${updatedList.length}건)
                        </div>
                        <div class="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                            ${updatedList.map(u => `
                                <div class="p-2 bg-white/90 dark:bg-slate-800/80 rounded-lg border border-purple-100 dark:border-purple-900/40">
                                    <p class="font-bold text-slate-800 dark:text-slate-100">${escapeHtml(u.title)} <span class="text-[11px] text-slate-500 font-normal">(${escapeHtml(u.date)})</span></p>
                                    ${u.sermon_title ? `<p class="text-xs font-black text-purple-600 dark:text-purple-400 mt-0.5">📖 설교: ${escapeHtml(u.sermon_title)}</p>` : ''}
                                </div>
                            `).join('')}
                        </div>
                        <div class="mt-2 flex gap-2">
                            <a href="/" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-600 hover:bg-purple-700 text-white font-bold text-[11px] transition shadow-sm">
                                달력에서 확인하기 →
                            </a>
                            <a href="/meeting_dashboard.html" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-700 hover:bg-slate-800 text-white font-bold text-[11px] transition shadow-sm">
                                모임 대시보드 →
                            </a>
                        </div>
                    </div>
                `);
            }

            // 1-3. 모임 삭제 완료 카드
            if (Array.isArray(meta?.deletedMeetings) && meta.deletedMeetings.length > 0) {
                cardChunks.push(`
                    <div class="mt-2.5 p-3 bg-rose-50 dark:bg-rose-950/30 rounded-xl border border-rose-200 dark:border-rose-800/60 text-xs text-rose-800 dark:text-rose-200">
                        <div class="font-black text-xs flex items-center gap-1.5 mb-1.5 text-rose-700 dark:text-rose-300">
                            <span>🗑️</span> 일정 삭제 완료 (${meta.deletedMeetings.length}건)
                        </div>
                        <ul class="list-disc pl-4 space-y-0.5 text-[11px]">
                            ${meta.deletedMeetings.map(d => `<li>${escapeHtml(d.date || '')} ${escapeHtml(d.title || `ID ${d.id}`)}</li>`).join('')}
                        </ul>
                    </div>
                `);
            }

            // 1-4. 성도 개인 이력 등록 완료 카드 (구역변경, 교구이동, 직분임명/면직 등)
            const addedRecs = Array.isArray(meta?.addedMemberRecords) ? meta.addedMemberRecords : [];
            const skippedRecs = Array.isArray(meta?.skippedMemberRecords) ? meta.skippedMemberRecords : [];
            if (addedRecs.length > 0 || skippedRecs.length > 0) {
                cardChunks.push(`
                    <div class="mt-2.5 p-3 bg-indigo-50 dark:bg-indigo-950/30 rounded-xl border border-indigo-200 dark:border-indigo-800/60 text-xs text-indigo-900 dark:text-indigo-200">
                        <div class="font-black text-sm flex items-center gap-1.5 mb-1.5 text-indigo-700 dark:text-indigo-300">
                            <span>📋</span> 성도 개인 이력 등록 완료 (${addedRecs.length}건)
                        </div>
                        ${addedRecs.length > 0 ? `
                            <div class="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                                ${addedRecs.map(r => `
                                    <div class="p-2 bg-white/90 dark:bg-slate-800/80 rounded-lg border border-indigo-100 dark:border-indigo-900/40 flex items-center justify-between gap-2">
                                        <div class="min-w-0">
                                            <span class="font-bold text-slate-800 dark:text-slate-100">${escapeHtml(r.member_name || '')}</span>
                                            <span class="text-[10px] text-slate-400 ml-1">(${escapeHtml(r.date || '')})</span>
                                            <p class="text-[11px] font-bold text-indigo-700 dark:text-indigo-300 mt-0.5 truncate">${escapeHtml(r.remark || '')}</p>
                                        </div>
                                        <span class="text-[10px] px-1.5 py-0.5 rounded bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 font-bold shrink-0">${escapeHtml(r.status_label || r.status || '')}</span>
                                    </div>
                                `).join('')}
                            </div>
                        ` : '<p class="text-[11px] text-slate-500 dark:text-slate-400">신규 등록된 이력이 없습니다.</p>'}
                        ${skippedRecs.length > 0 ? `
                            <div class="mt-2 p-2 rounded-lg bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/50 text-[11px] text-amber-800 dark:text-amber-200">
                                <p class="font-bold mb-1">⏭️ 중복으로 건너뛴 이력 (${skippedRecs.length}건)</p>
                                <ul class="list-disc pl-4 space-y-0.5">
                                    ${skippedRecs.map(s => `<li>${escapeHtml(s.member_name || '')} (${escapeHtml(s.date || '')} ${escapeHtml(s.status_label || s.status || '')}: ${escapeHtml(s.remark || '')})</li>`).join('')}
                                </ul>
                            </div>
                        ` : ''}
                        <div class="mt-2.5">
                            <a href="/member_management.html" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[11px] transition shadow-sm">
                                성도 현황에서 확인하기 →
                            </a>
                        </div>
                    </div>
                `);
            }

            // 1-5. 성도 개인 이력 삭제 완료 카드
            if (Array.isArray(meta?.deletedMemberRecords) && meta.deletedMemberRecords.length > 0) {
                cardChunks.push(`
                    <div class="mt-2.5 p-3 bg-rose-50 dark:bg-rose-950/30 rounded-xl border border-rose-200 dark:border-rose-800/60 text-xs text-rose-800 dark:text-rose-200">
                        <div class="font-black text-xs flex items-center gap-1.5 mb-1.5 text-rose-700 dark:text-rose-300">
                            <span>🗑️</span> 성도 개인 이력 삭제 완료 (${meta.deletedMemberRecords.length}건)
                        </div>
                        <ul class="list-disc pl-4 space-y-0.5 text-[11px]">
                            ${meta.deletedMemberRecords.map(d => `<li>${escapeHtml(d.member_name || '')} (${escapeHtml(d.date || '')} ${escapeHtml(d.status_label || d.status || '')}: ${escapeHtml(d.remark || '')})</li>`).join('')}
                        </ul>
                    </div>
                `);
            }

            // 2. 결석 성도 명단 카드
            if (meta?.absentees && meta.absentees.length > 0) {
                cardChunks.push(`
                    <div class="mt-2.5 p-3 bg-amber-50 dark:bg-amber-950/30 rounded-xl border border-amber-200 dark:border-amber-800/60 text-xs">
                        <div class="font-black text-xs text-amber-800 dark:text-amber-300 mb-2 flex items-center gap-1.5">
                            <span>⚠️</span> 최근 결석 및 관심 필요 성도 (${meta.absentees.length}명)
                        </div>
                        <div class="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                            ${meta.absentees.map(mem => `
                                <div class="p-2 bg-white dark:bg-slate-800/80 rounded-lg border border-amber-100 dark:border-amber-900/40 flex justify-between items-center">
                                    <div>
                                        <span class="font-bold text-slate-800 dark:text-slate-100">${escapeHtml(mem.name)}</span>
                                        <span class="text-[10px] text-slate-400 ml-1">(${escapeHtml(mem.district)})</span>
                                    </div>
                                    <span class="text-[11px] font-bold text-rose-500">
                                        최근 ${escapeHtml(String(mem.checkedCount || meta.meetingCount))}회 중 ${escapeHtml(String(mem.presentCount))}회 출석
                                    </span>
                                </div>
                            `).join('')}
                        </div>
                        <div class="mt-2">
                            <a href="/member_management.html" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] transition shadow-sm">
                                성도 관리 화면으로 이동 →
                            </a>
                        </div>
                    </div>
                `);
            }

            // 3. 출석 통계 카드
            if (meta?.statsSummary && meta.statsSummary.length > 0) {
                cardChunks.push(`
                    <div class="mt-2.5 p-3 bg-blue-50 dark:bg-blue-950/30 rounded-xl border border-blue-200 dark:border-blue-800/60 text-xs">
                        <div class="font-black text-xs text-blue-800 dark:text-blue-300 mb-2">
                            📊 최근 ${meta.statsSummary.length}개 모임 출석 요약
                        </div>
                        <div class="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                            ${meta.statsSummary.map(s => `
                                <div class="p-2 bg-white dark:bg-slate-800/80 rounded-lg flex justify-between items-center text-[11px]">
                                    <span class="font-bold text-slate-700 dark:text-slate-300 truncate max-w-[180px]">${escapeHtml(s.date)} ${escapeHtml(s.title)}</span>
                                    <span class="font-black text-blue-600 dark:text-blue-400">${escapeHtml(String(s.attendees))}명 참석</span>
                                </div>
                            `).join('')}
                        </div>
                        <div class="mt-2">
                            <a href="/meeting_dashboard.html" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-[11px] transition shadow-sm">
                                모임 대시보드 전체 보기 →
                            </a>
                        </div>
                    </div>
                `);
            }

            // 4. 검색 결과 카드
            if (meta?.searchResults && meta.searchResults.length > 0) {
                cardChunks.push(`
                    <div class="mt-2.5 p-3 bg-purple-50 dark:bg-purple-950/30 rounded-xl border border-purple-200 dark:border-purple-800/60 text-xs">
                        <div class="font-black text-xs text-purple-800 dark:text-purple-300 mb-2">
                            🔍 검색된 사역/설교 기록 (${meta.searchResults.length}건)
                        </div>
                        <div class="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                            ${meta.searchResults.map(r => `
                                <div class="p-2 bg-white dark:bg-slate-800/80 rounded-lg border border-purple-100 dark:border-purple-900/30">
                                    <div class="flex justify-between items-center text-[10px] text-slate-400">
                                        <span>${escapeHtml(r.date)}</span>
                                        <span class="font-semibold text-purple-600 dark:text-purple-400">${escapeHtml(r.type || '모임')}</span>
                                    </div>
                                    <p class="font-bold text-slate-800 dark:text-slate-200 text-xs mt-0.5">${escapeHtml(r.sermon_title || r.title)}</p>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                `);
            }

            const actionCardHtml = cardChunks.join('');

            div.innerHTML = `
                <div class="w-7 h-7 rounded-full bg-purple-600 text-white flex items-center justify-center text-xs font-bold shrink-0 shadow-sm">
                    AI
                </div>
                <div class="space-y-1 max-w-[85%]">
                    <div class="p-3 bg-white dark:bg-slate-800 rounded-2xl rounded-tl-sm shadow-sm border border-slate-100 dark:border-slate-700/60 text-slate-800 dark:text-slate-100 leading-relaxed">
                        ${formattedReply}
                    </div>
                    ${actionCardHtml}
                </div>
            `;
            messages.appendChild(div);
        }

        function scrollToBottom() {
            messages.scrollTop = messages.scrollHeight;
        }

        function containerClickHandler(container, callback) {
            container.addEventListener('click', (e) => {
                const btn = e.target.closest('.ai-chip');
                if (btn && btn.dataset.prompt) {
                    callback(btn.dataset.prompt);
                }
            });
        }

        function promptApiKeyModal() {
            appendBotMessage(`
                🔑 <strong>Google Gemini API 키 입력 필요</strong><br>
                AI 비서를 사용하려면 Gemini API 키가 필요합니다.
                <div class="mt-2 space-y-2">
                    <input type="text" id="aiInlineKeyInput" placeholder="Gemini API 키 붙여넣기..." class="w-full px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-purple-500">
                    <button type="button" id="aiSaveKeyBtn" class="w-full py-1.5 bg-purple-600 hover:bg-purple-700 text-white font-bold rounded-lg text-xs cursor-pointer">
                        키 저장하고 계속하기
                    </button>
                    <p class="text-[10px] text-slate-400">
                        <a href="https://aistudio.google.com/app/apikey" target="_blank" class="text-purple-600 dark:text-purple-400 hover:underline">Google AI Studio에서 무료 키 발급받기 →</a>
                    </p>
                </div>
            `);
            const saveBtn = document.getElementById('aiSaveKeyBtn');
            const keyInput = document.getElementById('aiInlineKeyInput');
            if (saveBtn && keyInput) {
                saveBtn.onclick = () => {
                    const val = keyInput.value.trim();
                    if (!val) return alert('API 키를 입력해 주세요.');
                    localStorage.setItem('GEMINI_API_KEY', val);
                    appendBotMessage('✅ API 키가 저장되었습니다! 원하시는 작업을 다시 말씀해 주세요.');
                };
            }
        }

        function escapeHtml(str) {
            if (!str) return '';
            return str
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#039;');
        }
    }

    // 문서 로드 완료 시 초기화
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initAiAssistant);
    } else {
        initAiAssistant();
    }
})();
