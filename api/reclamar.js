// ============================================================
//  Función serverless de Vercel: POST /api/reclamar
//  Recibe { userId } y le asigna el rol navideño con tu bot.
//  Las credenciales vienen de variables de entorno (Vercel → Settings).
// ============================================================
const DISCORD_API = "https://discord.com/api/v10";

module.exports = async function handler(req, res) {
  // Solo aceptamos POST
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ ok: false, error: "Método no permitido" });
  }

  const { DISCORD_TOKEN, GUILD_ID, ROLE_ID } = process.env;
  if (!DISCORD_TOKEN || !GUILD_ID || !ROLE_ID) {
    console.error("Faltan variables de entorno: DISCORD_TOKEN, GUILD_ID o ROLE_ID");
    return res.status(500).json({ ok: false, error: "Servidor mal configurado" });
  }

  // Vercel ya convierte el JSON en objeto; por las dudas aceptamos también texto
  let body = req.body;
  if (typeof body === "string") {
    try { body = JSON.parse(body); } catch { body = {}; }
  }
  const userId = String(body?.userId ?? "").trim();

  // Misma validación que la página: 17 a 20 dígitos
  if (!/^\d{17,20}$/.test(userId)) {
    return res.status(400).json({ ok: false, error: "ID inválido" });
  }

  const headers = {
    Authorization: `Bot ${DISCORD_TOKEN}`,
    "Content-Type": "application/json",
    "User-Agent": "RegaloNavidad (https://vercel.com, 1.0)",
  };

  try {
    // 1) ¿Está en el servidor? ¿Ya tiene el rol?
    const miembro = await fetch(`${DISCORD_API}/guilds/${GUILD_ID}/members/${userId}`, { headers });

    if (miembro.status === 404) {
      return res.status(404).json({ ok: false, error: "Ese usuario no está en el servidor" });
    }
    if (!miembro.ok) {
      console.error("Error al consultar miembro:", miembro.status, await miembro.text());
      return res.status(502).json({ ok: false, error: "Error al hablar con Discord" });
    }

    const datos = await miembro.json();
    if (datos.roles?.includes(ROLE_ID)) {
      return res.status(200).json({ ok: true, yaLoTenia: true });
    }

    // 2) Asignar el rol
    const put = await fetch(`${DISCORD_API}/guilds/${GUILD_ID}/members/${userId}/roles/${ROLE_ID}`, {
      method: "PUT",
      headers,
    });

    if (put.status === 204) {
      console.log(`Rol entregado a ${userId}`);
      return res.status(200).json({ ok: true });
    }

    // 403 casi siempre = el rol del bot está por debajo del navideño, o falta "Gestionar roles"
    console.error("Error al asignar rol:", put.status, await put.text());
    return res.status(502).json({ ok: false, error: "No se pudo asignar el rol" });
  } catch (err) {
    console.error("Error inesperado:", err);
    return res.status(500).json({ ok: false, error: "Error interno" });
  }
};
