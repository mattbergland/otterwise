import schedule from "../data/schedule.json";
import { createSchedule, DAY_ONE } from "./game";

export const daily = createSchedule(schedule, DAY_ONE);
