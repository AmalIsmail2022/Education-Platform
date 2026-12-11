import "server-only";
import { RedeemFailureModel } from "@/models";

// Counts failed attempts per key for one hour (the collection's TTL index
// deletes them after that). Used for wrong recharge codes, wrong check-in
// codes, wrong passwords and "forgot password" emails.
export const ipOf = (request) => request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";

// true when any of the keys already reached `max` failures this hour
export async function isBlocked(keys, max) {
  const counts = await Promise.all(keys.map((key) => RedeemFailureModel.countDocuments({ key })));
  return counts.some((n) => n >= max);
}

export async function recordFailure(keys) {
  await RedeemFailureModel.insertMany(keys.map((key) => ({ key })));
}

export async function clearFailures(keys) {
  await RedeemFailureModel.deleteMany({ key: { $in: keys } });
}
