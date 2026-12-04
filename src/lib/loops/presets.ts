import { COMPANY_STYLES } from "@/lib/interview/companies";
import { getPreset } from "@/lib/oa/presets";
import type { Difficulty, KindId, PersonaId } from "@/lib/interview/config";

/**
 * Loop presets: the rounds of a commonly reported loop for each company, as STYLE PRACTICE. Loops vary by team and
 * year. `sources` are official pages we checked load (careers / how-we-hire / values pages); where no official page
 * could be verified, the loop shape comes from public candidate reports and the preset says so.
 */
export type LoopRoundSpec =
  | { type: "oa"; label: string; oaPreset: string }
  | { type: "interview"; label: string; kind: KindId; persona: PersonaId; minutes: number; difficulty: Difficulty };
export type LoopPreset = { company: string; rounds: LoopRoundSpec[]; sources: { label: string; url: string }[]; verified: string };

const VERIFIED = "2026-12";
const I = (kind: KindId, label: string, persona: PersonaId, minutes: number, difficulty: Difficulty = "medium"): LoopRoundSpec => ({ type: "interview", label, kind, persona, minutes, difficulty });
const TOKENS: Record<string, LoopRoundSpec> = {
  dsa: I("dsa", "Coding round", "dsa", 45),
  "dsa-h": I("dsa", "Coding round (harder)", "dsa", 45, "hard"),
  "dsa-lp": I("dsa", "Coding + Leadership Principles", "dsa", 45),
  lld: I("lld", "Low-level design", "architect", 45),
  hld: I("hld", "System design", "architect", 45),
  mc: I("machine_coding", "Machine coding", "strict", 60),
  fund: I("fundamentals", "CS fundamentals", "professional", 30),
  beh: I("behavioral", "Behavioural", "behavioral", 30),
  br: I("bar_raiser", "Bar raiser", "bar_raiser", 45),
  hm: I("hiring_manager", "Hiring manager", "professional", 45),
  val: I("values", "Values / culture", "behavioral", 30),
  hr: I("hr", "HR", "hr", 20),
  proj: I("project", "Project deep dive", "skeptic", 30),
};

const spec = (s: string): LoopRoundSpec[] => s.split(" ").map((t) => {
  if (t.startsWith("oa:")) {
    const slug = t.slice(3);
    return { type: "oa", label: `Online assessment (${getPreset(slug)?.name ?? slug})`, oaPreset: slug };
  }
  const r = TOKENS[t];
  if (!r) throw new Error(`Unknown loop token ${t}`);
  return r;
});

const S = (label: string, url: string) => ({ label, url });
const LOOPS: Record<string, [string, { label: string; url: string }[]]> = {
  Google: ["oa:google-style dsa dsa-h val", [S("Google — How we hire", "https://www.google.com/about/careers/applications/how-we-hire/"), S("Google re:Work — Structured interviewing", "https://rework.withgoogle.com/intl/en/guides/a-guide-to-structured-interviewing-for-better-hiring-practices")]],
  Amazon: ["oa:amazon-style dsa-lp dsa-lp br", [S("Amazon — Interviewing at Amazon", "https://www.amazon.jobs/content/en/how-we-hire/interviewing-at-amazon"), S("Amazon — Leadership Principles", "https://www.amazon.jobs/content/en/our-workplace/leadership-principles"), S("Amazon — What is a bar raiser?", "https://www.aboutamazon.com/news/workplace/amazon-bar-raiser")]],
  Microsoft: ["oa:microsoft-style dsa dsa hm", [S("Microsoft — Technical interviewing", "https://careers.microsoft.com/v2/global/en/hiring-tips/technical-interviewing.html")]],
  Meta: ["dsa dsa-h beh", [S("Meta — Preparing for your interview", "https://www.metacareers.com/blog/preparing-for-your-software-engineering-interview-at-meta")]],
  Apple: ["dsa proj hm", [S("Apple Careers (India)", "https://www.apple.com/careers/in/")]],
  Netflix: ["dsa hld val", [S("Netflix — Culture", "https://jobs.netflix.com/culture")]],
  Uber: ["oa:uber-style dsa hld val", []],
  Adobe: ["oa:adobe-style dsa fund hm", [S("Adobe Careers", "https://careers.adobe.com/us/en")]],
  Atlassian: ["oa:atlassian-style dsa mc hld val", [S("Atlassian — Engineering interviews", "https://www.atlassian.com/company/careers/resources/interviewing/engineering"), S("Atlassian — Values", "https://www.atlassian.com/company/values")]],
  Salesforce: ["oa:salesforce-style dsa lld val", [S("Salesforce Careers", "https://careers.salesforce.com/en/")]],
  Oracle: ["oa:oracle-style dsa fund hm", [S("Oracle Careers", "https://www.oracle.com/careers/")]],
  Walmart: ["oa:walmart-style dsa hld hm", [S("Walmart Careers", "https://careers.walmart.com/")]],
  Flipkart: ["oa:flipkart-style dsa mc hm", [S("Flipkart Careers", "https://www.flipkartcareers.com/")]],
  Swiggy: ["oa:swiggy-style dsa mc val", [S("Swiggy Careers", "https://careers.swiggy.com/")]],
  Zomato: ["dsa lld val", [S("Zomato Careers", "https://www.zomato.com/careers")]],
  PhonePe: ["oa:phonepe-style dsa mc hld hm", [S("PhonePe Careers", "https://www.phonepe.com/careers/")]],
  Razorpay: ["dsa mc hld val", [S("Razorpay Jobs", "https://razorpay.com/jobs/")]],
  CRED: ["dsa mc val", [S("CRED Careers", "https://careers.cred.club/")]],
  Paytm: ["oa:coding-oa dsa fund hm", [S("Paytm Careers", "https://paytm.com/careers")]],
  "Goldman Sachs": ["oa:goldman-style dsa fund beh", [S("Goldman Sachs Careers", "https://www.goldmansachs.com/careers/")]],
  Zoho: ["oa:services-style mc fund hr", [S("Zoho Careers", "https://www.zoho.com/careers/")]],
  Freshworks: ["oa:coding-oa dsa lld val", [S("Freshworks Careers", "https://www.freshworks.com/company/careers/")]],
  TCS: ["oa:nqt-style fund hm hr", [S("TCS iON — National Qualifier Test", "https://www.tcsion.com/hub/national-qualifier-test/")]],
  Infosys: ["oa:services-style fund hr", []],
  Accenture: ["oa:services-style fund hr", [S("Accenture Careers (India)", "https://www.accenture.com/in-en/careers")]],
  Nvidia: ["dsa fund proj hm", [S("Nvidia Careers", "https://www.nvidia.com/en-us/about-nvidia/careers/")]],
  LinkedIn: ["dsa dsa hld val", [S("LinkedIn Careers", "https://careers.linkedin.com/")]],
  Intuit: ["oa:intuit-style dsa hld val", [S("Intuit Careers", "https://www.intuit.com/careers/")]],
  Cisco: ["oa:cisco-style dsa fund hm", [S("Cisco Jobs", "https://jobs.cisco.com/")]],
  Samsung: ["oa:samsung-rd-style dsa-h fund hr", [S("Samsung Research Careers", "https://research.samsung.com/careers")]],
  Meesho: ["oa:meesho-style dsa mc hm", [S("Meesho Jobs", "https://www.meesho.io/jobs")]],
  Myntra: ["oa:coding-oa dsa lld hm", [S("Myntra Careers", "https://careers.myntra.com/")]],
  Ola: ["dsa hld hm", [S("Ola Careers", "https://www.olacabs.com/careers")]],
  Groww: ["dsa hld val", [S("Groww Careers", "https://groww.in/careers")]],
  Zerodha: ["proj hld val", [S("Zerodha Careers", "https://zerodha.com/careers/")]],
  "JPMorgan Chase": ["oa:jpmorgan-style dsa beh", [S("JPMorgan Chase Careers", "https://careers.jpmorgan.com/")]],
  "Morgan Stanley": ["oa:morgan-stanley-style dsa fund beh", [S("Morgan Stanley Careers", "https://www.morganstanley.com/careers")]],
  Wipro: ["oa:services-style fund hr", [S("Wipro Careers", "https://careers.wipro.com/")]],
  Cognizant: ["oa:services-style fund hr", []],
  Capgemini: ["oa:services-style fund hr", [S("Capgemini Careers", "https://www.capgemini.com/careers/")]],
};

export const LOOP_PRESETS: LoopPreset[] = COMPANY_STYLES.filter((c) => LOOPS[c.name]).map((c) => ({ company: c.name, rounds: spec(LOOPS[c.name][0]), sources: LOOPS[c.name][1], verified: VERIFIED }));

export const loopPresetList = () => LOOP_PRESETS;
export const getLoopPreset = (company: string) => loopPresetList().find((p) => p.company === company) ?? null;
