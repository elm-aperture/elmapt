import { production } from "../site/production";
import { ServicePage } from "./ServicePage";

export function ProductionPage() {
  return <ServicePage page={production} />;
}
