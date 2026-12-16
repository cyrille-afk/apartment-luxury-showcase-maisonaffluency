import { defineSchedule, registerWorkflows, weekly } from "@lovable.dev/workflows-sdk";
import { weeklyTradeDispatch } from "./weekly-trade-dispatch";

export const tuesdayMorning = defineSchedule({
  id: "weekly-trade-dispatch-tuesday",
  workflow: weeklyTradeDispatch,
  cadence: weekly({ on: ["tue"], at: [9] }),
  timeZone: "Asia/Singapore",
  input: {},
  overlapPolicy: "skip",
  enabled: true,
});

export default registerWorkflows({
  workflows: [weeklyTradeDispatch],
  triggers: [tuesdayMorning],
});
