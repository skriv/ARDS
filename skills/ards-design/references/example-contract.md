# Feedback form behavior contract · v6

A user submits an email address and a message. In v2, a successful submission keeps the submitted email for a follow-up and clears the message (F06).

## Scope

- `src/components/FeedbackForm.tsx`
- `src/screens/FeedbackScreen.tsx`

## Replaced

| Where | Before | Now |
| --- | --- | --- |
| `src/screens/FeedbackScreen.tsx` | A plain "Contact us" link to an email address | The feedback form: email, user, message, optional rating, Send and Send later |

## Affected

Nothing outside the flow.

## Integration

`FeedbackForm` calls `send({ email, user, message }): Promise<void>` with email and message trimmed and one required user name. A selected rating adds an integer from 1 to 5 to the payload; an unrated submission omits the rating. The local adapter posts JSON to `/api/feedback`. It resolves only when the service confirms acceptance with `{ accepted: true }` after saving the record. Network failures, non-success HTTP statuses, and business rejections in successful HTTP responses reject the promise. Show the same user-facing error for each. A retry is a new attempt.

## Acceptance scenarios

| ID | Action or condition | Expected observation |
| --- | --- | --- |
| F01 | Open the form. | The required fields are empty, have accessible names, and can be reached by keyboard. No errors appear. |
| F02 | Submit the required fields empty. | Each field shows its required error. Email receives focus. No request is sent. |
| F03 | Submit an invalid email and a whitespace-only message. Edit one field. | Both fields show errors. Focus moves to the first invalid field. Editing clears only that field’s error. No request is sent. |
| F04 | Submit valid input by clicking Send or pressing Enter in Email. Press Enter in Message while composing. | Each submission sends one request with trimmed values. Enter in Message inserts a newline without submitting. |
| F05 | Hold the response open and attempt to submit again. | Both values remain readable and read-only. The button reads “Sending…”. The request count stays at one. |
| F06 | The service confirms acceptance. Then edit either field. | The status region says “Thanks! Your message was sent.” The form becomes editable, keeps the submitted email and clears the message. The next edit dismisses the confirmation. |
| F07 | Simulate a server error, a business rejection or a lost connection. | An alert says “Your message could not be sent. Please try again.” Both fields keep their entered values and become editable. No success confirmation appears. |
| F08 | Retry after an error and then accept the request. | The alert clears when the retry begins. Exactly one new request is made. Acceptance produces F06. |
| F09 | Tab from Message to the optional five-star rating. Pick a score with the arrow keys, then Tab again. | Initially no rating is selected. Tab enters at the first star or the selected score. Arrows move focus and select immediately, stopping at the ends. Tab continues to Send. Picking a score never submits. |
| F10 | Submit feedback with or without a rating. | A selected score is locked while pending, retained on error, saved with accepted feedback and cleared after success. An unrated submission is valid. |
| F11 | Open Users or submit with no user selected. Choose a user and submit again. | Users starts unselected and offers Alice, Ben and Sofia. Missing selection blocks submission and shows a field error. The selected name is locked while pending, saved with feedback, and retained for retry or follow-up. |
| F12 | Open the form or its state preview and change the system color scheme. | Both screens keep the project's fonts and colours and follow the system light or dark preference. Keyboard focus stays visible. |
| F13 | Click Send later or activate it with the keyboard. | Below the rating, the Feedback actions group contains the primary Send button with a paper-plane icon and the secondary Send later button with a clock icon. Activating Send later preserves the entered values and leaves the form idle. It does not validate, submit, save or schedule feedback. Both buttons are disabled during submission. |

## Verification

Run every scenario through the wired form. Control pending and failure responses at the HTTP boundary. For a successful submission, also verify that the local service saved the submitted values.
