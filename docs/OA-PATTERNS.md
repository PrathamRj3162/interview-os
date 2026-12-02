# OA presets: where each pattern comes from

Every company preset on `/oa` is **approximate style practice**. No company publishes its online-assessment format, and
candidate reports disagree by year, campus and role. Each preset uses the most common shape in public reports from
about 2024–2026; its blurb on `/oa` says what varies. Last reviewed: 2026-12. Patterns live in `src/lib/oa/presets.ts`.

| Preset | Shape used | Where it varies | Public reports |
|---|---|---|---|
| Google | 2 coding, 90 min | 60 min in some intern reports | [LeetCode](https://leetcode.com/discuss/interview-experience/5986986/), [Codeforces](https://codeforces.com/blog/entry/145084), [Glassdoor](https://www.glassdoor.co.in/Interview/Google-Interview-E9079-RVW90479196.htm) |
| Microsoft | 2 coding (90 min) + 8 CS MCQs | 80–110 min; 3 problems in one campus drive | [LeetCode](https://leetcode.com/discuss/interview-experience/1991921/microsoft-idc-sde1-india), [Naukri Code360](https://www.naukri.com/code360/interview-experiences/microsoft/microsoft-interview-experience-on-campus-oct-2025) |
| Atlassian | 3 coding, 90 min | 2–5 problems | [LeetCode](https://leetcode.com/discuss/interview-question/569564/atlassian-online-test-questions), [GfG](https://www.geeksforgeeks.org/?p=221121) |
| Adobe | Aptitude + CS MCQs + 2 coding | Section sizes; not every role gets an OA | [Glassdoor](https://www.glassdoor.com/Interview/Adobe-Interview-E1090-RVW99730631.htm), [GfG](https://www.geeksforgeeks.org/?p=534021) |
| Samsung R&D | 1 problem, 180 min | Test-case counts | [Glassdoor](https://www.glassdoor.com.au/Interview/Samsung-R-and-D-Institute-India-Bangalore-Interview-E520007-RVW67146457.htm) |
| Salesforce | 3 coding, 90 min | 60–90 min; older drives had MCQs | [Medium](https://medium.com/@hardiksachdeva52/salesforce-interview-experience-amts-fresher-on-campus-bbff0f2721de), [LeetCode](https://leetcode.com/discuss/interview-experience/1931976/) |
| Oracle | Aptitude + CS MCQs + 2 coding | Older drives: ~90 MCQs in ~110 min | [GfG](https://www.geeksforgeeks.org/?p=669030), [GfG](https://www.geeksforgeeks.org/?p=862635) |
| Walmart | 20 CS MCQs (35 min) + 2 coding (40 min) | 1–3 coding, 60–90 min | [LeetCode](https://leetcode.com/discuss/interview-experience/5752484/), [Glassdoor](https://fr.glassdoor.ca/Entretien/Walmart-Global-Tech-Entretien-E3293060-RVW54748975.htm) |
| Intuit | 4 coding, 90 min | 3–5 problems; per-question timers reported (not simulated) | [LeetCode](https://leetcode.com/discuss/post/8502025/intuit-swe-intern-2026-oncampus-intervie-keaj/), [Glassdoor](https://www.glassdoor.co.in/Interview/Intuit-Interview-E2293-RVW84343489.htm) |
| PayPal | 8 CS MCQs + 2 coding | 1–2 problems, 45–90 min | [LeetCode](https://leetcode.com/discuss/interview-experience/6133107/), [LeetCode](https://leetcode.com/discuss/interview-experience/7374048) |
| Visa | 4 coding, 70 min | 70–90 min | [LeetCode](https://leetcode.com/discuss/post/7335145/my-visa-codesignal-experience-bangalore-y5xe0/), [LeetCode](https://leetcode.com/discuss/post/7131555/visa-oa-2-month-sde-intern-by-ishan1o1-y3q9/) |
| Cisco | 30 MCQs + 2 coding, 90 min | Some years coding only | [Codeforces](https://codeforces.com/blog/entry/155169), [LeetCode](https://leetcode.com/discuss/post/8395487/cisco-technical-intern-2027-on-campus-oa-7rkp/) |
| Nutanix | 3 coding, 90 min | 2 problems in 60–90 min in older drives | [LeetCode](https://leetcode.com/discuss/interview-experience/6951560), [GfG](https://www.geeksforgeeks.org/?p=217815) |
| PhonePe | 4 coding, 90 min | 80–90 min; one report had MCQs too | [LeetCode](https://leetcode.com/discuss/interview-experience/7087077), [Naukri Code360](https://www.naukri.com/code360/interview-experiences/phonepe/interview-experience-on-campus-aug-2025) |
| Meesho | 3 coding, 120 min | 90–165 min reported (HackerEarth page: 165) | [HackerEarth](https://www.hackerearth.com/challenges/hackathon/meesho-open-campus-recruitment-2025/custom-tab/hiring-process/), [LeetCode](https://leetcode.com/discuss/interview-experience/7109897) |
| ServiceNow | 12 CS MCQs + 2 coding | 1–2 problems, 60–90 min; SQL sometimes | [GfG](https://www.geeksforgeeks.org/service-now-interview-experience-off-campus/?ref=ml_lbp), [LeetCode](https://leetcode.com/discuss/post/7380632/servicenow-qa-intern-oa-complete-breakdo-kcsf/) |
| D. E. Shaw | 3 coding + technical + aptitude MCQs | 60–120 min; coding-only intern variant | [LeetCode](https://leetcode.com/discuss/post/6396883/d-e-shaw-india-online-assessment-off-cam-gty9/), [Codeforces](https://codeforces.com/blog/entry/145050) |
| Morgan Stanley | Aptitude + technical MCQs + 2 coding | 70–90 min; SQL/bug fixing for some roles | [LeetCode](https://leetcode.com/discuss/interview-experience/6727190), [FACE Prep](https://faceprep.in/article/morgan-stanley-internship-campus-drive/) |
| JPMorgan | 2 coding, 60 min | Code for Good intern round: 75 min | [LeetCode](https://leetcode.com/discuss/interview-experience/5831312/), [Glassdoor](https://www.glassdoor.co.in/Interview/JPMorganChase-Interview-E5224839-RVW92776412.htm) |
| Arcesium | 15 quant + 15 technical MCQs + 2 coding (45 min) | Negative marking in some reports (not simulated) | [GfG](https://www.geeksforgeeks.org/?p=696297), [GfG](https://www.geeksforgeeks.org/arcesium-interview-experience-for-sde-intern-on-campus/) |

**What isn't simulated:** per-question timers with no going back (Intuit, D. E. Shaw), negative marking (Arcesium,
older D. E. Shaw), SQL-only sections and gamified tests. The problems and questions themselves are original or from
this site's own bank — never copied company questions.
