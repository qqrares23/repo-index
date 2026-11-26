import { useTheme } from "../../hooks/useTheme";
import { Icon } from "../shared/Icon";

export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  return (
    <button type="button" className="btn btn-ghost btn-square btn-sm" onClick={toggle} aria-label={`Switch to ${theme === "light" ? "dark" : "light"} theme`}>
      <Icon name={theme === "light" ? "moon" : "sun"} className="size-5" />
    </button>
  );
}
