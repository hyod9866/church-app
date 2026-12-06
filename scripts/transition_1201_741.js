import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';

dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_KEY;
if (!supabaseUrl || !supabaseKey) {
  console.error('ERROR: SUPABASE_URL and SUPABASE_KEY are required in .env');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);
const APPLY = process.argv.includes('--apply');

const DIST_MAP = {
  '581구역': '741구역',
  '582구역': '742구역',
  '583구역': '743구역',
  '581': '741',
  '582': '742',
  '583': '743'
};

function mapDistrictName(d) {
  const s = String(d || '').trim();
  return DIST_MAP[s] || s;
}

function replace58x(str) {
  if (!str) return str;
  return String(str)
    .replace(/581/g, '741')
    .replace(/582/g, '742')
    .replace(/583/g, '743');
}

function resolveMemberProfileAsOf(member, records, asOfDate) {
  const parseListPreserving = (val) => {
    if (!val || val === '없음') return [];
    return String(val).split(',').map(s => s.trim()).filter(Boolean);
  };
  const STATUS_REPLAY_ORDER = {
    CHURCH_IN: 1, CHURCH_MOVE: 1,
    PARISH_MOVE: 2,
    DISTRICT: 3,
    CATEGORY: 4,
    POSITION: 5, POSITION_DISMISS: 6,
    SERVICE: 7, SERVICE_DISMISS: 8,
    FELLOWSHIP: 9
  };
  const sortedRecords = [...(records || [])].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    const pa = STATUS_REPLAY_ORDER[a.status] || 50;
    const pb = STATUS_REPLAY_ORDER[b.status] || 50;
    if (pa !== pb) return pa - pb;
    return (a.id || 0) - (b.id || 0);
  });

  let initData = null;
  const snapRec = sortedRecords.find(r => r.status === 'INITIAL_SNAPSHOT' && r.remark);
  if (snapRec) {
    try { initData = JSON.parse(snapRec.remark); } catch (e) {}
  }

  let currentChurch = (initData && initData.church) || member.church || '교회정보없음';
  let currentParish = (initData && initData.parish) || member.parish || '교구정보없음';
  let currentDistrict = (initData && initData.district) || member.district || '구역정보없음';
  let currentCategory = (initData && initData.category) || member.category || '봉사회';
  let currentStatus = (initData && initData.status) || member.status || 'active';

  const activeRecords = sortedRecords.filter(rec =>
    rec.status !== 'INITIAL_SNAPSHOT' &&
    rec.status !== 'SYSTEM_GEMINI_KEY' &&
    (!rec.date || rec.date <= asOfDate)
  );

  const activePosRecords = activeRecords.filter(rec => rec.status === 'POSITION' || rec.status === 'POSITION_DISMISS');
  const activeSvcRecords = activeRecords.filter(rec => rec.status === 'SERVICE' || rec.status === 'SERVICE_DISMISS');

  let currentPosition;
  if (initData && initData.position !== undefined) currentPosition = parseListPreserving(initData.position);
  else if (activePosRecords.length === 0 || activePosRecords[0].status === 'POSITION_DISMISS') currentPosition = parseListPreserving(member.position);
  else currentPosition = [];

  let currentService;
  if (initData && initData.church_service !== undefined) currentService = parseListPreserving(initData.church_service);
  else if (activeSvcRecords.length === 0 || activeSvcRecords[0].status === 'SERVICE_DISMISS') currentService = parseListPreserving(member.church_service);
  else currentService = [];

  activeRecords.forEach(rec => {
    const remark = (rec.remark || '').trim();
    if (rec.status === 'DISTRICT') {
      currentDistrict = remark || '미배정';
    } else if (rec.status === 'CATEGORY') {
      if (remark) {
        const arrowTarget = remark.split(/->|→/).pop().trim();
        const catMatch = arrowTarget.match(/(봉사회|어머니회|청년회|은장회)/);
        currentCategory = catMatch ? catMatch[1] : arrowTarget;
      }
    } else if (rec.status === 'CHURCH_IN') {
      const parts = remark.split(' > ').map(s => s.trim());
      if (parts[0]) currentChurch = parts[0];
      currentParish = parts[1] || (parts[0] === '서울중앙교회' ? currentParish : '교구정보없음');
      currentDistrict = parts[2] || '미배정';
      currentStatus = 'active';
    } else if (rec.status === 'CHURCH_MOVE') {
      if (remark.startsWith('서울중앙교회')) {
        const parts = remark.split(' > ').map(s => s.trim());
        if (parts[0]) currentChurch = parts[0];
        if (parts[1]) currentParish = parts[1];
        currentDistrict = parts[2] || '미배정';
        currentStatus = 'active';
      } else if (remark) {
        currentChurch = remark;
        currentParish = '교구정보없음';
        currentDistrict = '미배정';
        currentStatus = 'active';
      }
    } else if (rec.status === 'PARISH_MOVE') {
      const parts = remark.split(' > ').map(s => s.trim()).filter(Boolean);
      if (parts[0] && parts[0].endsWith('교회')) {
        currentChurch = parts[0];
        if (parts[1]) currentParish = parts[1];
        currentDistrict = parts[2] || '미배정';
      } else {
        if (parts[0]) currentParish = parts[0];
        currentDistrict = parts[1] || '미배정';
      }
    } else if (rec.status === 'POSITION') {
      const newPos = remark.split(',').map(p => p.trim()).filter(p => p);
      currentPosition = Array.from(new Set([...currentPosition, ...newPos]));
    } else if (rec.status === 'POSITION_DISMISS') {
      const cleanedRemark = remark.replace(/\[면직\]\s*|^면직[:\s]*|\s*면직$/g, '');
      const removePos = cleanedRemark.split(',').map(p => p.trim()).filter(p => p);
      currentPosition = currentPosition.filter(p => !removePos.includes(p));
    } else if (rec.status === 'SERVICE') {
      const newSvc = remark.split(',').map(s => s.trim()).filter(s => s);
      currentService = Array.from(new Set([...currentService, ...newSvc]));
    } else if (rec.status === 'SERVICE_DISMISS') {
      const cleanedRemark = remark.replace(/\[면직\]\s*|^면직[:\s]*|\s*면직$/g, '');
      const removeSvc = cleanedRemark.split(',').map(s => s.trim()).filter(s => s);
      currentService = currentService.filter(s => !removeSvc.includes(s));
    } else if (rec.status === 'FELLOWSHIP') {
      if (remark.includes('안나옴')) currentStatus = 'inactive';
      else if (remark.includes('나옴')) currentStatus = 'active';
    }
  });

  return {
    ...member,
    church: currentChurch,
    parish: currentParish,
    district: currentDistrict,
    category: currentCategory,
    position: currentPosition.join(', '),
    church_service: currentService.length ? currentService.join(', ') : '없음',
    status: currentStatus
  };
}

async function fetchAll(table, cols = '*') {
  const out = [];
  let from = 0;
  while (true) {
    const { data, error } = await supabase.from(table).select(cols).range(from, from + 999);
    if (error) throw error;
    out.push(...(data || []));
    if (!data || data.length < 1000) break;
    from += 1000;
  }
  return out;
}

async function main() {
  console.log(`=== 2026-12-01 581~583 -> 741~743 전환 (${APPLY ? 'APPLY' : 'DRY-RUN'}) ===`);

  // 1. 12월 이후 모임 정리
  const { data: decMeetings, error: mErr } = await supabase
    .from('meetings')
    .select('id, date, type, title, memo')
    .gte('date', '2026-12-01')
    .order('date', { ascending: true });
  if (mErr) throw mErr;

  const meetingUpdates = [];
  for (const m of decMeetings || []) {
    let newType = replace58x(m.type);
    const newTitle = replace58x(m.title);
    const newMemo = replace58x(m.memo);
    // id 343처럼 type이 "구역모임"으로 번호 없이 들어갔지만 title이 "743구역 모임"인 경우 정확히 맞춤
    if (newType === '구역모임' && /^(74[123])구역/.test(newTitle)) {
      const numMatch = newTitle.match(/^(74[123])/);
      if (numMatch) newType = `${numMatch[1]}구역모임`;
    }
    if (newType !== m.type || newTitle !== m.title || newMemo !== m.memo) {
      meetingUpdates.push({ id: m.id, date: m.date, oldType: m.type, newType, oldTitle: m.title, newTitle, newMemo });
    }
  }
  console.log(`[1] 12월 모임 수정 대상: ${meetingUpdates.length}건`);
  for (const u of meetingUpdates) {
    console.log(`  - #${u.id} (${u.date}): type "${u.oldType}"->"${u.newType}", title "${u.oldTitle}"->"${u.newTitle}"`);
  }

  // 2. 성도 및 이력 정리
  const allMembers = await fetchAll('members');
  const allRecs = await fetchAll('member_records');
  const recsByMember = new Map();
  for (const r of allRecs) {
    if (!recsByMember.has(r.member_id)) recsByMember.set(r.member_id, []);
    recsByMember.get(r.member_id).push(r);
  }

  const bugokMembers = allMembers.filter(m => m.parish === '부곡교구' && /^58[123]구역$/.test((m.district || '').trim()));
  const decRecUpdates = [];
  const snapInserts = [];
  const decRecInserts = [];
  const memberUpdates = [];

  for (const m of bugokMembers) {
    const recs = recsByMember.get(m.id) || [];
    const hasSnap = recs.some(r => r.status === 'INITIAL_SNAPSHOT');
    const preDecRecs = recs.filter(r => r.date < '2026-12-01');
    const hasPriorDistOrIn = preDecRecs.some(r => r.status === 'DISTRICT' || r.status === 'CHURCH_IN');
    const decDists = recs.filter(r => r.date >= '2026-12-01' && r.status === 'DISTRICT');

    // 과거(<=11/30) 기록이 없는 성도는 변경 전 581~583 스냅샷 먼저 보존
    if (!hasSnap && !hasPriorDistOrIn) {
      snapInserts.push({
        member_id: m.id,
        date: '1900-01-01',
        status: 'INITIAL_SNAPSHOT',
        remark: JSON.stringify({
          church: m.church || '서울중앙교회',
          parish: m.parish || '부곡교구',
          district: m.district,
          category: m.category || '봉사회',
          status: m.status || 'active',
          position: m.position || '',
          church_service: m.church_service || '없음'
        })
      });
    }

    if (decDists.length > 0) {
      for (const r of decDists) {
        const mapped = mapDistrictName(r.remark);
        if (mapped !== r.remark) {
          decRecUpdates.push({ id: r.id, member_id: m.id, name: m.name, oldRemark: r.remark, newRemark: mapped });
        }
      }
    } else {
      const mapped = mapDistrictName(m.district);
      decRecInserts.push({
        member_id: m.id,
        date: '2026-12-01',
        status: 'DISTRICT',
        remark: mapped
      });
    }

    const newDistrict = mapDistrictName(m.district);
    if (newDistrict !== m.district) {
      memberUpdates.push({ id: m.id, name: m.name, oldDistrict: m.district, newDistrict });
    }
  }

  // 혹시 부곡교구 외(예: 전출/이동 등)에 >=2026-12-01 DISTRICT 중 581~583이 남아 있는 경우도 확인
  for (const r of allRecs) {
    if (r.date >= '2026-12-01' && r.status === 'DISTRICT' && /^58[123]구역$/.test((r.remark || '').trim())) {
      if (!decRecUpdates.some(u => u.id === r.id)) {
        decRecUpdates.push({ id: r.id, member_id: r.member_id, name: '(extra)', oldRemark: r.remark, newRemark: mapDistrictName(r.remark) });
      }
    }
  }

  console.log(`[2] INITIAL_SNAPSHOT 신규 보존: ${snapInserts.length}건`);
  console.log(`[3] 기존 12/1 이후 DISTRICT 수정(581~583->741~743): ${decRecUpdates.length}건`);
  console.log(`[4] 12/1 구역개편 DISTRICT 이력 추가: ${decRecInserts.length}건`);
  console.log(`[5] members.district 갱신: ${memberUpdates.length}명`);

  // Dry-run에서도 11/30 & 12/1 재생 결과 사전 점검
  for (const m of bugokMembers) {
    const recs = [...(recsByMember.get(m.id) || [])];
    const snap = snapInserts.find(s => s.member_id === m.id);
    if (snap) recs.push({ id: 999998, ...snap });
    for (let i = 0; i < recs.length; i++) {
      const upd = decRecUpdates.find(u => u.id === recs[i].id);
      if (upd) recs[i] = { ...recs[i], remark: upd.newRemark };
    }
    const ins = decRecInserts.find(r => r.member_id === m.id);
    if (ins) recs.push({ id: 999999, ...ins });

    const novP = resolveMemberProfileAsOf(m, recs, '2026-11-30');
    const decP = resolveMemberProfileAsOf(m, recs, '2026-12-01');
    if (m.id !== 313 && !/^58[123]구역$/.test(novP.district)) {
      console.warn('  [PRE-CHECK 11/30 WARN]', m.id, m.name, novP.district);
    }
    if (!/^74[123]구역$/.test(decP.district)) {
      console.warn('  [PRE-CHECK 12/1 WARN]', m.id, m.name, decP.district);
    }
    if ((decP.position || '') !== (m.position || '') || (decP.category || '') !== (m.category || '') || (decP.status || '') !== (m.status || '')) {
      console.warn('  [PRE-CHECK FIELD DIFF]', m.id, m.name, {
        pos: [m.position, decP.position],
        cat: [m.category, decP.category],
        st: [m.status, decP.status]
      });
    }
  }

  if (!APPLY) {
    console.log('\nDry-run 완료. 적용하려면 --apply 를 붙여 실행하세요.');
    return;
  }

  for (const u of meetingUpdates) {
    const patch = { type: u.newType, title: u.newTitle };
    if (u.newMemo !== undefined) patch.memo = u.newMemo;
    const { error } = await supabase.from('meetings').update(patch).eq('id', u.id);
    if (error) throw error;
  }

  if (snapInserts.length > 0) {
    const { error } = await supabase.from('member_records').insert(snapInserts);
    if (error) throw error;
  }

  for (const u of decRecUpdates) {
    const { error } = await supabase.from('member_records').update({ remark: u.newRemark }).eq('id', u.id);
    if (error) throw error;
  }

  if (decRecInserts.length > 0) {
    const { error } = await supabase.from('member_records').insert(decRecInserts);
    if (error) throw error;
  }

  // 전체 부곡교구 + 12/1 이력 대상자 재동기화 검증 및 DB 반영
  const freshMembers = await fetchAll('members');
  const freshRecs = await fetchAll('member_records');
  const freshRecsByM = new Map();
  for (const r of freshRecs) {
    if (!freshRecsByM.has(r.member_id)) freshRecsByM.set(r.member_id, []);
    freshRecsByM.get(r.member_id).push(r);
  }

  const targetIds = Array.from(new Set([
    ...bugokMembers.map(m => m.id),
    ...decRecUpdates.map(u => u.member_id)
  ]));

  let synced = 0;
  let novErrors = 0;
  let decErrors = 0;

  for (const mId of targetIds) {
    const m = freshMembers.find(x => x.id === mId);
    const mRecs = freshRecsByM.get(mId) || [];
    const novProfile = resolveMemberProfileAsOf(m, mRecs, '2026-11-30');
    const decProfile = resolveMemberProfileAsOf(m, mRecs, '2026-12-01');

    if (m.parish === '부곡교구' && !/^58[123]구역$/.test(novProfile.district)) {
      // 우영남(313)은 11/30에는 내손교구였음
      if (m.id !== 313) {
        console.warn('11/30 확인 필요:', m.id, m.name, novProfile.parish, novProfile.district);
        novErrors++;
      }
    }
    if (decProfile.parish === '부곡교구' && !/^74[123]구역$/.test(decProfile.district)) {
      console.warn('12/1 확인 필요:', m.id, m.name, decProfile.parish, decProfile.district);
      decErrors++;
    }

    const { error } = await supabase.from('members').update({
      church: decProfile.church,
      parish: decProfile.parish,
      district: decProfile.district,
      category: decProfile.category,
      position: decProfile.position,
      church_service: decProfile.church_service,
      status: decProfile.status
    }).eq('id', mId);
    if (error) throw error;
    synced++;
  }

  // settings.last_auto_sync_kst_date 기록
  try {
    await supabase.from('settings').upsert({
      key: 'last_auto_sync_kst_date',
      value: '2026-12-01',
      updated_at: new Date().toISOString()
    });
  } catch (e) {}

  console.log(`\n적용 완료: 모임 ${meetingUpdates.length}건, 스냅샷 ${snapInserts.length}건, 12/1 이력수정 ${decRecUpdates.length}건, 12/1 이력추가 ${decRecInserts.length}건, 성도 동기화 ${synced}명 (novErr=${novErrors}, decErr=${decErrors})`);
}

main().catch(err => { console.error(err); process.exit(1); });
