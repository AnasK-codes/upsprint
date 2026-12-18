import winston from "winston";
import { activeTraceIds } from "../telemetry/trace.js";
import { getContext } from "./requestContext.js";

const contextFormat = winston.format((info) => {
  const fields = getContext();
  if (fields) Object.assign(info, fields);
  const ids = activeTraceIds();
  if (ids) Object.assign(info, ids);
  if (info.error instanceof Error) {
    const { name, message, code } = info.error as Error & { code?: string };
    info.error = { name, message, code };
  }
  return info;
});

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || "info",
  format: winston.format.combine(winston.format.timestamp(), contextFormat(), winston.format.json()),
  transports: [new winston.transports.Console()],
});

export default logger;
