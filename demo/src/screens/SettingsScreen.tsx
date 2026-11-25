import { useState } from "react";
import { Typography } from "@heroui/react";
import { saveSettings } from "../api/settings";
import { BusinessNameField } from "../components/BusinessNameField";
import { SaveButton } from "../components/SaveButton";
import { SaveResult } from "../components/SaveResult";
import { SmsFollowUpSwitch } from "../components/SmsFollowUpSwitch";

type Result = { status: "success" | "danger"; message: string };

export function SettingsScreen() {
  const [businessName, setBusinessName] = useState("Bella Trattoria");
  const [smsFollowUp, setSmsFollowUp] = useState(true);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const nameMissing = businessName.trim() === "";

  async function handleSave() {
    setSaving(true);
    setResult(null);
    try {
      await saveSettings({ businessName, smsFollowUp });
      setResult({ status: "success", message: "Saved" });
    } catch (error) {
      setResult({ status: "danger", message: error instanceof Error ? error.message : "Something went wrong" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="flex flex-col items-start gap-6">
      <Typography type="h2">Receptionist settings</Typography>
      <BusinessNameField value={businessName} onChange={setBusinessName} isInvalid={nameMissing} />
      <SmsFollowUpSwitch isSelected={smsFollowUp} onChange={setSmsFollowUp} />
      <SaveButton onPress={handleSave} isPending={saving} isDisabled={nameMissing} />
      {result && <SaveResult status={result.status} message={result.message} />}
    </section>
  );
}
