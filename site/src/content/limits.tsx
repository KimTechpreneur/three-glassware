import type { ReactNode } from "react";
import { REPO } from "@/lib/base.ts";
import { GUIDES } from "./guides.ts";

const link = "underline underline-offset-4 hover:text-ink";

/** What people ask before they start. The first one is open, because limits are worth knowing early. */
export const ANSWERS: { question: string; answer: ReactNode }[] = [
  {
    question: "What it does not do",
    answer: (
      <ul className="grid gap-3">
        <li>Everything flows like water. Honey and oil are not modelled.</li>
        <li>What misses the glass is counted and gone. It does not make a puddle.</li>
        <li>It needs <code>WebGLRenderer</code>. <code>WebGPURenderer</code> is not supported.</li>
        <li>It is a model for teaching and for games. Do not plan or measure real laboratory work with it.</li>
      </ul>
    ),
  },
  { question: "Is it free?", answer: "Yes. The license is MIT, so you may use it at school, at work and in things you sell." },
  { question: "How big is it?", answer: <>The first example adds about 19&nbsp;kB to your page, compressed. All items, equipment and effects together come to about 61&nbsp;kB, and your page loads the ones that it uses. Three.js comes on top.</> },
  { question: "Which Three.js do I need?", answer: "Version 0.160 or newer." },
  { question: "mL or cm³?", answer: <>Both. They are the same volume, so <code>volume = 100</code> means 100&nbsp;mL and 100&nbsp;cm³.</> },
  { question: "Can I use it without a page?", answer: "Yes. Volumes, levels, flow and pH also work on a server, in a worker and in tests." },
  {
    question: "Can I add an item?",
    answer: <>Please do. Most of the work is an <a href={GUIDES.own.href} className={link}>outline of the glass</a>, and the <a href={`${REPO}/blob/main/CONTRIBUTING.md`} className={link}>contributing guide</a> goes through it step by step.</>,
  },
];
