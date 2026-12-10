import { defineHandler } from "nitro";

const CANONICAL_HOST = "vector.ecomindsx.com.br";
const REDIRECT_HOSTS = new Set(["ecomindsx.com.br", "www.ecomindsx.com.br"]);

export default defineHandler((event) => {
  const url = event.url ?? new URL(event.req.url);
  const hostHeader = (event.req.headers.get("host") || url.hostname || "")
    .split(":")[0]
    .toLowerCase();

  if (REDIRECT_HOSTS.has(hostHeader)) {
    const target = `https://${CANONICAL_HOST}${url.pathname}${url.search}`;
    return Response.redirect(target, 301);
  }
});
