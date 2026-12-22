import express from "express";

import { jwt } from "../middleware/jwt.js";
import { PatchController } from "../controllers/patch.controller.js";

export const PatchRouter = express.Router();

PatchRouter.get("/", PatchController.getPatch);
PatchRouter.get("/info/", PatchController.getPatchInfo);
PatchRouter.get("/id", PatchController.getUniquePatchId);
PatchRouter.get("/fork/:id", jwt, PatchController.forkPatch);
PatchRouter.post("/", jwt, PatchController.createPatch);
PatchRouter.put("/:id", jwt, PatchController.updatePatch);
PatchRouter.delete("/:id", jwt, PatchController.deletePatch);
