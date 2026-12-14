import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

// Rate-limit rows hold pseudonymous client keys and contact fingerprints:
// keep them only while their window can still matter. This job only deletes
// expired `rateLimits` rows (convex/rateLimits.ts).
crons.hourly("purge expired rate limits", { minuteUTC: 17 }, internal.rateLimits.purgeExpired, {});

export default crons;
