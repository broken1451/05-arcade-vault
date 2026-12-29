import { Suspense } from "react";
import { ResetOnHide } from "@/components/auth-card";
import { AuthForm } from "@/components/auth-form";
export default function AuthPage() {
  return (
    <Suspense fallback={<div className="av-auth-wrap" />}>
      <ResetOnHide>
        <AuthForm />
      </ResetOnHide>
    </Suspense>
  );
}
