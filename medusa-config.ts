import { loadEnv, defineConfig } from "@medusajs/framework/utils";

loadEnv(process.env.NODE_ENV || "development", process.cwd());

module.exports = defineConfig({
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL,
    http: {
      storeCors: process.env.STORE_CORS!,
      adminCors: process.env.ADMIN_CORS!,
      authCors: process.env.AUTH_CORS!,
      jwtSecret: process.env.JWT_SECRET || "supersecret",
      cookieSecret: process.env.COOKIE_SECRET || "supersecret",
    },
  },
  modules: [
    {
      resolve: "@medusajs/medusa/payment",
      options: {
        providers: [
          {
            resolve: "@medusajs/medusa/payment-stripe",
            id: "stripe",
            options: {
              apiKey: process.env.STRIPE_API_KEY,
            },
          },
          {
            resolve: "./src/modules/payment-sslcommerz",
            id: "sslcommerz",
            options: {
              store_id: process.env.SSLCOMMERZ_STORE_ID,
              store_passwd: process.env.SSLCOMMERZ_PASS,
              is_live: process.env.SSLCOMMERZ_IS_LIVE === "true",
            },
          },
          {
            resolve:"./src/modules/provider/my-payment",
            id:"my-payment",
            options: {
              store_id: process.env.SSLCZ_STORE_ID,
              store_password: process.env.SSLCZ_STORE_PASSWORD,
              is_live: process.env.SSLCZ_IS_LIVE === "true",
              success_url: process.env.SSLCZ_SUCCESS_URL || "http://localhost:8000/checkout/success",
              fail_url: process.env.SSLCZ_FAIL_URL || "http://localhost:8000/checkout/fail",
              cancel_url: process.env.SSLCZ_CANCEL_URL || "http://localhost:8000/checkout/cancel",
              ipn_url: process.env.SSLCZ_IPN_URL || "http://localhost:8000/webhooks/sslcommerz",
            }

          }
        ],
      },
    },
  ],

});
