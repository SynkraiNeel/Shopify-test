export interface ShopifyAccessTokenResponse {
  access_token: string;
  scope: string;
}

export interface ShopifyShop {
  id: number;
  name: string;
  email: string;
  domain: string;
  myshopify_domain: string;
  currency: string;
  plan_name: string;
  [key: string]: unknown;
}

export interface ShopifyShopResponse {
  shop: ShopifyShop;
}

export interface ShopifyOAuthSuccessResponse {
  success: true;
  message: string;
  accessToken: string;
  scope: string;
  shop: {
    name: string;
    domain: string;
    myshopifyDomain: string;
    currency: string;
    email: string;
    planName: string;
  };
}

export interface ShopifyCallbackQuery {
  code?: string;
  shop?: string;
  state?: string;
  error?: string;
  error_description?: string;
}

export interface ShopifyAuthorizeQuery {
  shop?: string;
}
