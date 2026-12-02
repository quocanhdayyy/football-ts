import { Router } from "express";
import authRoutes from "./auth.routes";
import catalogRoutes from "./catalog.routes";
import scoutingRoutes from "./scouting.routes";
import adminRoutes from "./admin.routes";
import matchingV3Routes from "./matching-v3.routes";

const router = Router();

router.get("/health", (_req, res) => {
  res.json({ status: "success", message: "Football Transfer API is running" });
});
router.use("/auth", authRoutes);
// Each resource scopes its own authentication and permissions.
router.use(catalogRoutes);
router.use(scoutingRoutes);
router.use(adminRoutes);
router.use(matchingV3Routes);

export default router;
