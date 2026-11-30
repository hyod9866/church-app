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

// 서울중앙교회 2027년 권역조정안 (2026-12-01 시행) — 32개 교구, 104개 구역
const PLAN_2027 = [
  // 북안양권역 (5개교구, 18구역)
  { region: '북안양권역', name: '인덕원교구', parish_no: 11, start: 111, end: 113 },
  { region: '북안양권역', name: '관양교구', parish_no: 12, start: 121, end: 124 },
  { region: '북안양권역', name: '비산교구', parish_no: 13, start: 131, end: 133 },
  { region: '북안양권역', name: '석수교구', parish_no: 14, start: 141, end: 145 },
  { region: '북안양권역', name: '과천교구', parish_no: 15, start: 151, end: 153 },

  // 남안양권역 (5개교구, 14구역)
  { region: '남안양권역', name: '벌말교구', parish_no: 51, start: 511, end: 513 },
  { region: '남안양권역', name: '평촌교구', parish_no: 52, start: 521, end: 523 },
  { region: '남안양권역', name: '범계교구', parish_no: 53, start: 531, end: 532 },
  { region: '남안양권역', name: '호계교구', parish_no: 54, start: 541, end: 543 },
  { region: '남안양권역', name: '만안교구', parish_no: 55, start: 551, end: 553 },

  // 서부권역 (4개교구, 12구역)
  { region: '서부권역', name: '봉천교구', parish_no: 21, start: 211, end: 214 },
  { region: '서부권역', name: '금천교구', parish_no: 24, start: 241, end: 243 },
  { region: '서부권역', name: '신림교구', parish_no: 25, start: 251, end: 252 },
  { region: '서부권역', name: '서림교구', parish_no: 26, start: 261, end: 263 },

  // 북동권역 (5개교구, 18구역)
  { region: '북동권역', name: '강남교구', parish_no: 33, start: 331, end: 334 },
  { region: '북동권역', name: '서초교구', parish_no: 34, start: 341, end: 344 },
  { region: '북동권역', name: '사당교구', parish_no: 35, start: 351, end: 353 },
  { region: '북동권역', name: '동작교구', parish_no: 36, start: 361, end: 364 },
  { region: '북동권역', name: '양재교구', parish_no: 37, start: 371, end: 373 },

  // 남동권역 (4개교구, 13구역)
  { region: '남동권역', name: '서현교구', parish_no: 42, start: 421, end: 423 },
  { region: '남동권역', name: '수지교구', parish_no: 43, start: 431, end: 434 },
  { region: '남동권역', name: '미금교구', parish_no: 44, start: 441, end: 443 },
  { region: '남동권역', name: '판교교구', parish_no: 45, start: 451, end: 453 },

  // 의왕권역 (5개교구, 16구역)
  { region: '의왕권역', name: '백운교구', parish_no: 61, start: 611, end: 613 },
  { region: '의왕권역', name: '청계교구', parish_no: 62, start: 621, end: 623 },
  { region: '의왕권역', name: '내손교구', parish_no: 63, start: 631, end: 634 },
  { region: '의왕권역', name: '포일교구', parish_no: 64, start: 641, end: 643 },
  { region: '의왕권역', name: '의왕교구', parish_no: 65, start: 651, end: 653 },

  // 군포권역 (4개교구, 13구역)
  { region: '군포권역', name: '산본교구', parish_no: 71, start: 711, end: 714 },
  { region: '군포권역', name: '군포교구', parish_no: 72, start: 721, end: 723 },
  { region: '군포권역', name: '송정교구', parish_no: 73, start: 731, end: 733 },
  { region: '군포권역', name: '부곡교구', parish_no: 74, start: 741, end: 743 },
];

function rangeDistricts(start, end) {
  const list = [];
  for (let n = start; n <= end; n++) list.push(`${n}구역`);
  return list;
}

async function main() {
  const apply = process.argv.includes('--apply');
  console.log(apply ? '=== APPLY MODE ===' : '=== DRY-RUN MODE (pass --apply to write) ===');

  const { data: church, error: chErr } = await supabase
    .from('churches')
    .select('id, name')
    .eq('name', '서울중앙교회')
    .single();

  if (chErr || !church) {
    throw new Error(`서울중앙교회 조회 실패: ${chErr?.message || '없음'}`);
  }
  console.log('대상 교회:', church);

  const { data: existingParishes, error: pErr } = await supabase
    .from('parishes')
    .select('id, name, parish_no, church_id')
    .eq('church_id', church.id)
    .order('parish_no', { ascending: true });
  if (pErr) throw pErr;

  const existingParishIds = (existingParishes || []).map(p => p.id);
  const { data: existingDistricts, error: dErr } = existingParishIds.length
    ? await supabase.from('districts').select('id, name, parish_id').in('parish_id', existingParishIds)
    : { data: [], error: null };
  if (dErr) throw dErr;

  console.log(`기존 교구: ${(existingParishes || []).length}개, 기존 구역: ${(existingDistricts || []).length}개`);

  const planTotalDistricts = PLAN_2027.reduce((sum, p) => sum + (p.end - p.start + 1), 0);
  console.log(`2027 계획: ${PLAN_2027.length}개 교구, ${planTotalDistricts}개 구역`);

  const parishByName = new Map((existingParishes || []).map(p => [p.name.trim(), p]));
  const planNames = new Set(PLAN_2027.map(p => p.name));
  const extraParishes = (existingParishes || []).filter(p => !planNames.has(p.name.trim()));
  if (extraParishes.length > 0) {
    console.log('계획에 없는 기존 교구:', extraParishes.map(p => `${p.name}(no:${p.parish_no})`).join(', '));
  }

  let createdParishes = 0;
  let updatedParishes = 0;
  let insertedDistricts = 0;
  let deletedDistricts = 0;

  for (const item of PLAN_2027) {
    const targetDists = rangeDistricts(item.start, item.end);
    let parishRow = parishByName.get(item.name);

    if (!parishRow) {
      const code = item.parish_no * 10;
      console.log(`[+ 교구 신설] ${item.name} (parish_no: ${code}) -> ${targetDists.join(', ')}`);
      createdParishes++;
      if (apply) {
        const { data: ins, error } = await supabase
          .from('parishes')
          .insert({ name: item.name, church_id: church.id, parish_no: code })
          .select('id, name, parish_no')
          .single();
        if (error) throw error;
        parishRow = ins;
      }
    } else if (parishRow.parish_no !== item.parish_no * 10) {
      const code = item.parish_no * 10;
      console.log(`[~ 교구 코드 변경] ${item.name}: ${parishRow.parish_no} -> ${code}`);
      updatedParishes++;
      if (apply) {
        const { error } = await supabase
          .from('parishes')
          .update({ parish_no: code })
          .eq('id', parishRow.id);
        if (error) throw error;
      }
    }

    const curDists = parishRow
      ? (existingDistricts || []).filter(d => d.parish_id === parishRow.id)
      : [];
    const curNames = new Set(curDists.map(d => d.name.trim()));
    const targetNames = new Set(targetDists);

    const toDelete = curDists.filter(d => !targetNames.has(d.name.trim()));
    const toInsert = targetDists.filter(name => !curNames.has(name));

    if (toDelete.length > 0 || toInsert.length > 0) {
      console.log(`  [${item.name}] 삭제: ${toDelete.map(d => d.name).join(', ') || '없음'} | 추가: ${toInsert.join(', ') || '없음'}`);
    }

    deletedDistricts += toDelete.length;
    insertedDistricts += toInsert.length;

    if (apply && parishRow) {
      if (toDelete.length > 0) {
        const { error } = await supabase
          .from('districts')
          .delete()
          .in('id', toDelete.map(d => d.id));
        if (error) throw error;
      }
      if (toInsert.length > 0) {
        const { error } = await supabase
          .from('districts')
          .insert(toInsert.map(name => ({ name, parish_id: parishRow.id })));
        if (error) throw error;
      }
    }
  }

  // 강효근 관리자 설정 확인 및 업데이트
  const { data: leader, error: lErr } = await supabase
    .from('members')
    .select('id, name, church, parish, district, managed_districts')
    .eq('name', '강효근')
    .single();
  if (lErr) throw lErr;
  console.log('강효근 현재 설정:', leader);
  if (leader.managed_districts !== '741,742,743') {
    console.log(`[~ 관리자 구역 변경] managed_districts: "${leader.managed_districts}" -> "741,742,743"`);
    if (apply) {
      const { error } = await supabase
        .from('members')
        .update({ managed_districts: '741,742,743' })
        .eq('id', leader.id);
      if (error) throw error;
    }
  }

  console.log(`\n요약: 교구 신설 ${createdParishes}, 교구코드 수정 ${updatedParishes}, 구역 추가 ${insertedDistricts}, 구역 삭제 ${deletedDistricts}`);
  if (!apply) {
    console.log('※ Dry-run이므로 DB는 변경되지 않았습니다. 실제 적용하려면 --apply 옵션을 붙여 실행하세요.');
  } else {
    console.log('✅ DB 반영 완료!');
  }
}

main().catch(err => {
  console.error('FAILED:', err);
  process.exit(1);
});
