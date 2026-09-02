import { CustomerLoginForm } from '@/components/account/customer-login-form';

export const dynamic = 'force-dynamic';

export default async function CustomerLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;

  return (
    <div>
      <h1 className="t-h1 mb-3">Client portal</h1>
      <p className="t-body measure mb-10">
        Sign in to follow your project, view previews and access your finished work. Your
        account was created with the email address you booked with.
      </p>

      <CustomerLoginForm next={next} />
    </div>
  );
}
