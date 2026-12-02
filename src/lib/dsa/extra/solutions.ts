import type { Solution } from "../solutions";
import { EASY_A_SOL } from "./easy-a.sol";
import { MEDIUM_B_SOL } from "./medium-b.sol";
import { MEDIUM_C_SOL } from "./medium-c.sol";
import { HARD_D_SOL } from "./hard-d.sol";
import { OA_SOL } from "./oa.sol";
import { VARIANTS_A_SOL } from "./variants-a.sol";
import { VARIANTS_B_SOL } from "./variants-b.sol";
import { VARIANTS_C_SOL } from "./variants-c.sol";
import { VARIANTS_D_SOL } from "./variants-d.sol";

export const EXTRA_SOLUTIONS: Record<string, Solution> = { ...EASY_A_SOL, ...MEDIUM_B_SOL, ...MEDIUM_C_SOL, ...HARD_D_SOL, ...OA_SOL, ...VARIANTS_A_SOL, ...VARIANTS_B_SOL, ...VARIANTS_C_SOL, ...VARIANTS_D_SOL };
