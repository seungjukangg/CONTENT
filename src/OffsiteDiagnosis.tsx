import React, { useEffect, useMemo, useState } from 'react';
import {
  Globe, Plus, Trash2, Loader2, Save, Settings2, Database, Download, Target, BarChart3, ListChecks, AlertTriangle, Info, X,
} from 'lucide-react';
import { Card, Term, TopFixes, PageHeader, splitArrow } from './ui';
import {
  analyze, CATEGORIES, CATEGORY_ACTION, Category, Competitor, ENGINES, OffsiteProject, OffsiteRun, pct, Rate, splitList,
} from './offsite';
import PresencePanel from './PresencePanel';

const input = 'w-full bg-paper border border-[#3A3A3A] rounded-[3px] px-4 py-3 text-sm outline-none focus:border-brand';
const EXTERNAL: Category[] = ['언론(Earned)', '리뷰·판매(Third-party)', '커뮤니티·영상(UGC)', '위키(지식베이스)', '미분류'];
const CAT_COLOR: Record<Category, string> = {
  '자사(Owned)': '#E8358A', '경쟁사(Owned)': '#9CA3AF', '언론(Earned)': '#0284C7', '리뷰·판매(Third-party)': '#7C3AED',
  '커뮤니티·영상(UGC)': '#059669', '위키(지식베이스)': '#D97706', '미분류': '#9CA3AF',
};

const CAT_TERM: Record<Category, string> = {
  '자사(Owned)': 'Owned', '경쟁사(Owned)': 'Owned', '언론(Earned)': 'Earned', '리뷰·판매(Third-party)': 'Third-party',
  '커뮤니티·영상(UGC)': 'UGC', '위키(지식베이스)': '지식베이스', '미분류': '',
};

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...init });
  } catch {
    throw new Error('서버에 연결하지 못했습니다. 페이지를 새로고침한 뒤 다시 시도하세요.');
  }
  const text = await res.text();
  let data: { error?: string } & Record<string, unknown>;
  try { data = JSON.parse(text); } catch {
    throw new Error(res.status === 413 ? '입력 내용이 너무 깁니다.' : res.status >= 500 || res.status === 200 ? `서버 응답이 올바르지 않습니다 (${res.status}). 잠시 후 새로고침해 주세요.` : `요청 실패 (${res.status})`);
  }
  if (!res.ok) throw new Error(data.error || `요청 실패 (${res.status})`);
  return data as T;
}


function RateBar({ r, color = '#E8358A' }: { r: Rate; color?: string }) {
  return (
    <div className="relative h-2 bg-line rounded">
      <div className="absolute h-2 rounded" style={{ width: `${r.p * 100}%`, background: color }} />
      <div className="absolute top-[-3px] h-[14px] border-x border-ink/40" style={{ left: `${r.lo * 100}%`, width: `${(r.hi - r.lo) * 100}%` }} />
    </div>
  );
}
const ci = (r: Rate) => `${pct(r.p)} (95% CI ${pct(r.lo)}~${pct(r.hi)}, ${r.k}/${r.n})`;

/* ---------------- 프로젝트 설정 ---------------- */

type Draft = { id?: string; name: string; brand: string; brandAliases: string; ownedDomains: string; competitors: { name: string; aliases: string; domains: string }[]; domainLabels: Record<string, Category> };
const toDraft = (p?: OffsiteProject): Draft => p ? {
  id: p.id, name: p.name, brand: p.brand, brandAliases: p.brandAliases.join(', '), ownedDomains: p.ownedDomains.join(', '),
  competitors: p.competitors.map((c) => ({ name: c.name, aliases: c.aliases.join(', '), domains: c.domains.join(', ') })), domainLabels: p.domainLabels,
} : { name: '', brand: '', brandAliases: '', ownedDomains: '', competitors: [{ name: '', aliases: '', domains: '' }], domainLabels: {} };
const fromDraft = (d: Draft) => ({
  id: d.id, name: d.name, brand: d.brand, brandAliases: splitList(d.brandAliases), ownedDomains: splitList(d.ownedDomains),
  competitors: d.competitors.filter((c) => c.name.trim()).map((c): Competitor => ({ name: c.name.trim(), aliases: splitList(c.aliases), domains: splitList(c.domains) })),
  domainLabels: d.domainLabels,
});

function ProjectForm({ initial, onSaved, onCancel }: { initial?: OffsiteProject; onSaved: (p: OffsiteProject) => void; onCancel?: () => void }) {
  const [d, setD] = useState<Draft>(toDraft(initial));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const setComp = (i: number, k: 'name' | 'aliases' | 'domains', v: string) =>
    setD({ ...d, competitors: d.competitors.map((c, j) => (j === i ? { ...c, [k]: v } : c)) });

  async function save() {
    setBusy(true); setErr('');
    try { onSaved(await api<OffsiteProject>('/api/offsite/projects', { method: 'POST', body: JSON.stringify(fromDraft(d)) })); }
    catch (e) { setErr(e instanceof Error ? e.message : '저장 실패'); }
    finally { setBusy(false); }
  }

  return (
    <Card title={initial ? '프로젝트 설정 수정' : '새 프로젝트'} icon={<Settings2 size={16} />} right={onCancel && <button onClick={onCancel} className="text-mute hover:text-ink"><X size={16} /></button>}>
      <div className="grid md:grid-cols-2 gap-3">
        <label className="text-xs text-sub space-y-1"><span>프로젝트 이름 *</span><input className={input} value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} /></label>
        <label className="text-xs text-sub space-y-1"><span>브랜드명 *</span><input className={input} value={d.brand} onChange={(e) => setD({ ...d, brand: e.target.value })} /></label>
        <label className="text-xs text-sub space-y-1"><span>브랜드 다른 표기 (쉼표 구분)</span><input className={input} value={d.brandAliases} onChange={(e) => setD({ ...d, brandAliases: e.target.value })} /></label>
        <label className="text-xs text-sub space-y-1"><span>자사 도메인 (쉼표 구분)</span><input className={input} value={d.ownedDomains} onChange={(e) => setD({ ...d, ownedDomains: e.target.value })} /></label>
      </div>
      <div className="space-y-2">
        <div className="text-xs text-sub">경쟁사 (최대 10개)</div>
        {d.competitors.map((c, i) => (
          <div key={i} className="grid grid-cols-[1fr_1fr_1fr_auto] gap-2">
            <input className={input} placeholder="경쟁사명" value={c.name} onChange={(e) => setComp(i, 'name', e.target.value)} />
            <input className={input} placeholder="다른 표기 (쉼표)" value={c.aliases} onChange={(e) => setComp(i, 'aliases', e.target.value)} />
            <input className={input} placeholder="도메인 (쉼표)" value={c.domains} onChange={(e) => setComp(i, 'domains', e.target.value)} />
            <button onClick={() => setD({ ...d, competitors: d.competitors.filter((_, j) => j !== i) })} className="text-faint hover:text-rose-400 px-1"><Trash2 size={14} /></button>
          </div>
        ))}
        {d.competitors.length < 10 && (
          <button onClick={() => setD({ ...d, competitors: [...d.competitors, { name: '', aliases: '', domains: '' }] })} className="text-xs text-brand flex items-center gap-1"><Plus size={12} /> 경쟁사 추가</button>
        )}
      </div>
      {err && <p className="text-rose-400 text-sm">{err}</p>}
      <button onClick={save} disabled={busy} className="px-4 py-2 rounded-[3px] bg-navy text-white hover:bg-navy2 transition-colors font-bold text-sm disabled:opacity-40 flex items-center gap-2">
        {busy ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} 저장
      </button>
    </Card>
  );
}

/* ---------------- 메인 ---------------- */

export default function OffsiteDiagnosis() {
  const [db, setDb] = useState<'supabase' | 'memory' | null>(null);
  const [dbReason, setDbReason] = useState('');
  const [projects, setProjects] = useState<OffsiteProject[]>([]);
  const [pid, setPid] = useState<string>('');
  const [runs, setRuns] = useState<OffsiteRun[]>([]);
  const [editing, setEditing] = useState<'new' | 'edit' | null>(null);
  const [view, setView] = useState<'presence' | 'runs'>('presence');
  const [err, setErr] = useState('');

  const [engine, setEngine] = useState<string>('ChatGPT');
  const [prompt, setPrompt] = useState('');
  const [answer, setAnswer] = useState('');
  const [sources, setSources] = useState('');
  const [saving, setSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState('');

  const project = projects.find((p) => p.id === pid);
  const a = useMemo(() => (project ? analyze(project, runs) : null), [project, runs]);

  useEffect(() => {
    api<{ db: 'supabase' | 'memory'; reason?: string }>('/api/offsite/status').then((s) => { setDb(s.db); setDbReason(s.reason ?? ''); }).catch(() => setDb(null));
    api<OffsiteProject[]>('/api/offsite/projects').then((ps) => {
      setProjects(ps);
      if (ps.length) setPid(ps[ps.length - 1].id); else setEditing('new');
    }).catch((e) => setErr(e.message));
  }, []);

  useEffect(() => {
    if (!pid) { setRuns([]); return; }
    api<OffsiteRun[]>(`/api/offsite/projects/${pid}/runs`).then(setRuns).catch((e) => setErr(e.message));
  }, [pid]);

  function onProjectSaved(p: OffsiteProject) {
    setProjects((ps) => (ps.some((x) => x.id === p.id) ? ps.map((x) => (x.id === p.id ? p : x)) : [...ps, p]));
    setPid(p.id); setEditing(null);
  }

  async function deleteProject() {
    if (!project || !confirm(`"${project.name}" 프로젝트와 측정 기록 ${runs.length}건을 삭제할까요? 되돌릴 수 없습니다.`)) return;
    await api(`/api/offsite/projects/${project.id}`, { method: 'DELETE' });
    const rest = projects.filter((p) => p.id !== project.id);
    setProjects(rest); setPid(rest.length ? rest[rest.length - 1].id : '');
    if (!rest.length) setEditing('new');
  }

  async function addRun(e: React.FormEvent) {
    e.preventDefault();
    if (!project) return;
    setSaving(true); setErr('');
    try {
      const run = await api<OffsiteRun>(`/api/offsite/projects/${project.id}/runs`, { method: 'POST', body: JSON.stringify({ engine, prompt, answer, sources }) });
      setRuns((rs) => [...rs, run]);
      setAnswer(''); setSources('');
      setLastSaved(`저장됨 · 출처 ${run.citations.length}개 추출`);
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : '저장 실패');
    } finally {
      setSaving(false);
    }
  }

  async function deleteRun(id: string) {
    if (!confirm('이 측정 기록을 삭제할까요?')) return;
    await api(`/api/offsite/runs/${id}`, { method: 'DELETE' });
    setRuns((rs) => rs.filter((r) => r.id !== id));
  }

  async function setLabel(domain: string, category: Category) {
    if (!project) return;
    const saved = await api<OffsiteProject>('/api/offsite/projects', {
      method: 'POST', body: JSON.stringify({ ...project, domainLabels: { ...project.domainLabels, [domain]: category } }),
    });
    onProjectSaved(saved);
  }

  function downloadCsv() {
    if (!project) return;
    const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
    const rows = [['측정일시', '엔진', '프롬프트', '출처 수', '출처 URL', '답변'].map(esc).join(',')];
    runs.forEach((r) => rows.push([r.measuredAt, r.engine, r.prompt, String(r.citations.length), r.citations.map((c) => c.url).join(' '), r.answer].map(esc).join(',')));
    const blob = new Blob(['﻿' + rows.join('\n')], { type: 'text/csv;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `${project.name}_오프사이트측정.csv`;
    link.click();
  }

  const prevPrompts = [...new Set(runs.map((r) => r.prompt))];
  const priority = a ? a.topDomains.filter((d) => EXTERNAL.includes(d.category) && d.category !== '미분류').slice(0, 6) : [];

  return (
    <div className="space-y-14">
      {/* 헤더 */}
      <div className="relative">
        <PageHeader title="오프사이트 GEO" badge="외부 출처 진단" desc="YouTube·위키·뉴스에서 경쟁사 대비 점유율을 자동 비교하고, AI 답변이 인용하는 외부 사이트를 집계해 공략할 출처를 제시함" />
        <span title={dbReason ? `Supabase 미사용 이유: ${dbReason}` : undefined} className={`absolute right-0 top-0 text-xs px-2.5 py-1 rounded-full flex items-center gap-1.5 ${db === 'supabase' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-amber-500/10 text-amber-400'}`}>
          <Database size={12} /> {db === 'supabase' ? '저장소 연결됨 · 결과 자동 저장' : db === 'memory' ? '임시 저장 (서버 재시작 시 삭제)' : '저장소 확인 중'}
        </span>
      </div>

      {/* 프로젝트 선택 */}
      <div className="flex flex-wrap items-center gap-2">
        <select className={`${input} w-auto min-w-[220px]`} value={pid} onChange={(e) => { setPid(e.target.value); setEditing(null); }}>
          {!projects.length && <option value="">프로젝트 없음</option>}
          {projects.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.brand}</option>)}
        </select>
        <button onClick={() => setEditing('new')} className="text-sm px-3 py-2 rounded-[3px] border border-line hover:border-brand flex items-center gap-1"><Plus size={14} /> 새 프로젝트</button>
        {project && <button onClick={() => setEditing('edit')} className="text-sm px-3 py-2 rounded-[3px] border border-line hover:border-brand flex items-center gap-1"><Settings2 size={14} /> 설정</button>}
        {project && <button onClick={deleteProject} className="text-sm px-3 py-2 rounded-[3px] border border-line hover:border-rose-400 text-mute flex items-center gap-1"><Trash2 size={14} /> 삭제</button>}
      </div>
      {err && <p className="text-rose-400 text-sm">{err}</p>}

      {editing && (
        <ProjectForm key={editing + pid} initial={editing === 'edit' ? project : undefined} onSaved={onProjectSaved} onCancel={projects.length ? () => setEditing(null) : undefined} />
      )}

      {project && !editing && (
        <div className="flex gap-1 border-b border-line">
          {([['presence', '외부 출처 점유율 (자동)'], ['runs', 'AI 답변 실측 (수동)']] as const).map(([id, label]) => (
            <button key={id} onClick={() => setView(id)}
              className={`px-4 py-2 text-sm -mb-px border-b-2 ${view === id ? 'border-brand text-ink font-bold' : 'border-transparent text-mute hover:text-ink'}`}>
              {label}
            </button>
          ))}
        </div>
      )}

      {project && !editing && view === 'presence' && <PresencePanel project={project} />}

      {project && !editing && view === 'runs' && (
        <div className="grid xl:grid-cols-[380px_1fr] gap-10">
          {/* 측정 입력 */}
          <aside className="space-y-4 xl:sticky xl:top-6 self-start">
            <Card title="AI 답변 측정 추가" icon={<Plus size={16} />}>
              <form onSubmit={addRun} className="space-y-3">
                <label className="block text-xs text-sub space-y-1"><span>AI 엔진</span>
                  <select className={input} value={engine} onChange={(e) => setEngine(e.target.value)}>{ENGINES.map((e2) => <option key={e2}>{e2}</option>)}</select>
                </label>
                <label className="block text-xs text-sub space-y-1"><span>소비자 프롬프트</span>
                  <input className={input} list="prev-prompts" value={prompt} onChange={(e) => setPrompt(e.target.value)} />
                  <datalist id="prev-prompts">{prevPrompts.map((p) => <option key={p} value={p} />)}</datalist>
                </label>
                <label className="block text-xs text-sub space-y-1"><span>AI 답변 전체 (복사 버튼으로 복사해 붙여넣기)</span>
                  <textarea className={`${input} h-40`} value={answer} onChange={(e) => setAnswer(e.target.value)} />
                </label>
                <label className="block text-xs text-sub space-y-1"><span>출처 목록 (답변 복사본에 링크가 없을 때만)</span>
                  <textarea className={`${input} h-20`} placeholder="출처 링크를 줄바꿈으로 붙여넣기" value={sources} onChange={(e) => setSources(e.target.value)} />
                </label>
                <button disabled={saving || !prompt.trim() || !answer.trim()} className="w-full py-2.5 rounded-[3px] bg-navy text-white hover:bg-navy2 transition-colors font-bold text-sm disabled:opacity-40 flex items-center justify-center gap-2">
                  {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} 측정 저장
                </button>
                {lastSaved && <p className="text-xs text-emerald-400">{lastSaved}</p>}
              </form>
              <div className="text-[11px] text-mute space-y-1 border-t border-line pt-3">
                <p>· 측정마다 새 채팅(또는 시크릿 창)에서 프롬프트 입력 → 답변 복사 → 붙여넣기</p>
                <p>· 같은 프롬프트를 엔진별로 3회 이상 반복 측정 권장. 반복 측정 시 인용 출처가 바뀌는 비율이 ChatGPT 78.8%, Gemini 54.9% (팀 점검표)</p>
                <p>· 브랜드 언급은 답변에 브랜드명·다른 표기가 들어 있는지로 판정함</p>
              </div>
            </Card>
          </aside>

          {/* 대시보드 */}
          <main className="space-y-14 min-w-0">
            {!a || a.n === 0 ? (
              <Card title="측정 결과" icon={<BarChart3 size={16} />}><p className="text-sm text-mute">왼쪽에서 AI 답변을 1건 이상 저장하면 결과가 표시됨</p></Card>
            ) : (
              <>
                <TopFixes items={a.findings.filter((f) => f.level !== 'info').sort((x, y) => (x.level === 'high' ? 0 : 1) - (y.level === 'high' ? 0 : 1)).map((f) => ({ tag: f.area, ...splitArrow(f.text) }))}
                  empty="측정이 더 쌓이면 우선순위가 표시됨 (프롬프트별 3회 이상 권장)" />

                {/* KPI */}
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="border-t-2 border-ink pt-4"><div className="text-xs text-mute">측정 수</div><div className="text-2xl font-bold">{a.n}회</div><div className="text-xs text-faint">프롬프트 {a.promptCount}개 · 엔진 {a.engines.length}개 · 출처 {a.totalCitations}개</div></div>
                  <div className="border-t-2 border-ink pt-4 space-y-2"><div className="text-xs text-mute">브랜드 언급률</div><div className="text-2xl font-bold">{pct(a.brand.p)}</div><RateBar r={a.brand} /><div className="text-[11px] text-faint"><Term k="신뢰구간">95% 신뢰구간</Term> {pct(a.brand.lo)}~{pct(a.brand.hi)}</div></div>
                  <div className="border-t-2 border-ink pt-4 space-y-2"><div className="text-xs text-mute">자사 사이트 인용률</div><div className="text-2xl font-bold">{pct(a.owned.p)}</div><RateBar r={a.owned} /><div className="text-[11px] text-faint"><Term k="신뢰구간">95% 신뢰구간</Term> {pct(a.owned.lo)}~{pct(a.owned.hi)}</div></div>
                  <div className="border-t-2 border-ink pt-4"><div className="text-xs text-mute">출처 중 영상 비중</div><div className="text-2xl font-bold">{a.totalCitations ? pct(a.media.video / a.totalCitations) : '-'}</div><div className="text-xs text-faint">영상 {a.media.video} · 텍스트 {a.media.text}</div></div>
                </div>

                {/* 진단 */}
                <Card title="진단 결과" icon={<AlertTriangle size={16} />}>
                  {a.findings.length === 0 ? <p className="text-sm text-mute">특이 사항 없음</p> : a.findings.map((f, i) => (
                    <div key={i} className={`flex gap-2 text-sm border-l-[3px] pl-4 py-2 ${f.level === 'high' ? 'border-rose-500 text-ink' : f.level === 'mid' ? 'border-amber-500 text-ink' : 'border-line text-sub'}`}>
                      {f.level === 'info' ? <Info size={16} className="shrink-0 mt-0.5" /> : <AlertTriangle size={16} className={`shrink-0 mt-0.5 ${f.level === 'high' ? 'text-rose-500' : 'text-amber-500'}`} />}
                      <span><b>[{f.area}]</b> {f.text}</span>
                    </div>
                  ))}
                </Card>

                {/* 공략 우선순위 */}
                <Card title="공략 우선순위 도메인 — 외부 출처" icon={<Target size={16} />}>
                  {priority.length === 0 ? <p className="text-sm text-mute">분류된 외부 출처 없음</p> : (
                    <div className="space-y-3">
                      {priority.map((d, i) => (
                        <div key={d.domain} className="flex gap-3 text-sm">
                          <span className="text-brand font-mono w-5 shrink-0">{i + 1}</span>
                          <div className="min-w-0">
                            <div><span className="font-medium">{d.domain}</span> <span className="text-xs" style={{ color: CAT_COLOR[d.category] }}>{d.category}</span> <span className="text-xs text-mute">· 답변 {d.runs}/{a.n}회 인용 ({pct(d.runRate)}) · {d.engines.join(', ')}{d.gap ? ` · 경쟁사만 언급된 답변 ${d.gap}회` : ''}</span></div>
                            <div className="text-xs text-emerald-400">→ {CATEGORY_ACTION[d.category]}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  <p className="text-[11px] text-faint">"경쟁사만 언급된 답변" = 경쟁사는 언급되고 자사는 언급되지 않은 답변에서 이 도메인이 인용된 횟수 (추정 지표)</p>
                </Card>

                {/* 경쟁 비교 */}
                <Card title="브랜드 언급률 비교" icon={<BarChart3 size={16} />}>
                  <div className="space-y-3">
                    {[{ name: `${project.brand} (자사)`, rate: a.brand, color: '#E8358A' }, ...a.competitors.map((c) => ({ name: c.name, rate: c.rate, color: '#9CA3AF' }))].map((x) => (
                      <div key={x.name} className="space-y-1">
                        <div className="flex justify-between text-sm"><span>{x.name}</span><span className="text-xs text-mute">{ci(x.rate)}</span></div>
                        <RateBar r={x.rate} color={x.color} />
                      </div>
                    ))}
                  </div>
                  <p className="text-[11px] text-faint">흰색 구간은 95% 신뢰구간. 구간이 겹치면 차이가 있다고 단정하기 어려움</p>
                </Card>

                {/* 출처 유형 + 엔진 */}
                <div className="grid lg:grid-cols-2 gap-10">
                  <Card title="출처 유형 분포">
                    <div className="flex h-3 rounded overflow-hidden">{a.categories.map((c) => <div key={c.category} style={{ width: `${c.share * 100}%`, background: CAT_COLOR[c.category] }} title={c.category} />)}</div>
                    <div className="space-y-1.5">
                      {a.categories.map((c) => (
                        <div key={c.category} className="flex justify-between text-sm">
                          <span className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-sm" style={{ background: CAT_COLOR[c.category] }} /><Term k={CAT_TERM[c.category]}>{c.category}</Term></span>
                          <span className="text-sub">{c.count}개 · {pct(c.share)}</span>
                        </div>
                      ))}
                    </div>
                  </Card>
                  <Card title="엔진별">
                    <table className="w-full text-sm">
                      <thead><tr className="text-left text-[12px] text-sub border-b border-ink"><th className="py-1.5">엔진</th><th>측정</th><th>브랜드 언급</th><th>자사 인용</th><th>영상 출처</th></tr></thead>
                      <tbody>{a.engines.map((e) => (
                        <tr key={e.engine} className="border-b border-line"><td className="py-1.5">{e.engine}</td><td>{e.n}</td><td>{pct(e.brand.p)}</td><td>{pct(e.owned.p)}</td><td>{e.citations ? pct(e.video) : '-'}</td></tr>
                      ))}</tbody>
                    </table>
                  </Card>
                </div>

                {/* 도메인 표 */}
                <Card title={`인용 도메인 전체 (${a.topDomains.length}개)`} icon={<Globe size={16} />}>
                  <div className="overflow-x-auto max-h-[420px]">
                    <table className="w-full text-sm">
                      <thead><tr className="text-left text-[12px] text-sub border-b border-ink"><th className="py-1.5 pr-2">도메인</th><th className="pr-2">유형 (변경 가능)</th><th className="pr-2">형식</th><th className="pr-2">인용 답변</th><th>엔진</th></tr></thead>
                      <tbody>{a.topDomains.map((d) => (
                        <tr key={d.domain} className="border-b border-line">
                          <td className="py-1.5 pr-2 break-all">{d.domain}</td>
                          <td className="pr-2">
                            {d.category === '자사(Owned)' || d.category === '경쟁사(Owned)' ? <span className="text-xs" style={{ color: CAT_COLOR[d.category] }}>{d.category}</span> : (
                              <select className="bg-transparent text-xs border border-line rounded px-1 py-0.5" style={{ color: CAT_COLOR[d.category] }} value={d.category} onChange={(e) => setLabel(d.domain, e.target.value as Category)}>
                                {CATEGORIES.filter((c) => c !== '자사(Owned)' && c !== '경쟁사(Owned)').map((c) => <option key={c} value={c}>{c}</option>)}
                              </select>
                            )}
                          </td>
                          <td className="pr-2 text-xs text-sub">{d.media}</td>
                          <td className="pr-2 text-xs">{d.runs}/{a.n} ({pct(d.runRate)})</td>
                          <td className="text-xs text-mute">{d.engines.join(', ')}</td>
                        </tr>
                      ))}</tbody>
                    </table>
                  </div>
                  <p className="text-[11px] text-faint">자사·경쟁사 도메인은 프로젝트 설정에서 변경</p>
                </Card>

                {/* 프롬프트별 */}
                <Card title="프롬프트별 브랜드 언급률" icon={<ListChecks size={16} />}>
                  <div className="space-y-3">
                    {a.prompts.map((p) => (
                      <div key={p.prompt} className="space-y-1">
                        <div className="flex justify-between gap-2 text-sm"><span className="truncate">{p.prompt}</span><span className="text-xs text-mute shrink-0">{ci(p.brand)} · {p.engines.join(', ')}</span></div>
                        <RateBar r={p.brand} />
                      </div>
                    ))}
                  </div>
                </Card>
              </>
            )}

            {/* 측정 기록 */}
            {runs.length > 0 && (
              <Card title={`측정 기록 (${runs.length}건)`} right={<button onClick={downloadCsv} className="text-xs text-sub hover:text-ink flex items-center gap-1"><Download size={12} /> CSV</button>}>
                <div className="overflow-x-auto max-h-[360px]">
                  <table className="w-full text-sm">
                    <thead><tr className="text-left text-[12px] text-sub border-b border-ink"><th className="py-1.5 pr-2">일시</th><th className="pr-2">엔진</th><th className="pr-2">프롬프트</th><th className="pr-2">출처</th><th></th></tr></thead>
                    <tbody>{[...runs].reverse().map((r) => (
                      <tr key={r.id} className="border-b border-line">
                        <td className="py-1.5 pr-2 text-xs text-mute whitespace-nowrap">{new Date(r.measuredAt).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</td>
                        <td className="pr-2 text-xs">{r.engine}</td>
                        <td className="pr-2 text-xs max-w-[280px] truncate">{r.prompt}</td>
                        <td className="pr-2 text-xs">{r.citations.length}개</td>
                        <td><button onClick={() => deleteRun(r.id)} className="text-faint hover:text-rose-400"><Trash2 size={13} /></button></td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              </Card>
            )}
          </main>
        </div>
      )}
    </div>
  );
}
