export const STATUSES = ["Applied", "Interview", "Offer", "Rejected"];

export const day = (value, options = { day: "numeric", month: "short" }) =>
  value ? new Date(value).toLocaleDateString("en-GB", { ...options, timeZone: "UTC" }) : "–";

export const inputDate = (value) => (value ? new Date(value).toISOString().slice(0, 10) : "");

export const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

export const time = (ms) => (ms >= 100 ? `${(ms / 1000).toFixed(1)} s` : `${ms} ms`);
