import type { Marker } from "./types";

/**
 * Paper result of following the markers with one unit per marker, marked to
 * `lastPrice`. Not trading: it is arithmetic on the markers.
 */
export function paperPnl(markers: Marker[], lastPrice: number) {
  let cash = 0;
  let position = 0;
  for (const m of markers) {
    if (m.side === "buy") {
      cash -= m.price;
      position += 1;
    } else {
      cash += m.price;
      position -= 1;
    }
  }
  return { pnl: cash + position * lastPrice, position };
}
