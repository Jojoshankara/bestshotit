import { SetPasswordForm } from '@/components/account/set-password-form';

export const dynamic = 'force-dynamic';

export default function SetPasswordPage() {
  return (
    <div>
      <h1 className="t-h1 mb-3">Set your password</h1>
      <p className="t-body measure mb-10">
        Your account has been created. Choose a password and you will be signed in to your
        project.
      </p>

      <SetPasswordForm />
    </div>
  );
}
