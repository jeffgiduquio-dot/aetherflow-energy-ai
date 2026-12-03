/**
 * AetherFlow Edge Exergy Routing API (Cloudflare Worker)
 * Implements AOEP/1.0 endpoints:
 *   - GET  /v1/health
 *   - GET  /v1/pricing
 *   - POST /v1/route (also supports GET query params for quick inspection)
 */

export interface Env {
  AETHERFLOW_VERSION?: string;
  PRICING_USD_PER_1K_CALLS?: string;
  LANDAUER_JOULES_AT_300K?: string;
}

export type ThermostatMode = "harvest" | "balanced" | "surge";

interface RouteRequest {
  mode?: ThermostatMode | "auto";
  surprise?: number;
  tokens?: number;
  bitsPerToken?: number;
  gridPriceUsdPerMwh?: number;
  flexibleShare?: number;
  ambientFlux?: number;
}

const K_B = 1.380649e-23;
const DEFAULT_TEMP_K = 300.0;
const LANDAUER_J_PER_BIT = K_B * DEFAULT_TEMP_K * Math.LN2; // ~2.8705e-21 J/bit
const DENSE_LLM_JOULES_PER_TOKEN = 0.4;

const MODE_PRESETS: Record<
  ThermostatMode,
  {
    tau: number;
    recycleGain: number;
    harvestGain: number;
    dissipationFloor: number;
  }
> = {
  harvest: {
    tau: 0.42,
    recycleGain: 0.82,
    harvestGain: 0.28,
    dissipationFloor: 0.06,
  },
  balanced: {
    tau: 0.25,
    recycleGain: 0.72,
    harvestGain: 0.18,
    dissipationFloor: 0.10,
  },
  surge: {
    tau: 0.10,
    recycleGain: 0.56,
    harvestGain: 0.10,
    dissipationFloor: 0.18,
  },
};

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "X-Content-Type-Options": "nosniff",
  "Cache-Control": "no-store",
};

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload, null, 2), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...CORS_HEADERS,
    },
  });
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function selectOptimalMode(
  requested: RouteRequest["mode"],
  surprise: number,
  gridPriceUsdPerMwh: number
): ThermostatMode {
  if (requested === "harvest" || requested === "balanced" || requested === "surge") {
    return requested;
  }
  if (surprise >= 0.75) {
    return "surge";
  }
  if (gridPriceUsdPerMwh <= 0 || surprise <= 0.12) {
    return "harvest";
  }
  return "balanced";
}

function computeRouteDecision(input: RouteRequest) {
  const surprise = clamp(
    typeof input.surprise === "number" && Number.isFinite(input.surprise)
      ? input.surprise
      : 0.22,
    0,
    10
  );
  const tokens = clamp(
    typeof input.tokens === "number" && Number.isFinite(input.tokens)
      ? Math.round(input.tokens)
      : 512,
    1,
    1_000_000
  );
  const bitsPerToken = clamp(
    typeof input.bitsPerToken === "number" && Number.isFinite(input.bitsPerToken)
      ? input.bitsPerToken
      : 16,
    1,
    4096
  );
  const gridPriceUsdPerMwh =
    typeof input.gridPriceUsdPerMwh === "number" && Number.isFinite(input.gridPriceUsdPerMwh)
      ? input.gridPriceUsdPerMwh
      : 28.0;
  const flexibleShare = clamp(
    typeof input.flexibleShare === "number" && Number.isFinite(input.flexibleShare)
      ? input.flexibleShare
      : 0.5,
    0,
    1
  );
  const ambientFlux = clamp(
    typeof input.ambientFlux === "number" && Number.isFinite(input.ambientFlux)
      ? input.ambientFlux
      : gridPriceUsdPerMwh < 0
      ? 0.35
      : 0.15,
    0,
    1
  );

  const mode = selectOptimalMode(input.mode, surprise, gridPriceUsdPerMwh);
  const preset = MODE_PRESETS[mode];

  const baselineJoules = tokens * DENSE_LLM_JOULES_PER_TOKEN;
  const usefulBits = tokens * bitsPerToken;

  // Surprise-gated dissipation fraction: R(S)
  const surpriseRatio = surprise / Math.max(preset.tau, 1e-6);
  const activeFraction =
    surprise < preset.tau
      ? preset.dissipationFloor
      : clamp(
          preset.dissipationFloor + (1 - preset.dissipationFloor) * (1 - Math.exp(-0.55 * surpriseRatio)),
          preset.dissipationFloor,
          1.0
        );

  const rawActivationJoules = baselineJoules * activeFraction;
  const recycledJoules = rawActivationJoules * preset.recycleGain * (surprise < preset.tau ? 0.9 : 0.68);
  const gridBonus = gridPriceUsdPerMwh <= 0 ? 1.0 + Math.min(0.4, Math.abs(gridPriceUsdPerMwh) / 45.0) * flexibleShare : 1.0;
  const harvestedJoules = baselineJoules * preset.harvestGain * ambientFlux * gridBonus;

  const dissipatedJoules = Math.max(
    usefulBits * LANDAUER_J_PER_BIT,
    rawActivationJoules - recycledJoules
  );
  const netEnergyJoules = Math.max(
    usefulBits * LANDAUER_J_PER_BIT,
    dissipatedJoules - harvestedJoules * 0.35
  );
  const savingsPct = clamp(
    ((baselineJoules - netEnergyJoules) / baselineJoules) * 100,
    0,
    99.5
  );

  let decision: "COMPOSITOR_SKIP_RECYCLE" | "PARTIAL_SYMPLECTIC_RECYCLE" | "SURPRISE_FULL_RELAXATION";
  let skipCompute = false;
  if (surprise < preset.tau) {
    decision = "COMPOSITOR_SKIP_RECYCLE";
    skipCompute = true;
  } else if (surprise < preset.tau * 2.5) {
    decision = "PARTIAL_SYMPLECTIC_RECYCLE";
  } else {
    decision = "SURPRISE_FULL_RELAXATION";
  }

  return {
    protocol: "AOEP/1.0",
    mode,
    decision,
    skipCompute,
    webAnalogy:
      decision === "COMPOSITOR_SKIP_RECYCLE"
        ? "Compositor-Only (JS -> Style -> Composite): zero layout reflow"
        : decision === "PARTIAL_SYMPLECTIC_RECYCLE"
        ? "Layout-Free Dirty-Rect Paint (JS -> Style -> Paint -> Composite)"
        : "Full Semantic Reflow on High Surprise (JS -> Style -> Layout -> Paint -> Composite)",
    inputs: {
      surprise,
      tokens,
      bitsPerToken,
      gridPriceUsdPerMwh,
      flexibleShare,
      ambientFlux,
    },
    telemetry: {
      usefulBits,
      baselineJoules: Number(baselineJoules.toFixed(6)),
      dissipatedJoules: Number(dissipatedJoules.toFixed(6)),
      recycledJoules: Number(recycledJoules.toFixed(6)),
      harvestedJoules: Number(harvestedJoules.toFixed(6)),
      netEnergyJoules: Number(netEnergyJoules.toFixed(6)),
      savingsPct: Number(savingsPct.toFixed(2)),
      landauerBoundJoulesPerBit: LANDAUER_J_PER_BIT,
      landauerMultiple: Number((netEnergyJoules / (usefulBits * LANDAUER_J_PER_BIT)).toExponential(4)),
    },
  };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const version = env.AETHERFLOW_VERSION ?? "1.0.0";
    const pricePer1k = Number(env.PRICING_USD_PER_1K_CALLS ?? "0.0005");

    if (url.pathname === "/" || url.pathname === "/v1/health") {
      return jsonResponse({
        status: "ok",
        service: "aetherflow-edge-api",
        protocol: "AOEP/1.0",
        version,
        landauer300K_J_per_bit: LANDAUER_J_PER_BIT,
        endpoints: ["/v1/health", "/v1/pricing", "/v1/route"],
      });
    }

    if (url.pathname === "/v1/pricing") {
      return jsonResponse({
        protocol: "AOEP/1.0",
        currency: "USD",
        tiers: {
          open_core_sdk: {
            price_usd: 0,
            billing: "free_forever_mit",
            description: "Full TypeScript & Python ExergyGate SDK + interactive studio",
          },
          enthusiast_telemetry_pass: {
            price_usd: 1.99,
            billing: "monthly",
            description: "Cloud telemetry history, negative-LMP alerts, and priority leaderboard sync",
          },
          edge_routing_api: {
            price_usd_per_1k_calls: pricePer1k,
            price_usd_per_1m_calls: Number((pricePer1k * 1000).toFixed(2)),
            billing: "usage",
            description: "Ultra-low-cost /v1/route thermodynamic ExergyThermostat gateway",
          },
          field_manual_digital: {
            price_usd: 9.0,
            billing: "one_time",
            description: "Complete AetherFlow Thermodynamic AI & Web-Anatomy Field Manual",
          },
        },
      });
    }

    if (url.pathname === "/v1/route") {
      try {
        let body: RouteRequest = {};
        if (request.method === "POST") {
          const raw = await request.text();
          if (raw.trim().length > 0) {
            body = JSON.parse(raw) as RouteRequest;
          }
        } else if (request.method === "GET") {
          const modeParam = url.searchParams.get("mode");
          const surpriseParam = url.searchParams.get("surprise");
          const tokensParam = url.searchParams.get("tokens");
          const lmpParam = url.searchParams.get("gridPriceUsdPerMwh");
          body = {
            mode: (modeParam as RouteRequest["mode"]) ?? "auto",
            surprise: surpriseParam !== null ? Number(surpriseParam) : undefined,
            tokens: tokensParam !== null ? Number(tokensParam) : undefined,
            gridPriceUsdPerMwh: lmpParam !== null ? Number(lmpParam) : undefined,
          };
        } else {
          return jsonResponse({ error: "Method not allowed. Use GET or POST." }, 405);
        }

        const result = computeRouteDecision(body);
        return jsonResponse(result, 200);
      } catch (err) {
        return jsonResponse(
          {
            error: "Invalid JSON payload for /v1/route",
            details: err instanceof Error ? err.message : String(err),
          },
          400
        );
      }
    }

    return jsonResponse(
      {
        error: "Not Found",
        availableEndpoints: ["/v1/health", "/v1/pricing", "/v1/route"],
      },
      404
    );
  },
};
