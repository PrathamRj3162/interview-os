/**
 * Aptitude question generators, written for Interview OS: parameterised templates that produce fresh questions with
 * worked solutions, so nothing is copied and questions don't repeat. Pure and seeded: the same seed always gives the
 * same question (the server regenerates questions to grade them; answer keys never reach the browser).
 */
import { makeRng, type Rng } from "@/lib/dsa/rng";

export type AptSection = "numerical" | "reasoning" | "verbal";
export type AptQuestion = { topic: string; section: AptSection; q: string; options: string[]; answer: number; solution: string };
type Gen = { topic: string; section: AptSection; label: string; make: (r: Rng) => { q: string; correct: string; wrong: string[]; solution: string } };

const fmt = (n: number) => (Number.isInteger(n) ? n.toLocaleString("en-IN") : n.toLocaleString("en-IN", { maximumFractionDigits: 2 }));
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
const lcm = (a: number, b: number) => (a / gcd(a, b)) * b;
const fact = (n: number): number => (n <= 1 ? 1 : n * fact(n - 1));
const nCr = (n: number, r: number) => Math.round(fact(n) / (fact(r) * fact(n - r)));

/** Builds 4 distinct options (correct + 3 distractors) in a seeded order. */
function finish(r: Rng, topic: string, section: AptSection, x: { q: string; correct: string; wrong: string[]; solution: string }): AptQuestion {
  const wrong = [...new Set(x.wrong.filter((w) => w !== x.correct))];
  let k = 1;
  while (wrong.length < 3) { const extra = /^-?[\d,.]+/.test(x.correct) ? `${fmt(Number(x.correct.replace(/[^\d.-]/g, "")) + k * 7)}${x.correct.replace(/^-?[\d,.]+/, "")}` : `None of these (${k})`; if (extra !== x.correct && !wrong.includes(extra)) wrong.push(extra); k++; }
  const options = r.shuffle([x.correct, ...wrong.slice(0, 3)]);
  return { topic, section, q: x.q, options, answer: options.indexOf(x.correct), solution: x.solution };
}

const NAMES = ["Asha", "Ravi", "Meena", "Kabir", "Zoya", "Arjun", "Ishita", "Dev", "Nisha", "Farhan"];

export const GENERATORS: Gen[] = [
  // ───────────── Numerical ─────────────
  { topic: "percentages", section: "numerical", label: "Percentages", make: (r) => {
    const p = r.pick([10, 12, 15, 20, 25, 30, 40]), base = r.int(4, 40) * 50;
    const v = (base * p) / 100;
    return { q: `What is ${p}% of ${fmt(base)}?`, correct: fmt(v), wrong: [fmt(v * 2), fmt(v / 2), fmt(base - v)], solution: `${p}% of ${fmt(base)} = ${fmt(base)} × ${p}/100 = ${fmt(v)}.` };
  } },
  { topic: "percent-change", section: "numerical", label: "Successive % change", make: (r) => {
    const up = r.pick([10, 20, 25, 50]), down = r.pick([10, 20, 25]), price = r.int(4, 60) * 100;
    const final = Math.round(price * (1 + up / 100) * (1 - down / 100) * 100) / 100;
    const net = Math.round(((1 + up / 100) * (1 - down / 100) - 1) * 10000) / 100;
    const wrongA = price * (1 + (up - down) / 100), wrongB = price * (1 + up / 100), wrongC = final + 100;
    return { q: `An item costs ₹${fmt(price)}. Its price rises by ${up}% and then falls by ${down}%. What is the final price?`, correct: `₹${fmt(final)}`, wrong: [`₹${fmt(wrongA)}`, `₹${fmt(wrongB)}`, `₹${fmt(wrongC)}`], solution: `Multiply the factors: ${fmt(price)} × ${1 + up / 100} × ${1 - down / 100} = ₹${fmt(final)} (a net change of ${net > 0 ? "+" : ""}${fmt(net)}%, not ${up - down}%).` };
  } },
  { topic: "ratio", section: "numerical", label: "Ratio and proportion", make: (r) => {
    const a = r.int(2, 7), b = r.int(2, 9), unit = r.int(5, 40), total = (a + b) * unit;
    return { q: `₹${fmt(total)} is divided between ${NAMES[0]} and ${NAMES[1]} in the ratio ${a}:${b}. How much does ${NAMES[1]} get?`, correct: `₹${fmt(b * unit)}`, wrong: [`₹${fmt(a * unit)}`, `₹${fmt(total / 2)}`, `₹${fmt((b + 1) * unit)}`], solution: `Total parts = ${a} + ${b} = ${a + b}; one part = ${fmt(total)}/${a + b} = ${unit}; ${NAMES[1]} gets ${b} × ${unit} = ₹${fmt(b * unit)}.` };
  } },
  { topic: "averages", section: "numerical", label: "Averages", make: (r) => {
    const n = r.int(4, 8), avg = r.int(20, 60), newVal = avg + r.int(5, 30) * (r.next() < 0.5 ? 1 : -1);
    const newAvg = (avg * n + newVal) / (n + 1);
    return { q: `The average of ${n} numbers is ${avg}. A new number ${newVal} is added. What is the new average?`, correct: fmt(newAvg), wrong: [fmt(avg), fmt((avg + newVal) / 2), fmt(newAvg + 1)], solution: `Sum = ${n} × ${avg} = ${n * avg}; new sum = ${n * avg + newVal}; new average = ${n * avg + newVal}/${n + 1} = ${fmt(newAvg)}.` };
  } },
  { topic: "profit-loss", section: "numerical", label: "Profit and loss", make: (r) => {
    const cp = r.int(10, 80) * 25, p = r.pick([10, 20, 25, 30, 40]), sp = cp * (1 + p / 100);
    return { q: `An item bought for ₹${fmt(cp)} is sold at a ${p}% profit. What is the selling price?`, correct: `₹${fmt(sp)}`, wrong: [`₹${fmt(cp * (1 - p / 100))}`, `₹${fmt(cp + p)}`, `₹${fmt(sp + 50)}`], solution: `SP = CP × (1 + ${p}/100) = ${fmt(cp)} × ${1 + p / 100} = ₹${fmt(sp)}.` };
  } },
  { topic: "discount", section: "numerical", label: "Marked price and discount", make: (r) => {
    const mp = r.int(8, 60) * 50, d = r.pick([10, 15, 20, 25]), sp = mp * (1 - d / 100);
    return { q: `A shirt marked at ₹${fmt(mp)} is sold at a ${d}% discount. What does the customer pay?`, correct: `₹${fmt(sp)}`, wrong: [`₹${fmt(mp - d)}`, `₹${fmt(mp * d / 100)}`, `₹${fmt(sp - 50)}`], solution: `Discount = ${d}% of ${fmt(mp)} = ${fmt(mp * d / 100)}; price paid = ₹${fmt(sp)}.` };
  } },
  { topic: "simple-interest", section: "numerical", label: "Simple interest", make: (r) => {
    const p = r.int(2, 40) * 500, rate = r.int(4, 12), t = r.int(2, 6), si = (p * rate * t) / 100;
    return { q: `What is the simple interest on ₹${fmt(p)} at ${rate}% per year for ${t} years?`, correct: `₹${fmt(si)}`, wrong: [`₹${fmt(si / t)}`, `₹${fmt(p + si)}`, `₹${fmt(si * 1.1)}`], solution: `SI = P × R × T / 100 = ${fmt(p)} × ${rate} × ${t} / 100 = ₹${fmt(si)}.` };
  } },
  { topic: "compound-interest", section: "numerical", label: "Compound interest", make: (r) => {
    const p = r.int(2, 20) * 1000, rate = r.pick([5, 10, 20]), t = r.pick([2, 3]);
    const amt = Math.round(p * Math.pow(1 + rate / 100, t) * 100) / 100, ci = Math.round((amt - p) * 100) / 100;
    return { q: `Find the compound interest on ₹${fmt(p)} at ${rate}% per year, compounded yearly, for ${t} years.`, correct: `₹${fmt(ci)}`, wrong: [`₹${fmt(p * rate * t / 100)}`, `₹${fmt(amt)}`, `₹${fmt(ci + 100)}`], solution: `Amount = ${fmt(p)} × (1 + ${rate}/100)^${t} = ₹${fmt(amt)}; CI = amount − principal = ₹${fmt(ci)}.` };
  } },
  { topic: "speed-distance", section: "numerical", label: "Time, speed and distance", make: (r) => {
    const s = r.pick([36, 45, 54, 60, 72, 90]), t = r.int(2, 6), d = s * t;
    return { q: `A car covers ${fmt(d)} km in ${t} hours. What is its speed in metres per second?`, correct: `${fmt(s * 5 / 18)} m/s`, wrong: [`${fmt(s)} m/s`, `${fmt(s * 18 / 5)} m/s`, `${fmt(s * 5 / 18 + 5)} m/s`], solution: `Speed = ${d}/${t} = ${s} km/h; × 5/18 = ${fmt(s * 5 / 18)} m/s.` };
  } },
  { topic: "trains", section: "numerical", label: "Trains crossing a pole", make: (r) => {
    const speed = r.pick([36, 54, 72, 90, 108]), secs = r.int(8, 25), len = (speed * 5) / 18 * secs;
    return { q: `A train moving at ${speed} km/h crosses a pole in ${secs} seconds. How long is the train?`, correct: `${fmt(len)} m`, wrong: [`${fmt(speed * secs)} m`, `${fmt(len / 2)} m`, `${fmt(len + 50)} m`], solution: `Speed = ${speed} × 5/18 = ${fmt(speed * 5 / 18)} m/s; length = speed × time = ${fmt(speed * 5 / 18)} × ${secs} = ${fmt(len)} m.` };
  } },
  { topic: "time-work", section: "numerical", label: "Time and work", make: (r) => {
    const a = r.int(4, 30), b = r.int(a + 2, 60);
    const t = (a * b) / (a + b);
    return { q: `${NAMES[2]} can finish a job in ${a} days and ${NAMES[3]} in ${b} days. Working together, how many days do they take?`, correct: `${fmt(t)} days`, wrong: [`${fmt((a + b) / 2)} days`, `${fmt(a + b)} days`, `${fmt(t + 1)} days`], solution: `Together they do 1/${a} + 1/${b} = ${a + b}/${a * b} of the job per day, so they take ${a * b}/${a + b} = ${fmt(t)} days.` };
  } },
  { topic: "pipes", section: "numerical", label: "Pipes and cisterns", make: (r) => {
    const fill = r.int(3, 20), empty = r.int(fill + 2, 40);
    const t = (fill * empty) / (empty - fill);
    return { q: `Pipe A fills a tank in ${fill} hours; pipe B empties it in ${empty} hours. With both open, how long does it take to fill the empty tank?`, correct: `${fmt(t)} hours`, wrong: [`${fmt((fill * empty) / (fill + empty))} hours`, `${fmt(empty - fill)} hours`, `${fmt(t + 2)} hours`], solution: `Net rate = 1/${fill} − 1/${empty} = ${empty - fill}/${fill * empty}; time = ${fill * empty}/${empty - fill} = ${fmt(t)} hours.` };
  } },
  { topic: "lcm-hcf", section: "numerical", label: "LCM and HCF", make: (r) => {
    const g = r.int(2, 12), a = g * r.int(2, 9), b = g * r.int(2, 9);
    const l = lcm(a, b), h = gcd(a, b);
    return { q: `Bells ring every ${a} and ${b} minutes. They ring together now. After how many minutes will they next ring together?`, correct: `${l} minutes`, wrong: [`${a * b} minutes`, `${h} minutes`, `${l + h} minutes`], solution: `They next coincide after LCM(${a}, ${b}) = ${l} minutes (HCF is ${h}; LCM = ${a} × ${b} / ${h}).` };
  } },
  { topic: "number-system", section: "numerical", label: "Divisibility and remainders", make: (r) => {
    const d = r.pick([7, 9, 11, 13]), n = r.int(100, 999), rem = n % d;
    return { q: `What is the remainder when ${n} is divided by ${d}?`, correct: String(rem), wrong: [String((rem + 1) % d), String((rem + 2) % d), String((rem + d - 1) % d)], solution: `${n} = ${d} × ${Math.floor(n / d)} + ${rem}, so the remainder is ${rem}.` };
  } },
  { topic: "permutations", section: "numerical", label: "Permutations and combinations", make: (r) => {
    const n = r.int(5, 9), k = r.int(2, 4);
    if (r.next() < 0.5) return { q: `In how many ways can a committee of ${k} be chosen from ${n} people?`, correct: String(nCr(n, k)), wrong: [String(fact(n) / fact(n - k)), String(n * k), String(nCr(n, k - 1))], solution: `Order doesn't matter: C(${n}, ${k}) = ${n}! / (${k}! × ${n - k}!) = ${nCr(n, k)}.` };
    return { q: `In how many ways can ${k} different prizes be given to ${n} people if no one gets more than one?`, correct: String(fact(n) / fact(n - k)), wrong: [String(nCr(n, k)), String(Math.pow(n, k)), String(n * k)], solution: `Order matters: P(${n}, ${k}) = ${n}! / ${n - k}! = ${fact(n) / fact(n - k)}.` };
  } },
  { topic: "probability", section: "numerical", label: "Probability", make: (r) => {
    const red = r.int(2, 7), blue = r.int(2, 7), total = red + blue;
    const num = red * (red - 1), den = total * (total - 1), g = gcd(num, den);
    return { q: `A bag has ${red} red and ${blue} blue balls. Two are drawn without replacement. What is the probability both are red?`, correct: `${num / g}/${den / g}`, wrong: [`${red * red}/${total * total}`, `${red}/${total}`, `${red - 1}/${total}`], solution: `P = (${red}/${total}) × (${red - 1}/${total - 1}) = ${num}/${den} = ${num / g}/${den / g}.` };
  } },
  { topic: "data-interpretation", section: "numerical", label: "Data interpretation", make: (r) => {
    const months = ["Jan", "Feb", "Mar", "Apr"], sales = months.map(() => r.int(8, 40) * 10);
    const i = r.int(1, 3), change = Math.round(((sales[i] - sales[i - 1]) / sales[i - 1]) * 1000) / 10;
    const s = (n: number) => `${n > 0 ? "+" : ""}${n}%`;
    return { q: `Units sold — ${months.map((m, k) => `${m}: ${sales[k]}`).join(", ")}. What is the percentage change from ${months[i - 1]} to ${months[i]}?`, correct: s(change), wrong: [s(-change), s(Math.round((sales[i] - sales[i - 1]) / sales[i] * 1000) / 10 + 0.1), s(change + 10)], solution: `Change = (${sales[i]} − ${sales[i - 1]}) / ${sales[i - 1]} × 100 = ${s(change)}.` };
  } },
  { topic: "ages", section: "numerical", label: "Problems on ages", make: (r) => {
    const child = r.int(5, 15), k = r.int(2, 4), parent = child * k, years = r.int(3, 10);
    return { q: `A parent is ${k} times as old as their child. The child is ${child} now. How old will the parent be in ${years} years?`, correct: `${parent + years}`, wrong: [`${parent}`, `${(child + years) * k}`, `${parent + years + 1}`], solution: `Parent now = ${k} × ${child} = ${parent}; in ${years} years: ${parent + years}.` };
  } },

  // ───────────── Reasoning ─────────────
  { topic: "number-series", section: "reasoning", label: "Number series", make: (r) => {
    const kind = r.int(0, 2), a = r.int(2, 9), d = r.int(2, 9);
    const seq = kind === 0 ? [0, 1, 2, 3, 4, 5].map((i) => a + i * d) : kind === 1 ? [0, 1, 2, 3, 4, 5].map((i) => a * Math.pow(2, i)) : [0, 1, 2, 3, 4, 5].map((i) => a + i * i * d);
    const rule = kind === 0 ? `add ${d} each time` : kind === 1 ? "double each time" : `add ${d}×1, ${d}×3, ${d}×5, … (the differences grow by ${2 * d})`;
    return { q: `What comes next: ${seq.slice(0, 5).join(", ")}, ?`, correct: String(seq[5]), wrong: [String(seq[5] + d), String(seq[4] + (seq[4] - seq[3])), String(seq[5] - 1)], solution: `Pattern: ${rule}. Next term = ${seq[5]}.` };
  } },
  { topic: "letter-series", section: "reasoning", label: "Letter series", make: (r) => {
    const start = r.int(0, 10), step = r.int(2, 4);
    const L = (i: number) => String.fromCharCode(65 + ((start + i * step) % 26));
    return { q: `What comes next: ${[0, 1, 2, 3].map(L).join(", ")}, ?`, correct: L(4), wrong: [L(5), String.fromCharCode(L(4).charCodeAt(0) === 90 ? 65 : L(4).charCodeAt(0) + 1), L(3)], solution: `Each letter moves ${step} places forward, so the next is ${L(4)}.` };
  } },
  { topic: "coding-decoding", section: "reasoning", label: "Coding-decoding", make: (r) => {
    const shift = r.int(1, 4), words = ["CODE", "TEAM", "BYTE", "LOOP", "NODE", "DATA", "JAVA", "HEAP"];
    const [w1, w2] = [r.pick(words), r.pick(words.filter((x) => x !== words[0]))];
    const enc = (w: string) => w.split("").map((c) => String.fromCharCode(((c.charCodeAt(0) - 65 + shift) % 26) + 65)).join("");
    const target = w2 === w1 ? "SORT" : w2;
    return { q: `If ${w1} is written as ${enc(w1)}, how is ${target} written?`, correct: enc(target), wrong: [enc(target).split("").reverse().join(""), target.split("").map((c) => String.fromCharCode(((c.charCodeAt(0) - 65 + shift + 1) % 26) + 65)).join(""), target], solution: `Each letter is shifted ${shift} place(s) forward: ${target} → ${enc(target)}.` };
  } },
  { topic: "blood-relations", section: "reasoning", label: "Blood relations", make: (r) => {
    const cases = [
      { q: "A is B's father. B is C's mother. How is A related to C?", c: "Grandfather", w: ["Father", "Uncle", "Brother"], s: "A is the father of C's mother, so A is C's grandfather." },
      { q: "P is Q's brother. Q is R's daughter. How is P related to R?", c: "Son", w: ["Brother", "Father", "Nephew"], s: "P is a sibling of R's daughter, and male, so P is R's son." },
      { q: "X is Y's sister. Y is Z's father. How is X related to Z?", c: "Aunt", w: ["Mother", "Sister", "Grandmother"], s: "X is the sister of Z's father: Z's aunt." },
      { q: "M is N's mother. N is O's husband. How is M related to O?", c: "Mother-in-law", w: ["Mother", "Sister-in-law", "Aunt"], s: "M is the mother of O's husband: O's mother-in-law." },
      { q: "D is E's son. F is D's sister. How is E related to F?", c: "Parent", w: ["Sibling", "Child", "Cousin"], s: "F and D share parents, and E is D's parent, so E is F's parent." },
    ];
    const c = r.pick(cases);
    return { q: c.q, correct: c.c, wrong: c.w, solution: c.s };
  } },
  { topic: "directions", section: "reasoning", label: "Direction sense", make: (r) => {
    const a = r.int(2, 9), b = r.int(2, 9);
    const dist = Math.hypot(a, b), exact = Number.isInteger(dist);
    const ans = exact ? `${dist} km` : `√${a * a + b * b} km`;
    return { q: `${r.pick(NAMES)} walks ${a} km north, then turns right and walks ${b} km. How far are they from the start (straight line)?`, correct: ans, wrong: [`${a + b} km`, `${Math.abs(a - b)} km`, exact ? `${dist + 1} km` : `√${a * a + b * b + 1} km`], solution: `Right of north is east: displacement is ${a} km N and ${b} km E, so distance = √(${a}² + ${b}²) = ${ans}.` };
  } },
  { topic: "seating", section: "reasoning", label: "Seating arrangement", make: (r) => {
    const people = r.shuffle(["A", "B", "C", "D", "E"]);
    const pos = (p: string) => people.indexOf(p);
    const mid = people[2];
    return { q: `Five friends sit in a row facing north: ${people[0]} is at the left end; ${people[4]} is at the right end; ${people[1]} sits next to ${people[0]}; ${people[3]} sits next to ${people[4]}. Who sits in the middle?`, correct: mid, wrong: people.filter((p) => p !== mid).slice(0, 3), solution: `Positions 1, 2, 4 and 5 are taken by ${people[0]}, ${people[1]}, ${people[3]} and ${people[4]}, so ${mid} is in seat 3 (index ${pos(mid) + 1}).` };
  } },
  { topic: "syllogisms", section: "reasoning", label: "Syllogisms", make: (r) => {
    const [x, y, z] = r.pick([["coders", "engineers", "graduates"], ["cats", "pets", "animals"], ["laptops", "computers", "machines"], ["managers", "employees", "people"]]);
    if (r.next() < 0.5) return { q: `All ${x} are ${y}. All ${y} are ${z}. Which conclusion follows?`, correct: `All ${x} are ${z}`, wrong: [`All ${z} are ${x}`, `No ${x} are ${z}`, `Some ${z} are not ${y}`], solution: `${x} ⊂ ${y} ⊂ ${z}, so all ${x} are ${z}; the reverse doesn't follow.` };
    return { q: `Some ${x} are ${y}. No ${y} are ${z}. Which conclusion definitely follows?`, correct: `Some ${x} are not ${z}`, wrong: [`No ${x} are ${z}`, `All ${x} are ${z}`, `Some ${z} are ${y}`], solution: `The ${x} that are ${y} can't be ${z}, so at least some ${x} are not ${z}. Nothing is known about the other ${x}.` };
  } },
  { topic: "ordering", section: "reasoning", label: "Ordering puzzles", make: (r) => {
    const ppl = r.shuffle(NAMES.slice(0, 5)); // tallest → shortest
    const clues = [`${ppl[0]} is taller than ${ppl[1]}`, `${ppl[1]} is taller than ${ppl[2]}`, `${ppl[2]} is taller than ${ppl[3]}`, `${ppl[3]} is taller than ${ppl[4]}`];
    const ask = r.int(0, 1) === 0 ? { q: "Who is the shortest?", a: ppl[4] } : { q: "Who is second tallest?", a: ppl[1] };
    return { q: `${r.shuffle(clues).join("; ")}. ${ask.q}`, correct: ask.a, wrong: ppl.filter((p) => p !== ask.a).slice(0, 3), solution: `Chaining the clues gives the order ${ppl.join(" > ")}. Answer: ${ask.a}.` };
  } },
  { topic: "data-sufficiency", section: "reasoning", label: "Data sufficiency", make: (r) => {
    const x = r.int(3, 20), y = r.int(3, 20);
    return { q: `What is the value of x? (1) x + y = ${x + y}. (2) x − y = ${x - y}.`, correct: "Both statements together are sufficient, neither alone", wrong: ["Statement 1 alone is sufficient", "Statement 2 alone is sufficient", "Not sufficient even together"], solution: `Each statement alone has two unknowns. Together: adding gives 2x = ${2 * x}, so x = ${x}.` };
  } },
  { topic: "odd-one-out", section: "reasoning", label: "Odd one out", make: (r) => {
    const sets = [["Square", "Triangle", "Circle", "Cube"], ["Python", "Java", "Rust", "Linux"], ["Mercury", "Venus", "Moon", "Mars"], ["Tomato", "Carrot", "Potato", "Onion"], ["8", "27", "64", "100"], ["Rose", "Lotus", "Mango", "Lily"]];
    const odd = ["Cube", "Linux", "Moon", "Tomato", "100", "Mango"];
    const why = ["the others are 2D shapes", "the others are programming languages", "the others are planets", "the others grow underground", "the others are perfect cubes", "the others are flowers"];
    const i = r.int(0, sets.length - 1);
    return { q: `Which is the odd one out? ${r.shuffle([...sets[i]]).join(", ")}`, correct: odd[i], wrong: sets[i].filter((s) => s !== odd[i]), solution: `${odd[i]} — ${why[i]}.` };
  } },

  // ───────────── Verbal ─────────────
  { topic: "synonyms", section: "verbal", label: "Synonyms", make: (r) => {
    const pairs: [string, string, string[]][] = [["meticulous", "careful", ["careless", "quick", "loud"]], ["abundant", "plentiful", ["scarce", "tiny", "late"]], ["candid", "frank", ["secretive", "polite", "angry"]], ["obsolete", "outdated", ["modern", "useful", "broken"]], ["resilient", "tough", ["fragile", "rigid", "silent"]], ["concise", "brief", ["lengthy", "vague", "clear"]], ["diligent", "hard-working", ["lazy", "clever", "honest"]], ["ambiguous", "unclear", ["obvious", "certain", "simple"]], ["mitigate", "lessen", ["worsen", "ignore", "measure"]], ["prudent", "sensible", ["reckless", "proud", "shy"]]];
    const [w, s, wrong] = r.pick(pairs);
    return { q: `Choose the word closest in meaning to "${w}".`, correct: s, wrong, solution: `"${w}" means ${s}.` };
  } },
  { topic: "antonyms", section: "verbal", label: "Antonyms", make: (r) => {
    const pairs: [string, string, string[]][] = [["scarce", "plentiful", ["rare", "small", "hidden"]], ["transparent", "opaque", ["clear", "thin", "bright"]], ["expand", "contract", ["grow", "extend", "spread"]], ["generous", "stingy", ["kind", "wealthy", "giving"]], ["optimistic", "pessimistic", ["hopeful", "cheerful", "realistic"]], ["temporary", "permanent", ["brief", "short", "passing"]], ["include", "exclude", ["contain", "involve", "add"]], ["accept", "reject", ["receive", "allow", "agree"]]];
    const [w, a, wrong] = r.pick(pairs);
    return { q: `Choose the word most opposite in meaning to "${w}".`, correct: a, wrong, solution: `The opposite of "${w}" is "${a}".` };
  } },
  { topic: "sentence-correction", section: "verbal", label: "Sentence correction", make: (r) => {
    const items = [
      { bad: "Each of the students have submitted the assignment.", good: "Each of the students has submitted the assignment.", why: "'Each' is singular, so the verb is 'has'." },
      { bad: "Neither the manager nor the engineers was informed.", good: "Neither the manager nor the engineers were informed.", why: "With neither…nor, the verb agrees with the nearer subject ('engineers')." },
      { bad: "She is one of those people who always arrives early.", good: "She is one of those people who always arrive early.", why: "'Who' refers to 'people', which is plural." },
      { bad: "The data shows that the team have improved.", good: "The data show that the team has improved.", why: "'Data' takes a plural verb in formal writing; the team acts as one unit here." },
      { bad: "I have been working here since three years.", good: "I have been working here for three years.", why: "Use 'for' with a duration and 'since' with a point in time." },
      { bad: "He did not knew the answer.", good: "He did not know the answer.", why: "After 'did not', use the base form of the verb." },
      { bad: "Between you and I, the plan is risky.", good: "Between you and me, the plan is risky.", why: "'Between' is a preposition and takes the object pronoun 'me'." },
    ];
    const it = r.pick(items);
    const other = items.filter((x) => x !== it);
    return { q: `Which sentence is grammatically correct?`, correct: it.good, wrong: [it.bad, ...r.shuffle(other).slice(0, 2).map((x) => x.bad)], solution: it.why };
  } },
  { topic: "fill-in-the-blank", section: "verbal", label: "Fill in the blank", make: (r) => {
    const items = [
      { s: "The new feature was ____ by users because it saved them time.", c: "welcomed", w: ["deterred", "abolished", "evaded"] },
      { s: "Her explanation was so ____ that everyone understood it at once.", c: "lucid", w: ["obscure", "tedious", "hasty"] },
      { s: "The team worked ____ to meet the deadline.", c: "tirelessly", w: ["reluctantly", "carelessly", "rarely"] },
      { s: "Despite the setbacks, the project was ____ completed on time.", c: "eventually", w: ["never", "barely", "hardly"] },
      { s: "The results were ____ with the earlier study, which confirmed the finding.", c: "consistent", w: ["contrary", "irrelevant", "hostile"] },
    ];
    const it = r.pick(items);
    return { q: `Fill in the blank: ${it.s}`, correct: it.c, wrong: it.w, solution: `"${it.c}" fits the meaning: ${it.s.replace("____", it.c)}` };
  } },
  { topic: "para-jumbles", section: "verbal", label: "Para jumbles", make: (r) => {
    const paras = [
      ["The team noticed that the app slowed down at peak hours.", "They measured response times and found the database was the bottleneck.", "Adding an index on the busiest column cut query time sharply.", "After the fix, peak-hour latency returned to normal."],
      ["Priya wanted to learn system design.", "She started by reading about caching and databases.", "Then she practised designing small systems out loud.", "Within two months she felt confident in interviews."],
      ["The monsoon arrived early this year.", "Farmers who had prepared their fields benefited.", "Those who waited lost the first rains.", "Many now plan to prepare earlier next season."],
    ];
    const p = r.pick(paras);
    const labels = ["P", "Q", "R", "S"];
    const order = r.shuffle([0, 1, 2, 3]); // shown order: label i shows sentence order[i]
    const correct = [0, 1, 2, 3].map((k) => labels[order.indexOf(k)]).join("");
    const perm = (s: string) => s.split("").reverse().join("");
    return { q: `Arrange into a coherent paragraph: ${labels.map((l, i) => `${l}. ${p[order[i]]}`).join(" ")}`, correct, wrong: [perm(correct), labels.join(""), correct.slice(1) + correct[0]], solution: `The logical sequence is: ${p.join(" ")}` };
  } },
  { topic: "reading-comprehension", section: "verbal", label: "Reading comprehension", make: (r) => {
    const passages = [
      { t: "Small, frequent code reviews catch problems while the context is fresh. Large reviews tire the reviewer, who starts skimming, so defects slip through. Teams that keep changes small also merge faster, because each review needs less back-and-forth.", q: "According to the passage, why do large reviews miss defects?", c: "Reviewers get tired and start skimming", w: ["Large changes have fewer defects", "Reviewers lack the context", "Teams merge them too slowly"] },
      { t: "Caching makes reads fast by keeping popular data in memory, but it introduces a new problem: the cache can disagree with the database. Systems therefore choose how stale data may be, and invalidate entries when the underlying data changes.", q: "What new problem does caching introduce, according to the passage?", c: "The cache can disagree with the database", w: ["Reads become slower", "Data is lost on writes", "Memory becomes unlimited"] },
      { t: "Interviewers often care less about the final answer than about how a candidate gets there. Stating assumptions, starting with a simple approach and improving it step by step shows structured thinking, which is hard to judge from the answer alone.", q: "What does the passage say interviewers value?", c: "How the candidate reaches the answer", w: ["Only the final answer", "Speed above all", "Memorised solutions"] },
    ];
    const p = r.pick(passages);
    return { q: `${p.t}\n\n${p.q}`, correct: p.c, wrong: p.w, solution: `The passage states it directly: "${p.c.toLowerCase()}".` };
  } },
];

export const GEN_BY_TOPIC: Record<string, Gen> = Object.fromEntries(GENERATORS.map((g) => [g.topic, g]));
export const TOPICS_BY_SECTION: Record<AptSection, string[]> = {
  numerical: GENERATORS.filter((g) => g.section === "numerical").map((g) => g.topic),
  reasoning: GENERATORS.filter((g) => g.section === "reasoning").map((g) => g.topic),
  verbal: GENERATORS.filter((g) => g.section === "verbal").map((g) => g.topic),
};

/** One question from a topic for a seed. */
export function generate(topic: string, seed: number): AptQuestion {
  const g = GEN_BY_TOPIC[topic];
  const r = makeRng(seed);
  return finish(r, g.topic, g.section, g.make(r));
}

/** A section's questions, deterministic for (seed, section, count): topics rotate so the mix is balanced. */
export function sectionQuestions(seed: number, section: AptSection, count: number, topics: string[] = TOPICS_BY_SECTION[section]): AptQuestion[] {
  if (!topics.length) return [];
  const r = makeRng(seed);
  const order = r.shuffle([...topics]);
  return Array.from({ length: count }, (_, i) => generate(order[i % order.length], seed * 1000 + i * 7919 + 1));
}

/** Review-gate metadata for one generator template (ships live; an admin can pull it on /review). */
export const aptitudeMeta = (topic: string) => ({ id: `aptitude-template:${topic}`, version: 1, type: "aptitude-template" as const, tags: [GEN_BY_TOPIC[topic]?.section ?? "aptitude"], status: "live" as const });
