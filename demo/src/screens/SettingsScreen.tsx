import { useState } from "react";
import { saveSettings } from "../api/settings";
import { SaveButton } from "../components/SaveButton";

export function SettingsScreen() {
  const [businessName, setBusinessName] = useState("Bella Trattoria");
  const [smsFollowUp, setSmsFollowUp] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function handleSave() {
    setSaving(true);
    setMessage(null);
    try {
      await saveSettings({ businessName, smsFollowUp });
      setMessage("Saved");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Something went wrong");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section>
      <h1 className="mb-6 text-2xl font-semibold">Receptionist settings</h1>

      <label className="mb-1 block text-sm text-gray-700" htmlFor="business-name">
        Business name
      </label>
      <input
        id="business-name"
        className="mb-5 w-full rounded border border-gray-400 bg-white px-3 py-2"
        value={businessName}
        onChange={(event) => setBusinessName(event.target.value)}
      />

      <div className="mb-6 flex items-center gap-3">
        <div
          onClick={() => setSmsFollowUp(!smsFollowUp)}
          className={`h-6 w-11 cursor-pointer rounded-full p-0.5 ${smsFollowUp ? "bg-blue-600" : "bg-gray-400"}`}
        >
          <div className={`h-5 w-5 rounded-full bg-white transition ${smsFollowUp ? "translate-x-5" : ""}`} />
        </div>
        <span className="text-sm">Send an SMS follow-up after each call</span>
      </div>

      <div className="flex items-center gap-4">
        <SaveButton onPress={handleSave} isPending={saving} isDisabled={businessName.trim() === ""} />
        {message && <span className="text-sm text-gray-700">{message}</span>}
      </div>
    </section>
  );
}
