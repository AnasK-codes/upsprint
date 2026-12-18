import "dotenv/config";
import { backfillBadges } from "../badges/backfill.js";
import { closeDb } from "../config/db.js";
import logger from "../utils/logger.js";

/** npm run badges:backfill [-- --announce]  Awards badges users already qualify for, silently unless --announce. */
const announce = process.argv.includes("--announce");
const result = await backfillBadges({ announce, onProgress: (users, awarded) => { if (users % 1000 === 0) logger.info("Badge backfill", { users, awarded }); } });
logger.info("Badge backfill done", { ...result, announce });
await closeDb();
