const BLOCKED_HOSTS = new Set(["localhost", "0.0.0.0", "127.0.0.1", "::1"]);
const PRIVATE_IPV4 = /^(10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/;
export class ConnectorError extends Error { constructor(public code: string, message: string, public retryable = false) { super(message); } }
export function validatePublicHttpsUrl(input: string, allowedHosts?: string[]) {
  let url: URL; try { url = new URL(input); } catch { throw new ConnectorError("INVALID_URL", "URL inválida."); }
  if (url.protocol !== "https:") throw new ConnectorError("HTTPS_REQUIRED", "A fonte deve usar HTTPS.");
  const host = url.hostname.toLowerCase();
  if (BLOCKED_HOSTS.has(host) || PRIVATE_IPV4.test(host)) throw new ConnectorError("PRIVATE_HOST_BLOCKED", "Endereço local ou privado bloqueado.");
  if (allowedHosts?.length && !allowedHosts.some((item) => host === item || host.endsWith(`.${item}`))) throw new ConnectorError("HOST_NOT_ALLOWED", "Domínio não autorizado para este conector.");
  return url;
}
export async function fetchJson<T>(input: string, options: { allowedHosts?: string[]; timeoutMs?: number } = {}): Promise<T> {
  const url = validatePublicHttpsUrl(input, options.allowedHosts);
  const controller = new AbortController(); const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 15000);
  try {
    const response = await fetch(url, { signal: controller.signal, redirect: "error", headers: { Accept: "application/json", "User-Agent": "CaptaGov/0.1 (+public-data-connector)" }, cache: "no-store" });
    if (!response.ok) throw new ConnectorError(`HTTP_${response.status}`, `Fonte respondeu HTTP ${response.status}.`, response.status >= 500 || response.status === 429);
    return await response.json() as T;
  } catch (error) {
    if (error instanceof ConnectorError) throw error;
    if (error instanceof Error && error.name === "AbortError") throw new ConnectorError("TIMEOUT", "Tempo limite da fonte excedido.", true);
    throw new ConnectorError("NETWORK_ERROR", "Não foi possível consultar a fonte oficial.", true);
  } finally { clearTimeout(timer); }
}
export async function fetchGraphql<T>(input: string, body: { operationName?: string; query: string; variables?: Record<string, unknown> }, options: { allowedHosts?: string[]; timeoutMs?: number } = {}): Promise<T> {
  const url = validatePublicHttpsUrl(input, options.allowedHosts);
  const controller = new AbortController(); const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 15000);
  try {
    const response = await fetch(url, { method: "POST", signal: controller.signal, redirect: "error", headers: { "Content-Type": "application/json", Accept: "application/json", "User-Agent": "CaptaGov/0.1 (+public-data-connector)" }, cache: "no-store", body: JSON.stringify(body) });
    if (!response.ok) throw new ConnectorError(`HTTP_${response.status}`, `Fonte respondeu HTTP ${response.status}.`, response.status >= 500 || response.status === 429);
    const json = await response.json() as { data?: T; errors?: { message?: string }[] };
    if (json.errors?.length) throw new ConnectorError("GRAPHQL_ERROR", json.errors.map((item) => item.message).filter(Boolean).join("; ") || "A fonte retornou erro GraphQL.");
    return json.data as T;
  } catch (error) {
    if (error instanceof ConnectorError) throw error;
    if (error instanceof Error && error.name === "AbortError") throw new ConnectorError("TIMEOUT", "Tempo limite da fonte excedido.", true);
    throw new ConnectorError("NETWORK_ERROR", "Não foi possível consultar a fonte oficial.", true);
  } finally { clearTimeout(timer); }
}
export async function fetchText(input:string,options:{allowedHosts?:string[];timeoutMs?:number}={}):Promise<string>{
  const url=validatePublicHttpsUrl(input,options.allowedHosts);const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),options.timeoutMs??20000);
  try{const response=await fetch(url,{signal:controller.signal,redirect:"error",headers:{Accept:"text/html,application/json","User-Agent":"CaptaGov/0.1 (+public-data-connector)"},cache:"no-store"});if(!response.ok)throw new ConnectorError(`HTTP_${response.status}`,`Fonte respondeu HTTP ${response.status}.`,response.status>=500||response.status===429);return await response.text();}catch(error){if(error instanceof ConnectorError)throw error;if(error instanceof Error&&error.name==="AbortError")throw new ConnectorError("TIMEOUT","Tempo limite da fonte excedido.",true);throw new ConnectorError("NETWORK_ERROR","Não foi possível consultar a fonte oficial.",true);}finally{clearTimeout(timer);}
}
