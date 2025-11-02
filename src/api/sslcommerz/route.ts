import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { completeCartWorkflow,capturePaymentWorkflow } from "@medusajs/medusa/core-flows"


export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = req.body as any
  let { value_a: cartId } = body

  try {
    const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
    const paymentModule = req.scope.resolve(Modules.PAYMENT) as any
    const providerId = "pp_sslcommerz_sslcommerz"

    // Fallbacks to derive cartId when value_a is missing
    if (!cartId) {
      // Try common alternatives sent by gateways
      cartId = body.cart_id || body.cart || body.order_id
    }

    if (!cartId) {
      // Try to infer cart from provider's payment sessions
      const { data: sessions } = await query.graph({
        entity: "payment_session",
        fields: [
          "id",
          "provider_id",
          "status",
          "payment_collection_id",
        ],
        filters: { provider_id: providerId },
      })

      const candidate = sessions?.find(
        (s: any) => s.status === "pending" || s.status === "authorized"
      )

      if (candidate?.payment_collection_id) {
        const { data: carts } = await query.graph({
          entity: "cart",
          fields: ["id", "payment_collection.id"],
        })

        const match = carts?.find(
          (c: any) => c.payment_collection?.id === candidate.payment_collection_id
        )
        if (match) {
          cartId = match.id
        }
      }
    }

    if (!cartId) {
      return res.status(400).send({ message: "Missing cart id (value_a)" })
    }

    // Load cart with its payment collection and sessions
    const { data: [cart] } = await query.graph({
      entity: "cart",
      fields: [
        "id",
        "payment_collection.id",
        "payment_collection.payment_sessions.id",
        "payment_collection.payment_sessions.provider_id",
        "payment_collection.payment_sessions.status",
        "payment_collection.payment_sessions.data",
        "shipping_address.*",
      ],
      filters: { id: cartId },
    })

    if (!cart) {
      return res.status(404).send({ message: "Cart not found", cartId })
    }

    let session = cart.payment_collection?.payment_sessions?.find(
      (s: any) => s.provider_id === providerId
    )

    // If not found on the cart, try to pick a recent provider session
    if (!session) {
      const { data: sessions } = await query.graph({
        entity: "payment_session",
        fields: [
          "id",
          "provider_id",
          "status",
          "payment_collection_id",
          "data",
        ],
        filters: { provider_id: providerId },
      })
      session = sessions?.find(
        (s: any) => s.status === "pending" || s.status === "authorized"
      )
    }

    if (!session) {
      return res
        .status(404)
        .send({ message: "Payment session not found for cart", cartId })
    }

    console.log("Session found:", { id: session.id, status: session.status });
    console.log("Session data:", session.data);
    
    // Since the payment was already processed by SSLCommerz, we need to authorize the session
    if (session.status !== "authorized") {
      console.log("Authorizing payment session...");
      try {
        const authResult = await paymentModule.authorizePaymentSession(session.id, {
          validated: true,
          session_data: session.data
        });
        console.log("Authorization successful:", authResult);
      } catch (authError: any) {
        console.error("Authorization failed:", authError);
        return res.status(500).json({ 
          message: "Failed to authorize payment",
          error: authError.message,
          stack: authError.stack
        });
      }
    }
    
    // Complete the cart using the workflow (this creates the order)
    const { result, errors } = await completeCartWorkflow(req.scope).run({
      input: { id: cartId },
    })

    if (errors && errors.length) {
      return res.status(400).send({ message: "Failed to complete cart", errors })
    }

    // Extract the order ID and redirect to storefront order confirmation
    const orderId = (result as any)?.id
    if (orderId) {
      const countryCode = cart.shipping_address?.country_code?.toLowerCase() || "us"
      return res.redirect(`${process.env.STORE_URL || "http://localhost:8000"}/${countryCode}/order/${orderId}/confirmed`)
    }

    // Fallback if order ID not available
    return res.redirect(`${process.env.STORE_URL || "http://localhost:8000"}/order/completed`)
  } catch (e: any) {
    return res.status(500).send({ message: e.message })
  }
}

// Handle GET request (provider might send GET)
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  req.body = req.query
  return POST(req, res)
}