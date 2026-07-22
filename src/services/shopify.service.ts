import {
  buildAccessTokenUrl,
  buildAdminApiUrl,
  buildAuthorizeUrl,
  shopifyConfig,
} from "../config/shopify";
import {
  ShopifyAccessTokenResponse,
  ShopifyOAuthSuccessResponse,
  ShopifyShopResponse,
} from "../types/shopify.types";
import { generateState } from "../utils/generateState";
import { getErrorMessage, http } from "../utils/http";
import { consumeState, saveState } from "../utils/stateStore";

/**
 * Validate shop domain format: *.myshopify.com
 */
export function normalizeShopDomain(shop: string): string {
  const cleaned = shop.trim().toLowerCase();

  if (!/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(cleaned)) {
    throw new Error(
      "Invalid shop domain. Expected format: your-store.myshopify.com"
    );
  }

  return cleaned;
}

/**
 * Start OAuth: generate state, persist it, return authorize URL.
 */
export function startAuthorization(shopInput: string): {
  authorizeUrl: string;
  state: string;
  shop: string;
} {
  const shop = normalizeShopDomain(shopInput);
  const state = generateState();

  saveState(state, shop);

  const authorizeUrl = buildAuthorizeUrl(shop, state);

  console.log("[shopify] OAuth started", { shop, state });

  return { authorizeUrl, state, shop };
}

/**
 * Complete OAuth: validate state, exchange code, fetch shop details.
 */
export async function completeAuthorization(params: {
  code: string;
  shop: string;
  state: string;
}): Promise<ShopifyOAuthSuccessResponse> {
  const shop = normalizeShopDomain(params.shop);

  const stored = consumeState(params.state);
  if (!stored) {
    throw new Error("Invalid or expired OAuth state");
  }

  if (stored.shop !== shop) {
    throw new Error("Shop mismatch for OAuth state");
  }

  const token = await exchangeCodeForToken(shop, params.code);
  const shopInfo = await fetchShop(shop, token.access_token);

  console.log("[shopify] OAuth success");
  console.log("[shopify] access_token:", token.access_token);
  console.log("[shopify] scope:", token.scope);
  console.log("[shopify] shop:", shopInfo.shop.name);

  return {
    success: true,
    message: "OAuth successful",
    accessToken: token.access_token,
    scope: token.scope,
    shop: {
      name: shopInfo.shop.name,
      domain: shopInfo.shop.domain,
      myshopifyDomain: shopInfo.shop.myshopify_domain,
      currency: shopInfo.shop.currency,
      email: shopInfo.shop.email,
      planName: shopInfo.shop.plan_name,
    },
  };
}

async function exchangeCodeForToken(
  shop: string,
  code: string
): Promise<ShopifyAccessTokenResponse> {
  try {
    const { data } = await http.post<ShopifyAccessTokenResponse>(
      buildAccessTokenUrl(shop),
      {
        client_id: shopifyConfig.apiKey,
        client_secret: shopifyConfig.apiSecret,
        code,
      }
    );

    if (!data.access_token) {
      throw new Error("No access_token in Shopify response");
    }

    return data;
  } catch (error) {
    throw new Error(`Token exchange failed: ${getErrorMessage(error)}`);
  }
}

async function fetchShop(
  shop: string,
  accessToken: string
): Promise<ShopifyShopResponse> {
  try {
    const { data } = await http.get<ShopifyShopResponse>(
      buildAdminApiUrl(shop, "/shop.json"),
      {
        headers: {
          "X-Shopify-Access-Token": accessToken,
        },
      }
    );

    return data;
  } catch (error) {
    throw new Error(`Shop verification failed: ${getErrorMessage(error)}`);
  }
}
