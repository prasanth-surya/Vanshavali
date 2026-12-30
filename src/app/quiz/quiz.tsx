"use client";

import { ArrowRight, Check, GraduationCap, RotateCcw, X } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Navbar } from "@/components/navbar";
import type { Question, Quiz as QuizData } from "@/lib/quiz";

const ROUND = 10;
const KINDS: { key: Question["kind"]; word: string }[] = [
  { key: "next", word: "Who came next" },
  { key: "winner", word: "Who won" },
  { key: "first", word: "Which came first" },
  { key: "parent", word: "Whose child" },
  { key: "year", word: "Which year" },
  { key: "who", word: "Who is this" },
];

// Ten questions a round, one at a time: tap an answer, see the right one
// and the line to remember, move on. A chapter can be chosen to revise one period.
export function Quiz({ quiz }: { quiz: QuizData }) {
  // ?chapter=mughal (from a tour's last stop) opens on that chapter, where it has enough questions.
  const params = useSearchParams();
  const [chapter, setChapter] = useState<string>(() => {
    const want = params.get("chapter") ? `chapter:${params.get("chapter")}` : null;
    return want && quiz.questions.filter((q) => q.chapter === want).length >= ROUND ? want : "all";
  });
  const [round, setRound] = useState<Question[]>([]);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState<number | null>(null);
  const pool = useMemo(() => quiz.questions.filter((q) => chapter === "all" || q.chapter === chapter), [quiz, chapter]);
  // A fresh round: ten questions, no two of one kind in a row where the pool allows.
  const start = useCallback(() => {
    const xs = pool.slice();
    for (let k = xs.length - 1; k > 0; k--) {
      const j = Math.floor(Math.random() * (k + 1));
      [xs[k], xs[j]] = [xs[j], xs[k]];
    }
    const out: Question[] = [];
    const seen = new Set<string>();
    for (const q of xs) {
      if (out.length >= ROUND) break;
      // One question per person or war, so a round does not repeat itself.
      const key = q.href;
      if (seen.has(key)) continue;
      if (out.length && out[out.length - 1].kind === q.kind && xs.length > ROUND * 3) continue;
      seen.add(key);
      out.push(q);
    }
    setRound(out);
    setI(0);
    setPicked(null);
    setScore(0);
  }, [pool]);
  // The round is drawn in the browser, after the first paint, so the page
  // the server sends and the page the browser shows start out the same.
  useEffect(() => {
    const t = setTimeout(() => {
      start();
      const v = window.localStorage.getItem(`vanshavali-best-${chapter}`);
      setBest(v ? Number(v) : null);
    }, 0);
    return () => clearTimeout(t);
  }, [start, chapter]);
  const q = round[i];
  const done = round.length > 0 && i >= round.length;

  const answer = (k: number) => {
    if (picked !== null) return;
    setPicked(k);
    if (k === q.answer) setScore((s) => s + 1);
  };
  const next = () => {
    setPicked(null);
    setI((n) => n + 1);
    if (i + 1 >= round.length && (best === null || score > best)) {
      window.localStorage.setItem(`vanshavali-best-${chapter}`, `${score}`);
      setBest(score);
    }
  };
  const kindWord = (k: Question["kind"]) => KINDS.find((x) => x.key === k)?.word ?? "";
  const verdict = (s: number) => (s === ROUND ? "Perfect. You know this chapter cold." : s >= 8 ? "Very good. A couple more and it is yours." : s >= 5 ? "Half way there. Read the ones you missed." : "A start. Open the pages and come back.");

  return (
    <>
    <Navbar current="quiz" />
    <main className="mx-auto min-h-dvh w-full max-w-2xl px-3 pt-3 pb-16 sm:px-6">
      <header className="rounded-2xl border border-border bg-card p-4 shadow-[0_8px_24px_-12px_rgb(0_0_0/0.4)]">
        <p className="text-xs text-muted">Vanshavali · the history of India</p>
        <h1 className="mt-0.5 flex items-center gap-2 text-lg font-semibold tracking-tight">
          <GraduationCap className="size-5 text-accent" aria-hidden="true" />
          Quiz
        </h1>
        <label className="mt-3 flex items-center gap-2 text-[13px]">
          <span className="shrink-0 font-semibold text-muted">Chapter</span>
          <select value={chapter} onChange={(e) => setChapter(e.target.value)} className="h-10 min-w-0 flex-1 rounded-xl border border-border bg-bg px-3 text-[13px] font-semibold outline-none focus:border-accent">
            <option value="all">All of Indian history ({quiz.questions.length} questions)</option>
            {quiz.chapters.map((c) => {
              const n = quiz.questions.filter((x) => x.chapter === c.id).length;
              return n >= ROUND ? (
                <option key={c.id} value={c.id}>
                  {c.title} ({n})
                </option>
              ) : null;
            })}
          </select>
        </label>
      </header>

      {!done && q && (
        <section className="mt-3 rounded-2xl border border-border bg-card p-4 sm:p-5">
          <div className="flex items-center justify-between text-[11px] font-bold tracking-wider text-muted uppercase">
            <span>
              Question {i + 1} of {round.length}
            </span>
            <span>{kindWord(q.kind)}</span>
          </div>
          <div className="mt-2 h-1 overflow-hidden rounded-full bg-fg/8">
            <div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${(i / round.length) * 100}%` }} />
          </div>
          <h2 className="mt-4 text-[18px] leading-snug font-bold tracking-tight sm:text-[20px]">{q.q}</h2>
          <ol className="mt-4 grid gap-2">
            {q.options.map((o, k) => {
              const right = k === q.answer;
              const state = picked === null ? "idle" : right ? "right" : k === picked ? "wrong" : "dim";
              const look = state === "idle" ? "border-border bg-bg hover:border-fg/40" : state === "right" ? "border-good bg-good/10" : state === "wrong" ? "border-bad bg-bad/10" : "border-border bg-bg opacity-50";
              return (
                <li key={o}>
                  <button type="button" onClick={() => answer(k)} disabled={picked !== null} className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left text-[15px] font-semibold transition-colors ${look}`}>
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-fg/8 text-[12px] font-bold text-muted">{state === "right" ? <Check className="size-4 text-good" aria-hidden="true" strokeWidth={3} /> : state === "wrong" ? <X className="size-4 text-bad" aria-hidden="true" strokeWidth={3} /> : String.fromCharCode(65 + k)}</span>
                    <span className="min-w-0 flex-1">{o}</span>
                  </button>
                </li>
              );
            })}
          </ol>
          {picked !== null && (
            <div className="mt-4 rounded-xl border border-border bg-bg p-3 text-[14px] leading-snug">
              <p className={`text-[11px] font-bold tracking-wider uppercase ${picked === q.answer ? "text-good" : "text-bad"}`}>{picked === q.answer ? "Right" : "Not quite"}</p>
              <p className="mt-1">{q.why}</p>
              <div className="mt-3 flex items-center justify-between gap-3">
                <Link href={q.href} className="text-[13px] font-semibold text-accent hover:underline underline-offset-4">
                  Read more →
                </Link>
                <button type="button" onClick={next} autoFocus className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-fg px-4 text-[13px] font-semibold text-bg">
                  {i + 1 < round.length ? "Next" : "See my score"}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {done && (
        <section className="mt-3 rounded-2xl border border-border bg-card p-6 text-center">
          <p className="text-[11px] font-bold tracking-wider text-muted uppercase">Your score</p>
          <p className="mt-1 text-6xl font-bold tracking-tight tabular-nums">
            {score}
            <span className="text-2xl text-muted">/{round.length}</span>
          </p>
          <p className="mt-2 text-[15px]">{verdict(score)}</p>
          {best !== null && <p className="mt-1 text-[12px] text-muted">Best so far: {best}/{ROUND}</p>}
          <button type="button" onClick={start} className="mt-5 inline-flex h-11 items-center gap-2 rounded-xl bg-fg px-5 text-[14px] font-semibold text-bg">
            <RotateCcw className="size-4" aria-hidden="true" />
            Another ten
          </button>
        </section>
      )}

      {round.length === 0 && pool.length < ROUND && <p className="mt-3 text-center text-[13px] text-muted">Not enough questions for this chapter yet.</p>}
    </main>
    </>
  );
}
