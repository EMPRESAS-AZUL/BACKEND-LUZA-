import { Skeleton } from "@/components/ui/misc";

export default function DashboardLoading() {
  return (
    <div aria-busy="true" aria-label="Carregando" className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-3 w-32" />
        <Skeleton className="h-6 w-64" />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-24 rounded-surface" />
        ))}
      </div>
      <Skeleton className="h-72 rounded-surface" />
    </div>
  );
}
