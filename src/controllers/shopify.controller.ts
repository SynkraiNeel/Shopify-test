import { Request, Response, NextFunction } from "express";
import {
  ShopifyAuthorizeQuery,
  ShopifyCallbackQuery,
} from "../types/shopify.types";
import {
  completeAuthorization,
  startAuthorization,
} from "../services/shopify.service";

/**
 * GET /api/v1/connections/shopify/authorize?shop=store.myshopify.com
 */
export async function authorize(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { shop } = req.query as ShopifyAuthorizeQuery;

    if (!shop) {
      res.status(400).json({
        success: false,
        message:
          "Missing required query parameter: shop (e.g. growthoas-test.myshopify.com)",
      });
      return;
    }

    const { authorizeUrl } = startAuthorization(shop);
    res.redirect(authorizeUrl);
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/connections/shopify/callback?code=...&shop=...&state=...
 */
export async function callback(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = req.query as ShopifyCallbackQuery;

    if (query.error) {
      res.status(400).json({
        success: false,
        message: query.error_description || query.error,
      });
      return;
    }

    const { code, shop, state } = query;

    if (!code || !shop || !state) {
      res.status(400).json({
        success: false,
        message: "Missing required parameters: code, shop, and state are required",
      });
      return;
    }

    const result = await completeAuthorization({ code, shop, state });
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}
