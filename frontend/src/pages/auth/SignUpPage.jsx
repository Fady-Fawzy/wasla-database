// Routes public sign-up to Client, Supplier or job-applicant (Worker/Engineer) registration.
import { useNavigate } from "react-router";
import { useAuth } from "../../context/AuthContext";
import { resolveHomeRoute } from "../../routes/routeAccess";
import SignUpForm from "../../components/auth/SignUpForm";
import "./SignUpPage.css";

export default function SignUpPage({ onSignUp, selectedAccountType, onSelectAccountType, onFormProgress }) {
  const auth = useAuth();
  const navigate = useNavigate();

  async function handleSignUp(details) {
    if (typeof onSignUp === "function") {
      return await onSignUp(details);
    }
    if (details.type === "Applicant") {
      await auth.registerApplicant(details);
      return {
        message: `Your ${details.position.toLowerCase()} application was received. Your account is pending administrator approval.`,
      };
    }
    if (details.type === "Client") {
      await auth.registerClient(details);
      // A client account is active at once, so go straight into the portal. If only this sign-in fails,
      // the account still exists: say so instead of reporting a failed registration.
      try {
        const { user } = await auth.signIn({ email: details.email, password: details.password });
        navigate(resolveHomeRoute(user), { replace: true });
      } catch {
        return { message: "Your account is ready. Sign in to continue." };
      }
      return null;
    }
    if (details.type === "Supplier") {
      await auth.registerSupplier(details);
      return {
        message: "Supplier registration submitted. Your account is pending administrator activation.",
      };
    }
    throw new Error("Staff accounts are created directly by WASLA Administration.");
  }

  return (
    <SignUpForm
      onSubmit={handleSignUp}
      selectedAccountType={selectedAccountType}
      onSelectAccountType={onSelectAccountType}
      onFormProgress={onFormProgress}
    />
  );
}
