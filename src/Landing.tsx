import React, { useState } from 'react';
import { ChevronRight, Video, Globe2, Newspaper, MessageSquareText } from 'lucide-react';

export type Page = 'home' | 'content' | 'technical' | 'offsite';

const DIAGNOSES: { id: Page; title: string; input: string; items: string[] }[] = [
  { id: 'content', title: '콘텐츠 GEO', input: '영상 파일·YouTube 주소', items: ['영상 문장 AI 인용 준비도', 'AI 인용 기준 후킹 문구', '설명란·FAQ 텍스트 생성'] },
  { id: 'technical', title: '테크니컬 GEO', input: '웹사이트 주소', items: ['AI 크롤러가 보는 본문', 'AI 봇 차단 여부', '색인·구조화 데이터 점검'] },
  { id: 'offsite', title: '오프사이트 GEO', input: '브랜드명·경쟁사', items: ['YouTube·위키·뉴스 점유율', 'AI 답변 인용 출처 집계', '공략 우선순위 도메인'] },
];

const FACTS = [
  { num: '대부분', text: 'ChatGPT·Claude·Perplexity 크롤러는 JavaScript를 실행하지 않음. 화면에 보이는 내용도 AI에게는 빈 페이지일 수 있음', src: 'Vercel·MERJ 크롤러 로그 분석' },
  { num: '94%', text: 'AI 답변에 인용되는 영상 중 YouTube 롱폼의 비중. 쇼츠·릴스는 거의 인용되지 않음', src: '5WPR AI Video Citation Index 2026' },
  { num: '25.7%', text: 'AI가 인용한 콘텐츠가 일반 검색 결과보다 평균적으로 더 최신인 정도', src: 'Ahrefs, 인용 1,697.5만 건 분석' },
];

const TERMS = [
  { t: 'GEO란?', d: 'ChatGPT·Gemini 등 AI 답변에 우리 회사가 언급·인용되도록 개선하는 일' },
  { t: 'AI 크롤러란?', d: 'AI 서비스가 웹페이지를 수집하는 프로그램 (GPTBot, ClaudeBot 등)' },
  { t: '인용 출처란?', d: 'AI 답변 아래에 링크로 달리는 근거 사이트' },
];

/** 타원 안 흑백 화면 그림 (사진 대신 직접 그린 AI 답변 화면) */
function AnswerMock() {
  return (
    <div className="absolute inset-0 grayscale">
      <div className="absolute inset-0 bg-gradient-to-br from-[#7a7a7a] via-[#3d3d3d] to-[#111]" />
      <div className="absolute left-[14%] top-[12%] w-[44%] h-[80%] bg-[#b9b9b9] shadow-2xl rotate-[-6deg] p-[2.5%] space-y-[4%] opacity-90">
        <div className="ml-auto w-[60%] bg-[#8f8f8f] p-3 space-y-1.5"><div className="h-2 bg-[#5f5f5f] w-full" /><div className="h-2 bg-[#5f5f5f] w-2/3" /></div>
        {[100, 92, 96, 70, 88, 64].map((w, i) => <div key={i} className="h-2 bg-[#7d7d7d]" style={{ width: `${w}%` }} />)}
        <div className="flex gap-2">{[1, 2, 3].map((n) => <span key={n} className="w-12 h-4 rounded-full border border-[#666]" />)}</div>
      </div>
      <div className="absolute right-[12%] top-[20%] w-[34%] h-[70%] bg-[#9c9c9c] shadow-2xl rotate-[5deg] p-[2.5%] space-y-[5%] opacity-80">
        {[80, 100, 60, 90, 75].map((w, i) => <div key={i} className="h-2 bg-[#6a6a6a]" style={{ width: `${w}%` }} />)}
      </div>
      <svg className="absolute inset-0 w-full h-full opacity-40 mix-blend-multiply" aria-hidden>
        <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch" /></filter>
        <rect width="100%" height="100%" filter="url(#grain)" />
      </svg>
    </div>
  );
}

function Row({ title, sub, children }: { title: React.ReactNode; sub?: string; children: React.ReactNode }) {
  return (
    <div className="grid md:grid-cols-[190px_1fr] gap-8 py-14 border-b border-line last:border-b-0">
      <div>
        <h2 className="text-[24px] font-bold leading-snug tracking-tight">{title}</h2>
        {sub && <p className="mt-3 text-sm text-mute font-light leading-relaxed">{sub}</p>}
      </div>
      {children}
    </div>
  );
}

function HeroImage() {
  const [ok, setOk] = useState(true);
  if (!ok) return <AnswerMock />;
  return (
    <div className="absolute inset-0">
      <img src="/hero.jpg" alt="" onError={() => setOk(false)}
        className="absolute inset-0 w-full h-full object-cover grayscale-[0.4] opacity-80" />
      <svg className="absolute inset-0 w-full h-full opacity-15 mix-blend-overlay" aria-hidden>
        <filter id="grain2"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch" /></filter>
        <rect width="100%" height="100%" filter="url(#grain2)" />
      </svg>
    </div>
  );
}

export default function Landing({ go, quick }: { go: (p: Page) => void; quick: (url: string) => void }) {
  const [url, setUrl] = useState('');

  return (
    <div className="bg-night">
      {/* ===== 히어로 ===== */}
      <section className="bg-night text-white -mt-[72px] pt-[72px]">
        <div className="max-w-[1240px] mx-auto px-6 pt-8 pb-40">
          <div className="relative">
            <div className="relative aspect-[2.2/1] rounded-[50%] overflow-hidden border border-brand">
              <HeroImage />
            </div>
            <h1 className="absolute inset-0 flex flex-col items-center justify-center text-center text-brand font-display font-extrabold lowercase leading-[0.95] tracking-[-0.03em] pointer-events-none select-none text-[clamp(38px,6.8vw,104px)]">
              <span>diagnose</span>
              <span>the current status</span>
              <span>of <span className="normal-case">AI</span> citations</span>
            </h1>
          </div>
        </div>
      </section>

      {/* ===== 본문 + 빠른 진단 패널 ===== */}
      <div className="max-w-[1240px] mx-auto px-6 grid lg:grid-cols-[1fr_320px] gap-14">
        <div className="pt-6">
          <Row title={<>진단 3종<br />한눈에 보기</>} sub="AI가 읽을 수 있는지, 인용할 내용이 있는지, 외부에서 다뤄지는지 세 방향으로 진단">
            <div className="grid sm:grid-cols-3 gap-8">
              {DIAGNOSES.map((d) => (
                <div key={d.id} className="border-t-2 border-brand pt-5">
                  <button onClick={() => go(d.id)} className="text-[20px] font-bold tracking-tight hover:text-brand">{d.title}</button>
                  <p className="mt-1 text-xs text-mute font-light">입력: {d.input}</p>
                  <ul className="mt-5 space-y-2.5">
                    {d.items.map((it) => (
                      <li key={it}><button onClick={() => go(d.id)} className="text-[15px] text-ink2 hover:text-brand flex items-center gap-0.5 text-left">{it}<ChevronRight size={15} /></button></li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </Row>

          <Row title={<>고객은 이제<br />AI에게<br />묻습니다</>}>
            <div className="grid sm:grid-cols-3 gap-8">
              {FACTS.map((f) => (
                <div key={f.src} className="border-t-2 border-brand pt-5">
                  <div className="text-[34px] font-bold tracking-tight leading-none">{f.num}</div>
                  <p className="mt-4 text-[14px] text-ink2 leading-relaxed">{f.text}</p>
                  <p className="mt-3 text-[11px] text-faint font-light">출처: {f.src}</p>
                </div>
              ))}
            </div>
          </Row>

          <Row title={<>진단 결과는<br />이렇게 나옵니다</>}>
            <div className="grid sm:grid-cols-3 gap-8">
              {[
                ['입력', '주소·영상·브랜드명만 입력. 회원가입 없이 바로 사용'],
                ['자동 진단', '공개 연구와 AI 검색 기업의 공식 안내를 기준으로 항목별 판정'],
                ['고칠 것 3가지', '결과 맨 위에 우선순위 3가지를 쉬운 말로 제시. 용어는 물음표로 설명'],
              ].map(([t, d], i) => (
                <div key={t} className="border-t-2 border-brand pt-5">
                  <div className="text-brand font-display font-extrabold text-xl">{String(i + 1).padStart(2, '0')}</div>
                  <div className="mt-2 text-[18px] font-bold">{t}</div>
                  <p className="mt-2 text-[14px] text-sub font-light leading-relaxed">{d}</p>
                </div>
              ))}
            </div>
          </Row>
        </div>

        {/* 빠른 진단 패널 (히어로에 겹쳐 배치) */}
        <aside className="relative z-10 lg:-mt-28 self-start">
          <div className="bg-paper border border-line border-t-2 border-t-brand shadow-[0_2px_24px_rgba(0,0,0,0.6)] p-7">
            <h3 className="text-[22px] font-bold leading-snug tracking-tight">우리 사이트,<br />AI가 읽을 수 있을까요?</h3>
            <form onSubmit={(e) => { e.preventDefault(); if (url.trim()) quick(url.trim()); }} className="mt-5 space-y-2.5">
              <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="사이트 주소 입력"
                className="w-full border border-[#3A3A3A] rounded-[3px] px-4 py-3 text-sm outline-none focus:border-ink" />
              <button className="w-full py-3.5 rounded-[3px] bg-navy text-white text-[15px] font-bold hover:bg-navy2">무료 진단하기</button>
            </form>
            <div className="mt-3 flex justify-between text-xs text-mute">
              <span>회원가입 없음</span><span>비용 0원</span><span>약 1분 소요</span>
            </div>

            <div className="mt-7 grid grid-cols-2 border border-line">
              {[
                { icon: <Video size={20} />, label: '영상 진단', p: 'content' as Page },
                { icon: <Globe2 size={20} />, label: 'URL 진단', p: 'technical' as Page },
                { icon: <Newspaper size={20} />, label: '외부 출처', p: 'offsite' as Page },
                { icon: <MessageSquareText size={20} />, label: 'AI 답변 실측', p: 'offsite' as Page },
              ].map((m, i) => (
                <button key={m.label} onClick={() => go(m.p)}
                  className={`py-5 flex flex-col items-center gap-2 text-xs text-ink2 hover:text-brand ${i % 2 === 0 ? 'border-r border-line' : ''} ${i < 2 ? 'border-b border-line' : ''}`}>
                  <span className="text-ink">{m.icon}</span>{m.label}
                </button>
              ))}
            </div>

            <div className="mt-8">
              <div className="flex items-center justify-between"><h4 className="text-[15px] font-bold">GEO 기초 용어</h4></div>
              <ul className="mt-3 space-y-3">
                {TERMS.map((t) => (
                  <li key={t.t} className="text-[13px]"><div className="font-bold text-ink">{t.t}</div><div className="text-sub font-light leading-relaxed">{t.d}</div></li>
                ))}
              </ul>
            </div>
          </div>
        </aside>
      </div>

      {/* ===== 하단 ===== */}
      <footer className="mt-16 bg-paper border-t border-line">
        <div className="max-w-[1240px] mx-auto px-6 py-10 flex flex-col md:flex-row md:justify-between gap-3 text-xs text-mute font-light">
          <span className="text-ink font-bold text-sm">GEO 진단<span className="text-brand">.</span></span>
          <span>진단 결과는 공개 자료 기준의 참고 정보이며 실제 AI 인용을 보장하지 않음</span>
        </div>
      </footer>
    </div>
  );
}
