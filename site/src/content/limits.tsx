import type { ReactNode } from "react";

/** What people ask before they start. The first one is open, because limits are worth knowing early. */
export const ANSWERS: { question: string; answer: ReactNode }[] = [
  {
    question: "What it does not do",
    answer: (
      <ul className="grid gap-3">
        <li>It moves liquid from glass to glass. It does not splash over the table or run down the outside.</li>
        <li>It needs <code>WebGLRenderer</code>. <code>WebGPURenderer</code> is not supported.</li>
        <li>It is made for teaching and for games. Do not measure a real experiment with it.</li>
      </ul>
    ),
  },
  { question: "Is it free?", answer: "Yes. The license is MIT, so you may use it at school, at work and in things you sell." },
  { question: "Which Three.js do I need?", answer: "Version 0.160 or newer." },
  { question: "mL or cm³?", answer: <>Both. They are the same volume, so <code>volume = 100</code> means 100&nbsp;mL and 100&nbsp;cm³.</> },
  { question: "Can I add an item?", answer: "Please do. Most of the work is an outline of the glass, and the contributing guide goes through it step by step." },
];
