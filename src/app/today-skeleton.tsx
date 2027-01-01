import { Skeleton } from "@/components/ui/skeleton";

/** L'écran « Aujourd'hui » pendant la lecture des contacts, aux mêmes dimensions. */
export function TodaySkeleton() {
  return (
    <>
      <p role="status" className="sr-only">
        Chargement…
      </p>
      <div
        aria-hidden="true"
        className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]"
      >
        <div className="flex min-w-0 flex-col gap-6">
          <Skeleton className="h-9 w-64 max-w-full" />
          <div className="flex flex-col gap-3">
            <Skeleton className="h-7 w-28" />
            <ul className="flex flex-col gap-3">
              <CardSkeleton />
              <CardSkeleton />
            </ul>
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-3">
          <SideSkeleton />
          <SideSkeleton />
        </div>
      </div>
    </>
  );
}

function CardSkeleton() {
  return (
    <li className="rounded-xl border bg-card p-4 shadow-xs">
      <div className="flex h-6 items-center justify-between gap-3">
        <Skeleton className="h-4 w-36" />
        <Skeleton className="h-3.5 w-20" />
      </div>
      <div className="flex h-5 items-center">
        <Skeleton className="h-3.5 w-28" />
      </div>
      <Skeleton className="my-3 h-1.5 rounded-full" />
      <div className="mt-2.5 flex h-6.5 items-center justify-between gap-3">
        <Skeleton className="h-3.5 w-14" />
        <Skeleton className="h-5 w-24" />
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Skeleton className="h-10 w-28 rounded-lg" />
        <Skeleton className="h-10 w-40 rounded-lg" />
      </div>
    </li>
  );
}

/** Sur ce fond, la couleur habituelle du squelette ne se verrait pas. */
function SideSkeleton() {
  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-muted p-4">
      <div className="flex h-6 items-center">
        <Skeleton className="h-4 w-32 bg-border" />
      </div>
      {["w-36", "w-28"].map((width) => (
        <div key={width} className="flex h-10 items-center">
          <Skeleton className={`h-4 bg-border ${width}`} />
        </div>
      ))}
    </div>
  );
}
