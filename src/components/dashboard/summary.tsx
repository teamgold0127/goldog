import { Card, CardContent } from "@/components/ui/card";

export function Summary({
  total,
  live,
  building,
  failed,
  suspended = 0,
}: {
  total: number;
  live: number;
  building: number;
  failed: number;
  suspended?: number;
}) {
  const items = [
    { label: "Total", value: total, color: "text-foreground" },
    { label: "Live", value: live, color: "text-emerald-400" },
    { label: "Building", value: building, color: "text-sky-400" },
    { label: "Failed", value: failed, color: "text-red-400" },
    { label: "Suspended", value: suspended, color: "text-amber-400" },
  ];
  return (
    <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
      {items.map((item) => (
        <Card key={item.label}>
          <CardContent className="p-6">
            <div className="text-xs uppercase tracking-wide text-muted-foreground">
              {item.label}
            </div>
            <div className={`mt-2 text-3xl font-semibold ${item.color}`}>{item.value}</div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
