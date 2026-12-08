import { Suspense } from "react";
import TrailBuilder from "@/components/builder/TrailBuilder";
import Loading from "@/components/Loading";

export const metadata = { title: "Make a trail · Trailbuddies" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <TrailBuilder />
    </Suspense>
  );
}
