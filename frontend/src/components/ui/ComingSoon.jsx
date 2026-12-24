import { Map } from "lucide-react";
import Card from "./Card";
import EmptyState from "./EmptyState";
import Button from "./Button";

export default function ComingSoon({ icon, title, description }) {
  return (
    <Card>
      <EmptyState
        icon={icon}
        title={title}
        description={description}
        className="py-20"
        action={
          <Button href="/" variant="secondary">
            <Map size={16} /> Explore the map
          </Button>
        }
      />
    </Card>
  );
}
