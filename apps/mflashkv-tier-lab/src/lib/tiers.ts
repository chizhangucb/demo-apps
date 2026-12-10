import {
  deployment,
  kvBytesPerTokenPerLayer,
  modelLayers,
  tierCost,
  type TierId,
} from "@/data/published";

/** Decimal GB, matching the paper's $/GB figures. */
export const BYTES_PER_GB = 1e9;

/** Main KV bytes for one token across all layers: 256 B x 68 = 17,408 B. */
export const KV_BYTES_PER_TOKEN =
  kvBytesPerTokenPerLayer.value * modelLayers.value;

/**
 * Assumption, not from the paper: the 16-rank decode instance spans 2 nodes
 * (8 GPUs per node). Used only to size the default DRAM store.
 */
export const ASSUMED_DECODE_NODES = 2;

/** HBM KV pool of the paper's decode instance: 5.45M tokens x 16 ranks. */
export const HBM_CAPACITY_GB =
  (deployment.hbmPoolTokensPerRank.value *
    deployment.decodeRanks.value *
    KV_BYTES_PER_TOKEN) /
  BYTES_PER_GB;

/** DRAM KV store of the paper's MFlashKV (DRAM) run: 1.4 TB per decode node. */
export const DRAM_CAPACITY_GB =
  deployment.dramStorePerDecodeNodeTB.value * 1000 * ASSUMED_DECODE_NODES;

/**
 * Resident history per session at the paper's 1,152-session run:
 * 7.7M tokens per rank x 16 ranks / 1,152 sessions, rounded to 107K.
 */
export const DEFAULT_TOKENS_PER_SESSION = 107_000;
export const DEFAULT_SESSIONS = 768;

export function gbPerSession(tokens: number): number {
  return (tokens * KV_BYTES_PER_TOKEN) / BYTES_PER_GB;
}

export function tokensForGB(gb: number): number {
  return Math.round((gb * BYTES_PER_GB) / KV_BYTES_PER_TOKEN);
}

export function totalKvGB(sessions: number, tokensPerSession: number): number {
  return sessions * gbPerSession(tokensPerSession);
}

export type TierResult = {
  id: TierId;
  label: string;
  costLow: number;
  costHigh: number;
  capacityGB: number | null; // null = scales with the SSD pool
  fits: boolean;
  usedPct: number | null;
};

export function computeTiers(totalGB: number): TierResult[] {
  const caps: Record<TierId, number | null> = {
    hbm: HBM_CAPACITY_GB,
    dram: DRAM_CAPACITY_GB,
    ssd: null,
  };
  return (Object.keys(tierCost) as TierId[]).map((id) => {
    const c = tierCost[id];
    const cap = caps[id];
    return {
      id,
      label: c.label,
      costLow: totalGB * c.low,
      costHigh: totalGB * c.high,
      capacityGB: cap,
      fits: cap === null ? true : totalGB <= cap,
      usedPct: cap === null ? null : (totalGB / cap) * 100,
    };
  });
}

export function formatGB(gb: number): string {
  if (gb >= 1000) return `${(gb / 1000).toFixed(2)} TB`;
  return `${gb.toFixed(gb < 10 ? 2 : 0)} GB`;
}

export function formatUSD(n: number): string {
  if (n >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(1)}K`;
  return `$${n.toFixed(0)}`;
}

export function formatCost(low: number, high: number): string {
  return low === high ? formatUSD(low) : `${formatUSD(low)} to ${formatUSD(high)}`;
}
