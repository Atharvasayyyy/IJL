import { Card, EmptyState } from "@/components/ui";
import { PageHeader } from "@/components/PageHeader";
import { Link } from "react-router";

function Placeholder({ title, note }: { title: string; note: string }) {
  return (
    <>
      <PageHeader title={title} />
      <Card>
        <EmptyState title={`${title} — coming next`} description={note} />
      </Card>
    </>
  );
}

export const DeliveriesPage = () => (
  <Placeholder title="Deliveries" note="Waiting for the Deliveries design. Will group /desk orders by promised date." />
);
export const ReportsPage = () => (
  <Placeholder title="Reports" note="Waiting for the Reports design. Will use settings.reports and /desk orders." />
);
export const SettingsPage = () => (
  <Placeholder title="Settings" note="Waiting for the Settings design. Processes, order types, calendar and print (saveSettings)." />
);

export const NotFoundPage = () => (
  <EmptyState
    title="Page not found"
    action={<Link to="/dashboard" className="text-sm font-medium text-gold-700">Go to dashboard</Link>}
  />
);
