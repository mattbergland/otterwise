import schedule from "../data/schedule.json";
import { createSchedule } from "./game";

export const daily = createSchedule(schedule);
