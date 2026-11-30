import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';

dotenv.config();

const OBSIDIAN_SERMON_DIR = 'C:\\Users\\D-kanghyodgeun\\Documents\\KHG\\01 내 설교';
const OBSIDIAN_VAULT_NAME = 'KHG';
const OBSIDIAN_INDEX_KEY = 'obsidian_sermons_index';

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_KEY;
if (!supabaseUrl || !supabaseKey) {
  console.error('ERROR: SUPABASE_URL and SUPABASE_KEY are required in .env');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

function walkMarkdownFiles(dir) {
  let results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
      results = results.concat(walkMarkdownFiles(full));
    } else if (entry.name.endsWith('.md')) {
      results.push(full);
    }
  }
  return results;
}

function parseFrontmatter(content) {
  const fm = {};
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return fm;
  for (const line of match[1].split(/\r?\n/)) {
    const idx = line.indexOf(':');
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    let val = line.slice(idx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    fm[key] = val;
  }
  return fm;
}

function extractCoreTitle(base) {
  let clean = base.replace(/\s*\([^)]*\)\s*$/, '').trim();
  const m = clean.match(/\b(mcs|mssm|mss|ms|nbs)\b/i);
  const categoryCode = m ? m[1].toLowerCase() : '';
  return { coreTitle: clean, categoryCode };
}

function scanIndex() {
  if (!fs.existsSync(OBSIDIAN_SERMON_DIR)) {
    console.error('ERROR: 옵시디언 폴더를 찾을 수 없습니다:', OBSIDIAN_SERMON_DIR);
    process.exit(1);
  }
  const files = walkMarkdownFiles(OBSIDIAN_SERMON_DIR);
  const items = [];
  for (const file of files) {
    try {
      const content = fs.readFileSync(file, 'utf8');
      const fm = parseFrontmatter(content);
      const base = path.basename(file, '.md');
      const relPath = path.relative('C:\\Users\\D-kanghyodgeun\\Documents\\KHG', file).replace(/\\/g, '/').replace(/\.md$/, '');
      const obsidianUri = `obsidian://open?vault=${encodeURIComponent(OBSIDIAN_VAULT_NAME)}&file=${encodeURIComponent(relPath)}`;
      const { coreTitle, categoryCode } = extractCoreTitle(base);
      const rawDate = fm.date || '';
      const dateMatch = String(rawDate).match(/(\d{4})[.\-_](\d{1,2})[.\-_](\d{1,2})/);
      const date = dateMatch ? `${dateMatch[1]}-${dateMatch[2].padStart(2, '0')}-${dateMatch[3].padStart(2, '0')}` : null;
      const tags = fm.tags
        ? String(fm.tags).replace(/[\[\]]/g, '').split(',').map(s => s.trim()).filter(Boolean)
        : [];
      items.push({
        filename: path.basename(file),
        title: fm.title || base,
        coreTitle: fm.title || coreTitle,
        bible: fm.bible || '',
        bibleBook: '',
        categoryCode,
        date,
        obsidianUri,
        tags
      });
    } catch (e) {
      console.warn('SKIP:', file, e.message);
    }
  }
  items.sort((a, b) => (a.filename || '').localeCompare(b.filename || '', 'ko'));
  return { syncedAt: new Date().toISOString(), total: items.length, sermons: items };
}

async function main() {
  const payload = scanIndex();
  const serialized = JSON.stringify(payload);
  const settingStatus = 'SETTING_' + OBSIDIAN_INDEX_KEY;

  const { data: existing } = await supabase
    .from('member_records')
    .select('id')
    .eq('status', settingStatus)
    .order('id', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (existing?.id) {
    const { error } = await supabase.from('member_records').update({ remark: serialized }).eq('id', existing.id);
    if (error) throw error;
  } else {
    const { error } = await supabase.from('member_records').insert({
      member_id: 289,
      date: '2026-01-01',
      status: settingStatus,
      remark: serialized
    });
    if (error) throw error;
  }

  try {
    await supabase.from('settings').upsert({ key: OBSIDIAN_INDEX_KEY, value: payload, updated_at: new Date().toISOString() });
  } catch (e) {}

  console.log(`완료: 옵시디언 설교 원고 ${payload.total}개를 DB 캐시에 동기화했습니다.`);
}

main().catch(err => {
  console.error('동기화 실패:', err);
  process.exit(1);
});
