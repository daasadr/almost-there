import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { db } from "@/lib/db";
import { getStripe } from "@/lib/stripe/client";
import type { SubscriptionStatus } from "@/generated/prisma";
import { hasLocale } from "next-intl";
import { routing } from "@/i18n/routing";
import { env } from "@/lib/env";
import { sendEmail } from "@/lib/email/send";
import { buildPurchaseConfirmationEmail } from "@/lib/email/templates";

export const runtime = "nodejs";

/**
 * Webhook od Stripu — jediné místo, kde se mění stav předplatného.
 *
 * Zásadní: stav NIKDY neurčujeme podle toho, že se uživatel vrátil na
 * stránku „platba proběhla". Tu adresu si může kdokoliv otevřít sám.
 * Platí jen to, co přijde sem s platným podpisem od Stripu.
 */

/** Převod stavu ze Stripu na náš. Neznámé stavy bereme jako neplatící. */
function mapStatus(status: Stripe.Subscription.Status): SubscriptionStatus {
  switch (status) {
    case "active":
      return "ACTIVE";
    case "trialing":
      return "TRIAL";
    case "past_due":
    case "unpaid":
      return "PAST_DUE";
    case "canceled":
    case "incomplete_expired":
      return "CANCELED";
    default:
      return "NONE";
  }
}

/**
 * Najde uživatele, kterému předplatné patří. Pořadí není náhodné —
 * metadata jsou nejspolehlivější, e-mail nejméně (uživatel si ho může
 * u pokladny změnit a trefil by cizí účet).
 */
async function findUserId(
  subscription: Stripe.Subscription,
): Promise<string | null> {
  const fromMetadata = subscription.metadata?.userId;
  if (fromMetadata) return fromMetadata;

  const customerId =
    typeof subscription.customer === "string"
      ? subscription.customer
      : subscription.customer.id;

  const user = await db.user.findFirst({
    where: { stripeCustomerId: customerId },
    select: { id: true },
  });
  return user?.id ?? null;
}

async function applySubscription(subscription: Stripe.Subscription) {
  const userId = await findUserId(subscription);
  if (!userId) {
    console.error(
      "[stripe] předplatné bez přiřaditelného uživatele:",
      subscription.id,
    );
    return;
  }

  const customerId =
    typeof subscription.customer === "string"
      ? subscription.customer
      : subscription.customer.id;

  // Konec období bereme z položky předplatného — od novějších verzí API
  // už není na samotném předplatném.
  const periodEnd = subscription.items.data[0]?.current_period_end;

  const status = mapStatus(subscription.status);

  await db.user.update({
    where: { id: userId },
    data: {
      subscriptionStatus: status,
      // Předplatné znovu běží, takže upozornění na výmaz cílů z dřívějška
      // přestává platit. Při dalším zrušení musí přijít nové.
      ...(status === "ACTIVE" || status === "TRIAL"
        ? { retentionWarnedAt: null }
        : {}),
      subscriptionSource: "STRIPE",
      stripeCustomerId: customerId,
      stripeSubscriptionId: subscription.id,
      subscriptionEndsAt: periodEnd ? new Date(periodEnd * 1000) : null,
      // Zákazník může vypovědět i přímo ve Stripu, ne jen v aplikaci —
      // pravdu má vždycky Stripe a tohle je místo, kde si ji bereme.
      subscriptionCancelAtPeriodEnd: subscription.cancel_at_period_end ?? false,
    },
  });
}

/**
 * Potvrzení o souhlasu se zahájením plnění.
 *
 * Posílá se z webhooku, ne z pokladny: teprve tady je jisté, že platba
 * proběhla. Selhání odeslání nesmí shodit zpracování — předplatné už
 * platí a opakované doručení webhooku by pak zákazníka zahltilo.
 */
async function sendPurchaseConfirmation(
  subscription: Stripe.Subscription,
): Promise<void> {
  try {
    const userId = await findUserId(subscription);
    if (!userId) return;

    const user = await db.user.findUnique({
      where: { id: userId },
      select: { email: true, locale: true },
    });
    if (!user) return;

    const locale = hasLocale(routing.locales, user.locale)
      ? user.locale
      : routing.defaultLocale;

    const base = env.appUrl.replace(/\/+$/, "");
    const mail = await buildPurchaseConfirmationEmail(
      locale,
      `${base}/${locale}/withdrawal`,
    );

    await sendEmail({ to: user.email, ...mail });
  } catch (error) {
    console.error("[stripe] potvrzení o nákupu se nepodařilo odeslat", error);
  }
}

export async function POST(request: Request) {
  const signature = request.headers.get("stripe-signature");
  const secret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!signature || !secret) {
    return NextResponse.json({ error: "missing signature" }, { status: 400 });
  }

  // Podpis se ověřuje proti nezměněnému tělu požadavku — proto `text()`,
  // ne `json()`. Jakákoliv úprava by podpis rozbila.
  const payload = await request.text();

  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(payload, signature, secret);
  } catch (error) {
    // Neplatný podpis = požadavek není od Stripu. Zahodit bez čtení obsahu.
    console.error("[stripe] neplatný podpis webhooku", error);
    return NextResponse.json({ error: "invalid signature" }, { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object;

        /*
         * Jednorázový nákup plánu v PDF. Týž koncový bod obsluhuje
         * i předplatné, takže se větve rozlišují podle režimu relace.
         *
         * Generování se odtud nespouští. Trvá minuty a webhook musí
         * odpovědět hned, jinak ho Stripe prohlásí za neúspěšný
         * a pošle ho znovu — a plán by se vyrobil dvakrát. Tady se jen
         * zapíše, že je zaplaceno; o rozpad si řekne stránka,
         * na kterou zákazník po platbě přistane.
         */
        if (session.mode === "payment") {
          await markPdfPlanPaid(session);
          break;
        }

        if (session.mode !== "subscription" || !session.subscription) break;

        const subscriptionId =
          typeof session.subscription === "string"
            ? session.subscription
            : session.subscription.id;

        // Načteme celé předplatné — session sama o sobě nenese stav ani
        // konec období, a ty potřebujeme.
        const subscription =
          await getStripe().subscriptions.retrieve(subscriptionId);

        // Uživatele si zapamatujeme z client_reference_id, pokud v metadatech
        // předplatného chybí (u některých toků se tam nepropíše).
        if (!subscription.metadata?.userId && session.client_reference_id) {
          subscription.metadata = {
            ...subscription.metadata,
            userId: session.client_reference_id,
          };
        }

        await applySubscription(subscription);
        await sendPurchaseConfirmation(subscription);
        break;
      }

      /*
       * Platba, která se potvrdí až později (převod, některé místní
       * metody). Při `checkout.session.completed` je pak ještě
       * `unpaid` a `markPdfPlanPaid` ji přeskočí — bez téhle větve by
       * zákazník zaplatil a plán by nikdy nedostal. Ve Stripu musí být
       * událost u webhooku zapnutá.
       */
      case "checkout.session.async_payment_succeeded": {
        const session = event.data.object;
        if (session.mode === "payment") await markPdfPlanPaid(session);
        break;
      }

      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted": {
        await applySubscription(event.data.object);
        break;
      }

      default:
        // Ostatní události nás nezajímají, ale musíme odpovědět 200,
        // jinak by je Stripe zkoušel doručovat znovu.
        break;
    }
  } catch (error) {
    // 500 znamená, že to Stripe zkusí znovu — což chceme, protože výpadek
    // databáze nesmí tiše shodit něčí předplatné.
    console.error("[stripe] zpracování události selhalo", event.type, error);
    return NextResponse.json({ error: "processing failed" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}

/**
 * Zaplacený jednorázový plán.
 *
 * Hledá se podle id v metadatech, a když chybí, podle id relace —
 * to se ukládá při zakládání objednávky. Dvě cesty proto, že metadata
 * se v některých tocích nepropíšou a přijít o zaplacenou objednávku
 * je ta nejdražší možná chyba.
 *
 * `updateMany` s podmínkou na stav zajistí, že opakované doručení
 * téhož webhooku nic nepřepíše: podruhé se netrefí do
 * `AWAITING_PAYMENT` a neudělá nic.
 */
async function markPdfPlanPaid(
  session: Stripe.Checkout.Session,
): Promise<void> {
  if (session.payment_status !== "paid") return;

  const id = session.metadata?.pdfPlanId;
  const where = id ? { id } : { stripeSessionId: session.id };

  const { count } = await db.pdfPlan.updateMany({
    where: { ...where, status: "AWAITING_PAYMENT" },
    data: { status: "PAID", paidAt: new Date(), stripeSessionId: session.id },
  });

  if (count === 0) {
    // Buď už to proběhlo, nebo objednávka chybí. To druhé je vážné:
    // zákazník zaplatil a nemá za co.
    const exists = await db.pdfPlan.count({ where });
    if (exists === 0) {
      console.error(
        "[stripe] zaplacený plán v PDF nemá objednávku",
        session.id,
        id ?? "bez id",
      );
    }
  }
}
