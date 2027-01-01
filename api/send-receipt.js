import { Resend } from "resend";

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/;

function isAllowedOrigin(origin) {
  if (!origin) return true;
  const configured = process.env.FRONTEND_URL?.replace(/\/+$/, "");
  const allowed = new Set(
    [
      configured,
      "https://skillorbit.xyz",
      "https://www.skillorbit.xyz",
    ].filter(Boolean)
  );

  if (allowed.has(origin)) return true;

  try {
    const { hostname } = new URL(origin);
    return (
      hostname === "localhost" ||
      hostname === "127.0.0.1" ||
      hostname.endsWith(".vercel.app")
    );
  } catch {
    return false;
  }
}

export default async function handler(req, res) {
  const origin = req.headers.origin;
  res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (origin && isAllowedOrigin(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
  }

  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST, OPTIONS");
    return res.status(405).json({ error: "Method not allowed" });
  }

  if (origin && !isAllowedOrigin(origin)) {
    return res.status(403).json({ error: "Origin not allowed" });
  }

  if (!resend) {
    return res.status(500).json({ error: "Email service is not configured" });
  }

  try {
    const { email } = req.body || {};

    if (!email || typeof email !== "string") {
      return res.status(400).json({ error: "Email is required" });
    }

    const cleanEmail = email.trim().toLowerCase();
    if (cleanEmail.length > 254 || !EMAIL_REGEX.test(cleanEmail)) {
      return res.status(400).json({ error: "Invalid email format" });
    }

    const audienceId = process.env.RESEND_AUDIENCE_ID;
    const adminEmail = process.env.ADMIN_EMAIL || "iakovan2329@gmail.com";
    const senderEmail = process.env.EMAIL_FROM || "SkillOrbit <waitlist@skillorbit.xyz>";
    const siteUrl = process.env.FRONTEND_URL || "https://skillorbit.xyz";

    if (audienceId) {
      const { data: existingContact } = await resend.contacts.get({
        email: cleanEmail,
        audienceId,
      });

      if (existingContact) {
        return res.status(409).json({
          error: "Already registered",
          code: "ALREADY_EXISTS",
        });
      }

      const { error: createContactError } = await resend.contacts.create({
        email: cleanEmail,
        audienceId,
        unsubscribed: false,
      });

      if (createContactError) {
        console.error("[Resend Contact Create Error]:", createContactError);
      }
    }

    const [userMail, adminMail] = await Promise.all([
      resend.emails.send({
        from: senderEmail,
        to: [cleanEmail],
        subject: "Место в раннем доступе SkillOrbit за тобой",
        html: `
          <div style="background-color: #F3F2FA; padding: 32px 16px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;">
            <div style="max-width: 560px; margin: 0 auto; background-color: #FFFFFF; border-radius: 24px; border: 1px solid #E3E1F2; overflow: hidden;">
              <div style="background-color: #1C1853; padding: 28px 32px;">
                <div style="font-size: 11px; font-weight: 700; letter-spacing: 0.16em; text-transform: uppercase; color: rgba(243, 242, 250, 0.72); margin-bottom: 10px;">
                  EARLY ACCESS · SKILLORBIT
                </div>
                <h1 style="margin: 0; font-size: 24px; line-height: 1.25; font-weight: 800; color: #FFFFFF;">
                  Место в раннем доступе за тобой
                </h1>
              </div>

              <div style="padding: 32px;">
                <p style="margin: 0 0 16px; font-size: 15px; line-height: 1.65; color: #0A0A12;">
                  Привет. Мы добавили адрес <strong style="color: #1C1853;">${cleanEmail}</strong> в первую волну участников SkillOrbit.
                </p>
                <p style="margin: 0 0 24px; font-size: 15px; line-height: 1.65; color: #3B3954;">
                  Как только откроем платформу, напишем тебе первым. Сможешь обмениваться навыками с однокурсниками, разбирать сложные темы за один созвон и получить стартовые бонусные баллы на первые занятия.
                </p>

                <div style="margin: 28px 0;">
                  <a href="${siteUrl}" style="display: inline-block; padding: 14px 26px; background-color: #1C1853; color: #FFFFFF; font-weight: 700; font-size: 13px; letter-spacing: 0.06em; text-transform: uppercase; text-decoration: none; border-radius: 999px;">
                    Перейти на SkillOrbit
                  </a>
                </div>

                <div style="margin-top: 28px; padding-top: 18px; border-top: 1px solid #E3E1F2;">
                  <p style="margin: 0 0 6px; font-size: 12px; font-weight: 600; color: #1C1853;">
                    SkillOrbit · SKILLS MOVE YOU FORWARD
                  </p>
                  <p style="margin: 0; font-size: 12px; line-height: 1.5; color: #656380;">
                    Если письмо пришло по ошибке и ты не оставлял заявку на <a href="${siteUrl}" style="color: #1C1853; text-decoration: underline;">skillorbit.xyz</a>, просто проигнорируй его.
                  </p>
                </div>
              </div>
            </div>
          </div>
        `,
      }),
      resend.emails.send({
        from: senderEmail,
        to: [adminEmail],
        subject: "Новая заявка в ранний доступ SkillOrbit",
        html: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; padding: 20px; line-height: 1.6; color: #0A0A12;">
            <h2 style="margin: 0 0 12px; color: #1C1853;">Новая уникальная заявка на сайте</h2>
            <p style="margin: 0 0 8px;">Email пользователя: <strong>${cleanEmail}</strong></p>
            <p style="margin: 0; color: #656380;">Дата заявки: ${new Date().toLocaleString("ru-RU", { timeZone: "Asia/Tashkent" })}</p>
          </div>
        `,
      }),
    ]);

    if (adminMail.error) {
      console.error("[Resend Admin Mail Error]:", adminMail.error);
    }

    if (userMail.error) {
      return res.status(400).json({ error: userMail.error.message });
    }

    return res.status(200).json({
      success: true,
      data: { userEmailId: userMail.data?.id, adminEmailId: adminMail.data?.id },
    });
  } catch (err) {
    console.error("[Send Receipt Error]:", err);
    return res.status(500).json({ error: err.message || "Internal Server Error" });
  }
}