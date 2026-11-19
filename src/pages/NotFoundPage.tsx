import { Link } from "react-router-dom";
import { Card } from "../components/ui/Card";
import { Button } from "../components/ui/Button";

export function NotFoundPage(): JSX.Element {
  return (
    <Card className="stack">
      <h2>Route not found</h2>
      <p>This page does not exist in the current service app routes.</p>
      <Button asChild>
        <Link to="/">Go to dashboard</Link>
      </Button>
    </Card>
  );
}
