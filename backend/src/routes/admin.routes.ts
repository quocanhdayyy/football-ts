import { Router } from "express";
import { requireAuth, requireAdmin } from "../middleware/auth.middleware";
import * as usersController from "../controllers/user.controller";
import * as configsController from "../controllers/scoring-config.controller";
import * as logsController from "../controllers/audit-log.controller";

const router = Router();

// User management is reserved for administrators.
const users = Router();
users.use(requireAuth, requireAdmin);
users.get("/", usersController.listUsers);
users.get("/:id", usersController.getUserDetail);
users.post("/", usersController.addUser);
users.patch("/:id", usersController.editUser);
users.delete("/:id", usersController.removeUser);
router.use("/users", users);

const configs = Router();
configs.use(requireAuth);
configs.get("/active", configsController.active);
configs.use(requireAdmin);
configs.get("/", configsController.list);
configs.get("/:id", configsController.detail);
configs.post("/", configsController.create);
configs.patch("/:id", configsController.update);
configs.post("/:id/activate", configsController.activate);
configs.delete("/:id", configsController.remove);
router.use("/scoring-configs", configs);

const logs = Router();
logs.use(requireAuth, requireAdmin);
logs.get("/", logsController.listLogs);
logs.get("/:id", logsController.getLog);
logs.all(["/", "/:id"], (_req, res) => {
  res.set("Allow", "GET").status(405).json({ status: "error", message: "Audit Log chỉ được đọc, không tạo/sửa/xóa qua API." });
});
router.use("/audit-logs", logs);

export default router;
