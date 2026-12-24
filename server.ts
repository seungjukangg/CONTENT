/**
 * GEO 진단 사이트 서버 (Express + Vite)
 * - POST /api/video-diagnose : 영상 파일 또는 YouTube URL → Gemini 분석 → 점수 계산 후 반환
 * - API 키는 코드에 적지 않음. Secrets의 MY_GEMINI_KEY(직접 넣은 키)를 먼저 쓰고, 없으면 AI Studio가 넣어 주는 GEMINI_API_KEY 사용
 */
import express from 'express';
import multer from 'multer';
import os from 'os';
import path from 'path';
import fs from 'fs/promises';
import { randomUUID } from 'crypto';
import { GoogleGenAI, Type, createPartFromUri } from '@google/genai';
import { buildPrompt, postProcess, DiagnoseInput, Platform, RawResult } from './src/geoCriteria';
import { runTechnicalDiagnosis } from './technical';
import { createStore, cleanProject, cleanRun, storeReason } from './offsiteStore';
import { runPresence } from './presence';

const PORT = Number(process.env.PORT) || 3000;
const geminiKey = () => (process.env.MY_GEMINI_KEY || process.env.GEMINI_API_KEY || '').trim();
const keySource = () => (process.env.MY_GEMINI_KEY ? 'MY_GEMINI_KEY' : 'GEMINI_API_KEY');
// 첫 번째 모델이 막히면(모델 없음·권한 없음·무료 한도 0) 다음 모델로 자동 전환
const MODELS = [...new Set([process.env.GEMINI_MODEL, 'gemini-3.6-flash', 'gemini-3.5-flash', 'gemini-3.1-flash-lite', 'gemini-2.5-flash'].filter(Boolean) as string[])];
let MODEL = MODELS[0];
const isModelProblem = (msg: string) => /NOT_FOUND|not found|404|PERMISSION_DENIED|403|RESOURCE_EXHAUSTED|429|quota|limit: 0|not supported|unavailable|503/i.test(msg);

const upload = multer({
  dest: os.tmpdir(),
  limits: { fileSize: 200 * 1024 * 1024 }, // 200MB
});

/* ---------- Gemini 응답 형식 (JSON 고정) ---------- */
const str = { type: Type.STRING };
const int = { type: Type.INTEGER };
const evidence = { type: Type.OBJECT, properties: { time: str, quote: str }, required: ['time', 'quote'] };

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    transcript: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: { start: str, source: { type: Type.STRING, enum: ['나레이션', '화면자막', '둘다'] }, text: str },
        required: ['start', 'source', 'text'],
      },
    },
    hook: {
      type: Type.OBJECT,
      properties: {
        timeRange: str,
        text: str,
        problems: { type: Type.ARRAY, items: str },
        improved: {
          type: Type.ARRAY,
          items: { type: Type.OBJECT, properties: { text: str, whatChanged: str }, required: ['text', 'whatChanged'] },
        },
      },
      required: ['timeRange', 'text', 'problems', 'improved'],
    },
    criteria: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: { code: str, score: int, evidence: { type: Type.ARRAY, items: evidence }, reason: str, fix: str },
        required: ['code', 'score', 'evidence', 'reason', 'fix'],
      },
    },
    questionCoverage: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: { question: str, score: int, time: str, note: str },
        required: ['question', 'score', 'time', 'note'],
      },
    },
    kbfCoverage: {
      type: Type.ARRAY,
      items: { type: Type.OBJECT, properties: { kbf: str, score: int, note: str }, required: ['kbf', 'score', 'note'] },
    },
    rewrites: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: { time: str, original: str, issues: { type: Type.ARRAY, items: str }, rewritten: str },
        required: ['time', 'original', 'issues', 'rewritten'],
      },
    },
    textPackage: {
      type: Type.OBJECT,
      properties: {
        title: str,
        descriptionLead: str,
        chapters: {
          type: Type.ARRAY,
          items: { type: Type.OBJECT, properties: { time: str, title: str }, required: ['time', 'title'] },
        },
        faq: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { q: str, a: str }, required: ['q', 'a'] } },
      },
      required: ['title', 'descriptionLead', 'chapters', 'faq'],
    },
  },
  required: ['transcript', 'hook', 'criteria', 'questionCoverage', 'kbfCoverage', 'rewrites', 'textPackage'],
};

/* ---------- 입력값 정리 ---------- */
const PLATFORMS: Platform[] = ['youtube_long', 'youtube_shorts', 'reels', 'tiktok', 'other'];
const lines = (v: unknown) =>
  String(v ?? '')
    .split(/\n|,/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 8);

function readInput(body: Record<string, unknown>): DiagnoseInput {
  const platform = PLATFORMS.includes(body.platform as Platform) ? (body.platform as Platform) : 'other';
  return {
    brand: String(body.brand ?? '').trim(),
    product: String(body.product ?? '').trim(),
    category: String(body.category ?? '').trim(),
    questions: lines(body.questions),
    kbfs: lines(body.kbfs),
    platform,
  };
}

/* ---------- Gemini 호출 ---------- */
async function analyzeWithGemini(input: DiagnoseInput, file?: Express.Multer.File, youtubeUrl?: string): Promise<RawResult> {
  if (!geminiKey()) throw new Error('Gemini API 키가 없습니다. Secrets에 MY_GEMINI_KEY를 추가하세요.');
  const ai = new GoogleGenAI({ apiKey: geminiKey() });

  let uploadedName: string | undefined;
  try {
    let videoPart;
    if (file) {
      // 1) Gemini Files API에 업로드 → 2) 처리 완료(ACTIVE)까지 대기
      let uploaded = await ai.files.upload({ file: file.path, config: { mimeType: file.mimetype } });
      uploadedName = uploaded.name;
      const started = Date.now();
      while (String(uploaded.state) === 'PROCESSING') {
        if (Date.now() - started > 180_000) throw new Error('영상 처리 시간이 3분을 넘었습니다.');
        await new Promise((r) => setTimeout(r, 4000));
        uploaded = await ai.files.get({ name: uploaded.name! });
      }
      if (String(uploaded.state) === 'FAILED') throw new Error('Gemini가 영상을 처리하지 못했습니다.');
      videoPart = createPartFromUri(uploaded.uri!, uploaded.mimeType!);
    } else {
      videoPart = { fileData: { fileUri: youtubeUrl! } }; // 공개 YouTube 영상만 가능
    }

    const tried: string[] = [];
    for (const model of [MODEL, ...MODELS.filter((m) => m !== MODEL)]) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: [{ role: 'user', parts: [videoPart, { text: buildPrompt(input) }] }],
          config: { responseMimeType: 'application/json', responseSchema: RESPONSE_SCHEMA, temperature: 0.2 },
        });
        MODEL = model; // 성공한 모델을 다음부터 먼저 사용
        return JSON.parse(response.text ?? '{}') as RawResult;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        tried.push(`${model}: ${msg.slice(0, 160)}`);
        if (!isModelProblem(msg)) throw err;
      }
    }
    throw new Error(`사용 가능한 Gemini 모델이 없습니다. ${tried.join(' / ')}`);
  } finally {
    // 업로드한 영상은 분석 후 바로 삭제
    if (uploadedName) await ai.files.delete({ name: uploadedName }).catch(() => {});
  }
}

/* ---------- 서버 ---------- */
async function main() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // 영상 진단: 분석이 1~3분 걸려 중간 프록시가 연결을 끊는 문제를 막기 위해
  // 요청을 받으면 작업 번호만 바로 돌려주고, 화면이 몇 초마다 결과를 확인하는 방식
  type Job = { status: 'running' | 'done' | 'error'; result?: unknown; error?: string; createdAt: number };
  const jobs = new Map<string, Job>();
  const cleanJobs = () => { const now = Date.now(); for (const [id, j] of jobs) if (now - j.createdAt > 3_600_000) jobs.delete(id); };

  app.post('/api/video-diagnose', upload.single('video'), async (req, res) => {
    const file = req.file;
    const input = readInput(req.body ?? {});
    const youtubeUrl = String(req.body?.youtubeUrl ?? '').trim();
    if (!file && !/^https:\/\/(www\.)?(youtube\.com|youtu\.be)\//.test(youtubeUrl)) {
      return res.status(400).json({ error: '영상 파일을 올리거나 YouTube 주소를 입력하세요.' });
    }
    if (file && !file.mimetype.startsWith('video/')) {
      await fs.unlink(file.path).catch(() => {});
      return res.status(400).json({ error: '영상 파일만 올릴 수 있습니다.' });
    }
    cleanJobs();
    const id = randomUUID();
    const job: Job = { status: 'running', createdAt: Date.now() };
    jobs.set(id, job);
    res.status(202).json({ jobId: id });

    // 응답을 보낸 뒤 백그라운드에서 분석
    (async () => {
      try {
        const raw = await analyzeWithGemini(input, file, youtubeUrl);
        job.result = postProcess(raw, input, MODEL);
        job.status = 'done';
      } catch (err) {
        console.error(err);
        job.status = 'error';
        const msg = err instanceof Error ? err.message : String(err);
        job.error = /fetch failed|ENOTFOUND|ECONNRESET|ETIMEDOUT/i.test(msg) ? `Gemini 서버에 연결하지 못했습니다 (${msg}). 잠시 후 다시 시도하세요.`
          : /API key not valid|PERMISSION_DENIED|API_KEY/i.test(msg) ? `Gemini가 API 키를 거부했습니다 (사용 중인 키: ${keySource()}). aistudio.google.com/apikey에서 새 키를 만들어 Secrets의 MY_GEMINI_KEY에 넣으세요.`
          : /quota|RESOURCE_EXHAUSTED|429/i.test(msg) ? 'Gemini 무료 사용량을 초과했습니다. 1분 뒤 또는 내일 다시 시도하세요.'
          : /INVALID_ARGUMENT|not supported|private/i.test(msg) && youtubeUrl ? 'YouTube 영상을 읽지 못했습니다. 공개 영상인지, 주소가 맞는지 확인하세요 (비공개·일부공개·연령 제한 영상은 불가).'
          : msg;
        if (job.error !== msg) job.error += ` [원문: ${msg.slice(0, 300)}]`;
      } finally {
        if (file) await fs.unlink(file.path).catch(() => {});
      }
    })();
  });

  app.get('/api/video-diagnose/:id', (req, res) => {
    const job = jobs.get(String(req.params.id));
    if (!job) return res.status(404).json({ error: '작업을 찾을 수 없습니다. 서버가 재시작됐을 수 있으니 다시 진단해 주세요.' });
    res.json({ status: job.status, result: job.result, error: job.error });
  });

  // 테크니컬 GEO: URL을 받아 AI 크롤러 관점 점검 (Gemini 미사용)
  app.post('/api/technical-diagnose', async (req, res) => {
    const url = String(req.body?.url ?? '').trim();
    if (!url) return res.status(400).json({ error: 'URL을 입력하세요.' });
    try {
      res.json(await runTechnicalDiagnosis(url));
    } catch (err) {
      console.error(err);
      res.status(400).json({ error: err instanceof Error ? err.message : '진단 중 오류가 발생했습니다.' });
    }
  });

  // 오프사이트 GEO: 프로젝트·측정 저장 (Supabase 또는 메모리)
  const store = await createStore();
  const wrap = (fn: (req: express.Request, res: express.Response) => Promise<unknown>) =>
    async (req: express.Request, res: express.Response) => {
      try {
        await fn(req, res);
      } catch (err) {
        console.error(err);
        res.status(400).json({ error: err instanceof Error ? err.message : '처리 중 오류가 발생했습니다.' });
      }
    };
  app.get('/api/offsite/status', (_req, res) => res.json({ db: store.kind, reason: store.kind === 'memory' ? storeReason : '' }));

  // 상태 점검 페이지: 각 외부 API가 실제로 응답하는지 확인 (주소창에 /status)
  app.get('/status', async (_req, res) => {
    const rows: [string, boolean, string][] = [];
    const t = (ms: number) => AbortSignal.timeout(ms);
    // Gemini
    if (!geminiKey()) rows.push(['Gemini (콘텐츠 GEO)', false, 'Gemini 키 없음 (MY_GEMINI_KEY, GEMINI_API_KEY 모두 없음)']);
    else {
      const ai = new GoogleGenAI({ apiKey: geminiKey() });
      rows.push(['Gemini 키 출처', true, keySource()]);
      for (const m of MODELS) {
        try {
          const r = await ai.models.generateContent({ model: m, contents: '1+1=? 숫자만', config: { abortSignal: t(20_000) } });
          rows.push([`Gemini · ${m}`, true, `응답: ${(r.text ?? '').trim().slice(0, 20)}`]);
        } catch (e) { rows.push([`Gemini · ${m}`, false, (e instanceof Error ? e.message : String(e)).slice(0, 300)]); }
      }
    }
    // YouTube
    const yk = process.env.YOUTUBE_API_KEY;
    if (!yk) rows.push(['YouTube Data API (오프사이트)', false, 'YOUTUBE_API_KEY 없음']);
    else {
      try {
        const r = await fetch(`https://www.googleapis.com/youtube/v3/videos?part=id&id=dQw4w9WgXcQ&key=${encodeURIComponent(yk)}`, { signal: t(10_000) });
        const body = await r.text();
        rows.push(['YouTube Data API (오프사이트)', r.ok, r.ok ? '정상' : `${r.status} ${body.slice(0, 300)}`]);
      } catch (e) { rows.push(['YouTube Data API (오프사이트)', false, String(e).slice(0, 200)]); }
    }
    // 위키백과·뉴스
    for (const [name, url] of [['위키백과 API (오프사이트)', 'https://ko.wikipedia.org/w/api.php?action=query&format=json&titles=%EC%82%BC%EC%84%B1%EC%A0%84%EC%9E%90'], ['GDELT 뉴스 API (오프사이트)', 'https://api.gdeltproject.org/api/v2/doc/doc?mode=artlist&format=json&maxrecords=1&timespan=1week&query=samsung']] as const) {
      try {
        const r = await fetch(url, { signal: t(15_000), headers: { 'User-Agent': 'GEO-diagnosis/1.0' } });
        rows.push([name, r.ok, r.ok ? '정상' : `${r.status}`]);
      } catch (e) { rows.push([name, false, String(e).slice(0, 200)]); }
    }
    rows.push(['저장소 (Supabase)', store.kind === 'supabase', store.kind === 'supabase' ? 'Supabase 연결됨' : `임시 저장(메모리) 사용 중 — ${storeReason || '원인 미상'}`]);
    const esc = (x: string) => x.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
    res.type('html').send(`<!doctype html><meta charset="utf-8"><title>상태 점검</title><body style="background:#000;color:#eee;font-family:sans-serif;padding:32px"><h2>GEO 진단 사이트 상태 점검</h2><table style="border-collapse:collapse;font-size:14px">${rows.map(([n, ok, d]) => `<tr><td style="padding:8px 16px 8px 0;white-space:nowrap">${ok ? '✅' : '❌'} ${esc(n)}</td><td style="padding:8px 0;color:${ok ? '#9f9' : '#f9a'}">${esc(d)}</td></tr>`).join('')}</table><p style="color:#888;font-size:12px">현재 영상 분석 모델: ${esc(MODEL)} · 이 화면을 캡처해서 보내면 원인을 바로 알 수 있음</p></body>`);
  });
  app.get('/api/offsite/projects', wrap(async (_req, res) => res.json(await store.listProjects())));
  app.post('/api/offsite/projects', wrap(async (req, res) => res.json(await store.saveProject(cleanProject(req.body ?? {})))));
  app.delete('/api/offsite/projects/:id', wrap(async (req, res) => { await store.deleteProject(String(req.params.id)); res.json({ ok: true }); }));
  app.get('/api/offsite/projects/:id/runs', wrap(async (req, res) => res.json(await store.listRuns(String(req.params.id)))));
  app.post('/api/offsite/projects/:id/runs', wrap(async (req, res) => res.json(await store.addRun(String(req.params.id), cleanRun(req.body ?? {})))));
  app.get('/api/offsite/projects/:id/presence', wrap(async (req, res) => res.json(await store.listPresence(String(req.params.id)))));
  // 자동 진단은 최대 1~2분 걸려 중간 서버가 연결을 끊을 수 있으므로, 작업 번호를 먼저 돌려주고 화면이 결과를 확인하는 방식
  const presenceJobs = new Map<string, { status: 'running' | 'done' | 'error'; result?: unknown; error?: string; createdAt: number }>();
  app.post('/api/offsite/projects/:id/presence', wrap(async (req, res) => {
    const project = (await store.listProjects()).find((p) => p.id === String(req.params.id));
    if (!project) throw new Error('프로젝트를 찾을 수 없습니다. 새로고침 후 프로젝트를 다시 만들어 주세요.');
    const id = randomUUID();
    const job: { status: 'running' | 'done' | 'error'; result?: unknown; error?: string; createdAt: number } = { status: 'running', createdAt: Date.now() };
    presenceJobs.set(id, job);
    for (const [k, j] of presenceJobs) if (Date.now() - j.createdAt > 3_600_000) presenceJobs.delete(k);
    res.status(202).json({ jobId: id });
    (async () => {
      try {
        job.result = await store.addPresence(await runPresence(project));
        job.status = 'done';
      } catch (err) {
        job.status = 'error';
        job.error = err instanceof Error ? err.message : String(err);
      }
    })();
  }));
  app.get('/api/offsite/presence-jobs/:id', (req, res) => {
    const job = presenceJobs.get(String(req.params.id));
    if (!job) return res.status(404).json({ error: '진단 작업을 찾을 수 없습니다 (서버가 재시작됨). 다시 실행해 주세요.' });
    res.json({ status: job.status, result: job.result, error: job.error });
  });
  app.get('/api/offsite/presence-status', (_req, res) => res.json({ youtube: !!process.env.YOUTUBE_API_KEY }));
  app.delete('/api/offsite/runs/:id', wrap(async (req, res) => { await store.deleteRun(String(req.params.id)); res.json({ ok: true }); }));

  if (process.env.NODE_ENV !== 'production') {
    const { createServer } = await import('vite');
    const vite = await createServer({ server: { middlewareMode: true }, appType: 'spa' });
    app.use(vite.middlewares);
  } else {
    const dist = path.join(process.cwd(), 'dist');
    app.use(express.static(dist));
    app.use((_req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  app.listen(PORT, '0.0.0.0', () => console.log(`GEO 진단 서버 실행: http://localhost:${PORT} (models: ${MODELS.join(', ')})`));
}

main();
