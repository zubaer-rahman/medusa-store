import { AbstractPaymentProvider } from "@medusajs/framework/utils";

import type {
  Logger,
  InitiatePaymentInput,
  InitiatePaymentOutput,
  AuthorizePaymentInput,
  AuthorizePaymentOutput,
  GetPaymentStatusInput,
  GetPaymentStatusOutput,
  CapturePaymentInput,
  CapturePaymentOutput,
  RefundPaymentInput,
  RefundPaymentOutput,
  CancelPaymentInput,
  CancelPaymentOutput,
  UpdatePaymentInput,
  UpdatePaymentOutput,
  RetrievePaymentInput,
  RetrievePaymentOutput,
  DeletePaymentInput,
  DeletePaymentOutput,
  PaymentProviderInput,
  PaymentProviderOutput,
} from "@medusajs/types";

import axios from "axios";

// --- Types & Interfaces ---

interface SSLCommerzOptions {
  store_id: string;
  store_passwd: string;
  is_live: boolean;
}

interface SSLCommerzSessionData {
  url: string;
  tran_id: string;
  session_id: string;
  session_key: string;
  amount: number;
  original_amount: number;
  original_currency: string;
}

// Define injected dependencies
type InjectedDependencies = {
  logger: Logger;
};

// --- API Constants ---
const BASE_URL_SANDBOX = "https://sandbox.sslcommerz.com/gwprocess/v4/api.php";
const BASE_URL_LIVE = "https://securepay.sslcommerz.com/gwprocess/v4/api.php";

// --- Service Implementation ---

class SSLCommerzPaymentService extends AbstractPaymentProvider<SSLCommerzOptions> {
  // REQUIRED: The unique identifier
  static identifier = "sslcommerz";

  protected logger_: Logger;
  protected options_: SSLCommerzOptions;
  protected api_url: string;

  constructor(container: InjectedDependencies, options: SSLCommerzOptions) {
    super(container, options);

    this.logger_ = container.logger;
    this.options_ = options;
    this.api_url = options.is_live ? BASE_URL_LIVE : BASE_URL_SANDBOX;

    // Log initialization for debugging
    this.logger_.info(
      `SSLCommerz provider initialized for store ID: ${this.options_.store_id}`
    );
    this.logger_.info(
      `SSLCommerz provider identifier: ${SSLCommerzPaymentService.identifier}`
    );
    this.logger_.info(
      `SSLCommerz provider options: ${JSON.stringify(options)}`
    );
  }

  /**
   * Helper to build a standardized error object.
   */
  protected buildError(message: string, error?: any): any {
    return {
      error: message,
      code: "sslcommerz_error",
      detail: error?.message || "Unknown error",
    };
  }

  async initiatePayment(
    input: InitiatePaymentInput
  ): Promise<InitiatePaymentOutput> {
    this.logger_.info(
      `SSLCommerz initiatePayment called with input: ${JSON.stringify(
        input,
        null,
        2
      )}`
    );

    const { email, currency_code, amount, resource_id, context } = input as any;
    const payload = (input.data || {}) as any;

    // Generate transaction ID if not provided
    const tran_id =
      resource_id ||
      `TXN_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    // Use the actual cart ID for redirects (resource_id should be the cart ID)
    const cartId = resource_id || tran_id;

    // Convert amount to BDT (assuming input is in cents)
    let amountInBDT = Number(amount) / 100;

    // Convert EUR to BDT if needed (approximate rate: 1 EUR = 120 BDT)
    if (currency_code === "EUR") {
      amountInBDT = Math.round(amountInBDT * 120);
    } else if (currency_code === "BDT") {
      amountInBDT = Math.round(amountInBDT);
    } else {
      // Default conversion for other currencies
      amountInBDT = Math.round(amountInBDT * 120);
    }

    // Ensure we have valid email
    const customerEmail = email || "customer@example.com";

    // Build customer name properly
    const firstName = context?.shipping_address?.first_name || "Customer";
    const lastName = context?.shipping_address?.last_name || "Name";
    const customerName = `${firstName} ${lastName}`.trim();

    // Get the base URL for redirects - use backend API URL for webhook endpoints
    const backendUrl = process.env.BACKEND_URL || "http://localhost:9000";
    const frontendUrl = process.env.STORE_CORS || "http://localhost:8000";

    const postData = {
      store_id: this.options_.store_id,
      store_passwd: this.options_.store_passwd,
      total_amount: amountInBDT.toFixed(2),
      currency: "BDT",
      tran_id: tran_id,
      success_url: `http://localhost:9000/sslcommerz/success`,
      fail_url: `${frontendUrl}/checkout?step=payment&error=payment_failed`,
      cancel_url: `${frontendUrl}/checkout?step=payment`,
      ipn_url: `${backendUrl}/store/payments/sslcommerz/webhook`,
      shipping_method: "NO", // Changed to NO to avoid EMI issues
      product_name: "Order Items",
      product_profile: "general",
      product_category: "General",
      cus_name: customerName,
      cus_email: customerEmail,
      cus_add1: context?.shipping_address?.address_1 || "123 Main Street",
      cus_add2: context?.shipping_address?.address_2 || "",
      cus_city: context?.shipping_address?.city || "Dhaka",
      cus_state: context?.shipping_address?.province || "Dhaka",
      cus_postcode: context?.shipping_address?.postal_code || "1000",
      cus_country: context?.shipping_address?.country_code || "BD",
      cus_phone: context?.shipping_address?.phone || "01700000000",
      cus_fax: "",
      ship_name: customerName,
      ship_add1: context?.shipping_address?.address_1 || "123 Main Street",
      ship_add2: context?.shipping_address?.address_2 || "",
      ship_city: context?.shipping_address?.city || "Dhaka",
      ship_state: context?.shipping_address?.province || "Dhaka",
      ship_postcode: context?.shipping_address?.postal_code || "1000",
      ship_country: context?.shipping_address?.country_code || "BD",
      multi_card_name: "",
      value_a: payload?.id,
      value_b: payload?.session_id
    };
    console.log("input:", input);
    console.log("payload:", payload);
    

    try {
      const response = await axios.post(
        this.api_url,
        new URLSearchParams(postData).toString(),
        {
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          timeout: 30000, // 30 second timeout
        }
      );

      if (response.data.status === "SUCCESS") {
        const sessionData = {
          url: response.data.GatewayPageURL,
          tran_id: tran_id,
          session_id: tran_id,
          session_key: response.data.sessionkey,
          amount: amountInBDT,
          original_amount: Number(amount) / 100,
          original_currency: currency_code,
        };
        
        // Return the result with session_data
        // The data field will be automatically saved to the payment session
        const result: InitiatePaymentOutput = {
          session_data: sessionData,
          update_requests: [],
          data: sessionData,  // Store session data in the data field
        } as any;

        this.logger_.info(
          `SSLCommerz payment initiated successfully - Gateway URL: ${response.data.GatewayPageURL}, Transaction ID: ${tran_id}`
        );
        this.logger_.info(
          `SSLCommerz returning result: ${JSON.stringify(result, null, 2)}`
        );

        return result;
      }

      // Handle different failure cases
      if (response.data.status === "FAIL") {
        this.logger_.error(
          `SSLCommerz initiation failed: ${response.data.message}`,
          response.data
        );
        return this.buildError(
          `SSLCommerz initiation failed: ${response.data.message}`,
          response.data
        );
      }

      this.logger_.error(
        "SSLCommerz initiation failed",
        response.data.failedreason || response.data.message
      );
      return this.buildError(
        `SSLCommerz initiation failed: ${
          response.data.failedreason || response.data.message
        }`,
        response.data
      );
    } catch (e) {
      this.logger_.error("Failed to initiate SSLCommerz payment.", e);
      return this.buildError("Failed to initiate SSLCommerz payment.", e);
    }
  }

  async authorizePayment(
    input: AuthorizePaymentInput
  ): Promise<AuthorizePaymentOutput> {
    // For SSLCommerz, once we return from the gateway, 
    // the payment has already been processed
    const sessionData = (input as any).session_data as SSLCommerzSessionData;

    this.logger_.info(`SSLCommerz authorizePayment called with: ${JSON.stringify(input, null, 2)}`);
    
    // Return authorized status since payment was already processed
    return {
      status: "authorized",
      data: sessionData as any,
    };
  }

  async retrievePayment(
    input: RetrievePaymentInput
  ): Promise<RetrievePaymentOutput> {
    return {
      session_data: (input as any).session_data,
      update_requests: [],
    } as any;
  }

  async getPaymentStatus(
    input: GetPaymentStatusInput
  ): Promise<GetPaymentStatusOutput> {
    // For SSLCommerz, we'll need to check the payment status via their API
    // For now, return PENDING as a default
    return {
      status: "pending",
    };
  }

  async capturePayment(
    input: CapturePaymentInput
  ): Promise<CapturePaymentOutput> {
    // SSLCommerz payments are typically captured immediately upon success
    const sessionData = (input as any).session_data as SSLCommerzSessionData;

    this.logger_.info(
      `SSLCommerz capture payment: ${JSON.stringify(sessionData, null, 2)}`
    );

    return {
      data: sessionData as any,
    };
  }

  async deletePayment(input: DeletePaymentInput): Promise<DeletePaymentOutput> {
    return {
      session_data: (input as any).session_data,
      update_requests: [],
    } as any;
  }

  async getIsoCode(
    paymentSessionData: SSLCommerzSessionData
  ): Promise<string | any> {
    return "BDT"; // Bangladeshi Taka
  }

  async updatePayment(input: UpdatePaymentInput): Promise<UpdatePaymentOutput> {
    return {
      session_data: (input as any).session_data,
      update_requests: [],
    } as any;
  }

  async updatePaymentData(
    sessionId: string,
    data: SSLCommerzSessionData
  ): Promise<any> {
    return {
      session_data: data,
      update_requests: [],
    };
  }

  async refundPayment(input: RefundPaymentInput): Promise<RefundPaymentOutput> {
    // Implement SSLCommerz refund logic here
    // For now, return the session data
    return {
      data: (input as any).session_data,
    };
  }

  async cancelPayment(input: CancelPaymentInput): Promise<CancelPaymentOutput> {
    // Implement SSLCommerz cancel logic here
    return {
      data: (input as any).session_data,
    };
  }

  async getWebhookActionAndData(input: any): Promise<any> {
    // Handle SSLCommerz webhook data
    const { tran_id, status, val_id, amount, currency, value_a } = input;

    this.logger_.info(
      `SSLCommerz webhook received: ${JSON.stringify(input, null, 2)}`
    );

    // Extract cart ID from value_a field
    const cartId = value_a || tran_id;

    // Determine the action based on payment status
    let action = "payment.updated";
    let paymentStatus = "pending";

    switch (status?.toLowerCase()) {
      case "valid":
        action = "payment.authorized";
        paymentStatus = "authorized";
        break;
      case "failed":
        action = "payment.failed";
        paymentStatus = "failed";
        break;
      case "cancelled":
        action = "payment.canceled";
        paymentStatus = "canceled";
        break;
      default:
        action = "payment.updated";
        paymentStatus = "pending";
    }

    this.logger_.info(
      `SSLCommerz webhook action: ${action}, status: ${paymentStatus}, cartId: ${cartId}`
    );

    return {
      action,
      data: {
        transaction_id: tran_id,
        status: paymentStatus,
        validation_id: val_id,
        amount: amount ? Number(amount) : 0,
        currency: currency || "BDT",
        cart_id: cartId,
        ...input,
      },
    };
  }
}

export default SSLCommerzPaymentService;
