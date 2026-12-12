import { StaffDashboard } from "@/components/dashboard/staff-dashboard";

// Match the API's runtime switch, including disabling link management after deployment.
export const dynamic = "force-dynamic";

export default function DashboardPage() {
  return <StaffDashboard parentLinksEnabled={process.env.AVERIA_PARENT_VIEW_ENABLED === "1"} />;
}
