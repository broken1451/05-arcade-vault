import { Suspense } from "react";
import { ResetOnHide } from "@/components/auth-card";
import { ChooseName } from "@/components/choose-name";
export default function ChooseNamePage() {
  return (
    <Suspense fallback={<div className="av-auth-wrap" />}>
      <ResetOnHide>
        <ChooseName />
      </ResetOnHide>
    </Suspense>
  );
}
