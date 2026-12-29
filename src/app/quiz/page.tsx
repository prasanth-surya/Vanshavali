import type { Metadata } from "next";
import { getGraph } from "@/lib/graph";
import { buildQuiz } from "@/lib/quiz";
import { Quiz } from "./quiz";

export const metadata: Metadata = {
  title: "Quiz",
  description: "Ten questions from Indian history: who came next, who won, which came first, whose child, which year, who is this.",
};

// The quiz: the whole question bank is built here once; the page picks ten at a time.
export default function QuizPage() {
  return <Quiz quiz={buildQuiz(getGraph())} />;
}
