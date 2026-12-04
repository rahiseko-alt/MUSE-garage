import cors from "cors";
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { contentRouter } from "./routes/content.js";

const app = express();
app.use(cors());
app.use(express.json());

app.use("/api", contentRouter);

app.use(
  (
    err: Error,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    res.status(500).json({
      error: { code: "INTERNAL_ERROR", message: err.message, details: null },
    });
  },
);

const dashboardDist = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../dashboard/dist",
);
app.use(express.static(dashboardDist));
app.get("*", (_req, res) => {
  res.sendFile(path.join(dashboardDist, "index.html"), (err) => {
    if (err) res.status(404).json({ error: { code: "NOT_FOUND", message: "画面がまだ用意できていません", details: null } });
  });
});

const port = Number(process.env.PORT ?? 4006);
app.listen(port, () => {
  console.log(`content-planner server listening on ${port}`);
});
