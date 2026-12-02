import { Router } from "express";
import { requireAuth, requireAdmin } from "../middleware/auth.middleware";
import * as engineController from "../controllers/matching-v3.controller";
import * as resultsController from "../controllers/match-result.controller";
import * as matchingData from "../controllers/matching-data.controller";

const router = Router();

const engine = Router();
engine.use(requireAuth);
engine.get("/openapi", engineController.openApiV3);
engine.get("/template", engineController.templateV3);
engine.post("/squad/preview", engineController.squadPreviewV3);
engine.post("/roles/rebuild", requireAdmin, engineController.rebuildRolesV3);
engine.post("/evaluate", engineController.matchingEvaluateV3);
engine.post("/rank", engineController.matchingRankV3);
engine.post("/search", engineController.matchingSearchV3);
router.use("/matching/v3", engine);

const results = Router();
results.use(requireAuth);
results.get("/", resultsController.list);
results.get("/:id", resultsController.detail);
results.delete("/:id", resultsController.remove);
// Results are created internally by Matching Engine, not client-supplied scores.
results.all(["/", "/:id"], (req, res) => {
  res.set("Allow", req.path === "/" ? "GET" : "GET, DELETE").status(405).json({ status: "error", message: "Kết quả được tạo bởi Matching Engine, không nhập hoặc sửa điểm thủ công." });
});
router.use("/match-results", results);

const marketValueHistoryRoutes = Router();
marketValueHistoryRoutes.use(requireAuth);
marketValueHistoryRoutes.get("/", matchingData.listValuations);
marketValueHistoryRoutes.get("/:id", matchingData.valuationDetail);
marketValueHistoryRoutes.post("/", requireAdmin, matchingData.createValuation);
marketValueHistoryRoutes.patch("/:id", requireAdmin, matchingData.updateValuation);
marketValueHistoryRoutes.delete("/:id", requireAdmin, matchingData.removeValuation);

const matchingInputRoutes = Router();
matchingInputRoutes.use(requireAuth);
matchingInputRoutes.get("/", matchingData.listEstimates);
matchingInputRoutes.get("/:id", matchingData.estimateDetail);
matchingInputRoutes.post("/", matchingData.createEstimate);
matchingInputRoutes.patch("/:id", matchingData.updateEstimate);
matchingInputRoutes.delete("/:id", matchingData.removeEstimate);

const playerDataVerificationRoutes = Router();
playerDataVerificationRoutes.use(requireAuth);
playerDataVerificationRoutes.get("/", matchingData.listVerifications);
playerDataVerificationRoutes.get("/:playerId", matchingData.verificationDetail);
// Each supplied section replaces that complete section; omitted sections are retained.
playerDataVerificationRoutes.patch("/:playerId", requireAdmin, matchingData.saveVerification);
playerDataVerificationRoutes.delete("/:playerId", requireAdmin, matchingData.removeVerification);
router.use("/market-value-history", marketValueHistoryRoutes);
router.use("/matching-inputs", matchingInputRoutes);
router.use("/player-data-verifications", playerDataVerificationRoutes);

export default router;
