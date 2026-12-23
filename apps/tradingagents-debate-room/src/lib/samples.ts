import AAPL from "../../data/sample/AAPL.json";
import KO from "../../data/sample/KO.json";
import NVDA from "../../data/sample/NVDA.json";
import SPY from "../../data/sample/SPY.json";
import TSLA from "../../data/sample/TSLA.json";
import sAAPL from "../../data/scripted/AAPL.json";
import sKO from "../../data/scripted/KO.json";
import sNVDA from "../../data/scripted/NVDA.json";
import sSPY from "../../data/scripted/SPY.json";
import sTSLA from "../../data/scripted/TSLA.json";
import type { Snapshot, Turn } from "./types";

const SAMPLES: Record<string, Snapshot> = { AAPL, KO, NVDA, SPY, TSLA } as Record<string, Snapshot>;
const SCRIPTED: Record<string, Turn[]> = { AAPL: sAAPL, KO: sKO, NVDA: sNVDA, SPY: sSPY, TSLA: sTSLA } as Record<string, Turn[]>;

export function getSnapshot(ticker: string): Snapshot | null {
  return Object.hasOwn(SAMPLES, ticker) ? SAMPLES[ticker] : null;
}

export function getScripted(ticker: string): Turn[] | null {
  return Object.hasOwn(SCRIPTED, ticker) ? SCRIPTED[ticker] : null;
}
