import { Router } from "express";
import type { RequestHandler } from "express";
import { requireAuth, requireAdmin } from "../middleware/auth.middleware";
import * as clubs from "../controllers/club.controller";
import * as players from "../controllers/player.controller";
import * as contracts from "../controllers/contract.controller";
import * as stats from "../controllers/player-stats.controller";
import * as injuries from "../controllers/injury-history.controller";
import * as transfers from "../controllers/transfer.controller";

type CatalogHandlers = {
  list: RequestHandler;
  detail: RequestHandler;
  create: RequestHandler;
  update: RequestHandler;
  remove: RequestHandler;
};

// Catalog data is readable by signed-in users; only admins can change it.
function catalogResource(handlers: CatalogHandlers) {
  const router = Router();
  router.use(requireAuth);
  router.get("/", handlers.list);
  router.get("/:id", handlers.detail);
  router.post("/", requireAdmin, handlers.create);
  router.patch("/:id", requireAdmin, handlers.update);
  router.delete("/:id", requireAdmin, handlers.remove);
  return router;
}

const router = Router();
router.use("/clubs", catalogResource({
  list: clubs.listClubs, detail: clubs.getClubDetail, create: clubs.addClub,
  update: clubs.editClub, remove: clubs.removeClub,
}));
router.use("/players", catalogResource({
  list: players.listPlayers, detail: players.getPlayerDetail, create: players.addPlayer,
  update: players.editPlayer, remove: players.removePlayer,
}));
router.use("/contracts", catalogResource({
  list: contracts.listContracts, detail: contracts.getContractDetail, create: contracts.addContract,
  update: contracts.editContract, remove: contracts.removeContract,
}));
router.use("/player-stats", catalogResource({
  list: stats.listPlayerStats, detail: stats.getPlayerStatsDetail, create: stats.addPlayerStats,
  update: stats.editPlayerStats, remove: stats.removePlayerStats,
}));
router.use("/injury-history", catalogResource({
  list: injuries.listInjuries, detail: injuries.getInjuryDetail, create: injuries.addInjury,
  update: injuries.editInjury, remove: injuries.removeInjury,
}));
router.use("/transfers", catalogResource(transfers));

export default router;
