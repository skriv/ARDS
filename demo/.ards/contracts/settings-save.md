# Receptionist settings contract · v1

A user changes the business name and the SMS follow-up of their AI receptionist and saves them. In v1 the screen is built from HeroUI components; a save shows its progress on the button and its result in a message below it (S04–S06).

## Scope

- `src/screens/SettingsScreen.tsx`
- `src/components/BusinessNameField.tsx`
- `src/components/SmsFollowUpSwitch.tsx`
- `src/components/SaveButton.tsx`
- `src/components/SaveResult.tsx`
- `src/api/settings.ts`

## Integration

`SettingsScreen` calls `saveSettings({ businessName, smsFollowUp }): Promise<Settings>` from `src/api/settings.ts` with the name as typed and the switch value. The local adapter is a stand-in: it waits 1.2 seconds, resolves with the saved settings, and rejects with `Error("Business name is required")` when the trimmed name is empty. A real adapter must resolve only when the settings are saved and reject on every failure. The message of a rejected `Error` is shown to the user; any other rejection shows “Something went wrong”. Pressing Save again after a result is a new attempt.

## Acceptance scenarios

| ID | Action or condition | Expected observation |
| --- | --- | --- |
| S01 | Open Settings (`#/settings`). | The heading reads “Receptionist settings”. Business name holds “Bella Trattoria”, the switch “Send an SMS follow-up after each call” is on, and “Save changes” is enabled. No message appears. |
| S02 | Clear Business name, then type a name again. | While the name is empty or only spaces, the field shows “Business name is required” and “Save changes” is disabled. Typing a name clears the error and enables the button. |
| S03 | Tab from Business name to the switch and press Space, then Tab again. | Focus is visible on the switch. Space turns it off; nothing is saved. Tab then moves to “Save changes”. |
| S04 | Press “Save changes” by click or with Enter or Space while it has focus. | The button shows a spinner, reads “Saving” and does not accept another press. Any earlier message disappears. One save is made with the current name and switch value. |
| S05 | The save succeeds. | The button reads “Save changes” again. A success message with the role status reads “Saved”. Both values stay as entered. The message stays until the next save starts. |
| S06 | The save fails. | The button reads “Save changes” again. An alert reads the error message, or “Something went wrong” when there is none. No success message appears. Both values stay as entered, and pressing Save retries (S04). |

## Verification

Run the scenarios in order on the wired screen at `#/settings`. There is no HTTP boundary in the demo: control timing and failure at the `saveSettings` adapter. S06 cannot be reached from the screen, because an empty name disables the button; force it by making the adapter reject for one run, then restore it. The demo saves nothing, so after S05 check the screen only.
