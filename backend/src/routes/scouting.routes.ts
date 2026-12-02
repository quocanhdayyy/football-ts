import { Router } from "express";
import { requireAuth, requireAdmin } from "../middleware/auth.middleware";
import * as requirementsController from "../controllers/club-requirement.controller";
import * as itemsController from "../controllers/shortlist.controller";
import * as notificationsController from "../controllers/notification.controller";

const router = Router();

const requirements = Router();
requirements.use(requireAuth);
requirements.get("/", requirementsController.listRequirements);
requirements.get("/:id", requirementsController.getRequirementDetail);
requirements.post("/", requirementsController.addRequirement);
requirements.patch("/:id", requirementsController.editRequirement);
requirements.delete("/:id", requirementsController.removeRequirement);
router.use("/club-requirements", requirements);

const items = Router();
items.use(requireAuth);
items.get("/", itemsController.listShortlists);
items.get("/:id", itemsController.getShortlistDetail);
items.post("/", itemsController.addShortlist);
items.patch("/:id", itemsController.editShortlist);
items.delete("/:id", itemsController.removeShortlist);
router.use("/shortlist-items", items);

const lists = Router();
lists.use(requireAuth);
lists.get("/", itemsController.listShortlistLists);
lists.get("/:id/items", itemsController.getShortlistListItems);
lists.get("/:id", itemsController.getShortlistList);
lists.post("/", itemsController.addShortlistList);
lists.patch("/:id", itemsController.editShortlistList);
lists.delete("/:id", itemsController.removeShortlistList);
router.use("/shortlist-lists", lists);

const notifications = Router();
notifications.use(requireAuth);
notifications.get("/", notificationsController.list);
notifications.get("/:id", notificationsController.detail);
notifications.post("/", requireAdmin, notificationsController.create);
notifications.patch("/:id", notificationsController.update);
notifications.delete("/:id", notificationsController.remove);
router.use("/notifications", notifications);

export default router;
