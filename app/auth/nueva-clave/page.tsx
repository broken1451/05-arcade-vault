import { ResetOnHide } from "@/components/auth-card";
import { NewPasswordForm } from "@/components/new-password-form";
export default function NewPasswordPage() {
  return (
    <ResetOnHide>
      <NewPasswordForm />
    </ResetOnHide>
  );
}
