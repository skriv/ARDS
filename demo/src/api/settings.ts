export type Settings = {
  businessName: string;
  smsFollowUp: boolean;
};

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Fake backend call: takes a moment, and rejects an empty business name. */
export async function saveSettings(settings: Settings): Promise<Settings> {
  await delay(1200);
  if (settings.businessName.trim() === "") {
    throw new Error("Business name is required");
  }
  return settings;
}
