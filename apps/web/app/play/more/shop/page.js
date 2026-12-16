import { Suspense } from "react";
import Shop from "@/components/screens/Shop";

export const metadata = { title: "Buddy shop · Trailbuddies" };

export default function ShopPage() {
  return (
    <Suspense>
      <Shop />
    </Suspense>
  );
}
