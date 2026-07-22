import { env } from "./env";

export const shopifyConfig = {
  apiKey: env.shopify.apiKey,
  apiSecret: env.shopify.apiSecret,
  callbackUrl: env.shopify.callbackUrl,
  scopes: env.shopify.scopes,
  apiVersion: env.shopify.apiVersion,
};

/**
 * Build the Shopify OAuth authorize URL for a given shop.
 */
export function buildAuthorizeUrl(shop: string, state: string): string {
  const params = new URLSearchParams({
    client_id: shopifyConfig.apiKey,
    scope: shopifyConfig.scopes,
    redirect_uri: shopifyConfig.callbackUrl,
    state,
  });

  return `https://${shop}/admin/oauth/authorize?${params.toString()}`;
}

/**
 * Build the token exchange endpoint for a shop.
 */
export function buildAccessTokenUrl(shop: string): string {
  return `https://${shop}/admin/oauth/access_token`;
}

/**
 * Build an Admin API URL for a shop resource.
 */
export function buildAdminApiUrl(shop: string, path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `https://${shop}/admin/api/${shopifyConfig.apiVersion}${normalized}`;
}
