import type { ReactNode } from "react";

type LabelledButtonProps = { label: string; icon: ReactNode; onPress: () => void };

export function LabelledButton({ label, icon, onPress }: LabelledButtonProps) {
  return (
    <button type="button" aria-label={label} onClick={onPress}>
      <span aria-hidden="true">{icon}</span>
    </button>
  );
}
