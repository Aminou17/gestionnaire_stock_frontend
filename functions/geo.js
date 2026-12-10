// Fonction Cloudflare Pages servie sur /geo : la ville approximative du visiteur, déduite de son adresse
// réseau par Cloudflare. Le navigateur ne demande aucune autorisation et l'adresse n'est jamais renvoyée.
export const onRequestGet = ({ request }) => {
    const cf = request.cf ?? {};
    const body = JSON.stringify({
        country: cf.country ?? null,
        region: cf.region ?? null,
        city: cf.city ?? null,
    });

    return new Response(body, {
        headers: { "content-type": "application/json", "cache-control": "no-store" },
    });
};
