import express from "express";
import cors from "cors";

import { AdminRouter } from "./routes/admin.router.js";
import { AnalyticsRouter } from "./routes/analytics.router.js";
import { AuthRouter } from "./routes/auth.router.js";
import { PatchRouter } from "./routes/patch.router.js";
import { ServerStatusRouter } from "./routes/status.router.js";
import { TokenRouter } from "./routes/token.router.js";
import { recordErrorEvent } from "./services/analytics.service.js";

import { apiBase, appOrigin, healthRoute } from "./env.js";

const ServerRouter = express.Router();
ServerRouter.use(`/${healthRoute}`, ServerStatusRouter);
ServerRouter.use("/beat", AnalyticsRouter);
ServerRouter.use("/admin", AdminRouter);
ServerRouter.use("/auth", AuthRouter);
ServerRouter.use("/patch", PatchRouter);
ServerRouter.use("/token", TokenRouter);
ServerRouter.get("/", (_, res) => {
  res.status(400).json({ error: "Invalid request." });
});
ServerRouter.use((_, res) => {
  res.status(404).json({ error: "Not found." });
});

export const server = express();
server.disable("x-powered-by");
server.set("trust proxy", 1);
server.use(cors({ origin: appOrigin }));
server.use(express.json());
server.use(express.urlencoded({ extended: true }));
server.use((req, res, next) => {
  res.on("finish", () => {
    if (res.statusCode >= 500) {
      const route = req.route?.path ?? "unmatched";
      recordErrorEvent({
        method: req.method,
        route,
        statusCode: res.statusCode,
        message:
          typeof res.locals.errMessage === "string" ? res.locals.errMessage : "",
      }).catch((error) => console.error(error));
    }
  });
  next();
});
server.use(apiBase, ServerRouter);
server.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  const status =
    typeof (err as { status?: unknown })?.status === "number" &&
    Number.isInteger((err as { status: number }).status) &&
    (err as { status: number }).status >= 400 &&
    (err as { status: number }).status < 600
      ? (err as { status: number }).status
      : 500;
  if (status >= 500) {
    console.error(err);
    res.locals.errMessage = err instanceof Error ? err.message : String(err);
  }
  res.status(status).json({
    error: status === 401 ? "Unauthorized." : status >= 500 ? "Internal server error." : "Request failed.",
  });
});
