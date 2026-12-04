/**
 * 공통 화면 요소 — 카드, 용어 설명, "먼저 고칠 것" 총평, 페이지 제목
 * 색은 index.html의 tailwind.config에 정의된 이름(ink, brand, navy 등)을 사용
 */
import React from 'react';
import { HelpCircle, ArrowRight } from 'lucide-react';

/* ---------------- 구역(카드 대신 상단 주황 선으로 구분) ---------------- */

export function Card({ title, children, right, className = '' }: {
  title?: React.ReactNode; icon?: React.ReactNode; children: React.ReactNode; right?: React.ReactNode; className?: string;
}) {
  return (
    <section className={`border-t-2 border-brand pt-5 space-y-5 min-w-0 ${className}`}>
      {(title || right) && (
        <div className="flex items-center justify-between gap-2">
          {title && <h3 className="text-ink text-[19px] font-bold tracking-tight flex items-center gap-2.5"><span aria-hidden className="w-2 h-2 bg-brand shrink-0" />{title}</h3>}
          {right}
        </div>
      )}
      {children}
    </section>
  );
}

/* ---------------- 페이지 제목 ---------------- */

export function PageHeader({ title, badge, desc }: { title: string; badge?: string; desc: string }) {
  return (
    <div className="relative isolate pb-8 mb-2 border-b border-ink">
      {/* 배경 사진: 상단 메뉴 바로 아래부터 첫 번째 분홍 구분선까지. 흑백, 투명도 50% + 핑크 타원 장식 */}
      <div aria-hidden className="absolute inset-x-0 -top-14 -bottom-[57px] -z-10 overflow-hidden pointer-events-none">
        <img src="/page-hero.jpg" alt="" className="w-full h-full object-cover object-center grayscale opacity-50" />
        <div className="absolute inset-0 bg-gradient-to-r from-night/80 via-night/30 to-transparent" />
        <div className="hidden md:block absolute right-12 top-[92px] w-[280px] h-[120px] rounded-[50%] border-2 border-brand/80" />
        <div className="hidden md:block absolute right-[326px] top-[146px] w-3 h-3 rounded-full bg-brand" />
      </div>
      {badge && <p className="text-brand text-sm font-bold mb-3">{badge}</p>}
      <h1 className="text-[34px] font-bold tracking-tight text-ink leading-tight">{title}<span className="text-brand">.</span></h1>
      <p className="mt-3 text-[15px] text-ink2">{desc}</p>
    </div>
  );
}

/* ---------------- 용어 설명 ---------------- */

export const GLOSSARY: Record<string, string> = {
  'robots.txt': '사이트가 어떤 봇의 접근을 허용·차단하는지 적어 둔 파일',
  '크롤러': '웹페이지를 자동으로 수집하는 프로그램. ChatGPT의 GPTBot, Claude의 ClaudeBot 등',
  'JavaScript 렌더링': '화면 내용을 JavaScript 실행 후에 그리는 방식. AI 크롤러 대부분은 JavaScript를 실행하지 않아 이 내용을 읽지 못함',
  WAF: '웹 방화벽. 악성 접속을 막는 보안 설정이 AI 봇까지 막는 경우가 있음',
  TTFB: '서버가 첫 응답을 보내기까지 걸린 시간',
  noindex: '검색 결과에서 이 페이지를 빼 달라는 표시',
  canonical: '같은 내용의 주소가 여러 개일 때 대표 주소를 지정하는 표시',
  '사이트맵': '사이트의 페이지 목록을 담은 파일(sitemap.xml). 검색엔진이 페이지를 빠짐없이 찾는 데 쓰임',
  hreflang: '국가·언어별 페이지를 서로 연결하는 표시',
  'JSON-LD': '페이지 정보(회사명, 제품, 가격 등)를 기계가 읽는 형식으로 적은 코드',
  Schema: '구조화 데이터에 쓰는 표준 항목 체계(schema.org). 예시로 Organization, Product',
  '메타 설명·OG': '검색 결과와 링크 공유 시 보이는 페이지 제목·요약 문장',
  'llms.txt': 'AI용 사이트 안내 파일. 주요 AI 엔진이 실제로 쓰는지는 공식 확인되지 않음',
  '신뢰구간': '측정을 반복했을 때 실제 값이 들어 있을 것으로 보는 범위. 측정 수가 적을수록 넓어짐',
  Owned: '자사가 운영하는 사이트·채널',
  Earned: '언론·전문지처럼 제3자가 다룬 콘텐츠',
  'Third-party': '리뷰·판매·비교 플랫폼',
  UGC: '사용자가 만든 콘텐츠. 커뮤니티 글, 블로그, YouTube 영상 등',
  '지식베이스': '위키백과·나무위키처럼 개념·기업 정보를 정리한 사이트',
  '롱폼': '3분을 넘는 영상. AI 영상 인용은 대부분 YouTube 롱폼에서 발생',
  '위키데이터': '위키백과의 정보를 기계가 읽는 형식으로 모아 둔 데이터베이스',
  GDELT: '전 세계 뉴스 기사를 모아 공개하는 데이터베이스',
  KBF: '구매 결정 요인. 소비자가 제품을 고를 때 실제로 비교하는 기준(가격, 소음, 내구성 등)',
  '소비자 프롬프트': '소비자가 ChatGPT·Gemini 등에 실제로 입력할 법한 질문',
  GEO: '생성형 AI 검색 최적화. ChatGPT·Gemini 등의 답변에 우리 회사가 언급·인용되도록 개선하는 일',
};

export function Term({ k, children }: { k: string; children?: React.ReactNode }) {
  const text = GLOSSARY[k];
  return (
    <span className="inline-flex items-center gap-1">
      {children ?? k}
      {text && (
        <span className="relative group inline-flex align-middle">
          <HelpCircle size={13} className="text-faint group-hover:text-brand cursor-help" />
          <span className="pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-[calc(100%+6px)] z-30 w-64 rounded-[3px] bg-paper2 border border-brand/60 text-ink text-xs font-normal leading-relaxed px-3 py-2 shadow-lg opacity-0 group-hover:opacity-100 transition-opacity">
            <b className="block mb-0.5">{k}</b>{text}
          </span>
        </span>
      )}
    </span>
  );
}

/* ---------------- 총평: 가장 먼저 고칠 것 ---------------- */

export interface Fix { title: string; why?: string; action?: string; tag?: string }

export function TopFixes({ items, empty = '먼저 고칠 항목 없음 — 아래 세부 결과를 확인', stacked = false }: { items: Fix[]; empty?: string; stacked?: boolean }) {
  return (
    <section className={`grid gap-8 py-2 ${stacked ? '' : 'lg:grid-cols-[220px_1fr]'}`}>
      <div>
        <h3 className="text-[26px] font-bold leading-snug tracking-tight">가장 <span className="text-brand">먼저</span>{stacked ? ' ' : <br />}고칠 것</h3>
        <p className="mt-3 text-sm text-mute font-light">우선순위 순 · 세부 근거는 아래 결과</p>
      </div>
      {items.length === 0 ? <p className="border-t-2 border-brand pt-5 text-[15px] text-sub">{empty}</p> : (
        <ol className="grid md:grid-cols-3 gap-8">
          {items.slice(0, 3).map((f, i) => (
            <li key={i} className="border-t-2 border-brand pt-5 space-y-2.5">
              <div className="flex items-baseline gap-2">
                <span className="text-brand font-display font-extrabold text-2xl leading-none">{String(i + 1).padStart(2, '0')}</span>
                {f.tag && <span className="text-xs text-mute">{f.tag}</span>}
              </div>
              <div className="text-[17px] font-bold leading-snug text-ink">{f.title}</div>
              {f.why && <div className="text-[13px] text-sub font-light leading-relaxed">{f.why}</div>}
              {f.action && <div className="text-[14px] text-ink leading-relaxed flex gap-1">{f.action}<ArrowRight size={14} className="shrink-0 mt-1 text-brand" /></div>}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/** "문제 → 조치" 형태 문장을 제목과 조치로 분리 */
export function splitArrow(text: string): { title: string; action?: string } {
  const i = text.indexOf('→');
  return i < 0 ? { title: text } : { title: text.slice(0, i).trim(), action: text.slice(i + 1).trim() };
}
