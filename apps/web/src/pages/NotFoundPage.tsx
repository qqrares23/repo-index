import { Link } from "react-router";
import { EmptyState } from "../components/shared/EmptyState";

export function NotFoundPage() {
  return (
    <EmptyState title="Page not found">
      <Link to="/" className="btn btn-primary btn-sm mt-2">Back to the index</Link>
    </EmptyState>
  );
}
