# SSLCommerz Payment Provider for Medusa v2

This module provides SSLCommerz payment integration for Medusa v2 e-commerce platform.

## Setup

1. **Environment Variables**: Add the following to your `.env` file:

```bash
# SSLCommerz Store ID (get this from SSLCommerz merchant panel)
SSLCOMMERZ_STORE_ID=your_store_id_here

# SSLCommerz Store Password (get this from SSLCommerz merchant panel)
SSLCOMMERZ_STORE_PASSWORD=your_store_password_here

# Set to "true" for live environment, "false" for sandbox
SSLCOMMERZ_IS_LIVE=false

# Store CORS URL (should match your frontend URL)
STORE_CORS=http://localhost:3000
```

2. **Configuration**: The provider is already configured in `medusa-config.ts`:

```typescript
{
  resolve: "./src/modules/payment-sslcommerz",
  id: "sslcommerz",
  options: {
    store_id: process.env.SSLCOMMERZ_STORE_ID,
    store_passwd: process.env.SSLCOMMERZ_STORE_PASSWORD,
    is_live: process.env.SSLCOMMERZ_IS_LIVE === "true",
  },
}
```

## Features

- ✅ Payment initiation
- ✅ Payment authorization
- ✅ Payment capture
- ✅ Payment refund
- ✅ Payment cancellation
- ✅ Payment status checking
- ✅ Webhook handling

## SSLCommerz Integration

This provider integrates with SSLCommerz payment gateway:

- **Sandbox URL**: `https://sandbox.sslcommerz.com/gwprocess/v4/api.php`
- **Live URL**: `https://securepay.sslcommerz.com/gwprocess/v4/api.php`

## Usage

Once configured, the SSLCommerz payment provider will be available in your Medusa store. Customers can select it as a payment method during checkout.

## Testing

To test the integration:

1. Set `SSLCOMMERZ_IS_LIVE=false` for sandbox testing
2. Use SSLCommerz test credentials
3. Complete a test transaction through your storefront

## Support

For SSLCommerz-specific issues, refer to the [SSLCommerz documentation](https://developer.sslcommerz.com/).
