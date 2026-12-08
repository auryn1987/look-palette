import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

// Hashed client keys are pseudonymous data: keep them only while their
// rate-limit window can still matter.
crons.hourly("purge expired rate limits", { minuteUTC: 17 }, internal.newsletter.purgeExpiredRateLimits);

export default crons;
