import React, { useState } from 'react';
import {
  Search, Video, Globe, Link as LinkIcon, Upload, Loader2, X, Copy, Check, AlertTriangle, Sparkles, FileText, Code2, Quote,
} from 'lucide-react';
import { Card as Section, Term, TopFixes, PageHeader, Fix } from './ui';
import {
  CRITERIA, PLATFORM_LABEL, DiagnoseResult, Platform, ScoredCriterion,
} from './geoCriteria';
import TechnicalDiagnosis from './TechnicalDiagnosis';
import OffsiteDiagnosis from './OffsiteDiagnosis';
import Landing, { Page } from './Landing';


const scoreColor = (s: number | null) =>
  s === null ? 'bg-line text-mute' : s === 2 ? 'bg-emerald-500/10 text-emerald-400' : s === 1 ? 'bg-amber-500/10 text-amber-400' : 'bg-rose-500/10 text-rose-400';

function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      onClick={() => { navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500); }}
      className="p-1.5 rounded hover:bg-paper2 text-mute hover:text-ink"
      title="복사"
    >
      {done ? <Check size={14} /> : <Copy size={14} />}
    </button>
  );
}


/* ---------------- 영상 진단 ---------------- */

function VideoDiagnosis() {
  const [mode, setMode] = useState<'file' | 'youtube'>('file');
  const [file, setFile] = useState<File | null>(null);
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [brand, setBrand] = useState('');
  const [product, setProduct] = useState('');
  const [category, setCategory] = useState('');
  const [questions, setQuestions] = useState('');
  const [kbfs, setKbfs] = useState('');
  const [platform, setPlatform] = useState<Platform>('youtube_shorts');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<DiagnoseResult | null>(null);

  const canSubmit = (mode === 'file' ? !!file : youtubeUrl.trim().length > 0) && brand.trim().length > 0 && !loading;

  // 응답이 JSON이 아니면(프록시 오류 페이지 등) 읽을 수 있는 문장으로 바꿔서 표시
  async function readJson(res: Response) {
    const text = await res.text();
    try { return JSON.parse(text); } catch {
      if (res.status === 413) throw new Error('영상 용량이 너무 큽니다. 30MB 이하로 줄이거나 YouTube 주소로 진단하세요.');
      if (res.status === 502 || res.status === 503 || res.status === 504) throw new Error(`서버 응답이 지연되거나 끊겼습니다 (${res.status}). 잠시 후 다시 시도하세요.`);
      throw new Error(`서버가 예상하지 못한 응답을 보냈습니다 (${res.status}). 서버 재시작 후 다시 시도하세요.`);
    }
  }

  async function submit() {
    if (mode === 'file' && file && file.size > 30 * 1024 * 1024) {
      setError('영상이 30MB를 넘습니다. 용량을 줄이거나 YouTube 주소로 진단하세요.');
      return;
    }
    setLoading(true); setError(''); setResult(null);
    const fields = { brand, product, category, questions, kbfs, platform };
    // 네트워크가 잠깐 끊겨도 바로 실패하지 않도록 몇 번 다시 시도
    const retry = async (step: string, call: () => Promise<Response>, times = 4) => {
      for (let i = 0; ; i++) {
        try { return await call(); } catch {
          if (i >= times) throw new Error(`서버에 연결하지 못했습니다 (${step}). AI Studio 미리보기를 새로고침한 뒤 다시 시도하세요. 계속되면 AI Studio 화면에 서버 오류 메시지가 있는지 확인하세요.`);
          await new Promise((r) => setTimeout(r, 2000));
        }
      }
    };
    try {
      let start: Response;
      if (mode === 'youtube') {
        // YouTube 주소는 파일이 없으므로 JSON으로 전송 (업로드 형식보다 중간 서버를 잘 통과함)
        start = await retry('진단 요청', () => fetch('/api/video-diagnose', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...fields, youtubeUrl: youtubeUrl.trim() }) }));
      } else {
        const form = new FormData();
        if (file) form.append('video', file);
        Object.entries(fields).forEach(([k, v]) => form.append(k, v));
        start = await retry('영상 업로드', () => fetch('/api/video-diagnose', { method: 'POST', body: form }), 1);
      }
      const started = await readJson(start);
      if (!start.ok) throw new Error(started.error || '분석 실패');
      // 3초마다 결과 확인 (최대 6분)
      for (let i = 0; i < 120; i++) {
        await new Promise((r) => setTimeout(r, 3000));
        const poll = await retry('결과 확인', () => fetch(`/api/video-diagnose/${started.jobId}`));
        const data = await readJson(poll);
        if (!poll.ok) throw new Error(data.error || '분석 실패');
        if (data.status === 'done') { setResult(data.result); return; }
        if (data.status === 'error') throw new Error(data.error || '분석 실패');
      }
      throw new Error('분석 시간이 6분을 넘었습니다. 더 짧은 영상으로 다시 시도하세요.');
    } catch (e) {
      setError(e instanceof Error ? e.message : '분석 실패');
    } finally {
      setLoading(false);
    }
  }

  const input = 'w-full bg-paper border border-[#3A3A3A] rounded-[3px] px-4 py-3 text-sm outline-none focus:border-brand';

  return (
    <div className="grid lg:grid-cols-[360px_1fr] gap-10">
      {/* 입력 */}
      <aside className="space-y-4 lg:sticky lg:top-6 self-start">
        <Section title="진단할 영상" icon={<Video size={16} />}>
          <div className="flex gap-2 text-xs">
            {(['file', 'youtube'] as const).map((m) => (
              <button key={m} onClick={() => setMode(m)}
                className={`flex-1 py-2 rounded-[3px] border ${mode === m ? 'border-brand text-brand' : 'border-line text-mute'}`}>
                {m === 'file' ? '파일 업로드' : 'YouTube 주소'}
              </button>
            ))}
          </div>
          {mode === 'file' ? (
            file ? (
              <div className="flex items-center justify-between bg-paper border border-line rounded-[3px] px-3 py-2 text-sm">
                <span className="truncate">{file.name} · {(file.size / 1024 / 1024).toFixed(1)}MB</span>
                <button onClick={() => setFile(null)}><X size={14} /></button>
              </div>
            ) : (
              <label className="flex flex-col items-center justify-center gap-2 h-28 border border-dashed border-line rounded-[3px] cursor-pointer text-mute text-sm hover:border-brand">
                <Upload size={18} /> 영상 파일 선택 (30MB 이하)
                <input type="file" accept="video/*" className="hidden" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
              </label>
            )
          ) : (
            <div className="relative">
              <LinkIcon size={14} className="absolute left-3 top-3 text-faint" />
              <input className={`${input} pl-8`} placeholder="https://www.youtube.com/watch?v=..." value={youtubeUrl} onChange={(e) => setYoutubeUrl(e.target.value)} />
              <p className="text-[11px] text-faint mt-1">공개 영상만 분석 가능</p>
            </div>
          )}
          <label className="block text-xs text-sub space-y-1">
            <span>게시 플랫폼</span>
            <select className={input} value={platform} onChange={(e) => setPlatform(e.target.value as Platform)}>
              {(Object.keys(PLATFORM_LABEL) as Platform[]).map((p) => <option key={p} value={p}>{PLATFORM_LABEL[p]}</option>)}
            </select>
          </label>
        </Section>

        <Section title="진단 기준 정보" icon={<FileText size={16} />}>
          <div className="grid grid-cols-2 gap-2">
            <input className={input} placeholder="브랜드 *" value={brand} onChange={(e) => setBrand(e.target.value)} />
            <input className={input} placeholder="제품명" value={product} onChange={(e) => setProduct(e.target.value)} />
          </div>
          <input className={input} placeholder="카테고리" value={category} onChange={(e) => setCategory(e.target.value)} />
          <label className="block text-xs text-sub space-y-1">
            <span><Term k="소비자 프롬프트" /> (줄바꿈으로 구분, 최대 8개)</span>
            <textarea className={`${input} h-24`} value={questions} onChange={(e) => setQuestions(e.target.value)} />
          </label>
          <label className="block text-xs text-sub space-y-1">
            <span><Term k="KBF" /> (쉼표로 구분, 선택)</span>
            <input className={input} value={kbfs} onChange={(e) => setKbfs(e.target.value)} />
          </label>
        </Section>

        <button onClick={submit} disabled={!canSubmit}
          className="w-full py-3 rounded-[3px] bg-navy text-white hover:bg-navy2 transition-colors font-bold text-sm disabled:opacity-40 flex items-center justify-center gap-2">
          {loading ? <><Loader2 size={16} className="animate-spin" /> 분석 중 (1~3분)</> : <><Sparkles size={16} /> AI 인용 준비도 진단</>}
        </button>
        {error && <p className="text-rose-400 text-sm">{error}</p>}
      </aside>

      {/* 결과 */}
      <main className="space-y-14 min-w-0">
        {!result && !loading && <EmptyState />}
        {loading && <div className="h-64 flex items-center justify-center text-mute text-sm"><Loader2 className="animate-spin mr-2" size={18} /> 영상 업로드 → 전사 → 기준별 판정 중</div>}
        {result && <ResultView r={result} />}
      </main>
    </div>
  );
}

function EmptyState() {
  return (
    <Section title="진단 기준" icon={<Code2 size={16} />}>
      <p className="text-sm text-sub">AI 검색 엔진은 영상 화면이 아니라 음성 스크립트·제목·설명란을 읽고 인용함. 아래 11개 기준으로 영상 속 문장이 인용되기 좋은 상태인지 판정함.</p>
      <CriteriaTable rows={CRITERIA.map((c) => ({ ...c, score: null, evidence: [], reason: '', fix: '' }))} compact />
    </Section>
  );
}

const PLAIN: Record<string, string> = {
  A: '소비자 질문에 바로 답하는 구간이 부족함',
  K: '구매 기준(KBF)을 수치로 말하지 않음',
  B: '핵심 정보가 화면 자막에만 있음',
  C1: '첫 문장에 결론이 없음',
  C2: '"이거·이 제품" 같은 지시어가 많음',
  E: '구간 구분이 약해 챕터를 붙이기 어려움',
  F: '브랜드·제품명·카테고리를 함께 말하지 않음',
  D1: '단위가 붙은 수치가 부족함',
  D2: '인증·수상·테스트 같은 제3자 근거가 없음',
  G: '출시 시점·기준일 정보가 없음',
  T: '홍보 문구 위주라 사실 정보가 적음',
};

function videoFixes(r: DiagnoseResult): Fix[] {
  return r.criteria
    .filter((c) => c.score !== null && c.score < 2)
    .sort((a, b) => (a.score ?? 0) - (b.score ?? 0))
    .slice(0, 3)
    .map((c) => ({ tag: `${c.code} · ${c.score}/2점`, title: PLAIN[c.code] ?? c.name, why: c.reason, action: c.fix }));
}

function ResultView({ r }: { r: DiagnoseResult }) {
  const pct = r.max ? Math.round((r.total / r.max) * 100) : 0;
  const packageText = [
    `제목: ${r.textPackage.title}`,
    `\n설명란:\n${r.textPackage.descriptionLead}`,
    `\n챕터:\n${r.textPackage.chapters.map((c) => `${c.time} ${c.title}`).join('\n')}`,
    `\nFAQ:\n${r.textPackage.faq.map((f) => `Q. ${f.q}\nA. ${f.a}`).join('\n\n')}`,
  ].join('\n');

  return (
    <>
      <TopFixes items={videoFixes(r)} stacked />

      {/* 요약 */}
      <Section title="AI 인용 준비도" icon={<Sparkles size={16} />} right={<span className="text-[11px] text-faint">model: {r.model}</span>}>
        <div className="flex flex-wrap items-end gap-10">
          <div>
            <div className="text-4xl font-bold">{r.total}<span className="text-lg text-faint"> / {r.max}</span></div>
            <div className="text-xs text-mute">기준 충족률 {pct}% · 실제 인용 확률이 아닌 기준 충족 정도</div>
          </div>
          <div className="flex-1 grid sm:grid-cols-4 gap-2 min-w-[280px]">
            {r.stages.map((s) => (
              <div key={s.stage} className="border-t border-ink pt-3">
                <div className="text-[11px] text-mute">{s.stage}</div>
                <div className="text-lg font-bold">{s.score}<span className="text-xs text-faint"> / {s.max}</span></div>
                <div className="h-1 bg-line rounded mt-1"><div className="h-1 bg-brand rounded" style={{ width: `${s.max ? (s.score / s.max) * 100 : 0}%` }} /></div>
              </div>
            ))}
          </div>
        </div>
        <div className="flex gap-2 items-start text-sm border-l-[3px] border-amber-500 pl-4 py-2 text-ink">
          <AlertTriangle size={16} className="shrink-0 mt-0.5" />
          <span><b>{PLATFORM_LABEL[r.platform]}</b> · {r.platformNote}</span>
        </div>
        <div className="grid sm:grid-cols-4 gap-2 text-xs">
          <Metric label="단위 붙은 수치" value={`${r.metrics.numbersFound.length}개`} sub={r.metrics.numbersFound.slice(0, 4).join(', ')} />
          <Metric label="지시어 사용" value={`${r.metrics.demonstratives.length}회`} sub={[...new Set(r.metrics.demonstratives)].join(', ')} />
          <Metric label="브랜드명 언급" value={`${r.metrics.brandMentions}회`} />
          <Metric label="화면 자막에만 있는 문장" value={`${r.metrics.screenOnlyLines} / ${r.metrics.totalLines}`} />
        </div>
      </Section>

      {/* 후킹 */}
      <Section title="후킹 구간 개선 — AI 인용 기준" icon={<Quote size={16} />}>
        <div className="bg-paper p-4 text-sm">
          <div className="text-[11px] text-mute mb-1">원문 · {r.hook.timeRange}</div>
          {r.hook.text}
        </div>
        <ul className="text-sm text-ink2 list-disc pl-5 space-y-1">{r.hook.problems.map((p, i) => <li key={i}>{p}</li>)}</ul>
        <div className="space-y-2">
          {r.hook.improved.map((h, i) => (
            <div key={i} className="border border-line p-4">
              <div className="flex justify-between gap-2"><span className="text-sm font-medium">{h.text}</span><CopyButton text={h.text} /></div>
              <div className="text-xs text-mute mt-1">{h.whatChanged}</div>
            </div>
          ))}
        </div>
      </Section>

      {/* 기준별 */}
      <Section title="기준별 진단" icon={<Code2 size={16} />}>
        <CriteriaTable rows={r.criteria} />
      </Section>

      {/* 질문·구매기준 */}
      <div className="grid md:grid-cols-2 gap-10">
        <Section title={<Term k="소비자 프롬프트">소비자 프롬프트 대응 (A)</Term>}>
          {r.questionCoverage.map((q, i) => (
            <div key={i} className="flex gap-3 text-sm">
              <span className={`shrink-0 w-6 h-6 rounded text-xs flex items-center justify-center ${scoreColor(q.score)}`}>{q.score}</span>
              <div><div>{q.question}</div><div className="text-xs text-mute">{q.time} · {q.note}</div></div>
            </div>
          ))}
        </Section>
        <Section title={<Term k="KBF">KBF 커버리지 (K)</Term>}>
          {r.kbfCoverage.length === 0 ? <p className="text-sm text-faint">KBF 미입력</p> : r.kbfCoverage.map((k, i) => (
            <div key={i} className="flex gap-3 text-sm">
              <span className={`shrink-0 w-6 h-6 rounded text-xs flex items-center justify-center ${scoreColor(k.score)}`}>{k.score}</span>
              <div><div>{k.kbf}</div><div className="text-xs text-mute">{k.note}</div></div>
            </div>
          ))}
        </Section>
      </div>

      {/* 문장 수정 */}
      <Section title="문장별 수정안">
        <div className="space-y-3">
          {r.rewrites.map((w, i) => (
            <div key={i} className="grid md:grid-cols-2 gap-2 text-sm">
              <div className="bg-paper p-4">
                <div className="text-[11px] text-mute mb-1">{w.time} · {w.issues.join(' / ')}</div>
                <span className="text-sub line-through decoration-rose-400/50">{w.original}</span>
              </div>
              <div className="border border-emerald-400/40 p-4 flex justify-between gap-2">
                <span>{w.rewritten}</span><CopyButton text={w.rewritten} />
              </div>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-faint">[ ] 표시는 영상에 없는 정보로, 실제 수치·출처로 채워야 함</p>
      </Section>

      {/* 텍스트화 패키지 */}
      <Section title="텍스트화 패키지 — 설명란·자사 페이지 게시용" icon={<FileText size={16} />} right={<CopyButton text={packageText} />}>
        <div className="text-sm space-y-3">
          <div><div className="text-[11px] text-mute">제목</div>{r.textPackage.title}</div>
          <div><div className="text-[11px] text-mute">설명란 첫 2문장</div>{r.textPackage.descriptionLead}</div>
          <div>
            <div className="text-[11px] text-mute">챕터</div>
            {r.textPackage.chapters.map((c, i) => <div key={i}><span className="text-brand font-mono text-xs mr-2">{c.time}</span>{c.title}</div>)}
          </div>
          <div className="space-y-2">
            <div className="text-[11px] text-mute">FAQ</div>
            {r.textPackage.faq.map((f, i) => <div key={i}><div className="font-medium">Q. {f.q}</div><div className="text-ink2">A. {f.a}</div></div>)}
          </div>
        </div>
      </Section>

      {/* 전사 */}
      <Section title="전사 (나레이션·화면 자막)">
        <div className="max-h-80 overflow-y-auto space-y-1 text-sm">
          {r.transcript.map((l, i) => (
            <div key={i} className="flex gap-3">
              <span className="font-mono text-xs text-faint w-12 shrink-0 pt-0.5">{l.start}</span>
              <span className={`text-[10px] px-1.5 py-0.5 rounded h-fit shrink-0 ${l.source === '화면자막' ? 'bg-rose-500/10 text-rose-300' : 'bg-line text-sub'}`}>{l.source}</span>
              <span>{l.text}</span>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-faint">"화면자막"으로 표시된 문장은 음성 스크립트에 남지 않아 AI가 읽기 어려움</p>
      </Section>
    </>
  );
}

function Metric({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="border-t border-ink pt-3">
      <div className="text-mute">{label}</div>
      <div className="text-base font-bold text-ink">{value}</div>
      {sub && <div className="text-faint truncate">{sub}</div>}
    </div>
  );
}

function CriteriaTable({ rows, compact = false }: { rows: ScoredCriterion[]; compact?: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-[12px] text-sub border-b border-ink">
            <th className="py-2 pr-2">코드</th><th className="pr-2">항목</th><th className="pr-2">단계</th>
            {!compact && <th className="pr-2">점수</th>}
            <th className="pr-2">{compact ? '판정 기준' : '근거 · 개선'}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((c) => (
            <tr key={c.code} className="border-b border-line align-top">
              <td className="py-3 pr-2 font-mono text-brand">{c.code}</td>
              <td className="pr-2 py-3 whitespace-nowrap">{c.name}{c.scoredBy === 'code' && <div className="text-[10px] text-faint">코드 계산</div>}</td>
              <td className="pr-2 py-3 text-xs text-mute whitespace-nowrap">{c.stage}</td>
              {!compact && (
                <td className="pr-2 py-3">
                  <span className={`px-2 py-0.5 rounded text-xs ${scoreColor(c.score)}`}>{c.score === null ? '제외' : c.score}</span>
                </td>
              )}
              <td className="py-3 text-xs space-y-1">
                {compact ? (
                  <><div className="text-ink2">{c.videoCheck}</div><div className="text-mute">{c.scale}</div><div className="text-faint">근거: {c.basis}</div></>
                ) : (
                  <>
                    {c.reason && <div className="text-ink2">{c.reason}</div>}
                    {c.evidence.map((e, i) => <div key={i} className="text-mute"><span className="font-mono">{e.time}</span> "{e.quote}"</div>)}
                    {c.fix && <div className="text-emerald-400">→ {c.fix}</div>}
                    <details className="text-faint"><summary className="cursor-pointer">판정 기준·근거</summary>{c.scale}<br />{c.basis}</details>
                  </>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ---------------- 앱 ---------------- */

const NAV: { id: Exclude<Page, 'home'>; label: string; sub: string }[] = [
  { id: 'content', label: '콘텐츠 GEO', sub: '영상' },
  { id: 'technical', label: '테크니컬 GEO', sub: 'URL' },
  { id: 'offsite', label: '오프사이트 GEO', sub: '외부 출처' },
];

export default function App() {
  const [page, setPage] = useState<Page>('home');
  const [quickUrl, setQuickUrl] = useState('');
  const go = (p: Page) => { setPage(p); setQuickUrl(''); window.scrollTo({ top: 0 }); };
  const dark = page === 'home';

  return (
    <div className="min-h-screen bg-night text-ink">
      {/* 상단 메뉴 */}
      <header className={`sticky top-0 z-40 h-[72px] ${dark ? 'bg-black text-white' : 'bg-night border-b border-line'}`}>
        <div className="max-w-[1240px] mx-auto px-6 h-full flex items-center gap-12">
          <button onClick={() => go('home')} className="text-[20px] font-bold tracking-tight shrink-0">GEO 진단<span className="text-brand">.</span></button>
          <nav className="hidden md:flex items-center gap-10 h-full">
            {NAV.map((n) => (
              <button key={n.id} onClick={() => go(n.id)}
                className={`h-full flex items-center text-[16px] font-bold border-b-[3px] pt-[3px] transition-colors ${page === n.id ? 'border-brand text-ink' : `border-transparent ${dark ? 'text-white hover:text-brand' : 'text-ink hover:text-brand'}`}`}>
                {n.label}
              </button>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-5">
            <button onClick={() => go('home')} className={`hidden sm:block text-[13px] ${dark ? 'text-white/70 hover:text-white' : 'text-sub hover:text-ink'}`}>서비스 소개</button>
            <button onClick={() => go('technical')}
              className={`px-4 py-2 rounded-full border text-[13px] flex items-center gap-1.5 ${dark ? 'border-white/40 text-white hover:border-white' : 'border-[#3A3A3A] text-ink hover:border-ink'}`}>
              <Search size={14} /> 빠른 진단
            </button>
          </div>
        </div>
        {/* 모바일 메뉴 */}
        {!dark && (
          <div className="md:hidden flex border-t border-line bg-night">
            {NAV.map((n) => (
              <button key={n.id} onClick={() => go(n.id)} className={`flex-1 py-2.5 text-sm font-bold border-b-2 ${page === n.id ? 'border-brand' : 'border-transparent text-mute'}`}>{n.label}</button>
            ))}
          </div>
        )}
      </header>

      {page === 'home' ? <Landing go={go} quick={(u) => { setPage('technical'); setQuickUrl(u); window.scrollTo({ top: 0 }); }} /> : (
        <main className="max-w-[1240px] mx-auto px-6 pt-14 pb-24">
          {page === 'content' ? (
            <div className="space-y-14">
              <PageHeader title="콘텐츠 GEO" badge="영상 진단" desc="영상 속 나레이션·자막이 AI 답변에 인용되기 좋은 상태인지 진단하고, 인용 기준에 맞춘 후킹 문구와 설명란 텍스트를 제안함" />
              <VideoDiagnosis />
            </div>
          ) : page === 'technical' ? <TechnicalDiagnosis key={quickUrl} initialUrl={quickUrl} /> : <OffsiteDiagnosis />}
        </main>
      )}
    </div>
  );
}
