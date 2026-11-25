import { Alert } from "@heroui/react";

type SaveResultProps = {
  /** Developer slot: "success" after a save, "danger" after a failed one. */
  status: "success" | "danger";
  /** Developer slot: the text to show. */
  message: string;
};

export function SaveResult({ status, message }: SaveResultProps) {
  return (
    <Alert status={status} role={status === "danger" ? "alert" : "status"}>
      <Alert.Indicator />
      <Alert.Content>
        <Alert.Title>{message}</Alert.Title>
      </Alert.Content>
    </Alert>
  );
}
