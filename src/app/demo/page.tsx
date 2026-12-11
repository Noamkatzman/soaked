import type { Metadata } from "next";
import DemoLoader from "./DemoLoader";

export const metadata: Metadata = { title: "Demo game | SOAKED" };

export default function DemoPage() {
  return <DemoLoader />;
}
