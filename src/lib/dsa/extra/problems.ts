import type { Problem } from "../types";
import { EASY_A } from "./easy-a";
import { MEDIUM_B } from "./medium-b";
import { MEDIUM_C } from "./medium-c";
import { HARD_D } from "./hard-d";
import { OA_PROBLEMS } from "./oa";
import { VARIANTS_A } from "./variants-a";
import { VARIANTS_B } from "./variants-b";
import { VARIANTS_C } from "./variants-c";
import { VARIANTS_D } from "./variants-d";

/** Extra problem batches (statements only — client-safe). Solutions live in ./solutions (server-side). */
export const EXTRA_PROBLEMS: Problem[] = [...EASY_A, ...MEDIUM_B, ...MEDIUM_C, ...HARD_D, ...OA_PROBLEMS, ...VARIANTS_A, ...VARIANTS_B, ...VARIANTS_C, ...VARIANTS_D];
