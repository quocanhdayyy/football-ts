import type { Candidate } from "./performance";
import { roles as catalog } from "./config";

// Display labels for the V3 input metrics; percentages are stored as 0–100.
export const metricLabels: Record<string, { label: string; unit: "PER_90" | "PERCENT" }> = {
  goalsPer90: { label: "Bàn thắng / 90'", unit: "PER_90" },
  assistsPer90: { label: "Kiến tạo / 90'", unit: "PER_90" },
  expectedGoalsPer90: { label: "xG / 90'", unit: "PER_90" },
  expectedAssistsPer90: { label: "xA / 90'", unit: "PER_90" },
  keyPassesPer90: { label: "Đường chuyền tạo cơ hội / 90'", unit: "PER_90" },
  passesCompletedPer90: { label: "Chuyền thành công / 90'", unit: "PER_90" },
  progressivePassesPer90: { label: "Chuyền tịnh tiến / 90'", unit: "PER_90" },
  progressiveCarriesPer90: { label: "Kéo bóng tịnh tiến / 90'", unit: "PER_90" },
  tacklesWonPer90: { label: "Tắc bóng thành công / 90'", unit: "PER_90" },
  interceptionsPer90: { label: "Cắt bóng / 90'", unit: "PER_90" },
  possessionAdjustedTacklesPer90: { label: "Tắc bóng (PAdj) / 90'", unit: "PER_90" },
  possessionAdjustedInterceptionsPer90: { label: "Cắt bóng (PAdj) / 90'", unit: "PER_90" },
  aerialWinPercentage: { label: "Tỷ lệ thắng không chiến", unit: "PERCENT" },
  pressuresPer90: { label: "Pressing / 90'", unit: "PER_90" },
  pressureSuccessPercentage: { label: "Tỷ lệ pressing thành công", unit: "PERCENT" },
  attackingThirdRecoveriesPer90: { label: "Thu hồi bóng 1/3 sân đối phương / 90'", unit: "PER_90" },
  sprintsPer90: { label: "Nước rút / 90'", unit: "PER_90" },
  distanceKmPer90: { label: "Quãng đường (km) / 90'", unit: "PER_90" },
  goalsPreventedPer90: { label: "Bàn thua ngăn được / 90'", unit: "PER_90" },
  savePercentage: { label: "Tỷ lệ cản phá", unit: "PERCENT" },
  crossStopPercentage: { label: "Tỷ lệ bắt bóng bổng", unit: "PERCENT" },
  defensiveActionsOutsideBoxPer90: { label: "Hành động phòng ngự ngoài vòng cấm / 90'", unit: "PER_90" },
};

type Explained = Record<string, { raw: number; percentile: number; status: string }>;
const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Signature metrics for the detail view: the weighted metrics of the chosen (or
 * best) role, strongest percentile first. Without a role vector (player not
 * eligible for the requirement) the group's most-weighted metrics are returned
 * with raw values only, since no comparable percentile was computed.
 */
export function highlights(candidate: Candidate | undefined, metrics: Explained | null, roleId: string | null, limit = 5, order: "percentile" | "weight" = "percentile") {
  if (!candidate?.group) return [];
  const role = catalog.find(r => r.id === roleId);
  const weights: Record<string, number> = {};
  for (const r of role ? [role] : catalog.filter(r => r.group === candidate.group))
    for (const [key, w] of Object.entries(r.weights)) if (w > 0) weights[key] = (weights[key] ?? 0) + w;
  const keys = Object.keys(weights).filter(key => metricLabels[key] && (metrics?.[key] || candidate.metrics[key]));
  const rows = keys.map(key => {
    const explained = metrics?.[key], m = candidate.metrics[key];
    return { key, ...metricLabels[key]!, value: round2(explained?.raw ?? m!.value), percentile: explained ? round2(explained.percentile) : null,
      estimated: (explained?.status ?? m!.status) === "ESTIMATED" };
  });
  // "weight" keeps a fixed, role-defined order so radar shapes are comparable between players.
  rows.sort((a, b) => order === "percentile" && metrics ? (b.percentile ?? -1) - (a.percentile ?? -1) || weights[b.key]! - weights[a.key]! : weights[b.key]! - weights[a.key]! || a.key.localeCompare(b.key));
  return rows.slice(0, limit);
}

/** Every weighted metric of one role, in role-weight order, for the detail radar chart. */
export function radar(candidate: Candidate | undefined, metrics: Explained | null, roleId: string | null) {
  const role = catalog.find(r => r.id === roleId);
  if (!role || !metrics) return null;
  return { roleId: role.id, roleName: role.name, metrics: highlights(candidate, metrics, role.id, Infinity, "weight") };
}
