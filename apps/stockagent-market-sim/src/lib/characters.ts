import type { Character, EventKind } from "./types";

/** Behaviour knobs per character. Our own numbers, tuned so the differences are visible, not taken from the paper. */
export interface Profile {
  /** Target share of wealth held in the stock. */
  exposure: number;
  /** Minimum edge (fraction of price) before the trader bothers to place an order. */
  threshold: number;
  /** How far toward its target price the order is placed (0 to 1). */
  eagerness: number;
  /** Order-to-order noise on the target price, as a fraction of price. */
  noise: number;
  /** How much yesterday's forum mood moves belief, per unit of sentiment. */
  forumWeight: number;
  /** How much yesterday's return is extrapolated. */
  momentum: number;
  /** Share of an event shift that survives each day. */
  persistence: number;
  /** Share of the wanted position change traded per session. */
  pace: number;
  /** Day-to-day random change in belief, as a fraction of fair value. */
  dailyNoise: number;
}

export const PROFILES: Record<Character, Profile> = {
  conservative: { exposure: 0.3, threshold: 0.02, eagerness: 0.35, noise: 0.004, forumWeight: 0.004, momentum: 0.0, persistence: 0.97, pace: 0.3, dailyNoise: 0.003 },
  balanced: { exposure: 0.5, threshold: 0.012, eagerness: 0.5, noise: 0.007, forumWeight: 0.007, momentum: 0.15, persistence: 0.95, pace: 0.4, dailyNoise: 0.005 },
  aggressive: { exposure: 0.75, threshold: 0.005, eagerness: 0.8, noise: 0.014, forumWeight: 0.012, momentum: 0.6, persistence: 0.85, pace: 0.7, dailyNoise: 0.009 },
  growth: { exposure: 0.65, threshold: 0.008, eagerness: 0.6, noise: 0.009, forumWeight: 0.009, momentum: 0.3, persistence: 0.97, pace: 0.5, dailyNoise: 0.006 },
};

/** Belief shock on the event day, as a fraction of fair value. Positive means bullish. */
export const SHOCKS: Record<Exclude<EventKind, "none">, Record<Character, number>> = {
  "rate-hike": { conservative: -0.04, balanced: -0.03, aggressive: -0.075, growth: -0.08 },
  "rate-cut": { conservative: 0.025, balanced: 0.03, aggressive: 0.07, growth: 0.08 },
  "earnings-miss": { conservative: -0.05, balanced: -0.06, aggressive: -0.09, growth: -0.07 },
  "earnings-beat": { conservative: 0.04, balanced: 0.05, aggressive: 0.08, growth: 0.07 },
};

export const EVENT_LABEL: Record<EventKind, string> = {
  none: "No event",
  "rate-hike": "Interest rate hike (+1.5 pt)",
  "rate-cut": "Interest rate cut (-1.5 pt)",
  "earnings-miss": "Earnings miss",
  "earnings-beat": "Earnings beat",
};

export const HEADLINE: Record<Exclude<EventKind, "none">, string> = {
  "rate-hike": "BREAKING: the central bank raises its benchmark interest rate by 1.5 points, far more than expected.",
  "rate-cut": "BREAKING: the central bank cuts its benchmark interest rate by 1.5 points, a surprise to markets.",
  "earnings-miss": "BREAKING: the company reports quarterly earnings well below forecasts and trims its outlook.",
  "earnings-beat": "BREAKING: the company reports quarterly earnings well above forecasts and raises its outlook.",
};

type Mood = "bear" | "flat" | "bull";

const CHATTER: Record<Character, Record<Mood, string[]>> = {
  conservative: {
    bear: ["Trimming. Capital first, returns later.", "Too much noise for my taste. I am reducing exposure.", "Holding more cash until this settles."],
    flat: ["Nothing to do today. Patience is a position.", "Price is near what I think it is worth. Holding.", "Quiet tape, quiet mind."],
    bull: ["Adding a little, slowly. No chasing.", "Value looks fair here. Small buy.", "Steady gains are fine by me."],
  },
  aggressive: {
    bear: ["Dumping into strength is dead. Selling hard.", "This is breaking down, I am out of the way.", "Short-term trend is down and I follow it."],
    flat: ["Waiting for a move, I want a breakout.", "Boring. Looking for the next push.", "Sitting on my hands, but not for long."],
    bull: ["Momentum is on. Buying more, higher bids.", "Get long, get loud. This runs.", "Every dip is a gift today."],
  },
  balanced: {
    bear: ["Rebalancing down. The numbers say the price is too high.", "Taking some risk off, nothing dramatic.", "Mood on the forum is sour, but I am measured."],
    flat: ["Staying close to my target weight.", "No strong view today, small adjustments only.", "Price and fair value are close."],
    bull: ["Leaning in a little. The case has improved.", "Adding to the position within my limits.", "Sentiment is warm, I am watching not chasing."],
  },
  growth: {
    bear: ["Higher discount rate hurts long-duration names. Cutting.", "My growth story is intact but the price is not. Selling some.", "Funding costs matter more than people think."],
    flat: ["Long-term thesis unchanged. Holding for the cycle.", "Reading the pipeline, not the tape.", "Same view as yesterday, same position."],
    bull: ["The growth runway looks longer today. Buying.", "Cheaper money, bigger future. Adding.", "I want more exposure to what comes next."],
  },
};

const EVENT_CHATTER: Record<Exclude<EventKind, "none">, Record<Mood, string[]>> = {
  "rate-hike": {
    bear: ["A 1.5 point hike changes the math. Reducing risk now.", "Rates up, valuations down. I am selling into this.", "That hike was bigger than priced. Stepping back."],
    flat: ["The hike is big but I think the price already reflects it.", "Reading the rate decision again before I act."],
    bull: ["Everyone is panicking over the hike. I see a bargain.", "Contrarian here: the hike is old news by lunch."],
  },
  "rate-cut": {
    bear: ["A cut this big says the bank is worried. I am cautious.", "Selling the news, the cut is already in the price."],
    flat: ["Cheaper money is good, but I want to see the follow through.", "The cut is noted. No rush."],
    bull: ["Rate cut means cheaper money. Buying.", "That cut is a green light for risk."],
  },
  "earnings-miss": {
    bear: ["Earnings missed and guidance fell. Selling.", "The numbers do not support this price. Out."],
    flat: ["A miss, but one quarter is not a trend. Watching.", "I will wait for the call before I react."],
    bull: ["Miss is priced in after the open. Buying the dip.", "The business is fine, the price is cheaper. Buying."],
  },
  "earnings-beat": {
    bear: ["Great quarter, but the price already ran. Taking profit.", "A beat is expected at this price. Selling."],
    flat: ["Good numbers. I want to see if it holds.", "Beat noted, no change to my plan."],
    bull: ["Strong beat and raised guidance. Buying.", "The numbers justify a higher price. Adding."],
  },
};

export function moodOf(sentiment: number): Mood {
  return sentiment < -0.2 ? "bear" : sentiment > 0.2 ? "bull" : "flat";
}

export function chatter(character: Character, sentiment: number, event: EventKind, eventFresh: boolean, pick: number): string {
  const mood = moodOf(sentiment);
  const pool = eventFresh && event !== "none" ? EVENT_CHATTER[event][mood] : CHATTER[character][mood];
  return pool[Math.floor(pick * pool.length) % pool.length];
}
