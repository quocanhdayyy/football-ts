import express from "express";
import type { ErrorRequestHandler } from "express";
import cors from "cors";
import apiRoutes from "./routes";

const app = express();

app.use(cors());
app.use(express.json());
app.use("/api", apiRoutes);

const errorHandler: ErrorRequestHandler = (error: unknown, _req, res, next) => {
  if (res.headersSent) { next(error); return; }
  const type = error && typeof error === "object" && "type" in error ? error.type : undefined;
  if (type === "entity.parse.failed") {
    res.status(400).json({ status: "error", message: "Body không phải JSON hợp lệ." }); return;
  }
  if (type === "entity.too.large") {
    res.status(413).json({ status: "error", message: "Body vượt kích thước cho phép." }); return;
  }
  res.status(500).json({ status: "error", message: "Không thể xử lý yêu cầu. Vui lòng thử lại." });
};
app.use(errorHandler);
export default app;
