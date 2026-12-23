import type { Memo, Rating, Snapshot, Turn } from "./types";

/** Fixed rule score: the scripted desk's rating comes from this, never from a model. */
export function score(s: Snapshot): number {
  let n = 0;
  n += s.close > s.sma50 ? 1 : -1;
  n += s.sma50 > s.sma200 ? 1 : -1;
  n += s.ret3m > 0 ? 1 : -1;
  if (s.rsi14 > 70) n -= 1;
  else if (s.rsi14 < 30) n += 1;
  if (s.vol30 > 60) n -= 1;
  return n;
}

export function ratingFor(s: Snapshot): Rating {
  const n = score(s);
  return n >= 2 ? "BUY" : n <= -2 ? "SELL" : "HOLD";
}

const pct = (n: number) => `${n > 0 ? "+" : ""}${n}%`;

/** Builds the 10 scripted turns from the snapshot. Every number comes from the snapshot. */
export function scriptedDebate(s: Snapshot): Turn[] {
  const rating = ratingFor(s);
  const aboveFast = s.close > s.sma50;
  const goldenCross = s.sma50 > s.sma200;
  const upMom = s.ret3m > 0;
  const rangePos = s.high52 === s.low52 ? 0.5 : (s.close - s.low52) / (s.high52 - s.low52);
  const near = rangePos > 0.66 ? "in the top third" : rangePos < 0.33 ? "in the bottom third" : "in the middle";

  const market = `${s.ticker} closed at ${s.close} on ${s.asOf}. That is ${aboveFast ? "above" : "below"} its 50 day average of ${s.sma50} and the 50 day sits ${goldenCross ? "above" : "below"} the 200 day at ${s.sma200}, so the trend reads ${aboveFast && goldenCross ? "up" : !aboveFast && !goldenCross ? "down" : "mixed"}. RSI is ${s.rsi14}${s.rsi14 > 70 ? ", which is stretched" : s.rsi14 < 30 ? ", which is washed out" : ", neither stretched nor washed out"}. Price sits ${near} of the 52 week range of ${s.low52} to ${s.high52}.`;
  const quant = `The returns are ${pct(s.ret1m)} over one month, ${pct(s.ret3m)} over three months and ${pct(s.ret1y)} over a year. Thirty day volatility is ${s.vol30}% annualised and the worst drawdown in the past year was ${s.maxDrawdown1y}%. ${s.vol30 > 60 ? "That is a very wide swing range, so sizing matters more than direction." : s.vol30 < 25 ? "That is a calm tape, so moves here tend to be slow." : "That is a normal range for a single stock."}`;
  const bull = `I hear the Market Analyst, and I still see a case to own ${s.ticker}. ${upMom ? `Three month return of ${pct(s.ret3m)} shows buyers are in control.` : `The ${pct(s.ret3m)} three month return is the price of a reset, and resets create entries.`} ${s.ret1m > 0 ? `The last month at ${pct(s.ret1m)} says the turn may have begun.` : `Even after ${pct(s.ret1m)} over a month, the one year return of ${pct(s.ret1y)} shows the longer story is not broken.`} The Quant Analyst's ${s.maxDrawdown1y}% drawdown has already been paid by anyone buying here.`;
  const bear = `Bull, you are leaning on one number at a time. ${aboveFast ? `Price is above the 50 day at ${s.sma50}, but that is a short window.` : `Price at ${s.close} is under the 50 day at ${s.sma50}, and that is where rallies get sold.`} ${goldenCross ? `The 50 day over the 200 day at ${s.sma200} helps you, yet crosses lag.` : `The 50 day is below the 200 day at ${s.sma200}, which is the trend working against you.`} Volatility of ${s.vol30}% and a ${s.maxDrawdown1y}% drawdown say this can hurt fast, and we have no fundamentals in the sample to justify paying up.`;
  const bull2 = `Bear, fair point on volatility: ${s.vol30}% is real and I will not wave it away. But a ${s.maxDrawdown1y}% drawdown also shows the price already took the pain once. ${upMom ? `With ${pct(s.ret3m)} over three months, the trend is on my side.` : `I concede the ${pct(s.ret3m)} three month return does not help me, so I would only act on confirmation above the 50 day at ${s.sma50}.`} I am not claiming certainty, only that the risk is priced in the range of ${s.low52} to ${s.high52}.`;
  const sizeWord = rating === "BUY" ? "a starter position of about one third of a full size" : rating === "SELL" ? "reducing to zero in steps" : "no new money, keep any existing position small";
  const trader = `Weighing both sides, I propose ${rating} on ${s.ticker}: ${sizeWord}. The scorecard I use gives the trend, momentum, RSI of ${s.rsi14} and volatility of ${s.vol30}% one vote each, and it nets to ${score(s) >= 2 ? "a clear positive" : score(s) <= -2 ? "a clear negative" : "no edge"}. I want the risk team to push on the size.`;
  const agg = rating === "BUY" ? `That size is too timid. At ${s.close} with a one year return of ${pct(s.ret1y)} we are leaving return on the table, and the drawdown of ${s.maxDrawdown1y}% is the cost of admission.` : rating === "SELL" ? `Selling everything is too timid on the upside. A ${pct(s.ret1m)} month shows the tape can turn, and exiting at ${s.close} locks in the loss.` : `Doing nothing is too timid. The range of ${s.low52} to ${s.high52} is wide enough that a small active position pays for itself.`;
  const con = `Aggressive, I disagree. A ${s.maxDrawdown1y}% drawdown and ${s.vol30}% volatility mean the first mistake is the expensive one. ${rating === "BUY" ? "Start smaller than the trader says and add only after a close above the 200 day at " + s.sma200 + "." : rating === "SELL" ? "The plan to scale out is right, because a sharp bounce can happen against us at any time." : "Holding is acceptable, but I would cap it, since there is no fundamentals view in this sample."}`;
  const neutral = `Both of you are right about something. The numbers that carry the most weight are the ${pct(s.ret3m)} three month return and the position against the 50 day at ${s.sma50}. ${rating === "HOLD" ? "They disagree with each other, which is exactly why the trader's size is modest." : "They agree with the trader's direction."} I side with the conservative view on size and the trader on direction.`;
  const pm = `Decision: ${rating} ${s.ticker}. The scorecard nets ${score(s)}, the trader and the neutral referee agree, and the conservative size limit stands.`;

  const memo: Memo = {
    rating,
    thesis:
      rating === "BUY"
        ? `${s.ticker} has trend and momentum behind it, and the risk is manageable at a small size.`
        : rating === "SELL"
          ? `${s.ticker} has trend and momentum working against it, and volatility makes holding expensive.`
          : `${s.ticker} shows mixed signals, so the edge is too small to add money.`,
    reasons: [
      `Close ${s.close} against the 50 day ${s.sma50} and the 200 day ${s.sma200}.`,
      `Three month return ${pct(s.ret3m)} and one year return ${pct(s.ret1y)}.`,
      `Thirty day volatility ${s.vol30}% and a ${s.maxDrawdown1y}% worst drawdown.`,
    ],
    changeMyMind: aboveFast ? `A close below ${s.sma50}, the 50 day average.` : `A close above ${s.sma50}, the 50 day average, that holds.`,
    size: sizeWord,
  };
  const texts = [market, quant, bull, bear, bull2, trader, agg, con, neutral, pm];
  const roles = ["market", "quant", "bull", "bear", "bull2", "trader", "risk_aggressive", "risk_conservative", "risk_neutral", "pm"] as const;
  return roles.map((role, i) => (role === "pm" ? { role, text: texts[i], memo } : { role, text: texts[i] }));
}
