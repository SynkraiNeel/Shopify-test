import { Router } from "express";
import * as shopifyController from "../controllers/shopify.controller";

const router = Router();

router.get("/authorize", shopifyController.authorize);
router.get("/callback", shopifyController.callback);

export default router;
