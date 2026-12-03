import { redirect } from "next/navigation";
import { getAuthUser } from "@/lib/auth";
import LoginForm from "./login-form";

/**
 * The login page refuses to show the form to someone already signed in.
 *
 * The proxy redirects a verifying access token too, but only this check sees a
 * token the database has since revoked. Both use the same rule as the
 * dashboard layout, so the two pages can never bounce a visitor between them.
 */
export default async function LoginPage() {
  if (await getAuthUser()) redirect("/dashboard");

  return <LoginForm />;
}
