import {Navigate} from "react-router-dom";
import {isSupabaseConfigured} from "../lib/supabaseClient";
import {useAuthLoading, useCurrentUser} from "../auth/hooks";
import {isOwnerRole, useUserRole} from "../auth/useUserRole";
import {Card} from "../components/ui/Card";
import {useLocale} from "../i18n/LocaleProvider";

export function ProtectedManagerRoute({
  children
}: {
  children: JSX.Element;
}): JSX.Element {
  const {t} = useLocale();
  const isAuthLoading = useAuthLoading();
  const user = useCurrentUser();
  const {role, isLoading: isRoleLoading} = useUserRole();

  if (isAuthLoading || isRoleLoading) {
    return (
      <Card>
        <p>{t("Chargement des permissions...", "Loading permissions...")}</p>
      </Card>
    );
  }

  if (isSupabaseConfigured && !user) {
    return <Navigate to="/" replace />;
  }

  if (!isOwnerRole(role)) {
    return <Navigate to="/" replace />;
  }

  return children;
}
