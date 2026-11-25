// Written by /ards-design. Renders the real component in every props state of the contract.
import { SaveButton } from "../../src/components/SaveButton";

export const states = {
  default: <SaveButton />,
  pending: <SaveButton isPending />,
  disabled: <SaveButton isDisabled />,
};
