import type { BarsResponse } from "./types";
import AAPL from "../../data/sample/AAPL.json";
import MSFT from "../../data/sample/MSFT.json";
import NVDA from "../../data/sample/NVDA.json";
import TSLA from "../../data/sample/TSLA.json";
import SPY from "../../data/sample/SPY.json";
import KO from "../../data/sample/KO.json";

export const SAMPLES = { AAPL, MSFT, NVDA, TSLA, SPY, KO } as unknown as Record<string, BarsResponse>;
export const QUICK_PICKS = Object.keys(SAMPLES);
