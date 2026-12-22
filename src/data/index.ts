import {
  METERLINE_DISCOUNT,
  routingEasyShare,
  routingSourceUrl,
} from "./defaults";
import { snapshot } from "./snapshots/2026-12-22";
import { tiers } from "./tiers";
import type { EngineData } from "./types";

export const engineData: EngineData = {
  snapshot,
  tiers,
  routingEasyShare,
  routingSourceUrl,
  meterlineDiscount: METERLINE_DISCOUNT,
};
