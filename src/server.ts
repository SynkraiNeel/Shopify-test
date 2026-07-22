import app from "./app";
import { env } from "./config/env";

const PORT = env.port;

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
  console.log(
    `Authorize: http://localhost:${PORT}/api/v1/connections/shopify/authorize?shop=YOUR_STORE.myshopify.com`
  );
  console.log(`Callback URL (must match Shopify app + .env): ${env.shopify.callbackUrl}`);
});
