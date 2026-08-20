import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import bodyParser from "body-parser";
import Stripe from "stripe";

dotenv.config();

const app = express();
app.use(cors());
app.use(bodyParser.json());

// eslint-disable-next-line no-undef
const STRIPE_SECRET = process.env.STRIPE_SECRET_KEY;
// eslint-disable-next-line no-undef
const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:5173";

if (!STRIPE_SECRET) {
  console.warn(
    "Warning: STRIPE_SECRET_KEY is not set. Stripe endpoints will not work."
  );
}

const stripe = STRIPE_SECRET ? new Stripe(STRIPE_SECRET) : null;

app.get("/", (req, res) => res.json({ ok: true }));

app.post("/create-checkout-session", async (req, res) => {
  if (!stripe) return res.status(500).json({ error: "Stripe not configured" });

  const { orderId, items } = req.body;
  if (!items || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: "No items provided" });
  }

  try {
    const line_items = items.map((it) => ({
      price_data: {
        currency: "inr",
        product_data: { name: it.name },
        unit_amount: Math.round((it.price || 0) * 100),
      },
      quantity: 1,
    }));

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      line_items,
      mode: "payment",
      metadata: { orderId: orderId || "" },
      success_url: `${FRONTEND_URL}/?session_id={CHECKOUT_SESSION_ID}&order_id=${
        orderId || ""
      }`,
      cancel_url: `${FRONTEND_URL}/?canceled=true`,
    });

    return res.json({ url: session.url, id: session.id });
  } catch (err) {
    console.error("create-checkout-session error", err);
    return res.status(500).json({ error: "Failed to create session" });
  }
});

app.get("/session/:id", async (req, res) => {
  if (!stripe) return res.status(500).json({ error: "Stripe not configured" });
  const id = req.params.id;
  try {
    const session = await stripe.checkout.sessions.retrieve(id, {
      expand: ["payment_intent"],
    });
    return res.json(session);
  } catch (err) {
    console.error("session retrieve error", err);
    return res.status(500).json({ error: "Failed to retrieve session" });
  }
});

// eslint-disable-next-line no-undef
const PORT = process.env.PORT || 4242;
app.listen(PORT, () =>
  console.log(`Stripe test server listening on port ${PORT}`)
);

export default app;
