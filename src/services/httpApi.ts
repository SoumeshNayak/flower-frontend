import { API_BASE_URL } from "../config";
import type { Role, LoginType, JudgeEntry, Judge, Registration, ResultRow, ParticipantType } from "../types";
import { openCheckout } from "./razorpay";
import { isPhoneEmail } from "../contact";
import type { Api } from "./types";

/**
 * Spring Boot implementation. Endpoint paths below are a PROPOSAL -
 * change them here (and only here) to match the real controllers.
 * The JWT/session token is sent as a Bearer header.
 */
async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = sessionStorage.getItem("plaToken");
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      message = body.message || body.error || message;
    } catch { /* non-JSON error body */ }
    throw new Error(message);
  }
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}

const post = <T>(path: string, body?: unknown) =>
  request<T>(path, { method: "POST", body: body === undefined ? undefined : JSON.stringify(body) });

/** Category codes like "B/a" are ids in our database. The list is loaded once and kept. */
interface CategoryGroupDto { classCode: string; options: { id: number; code: string; appliesTo: "BOTH" | "INDIVIDUAL" | "ORGANIZATION" }[] }
// one code can have two categories ("A/-" is Queen for individuals and King for organizations)
interface CategoryRef { id: number; appliesTo: string }
let categoryIdCache: Promise<Map<string, CategoryRef[]>> | null = null;

function loadCategoryIds(): Promise<Map<string, CategoryRef[]>> {
  if (!categoryIdCache) {
    categoryIdCache = request<CategoryGroupDto[]>("/categories")
      .then((groups) => {
        const map = new Map<string, CategoryRef[]>();
        groups.forEach((g) => g.options.forEach((o) => {
          const key = `${g.classCode}/${o.code}`;
          map.set(key, [...(map.get(key) ?? []), { id: o.id, appliesTo: o.appliesTo }]);
        }));
        return map;
      })
      .catch((e) => { categoryIdCache = null; throw e; });
  }
  return categoryIdCache;
}

// With a type (registration): the one category of that type. Without (judge assignment): every category with that code.
async function toCategoryIds(codes: string[], type?: ParticipantType): Promise<number[]> {
  const map = await loadCategoryIds();
  const scope = type === "INDIVIDUAL" ? "INDIVIDUAL" : type === "INSTITUTION" ? "ORGANIZATION" : null;
  return codes.flatMap((code) => {
    const refs = (map.get(code) ?? []).filter((r) => !scope || r.appliesTo === "BOTH" || r.appliesTo === scope);
    if (refs.length === 0) throw new Error(`Unknown competition entry: ${code}`);
    return refs.map((r) => r.id);
  });
}

/** After the popup closes, wait for the webhook to confirm the payment and create the token. */
async function waitUntilPaid(orderId: string): Promise<void> {
  for (let i = 0; i < 30; i++) {
    const s = await request<{ status: string; token: string | null }>(`/participant/payments/${orderId}/status`);
    if (s.status === "PAID" && s.token) return;
    await new Promise((r) => setTimeout(r, 2000));
  }
  throw new Error("Payment received. Your token is being prepared, please refresh this page in a minute.");
}

/** A judge as our backend sends it. The screens use "B/a" style codes and string ids. */
interface JudgeDto {
  id: number;
  name: string | null;
  email: string;
  status: string;
  categories: { classCode: string; subCode: string }[];
}

const toJudge = (j: JudgeDto): Judge => ({
  id: String(j.id),
  name: j.name || j.email,
  email: j.email,
  categoryCodes: j.categories.map((c) => `${c.classCode}/${c.subCode}`),
});

/** Removed judges are blocked in our backend, so only approved judges are shown. */
async function listJudges(): Promise<Judge[]> {
  const all = await request<JudgeDto[]>("/admin/judges");
  return all.filter((j) => j.status === "APPROVED").map(toJudge);
}

/** Our backend names for the two login buttons and for the roles. */
const LOGIN_AS: Record<LoginType, "USER" | "JUDGE"> = { Individual: "USER", Judge: "JUDGE" };
const ROLE: Record<string, Role> = { PARTICIPANT: "INDIVIDUAL", JUDGE: "JUDGE", ADMIN: "ADMIN" };

export const httpApi: Api = {
  sendOtp: async (contact, type) => {
    await post("/auth/request-otp", { ...contact, loginAs: LOGIN_AS[type] });
  },
  verifyOtp: async (contact, otp, type) => {
    const r = await post<{ token: string; role: string; email: string }>(
      "/auth/verify-otp", { ...contact, otp, loginAs: LOGIN_AS[type] });
    return { email: r.email, role: ROLE[r.role], token: r.token };
  },

  submitRegistration: async (input) => {
    const categoryIds = await toCategoryIds(input.entryCodes, input.participantType);
    const profile = {
      name: input.name,
      contactPerson: input.contactPerson,
      mobile: input.mobile,
      telephone: input.telephone,
      address: input.address,
      declarationAccepted: input.declarationAccepted,
      categoryIds,
    };

    if (input.participantType === "INDIVIDUAL") {
      await post("/participant/register/individual", profile);
    } else {
      if (input.paymentMethod === "OFFLINE") {
        throw new Error("Offline payment is not available yet. Please choose online payment.");
      }
      const order = await post<{ orderId: string; amountPaise: number; keyId: string }>(
        "/participant/register/organization/order",
        { ...profile, orgEmail: isPhoneEmail(input.email) ? undefined : input.email, plantCount: input.entryCodes.length });
      await openCheckout({
        keyId: order.keyId, orderId: order.orderId, amountPaise: order.amountPaise,
        name: input.name, email: isPhoneEmail(input.email) ? "" : input.email,
      });
      await waitUntilPaid(order.orderId);
    }

    const reg = await request<Registration | undefined>("/participant/me");
    if (!reg) throw new Error("Your registration could not be found. Please try again.");
    return reg;
  },
  getMyRegistration: async () => (await request<Registration | undefined>("/participant/me")) ?? null,
  getOrgFee: async () => (await request<{ feePerPlantRupees: number }>("/participant/org-fee")).feePerPlantRupees,

  getStats: () => request("/admin/stats"),
  listRegistrations: () => request<Registration[]>("/admin/registrations"),
  updateRegistration: async (id, input) => {
    const categoryIds = await toCategoryIds(input.entryCodes, input.participantType);
    return request<Registration>(`/admin/registrations/${id}`, {
      method: "PUT",
      body: JSON.stringify({
        name: input.name, contactPerson: input.contactPerson, mobile: input.mobile,
        telephone: input.telephone, address: input.address, categoryIds,
      }),
    });
  },
  // the registration id is the token number
  deleteRegistration: (id) => request(`/admin/tokens/${id}`, { method: "DELETE" }),
  listJudges,
  addJudge: async ({ name, email }) => {
    await post("/admin/judges/approve", { email, name });
    const added = (await listJudges()).find((j) => j.email === email.trim().toLowerCase());
    if (!added) throw new Error("Could not add the judge.");
    return added;
  },
  removeJudge: (id) => request(`/admin/judges/${id}`, { method: "DELETE" }),
  assignCategories: async (judgeId, categoryCodes) => {
    const categoryIds = await toCategoryIds(categoryCodes);
    const updated = await request<JudgeDto>(`/admin/judges/${judgeId}/categories`, {
      method: "PUT",
      body: JSON.stringify({ categoryIds }),
    });
    return toJudge(updated);
  },
  getResults: () => request<ResultRow[]>("/admin/results/entries"),

  getJudgeView: async () => {
    const [me, entries] = await Promise.all([
      request<{ name: string; categoryCodes: string[] }>("/judge/me"),
      request<Array<Omit<JudgeEntry, "tokenNumber"> & { token: string }>>("/judge/entries"),
    ]);
    return {
      name: me.name,
      categoryCodes: me.categoryCodes,
      entries: entries.map((e) => ({
        entryId: e.entryId, code: e.code, classLetter: e.classLetter,
        categoryLabel: e.categoryLabel, tokenNumber: e.token, marks: e.marks, remark: e.remark ?? "",
      })),
    };
  },
  // entryId looks like "0004-2" = token "0004" in category id 2
  saveMarks: async (entryId, marks, remark) => {
    const dash = entryId.indexOf("-");
    await post("/judge/reviews", {
      token: entryId.slice(0, dash),
      categoryId: Number(entryId.slice(dash + 1)),
      score: marks,
      remark,
    });
  },
};
