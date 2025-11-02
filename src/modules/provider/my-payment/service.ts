import { AbstractPaymentProvider, validate } from "@medusajs/framework/utils"
import { Logger, AuthorizePaymentInput, AuthorizePaymentOutput, PaymentSessionStatus, CancelPaymentInput, CancelPaymentOutput, CapturePaymentInput, CapturePaymentOutput, InitiatePaymentInput, InitiatePaymentOutput, DeletePaymentInput, DeletePaymentOutput, GetPaymentStatusInput, GetPaymentStatusOutput, ProviderWebhookPayload, RefundPaymentInput, RefundPaymentOutput, RetrievePaymentInput, RetrievePaymentOutput, UpdatePaymentInput, UpdatePaymentOutput, WebhookActionResult } from "@medusajs/framework/types"
import SSLCommerz from "sslcommerz-lts"


type Options = {
    store_id: string
    store_password: string
    is_live?: boolean
    success_url?: string
    fail_url?: string
    cancel_url?: string
    ipn_url?: string
}

type InjectedDependencies = {
    logger: Logger
}



class MyPaymentProviderService extends AbstractPaymentProvider<Options> {
    async deletePayment(input: DeletePaymentInput): Promise<DeletePaymentOutput> {
        this.logger_.debug(`my-payment.deletePayment called: ${JSON.stringify(input)}`)
        return {}
    }
    getPaymentStatus(input: GetPaymentStatusInput): Promise<GetPaymentStatusOutput> {
        throw new Error("Method not implemented.")
    }
    refundPayment(input: RefundPaymentInput): Promise<RefundPaymentOutput> {
        throw new Error("Method not implemented.")
    }
    retrievePayment(input: RetrievePaymentInput): Promise<RetrievePaymentOutput> {
        throw new Error("Method not implemented.")
    }
    updatePayment(input: UpdatePaymentInput): Promise<UpdatePaymentOutput> {
        throw new Error("Method not implemented.")
    }
    getWebhookActionAndData(data: ProviderWebhookPayload["payload"]): Promise<WebhookActionResult> {
        throw new Error("Method not implemented.")
    }

    static identifier = "my-payment"

    protected logger_: Logger
    protected options_: Options

    protected client

    constructor(
        container: InjectedDependencies,
        options: Options
    ) {
        super(container, options);
        this.logger_ = container.logger;
        this.options_ = options

    }
    async authorizePayment(input: AuthorizePaymentInput): Promise<AuthorizePaymentOutput> {
        // For offsite providers, authorization is performed by the gateway
        // and confirmed by our webhook. Just mark as authorized and persist data.
        return {
            data: {
                ...(input.data || {}),
                authorized_at: new Date().toISOString(),
            },
            status: "authorized",
        }
    }
    async cancelPayment(input: CancelPaymentInput): Promise<CancelPaymentOutput> {
        const externalId = input.data?.id;
        const paymentData = await this.client.cancelPayment(externalId);
        return {
            data: paymentData
        }
    }

    async capturePayment(input: CapturePaymentInput): Promise<CapturePaymentOutput> {
        // Funds were already captured by the offsite gateway upon success
        return {
            data: {
                ...(input.data || {}),
                captured_at: new Date().toISOString(),
            },
        }
    }

    async initiatePayment(input: InitiatePaymentInput): Promise<InitiatePaymentOutput> {
        const payload = (input.data || {}) as any
        const sslcz = new (SSLCommerz as any)(
            this.options_.store_id,
            this.options_.store_password,
            false
        )
        console.log(input.data)

        const data = {
            total_amount: input.amount,
            currency: 'BDT',
            tran_id: 'REF123', // use unique tran_id for each api call
            success_url: 'http://localhost:9000/webhooks/custom/success',
            fail_url: 'http://localhost:3030/fail',
            cancel_url: 'http://localhost:3030/cancel',
            ipn_url: 'http://localhost:9000/webhooks/custom/ipn',
            shipping_method: 'Courier',
            product_name: 'Computer.',
            product_category: 'Electronic',
            product_profile: 'general',
            cus_name: payload?.billing_address?.first_name || "",
            cus_email: 'customer@example.com',
            cus_add1: 'Dhaka',
            cus_add2: 'Dhaka',
            cus_city: 'Dhaka',
            cus_state: 'Dhaka',
            cus_postcode: '1000',
            cus_country: 'Bangladesh',
            cus_phone: '01711111111',
            cus_fax: '01711111111',
            ship_name: 'Customer Name',
            ship_add1: 'Dhaka',
            ship_add2: 'Dhaka',
            ship_city: 'Dhaka',
            ship_state: 'Dhaka',
            ship_postcode: 1000,
            ship_country: 'Bangladesh',
            value_a: payload?.cart?.id
        };

        const apiResponse = await sslcz.init(data)


        console.log(apiResponse)

        // assuming you have a client that initializes the payment

        // const response = await this.client.init(
        //     amount, currency_code, customerDetails
        // )
        return {
            id: apiResponse.sessionkey,
            data: {
                redirectURL: apiResponse.GatewayPageURL
            },

        }
    }
}

export default MyPaymentProviderService;