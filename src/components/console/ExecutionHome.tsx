import { useNavigate } from "@tanstack/react-router";
import { ExecutionFieldWork } from "./ExecutionFieldWork";
import { PageHeader } from "./ui";

export function ExecutionHome() {
  const navigate = useNavigate();
  return (
    <div className="grid gap-4">
      <div className="hidden md:block">
        <PageHeader
          title="My Daily Execution Work"
          subtitle="Plan site, office, remote and travel work; record actual output and submit your day."
        />
      </div>
      <ExecutionFieldWork
        mode="daily"
        search={{}}
        onSearch={(value) => {
          void navigate({ to: "/execution", search: value });
        }}
        onJob={(id) => {
          void navigate({ to: "/execution", search: { tab: "jobs", job: id } });
        }}
        onVisit={() => {
          void navigate({ to: "/execution", search: { tab: "visits" } });
        }}
      />
    </div>
  );
}
