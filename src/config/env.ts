import dotenv from "dotenv";

dotenv.config();

function requireEnv(key: string): string {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}

export const env = {
  port: Number(process.env.PORT) || 5000,
  shopify: {
    apiKey: requireEnv("SHOPIFY_API_KEY"),
    apiSecret: requireEnv("SHOPIFY_API_SECRET"),
    callbackUrl: requireEnv("SHOPIFY_CALLBACK_URL"),
    scopes:
      process.env.SHOPIFY_SCOPES ||
      "read_products,read_orders,read_customers,read_analytics",
    apiVersion: process.env.SHOPIFY_API_VERSION || "2024-01",
  },
};
