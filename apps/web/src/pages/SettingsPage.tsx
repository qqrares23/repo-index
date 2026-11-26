import { ApiTokenForm } from "../components/settings/ApiTokenForm";
import { ConnectionGuide } from "../components/settings/ConnectionGuide";
import { PageHeader } from "../components/shared/PageHeader";

export function SettingsPage() {
  return (
    <>
      <PageHeader title="Settings" description="Write access for this browser, and how to connect AI agents." />
      <div className="space-y-6">
        <ApiTokenForm />
        <ConnectionGuide />
      </div>
    </>
  );
}
