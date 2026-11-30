import schedule from "../data/schedule.json";
import published from "../data/published-days.json";
import { createSchedule } from "./game";

export const daily = createSchedule(schedule, published);
